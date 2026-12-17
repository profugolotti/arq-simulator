import {
  Channel,
  type ChannelConfig,
  type FaultRule,
  type Flight,
  maxExtraDelay,
  REORDER_EXTRA,
  reorderUnit,
} from '../channel/channel';
import { EventBus } from './events';
import { protocols } from './protocols';
import { createRng, type Rng } from './rng';
import { ACTION_FACTOR, actionMatches, type ScenarioAction } from './scenario';
import { type EventHandle, Scheduler } from './scheduler';
import type {
  CongestionControl,
  EndpointContext,
  FlowView,
  ProtocolConfig,
  ProtocolId,
  ReceiverProtocol,
  ReceiverView,
  SenderProtocol,
  SenderView,
  Side,
  TcpState,
  Time,
  TraceCode,
  TraceParams,
  TimerKind,
} from './types';

export interface SimConfig {
  protocol: ProtocolId;
  seqBits: number;
  window: number;
  timeout: Time;
  channel: ChannelConfig;
  seed: number;
  /**
   * Messaggi al minuto generati dal livello applicativo in modalità automatica.
   * Infinity = sorgente satura: il sender ha sempre dati e riempie subito la finestra.
   */
  ratePerMinute: number;
  /** Se definito, il livello applicativo smette di generare dopo questo numero di messaggi. */
  totalMessages?: number;
  /** Solo TCP: controllo di congestione (assente = 'none', la finestra fissa di F5a). */
  congestion?: CongestionControl;
  /** Solo TCP: segmenti al secondo letti dall'applicazione del receiver (assente = "subito"). */
  readRate?: number;
  /** Solo SR: finestra del receiver W_r, da 1 a N (assente = N, come prima di F6). */
  receiverWindow?: number;
  /** Solo TCP: opzione SACK (F8); assente = senza SACK. */
  sack?: boolean;
  /**
   * Solo TCP: connessione con apertura e chiusura (F9). Il client apre con i primi dati e chiude
   * quando l'applicazione ha consegnato tutti i `totalMessages` (senza, la connessione resta aperta).
   */
  connection?: boolean;
  /** Solo TCP: ACK ritardato (F9); l'attesa è 2·L/R. Assente = un ACK per segmento. */
  delayedAck?: boolean;
}

export interface TimerInfo {
  id: string;
  start: Time;
  deadline: Time;
  column: number;
  /** Persist timer, TIME_WAIT e ACK ritardato di TCP; assente = timer di ritrasmissione. */
  kind?: 'persist' | 'timeWait' | 'delayedAck';
  /** Solo per i timer del receiver (TCP con la connessione); assente = del sender. */
  side?: 'receiver';
}

export interface Stats {
  framesSent: number;
  retransmissions: number;
  acksSent: number;
  lost: number;
  /** "Scartati dal buffer": frame dati scartati dal collo di bottiglia (coda piena), non in `lost`. */
  overflow: number;
  dropped: number;
  timeouts: number;
  delivered: number;
  deliveryErrors: number;
  /** Copie create dal canale (duplicazione). */
  copies: number;
  /**
   * "Ritrasmessi già arrivati": ritrasmissioni di un frame dati di cui una trasmissione precedente
   * è arrivata al receiver (prima o dopo). Conteggio a posteriori sul canale, per colonna,
   * indipendente dal protocollo: in Go-Back-N comprende i frame arrivati e scartati fuori ordine.
   */
  retransmittedArrived: number;
  /** "Arrivati più volte": frame dati arrivati al receiver per una colonna già arrivata. */
  multipleArrivals: number;
  /** TCP: fast retransmit eseguite (terzo ACK duplicato). */
  fastRetransmits: number;
}

/** Evento della simulazione: alimenta la UI, il registro eventi e i test. */
export type SimEvent =
  | { type: 'frame-sent'; t: Time; flight: Flight }
  | { type: 'frame-arrived'; t: Time; flight: Flight }
  | { type: 'frame-lost'; t: Time; flight: Flight }
  | { type: 'frame-dropped'; t: Time; flight: Flight }
  | { type: 'frame-retimed'; t: Time; flight: Flight; factor?: number }
  | { type: 'timer-started'; t: Time; timer: TimerInfo }
  | { type: 'timer-stopped'; t: Time; id: string; side?: 'receiver' }
  | {
      type: 'timeout';
      t: Time;
      id: string;
      kind?: 'persist' | 'timeWait' | 'delayedAck';
      side?: 'receiver';
    }
  | { type: 'delivered'; t: Time; payload: number; expected: number; correct: boolean }
  | { type: 'trace'; t: Time; side: Side; code: TraceCode; params: TraceParams }
  /** TCP: è cambiato lo stato del controllo di flusso o di congestione del sender. */
  | { type: 'flow'; t: Time; flow: FlowView };

export interface Snapshot {
  now: Time;
  sender: SenderView;
  receiver: ReceiverView;
  flights: Flight[];
  timers: TimerInfo[];
  stats: Stats;
  backlog: number;
}

export const defaultConfig: SimConfig = {
  protocol: 'gbn',
  seqBits: 3,
  window: 4,
  timeout: 5000,
  channel: { propagationDelay: 2000, transmissionTime: 0, lossData: 0, lossAck: 0 },
  seed: 1,
  ratePerMinute: 60,
};

/** Applica i vincoli del protocollo (es. Stop-and-Wait: k=1, N=1; N ≤ 2^k). */
export function normalizeConfig(cfg: SimConfig): SimConfig {
  const d = protocols[cfg.protocol];
  const seqBits = d.fixedSeqBits ?? Math.min(8, Math.max(1, Math.round(cfg.seqBits)));
  const max = Math.min(2 ** seqBits, d.maxWindow ?? Infinity);
  const window = d.fixedWindow ?? Math.min(max, Math.max(1, Math.round(cfg.window)));
  const out: SimConfig = { ...cfg, seqBits, window };
  // finestra del receiver: solo SR, e solo se minore di N (assente = N)
  const wr = cfg.receiverWindow === undefined ? NaN : Math.round(cfg.receiverWindow);
  if (cfg.protocol === 'sr' && wr < window) out.receiverWindow = Math.max(1, wr);
  else delete out.receiverWindow;
  // la connessione (F9) esiste solo in TCP
  if (cfg.protocol !== 'tcp' || !cfg.connection) delete out.connection;
  return out;
}

/** true se la finestra supera il limite corretto per il protocollo e i bit scelti. */
export function isWindowUnsafe(cfg: SimConfig): boolean {
  const n = normalizeConfig(cfg);
  return n.window > protocols[n.protocol].safeWindow(n.seqBits, n.receiverWindow);
}

/**
 * Tempo massimo fra l'uscita dell'ultimo bit di un frame (quando parte il suo timer) e l'arrivo
 * del suo ACK, con jitter e riordino. Se il timeout è più breve può scadere troppo presto.
 */
export function maxRoundTrip(cfg: SimConfig): Time {
  const c = cfg.channel;
  return (
    (c.ackTransmissionTime ?? c.transmissionTime) +
    2 * c.propagationDelay * (1 + (c.jitter ?? 0)) +
    2 * ((c.reorder ?? 0) > 0 ? REORDER_EXTRA.max * reorderUnit(c) : 0)
  );
}

/**
 * true se un frame (o un ACK) può arrivare così in ritardo che i numeri di sequenza hanno già
 * fatto il giro: il protocollo lo scambierebbe per uno nuovo anche con una finestra "sicura".
 * Il frame in ritardo può essere superato dai frame trasmessi dopo di lui; il pericolo c'è quando
 * possono superarlo n = 2^k − W_s − W_r + 1 frame, il minimo che il sender deve trasmettere dopo
 * una ritrasmissione perché il receiver torni ad aspettare lo stesso numero di sequenza.
 * Con il solo jitter l'ordine resta e il pericolo non c'è.
 */
export function isWrapRisk(cfg: SimConfig): boolean {
  const n = normalizeConfig(cfg);
  // TCP: numeri a 32 bit in byte, il giro arriva dopo 4 GB di dati
  if (n.protocol === 'tcp') return false;
  const c = n.channel;
  const outOfOrder = maxExtraDelay(c) - (c.jitter ?? 0) * c.propagationDelay;
  if (outOfOrder <= 0) return false;
  const receiverWindow = n.protocol === 'sr' ? (n.receiverWindow ?? n.window) : 1;
  const frames = 2 ** n.seqBits - n.window - receiverWindow + 1;
  // il frame in ritardo arriva al più tardi di (jitter + extra), gli altri al più presto di jitter
  return 2 * (c.jitter ?? 0) * c.propagationDelay + outOfOrder > frames * c.transmissionTime;
}

/** Stati della connessione TCP in cui la simulazione può dirsi ferma (assente = senza connessione). */
function restingState(state: TcpState | undefined): boolean {
  return state === undefined || state === 'CLOSED' || state === 'LISTEN' || state === 'ESTABLISHED';
}

/**
 * Numeri iniziali veri (ISN) del client e del server, a caso ma ripetibili con lo stesso seme. Si
 * usa un generatore ricavato con una chiave che il canale non usa: la sorte dei frame non cambia.
 */
function initialSequenceNumbers(rng: Rng): Record<Side, number> {
  const r = rng.fork([ISN_KEY]);
  return { sender: Math.floor(r.next() * 2 ** 32), receiver: Math.floor(r.next() * 2 ** 32) };
}

/** Chiave del generatore degli ISN (una sola chiave: il canale ne usa sempre quattro o cinque). */
const ISN_KEY = 0x15;

/**
 * Una simulazione completa: livello applicativo, sender, canale, receiver.
 * Avanza solo quando glielo si chiede (advanceTo / step): la UI decide velocità e pausa.
 */
export class Simulation {
  readonly config: SimConfig;
  readonly bus = new EventBus<SimEvent>();
  readonly log: SimEvent[] = [];

  private readonly scheduler = new Scheduler();
  private readonly channel: Channel;
  private readonly protocolCfg: ProtocolConfig;
  private readonly sender: SenderProtocol;
  private readonly receiver: ReceiverProtocol;
  /** Timer attivi, per chiave "lato:id": sender e receiver hanno timer distinti. */
  private readonly timers = new Map<string, { info: TimerInfo; handle: EventHandle }>();

  private lastFactor = 1;
  private script: ScenarioAction[] = [];
  private lastAutoAt = -Infinity;
  private autoOn = false;
  private backlog = 0;
  private generated = 0;
  private expectedPayload = 0;
  private autoHandle: EventHandle | null = null;
  private readonly stats: Stats = {
    framesSent: 0,
    retransmissions: 0,
    acksSent: 0,
    lost: 0,
    overflow: 0,
    dropped: 0,
    timeouts: 0,
    delivered: 0,
    deliveryErrors: 0,
    copies: 0,
    retransmittedArrived: 0,
    multipleArrivals: 0,
    fastRetransmits: 0,
  };
  /** Lettura dell'applicazione del receiver in corso (TCP con lettura lenta). */
  private readHandle: EventHandle | null = null;
  /** Ultimo stato del controllo di flusso emesso (per emettere solo i cambiamenti). */
  private lastFlow = '';
  /** Per colonna dati: ultima trasmissione inviata, prima arrivata, ritrasmissioni già arrivate. */
  private readonly columns = new Map<number, { sent: number; arrived?: number; useless: number }>();

  constructor(config: Partial<SimConfig> = {}) {
    this.config = normalizeConfig({
      ...defaultConfig,
      ...config,
      channel: { ...defaultConfig.channel, ...config.channel },
    });
    const rng = createRng(this.config.seed);
    this.protocolCfg = {
      seqBits: this.config.seqBits,
      window: this.config.window,
      timeout: this.config.timeout,
      ...(this.config.congestion ? { congestion: this.config.congestion } : {}),
      ...(this.config.readRate !== undefined ? { readRate: this.config.readRate } : {}),
      ...(this.config.sack ? { sack: true } : {}),
      ...(this.config.receiverWindow !== undefined
        ? { receiverWindow: this.config.receiverWindow }
        : {}),
      ...(this.config.connection ? { connection: { isn: initialSequenceNumbers(rng) } } : {}),
      // F9: l'attesa è 2·L/R; con frame "puntiformi" (L/R = 0) non c'è attesa: un ACK per segmento
      ...(this.config.delayedAck && this.config.channel.transmissionTime > 0
        ? { delayedAck: { wait: 2 * this.config.channel.transmissionTime } }
        : {}),
    };
    this.channel = new Channel(
      this.scheduler,
      rng,
      { ...this.config.channel },
      {
        onSent: (f) => {
          // la copia non è una trasmissione della stazione: nessun contatore di invio
          if (f.copy) this.stats.copies++;
          else if (f.frame.kind === 'data') {
            this.stats.framesSent++;
            if (f.frame.retransmission) this.stats.retransmissions++;
            this.countSent(f);
          } else this.stats.acksSent++;
          this.emit({ type: 'frame-sent', t: this.now, flight: { ...f } });
          this.runScript(f);
        },
        onArrive: (f) => {
          this.emit({ type: 'frame-arrived', t: this.now, flight: { ...f } });
          if (f.from === 'sender') this.countArrived(f);
          if (f.from === 'sender') {
            this.receiver.onFrame(f.frame);
            this.scheduleRead();
          } else this.sender.onFrame(f.frame);
          this.pump();
        },
        onLost: (f) => {
          // una copia persa non toglie nulla: i frame persi restano quelli trasmessi
          if (f.overflow) this.stats.overflow++;
          else if (!f.copy) this.stats.lost++;
          this.emit({ type: 'frame-lost', t: this.now, flight: { ...f } });
        },
        onDropped: (f) => {
          this.stats.dropped++;
          this.emit({ type: 'frame-dropped', t: this.now, flight: { ...f } });
        },
        onRetimed: (f) =>
          this.emit({
            type: 'frame-retimed',
            t: this.now,
            flight: { ...f },
            factor: this.lastFactor,
          }),
      },
    );
    const d = protocols[this.config.protocol];
    this.sender = d.createSender(this.context('sender'), this.protocolCfg);
    this.receiver = d.createReceiver(this.context('receiver'), this.protocolCfg);
    this.checkFlow();
  }

  get now(): Time {
    return this.scheduler.now;
  }

  // ---- comandi -------------------------------------------------------------------

  /** Il livello applicativo consegna `n` messaggi al sender (inviati appena la finestra lo consente). */
  offer(n = 1): void {
    const room =
      this.config.totalMessages === undefined
        ? n
        : Math.min(n, this.config.totalMessages - this.generated);
    if (room <= 0) return;
    this.backlog += room;
    this.generated += room;
    this.pump();
  }

  /** Generazione automatica a `ratePerMinute`: se il sender è bloccato il messaggio attende. */
  setAutoEmission(on: boolean): void {
    this.scheduler.cancel(this.autoHandle);
    this.autoHandle = null;
    this.autoOn = on && !this.exhausted();
    if (!this.autoOn) return;
    if (this.saturated()) this.pump();
    else this.scheduleAuto(0);
  }

  get autoEmission(): boolean {
    return this.autoOn;
  }

  /** Nuovo ritmo: la prossima emissione avviene un intervallo dopo l'ultima, non subito. */
  setRate(ratePerMinute: number): void {
    this.config.ratePerMinute = ratePerMinute;
    if (!this.autoOn) return;
    this.scheduler.cancel(this.autoHandle);
    this.autoHandle = null;
    if (this.saturated()) {
      this.pump();
      return;
    }
    const next = Math.max(this.now, this.lastAutoAt + this.autoInterval());
    this.scheduleAuto(next - this.now);
  }

  private saturated(): boolean {
    return !Number.isFinite(this.config.ratePerMinute);
  }

  private exhausted(): boolean {
    return this.config.totalMessages !== undefined && this.generated >= this.config.totalMessages;
  }

  private autoInterval(): Time {
    return 60_000 / Math.max(0.1, this.config.ratePerMinute);
  }

  /** Nuovo timeout: vale dal prossimo avvio di timer. */
  setTimeout(timeout: Time): void {
    this.config.timeout = timeout;
    this.protocolCfg.timeout = timeout;
  }

  /**
   * TCP: nuovo ritmo di lettura dell'applicazione (segmenti al secondo; undefined = "subito").
   * La lettura in corso finisce al ritmo vecchio; con "subito" si legge tutto adesso.
   */
  setReadRate(rate: number | undefined): void {
    if (rate === undefined) {
      delete this.protocolCfg.readRate;
      delete this.config.readRate;
      this.scheduler.cancel(this.readHandle);
      this.readHandle = null;
      while (this.receiver.read?.()) {
        /* legge tutto il buffer */
      }
    } else {
      this.protocolCfg.readRate = rate;
      this.config.readRate = rate;
      this.scheduleRead();
    }
  }

  /** Modifica il canale: vale per i frame inviati da ora in poi. */
  setChannel(patch: Partial<ChannelConfig>): void {
    Object.assign(this.channel.config, patch);
    Object.assign(this.config.channel, patch);
  }

  setLoss(lossData: number, lossAck: number): void {
    this.setChannel({ lossData, lossAck });
  }

  dropFlight(id: number): boolean {
    return this.channel.drop(id);
  }

  /** Accelera (factor > 1) o rallenta (factor < 1) un frame in volo. */
  retimeFlight(id: number, factor: number): boolean {
    this.lastFactor = factor;
    return this.channel.retime(id, factor);
  }

  /**
   * Azioni di uno scenario: ognuna si applica quando il frame indicato raggiunge il suo punto
   * del viaggio. Va impostata prima dei primi invii.
   */
  setScript(actions: readonly ScenarioAction[]): void {
    this.script = [...actions];
  }

  /** Le azioni dello scenario per il volo appena partito, una dopo l'altra. */
  private runScript(f: Flight): void {
    const todo = this.script.filter((a) => actionMatches(a, f));
    const next = (i: number): void => {
      const a = todo[i];
      // il volo può essere già finito (perso, arrivato): le azioni restanti non servono
      const live = a && this.channel.flights().find((x) => x.id === f.id);
      if (!a || !live) return;
      const at = Math.max(this.now, live.txStart + a.progress * (live.arriveAt - live.txStart));
      this.scheduler.schedule(at, () => {
        if (a.op === 'drop') this.dropFlight(f.id);
        else this.retimeFlight(f.id, ACTION_FACTOR[a.op]);
        next(i + 1);
      });
    };
    next(0);
  }

  /** Guasto programmato (scenari e test): es. "perdi il primo frame dati con seq 2". */
  addFault(rule: FaultRule): void {
    this.channel.addRule(rule);
  }

  // ---- avanzamento ---------------------------------------------------------------

  advanceTo(t: Time): void {
    this.scheduler.runUntil(t);
  }

  advanceBy(dt: Time): void {
    this.scheduler.runUntil(this.now + dt);
  }

  /** Esegue il prossimo evento (modalità passo-passo). */
  step(): boolean {
    return this.scheduler.runNext();
  }

  nextEventTime(): Time | undefined {
    return this.scheduler.peekTime();
  }

  /**
   * Nessun messaggio in attesa, niente in volo, tutto riscontrato e letto, nessun timer attivo;
   * con la connessione TCP, nessuna stazione a metà di un'apertura o di una chiusura.
   */
  isIdle(): boolean {
    const s = this.sender.view();
    const r = this.receiver.view();
    return (
      restingState(s.conn?.state) &&
      restingState(r.conn?.state) &&
      this.backlog === 0 &&
      s.base === s.nextSeq &&
      this.channel.inFlight === 0 &&
      (r.read === undefined || r.read >= r.base) &&
      // TCP: il persist timer può restare attivo con tutto riscontrato e la finestra a zero
      this.timers.size === 0
    );
  }

  /** Avanza finché la simulazione è ferma (generazione automatica esclusa) o fino a `maxTime`. */
  runUntilIdle(maxTime: Time = 10_000_000): void {
    while (!this.isIdle() && this.now < maxTime) {
      if (!this.step()) break;
    }
  }

  snapshot(): Snapshot {
    return {
      now: this.now,
      sender: this.sender.view(),
      receiver: this.receiver.view(),
      // copie: il registro e gli snapshot non devono cambiare dopo l'emissione
      flights: this.channel.flights().map((f) => ({ ...f })),
      timers: [...this.timers.values()].map((t) => t.info),
      stats: { ...this.stats },
      backlog: this.backlog,
    };
  }

  // ---- interno -------------------------------------------------------------------

  /** Una ritrasmissione è "già arrivata" se una trasmissione precedente della stessa colonna arriva. */
  private countSent(f: Flight): void {
    const c = this.columns.get(f.column) ?? { sent: 0, useless: 0 };
    c.sent = f.attempt;
    this.columns.set(f.column, c);
    if (c.arrived !== undefined) this.setUseless(c, c.sent - c.arrived);
  }

  private countArrived(f: Flight): void {
    if (f.frame.kind !== 'data') return;
    const c = this.columns.get(f.column) ?? { sent: f.attempt, useless: 0 };
    this.columns.set(f.column, c);
    if (c.arrived !== undefined) this.stats.multipleArrivals++;
    if (c.arrived === undefined || f.attempt < c.arrived) {
      c.arrived = f.attempt;
      // le trasmissioni partite dopo questa erano superflue, anche se sono arrivate prima
      this.setUseless(c, c.sent - c.arrived);
    }
  }

  private setUseless(c: { useless: number }, value: number): void {
    this.stats.retransmittedArrived += value - c.useless;
    c.useless = value;
  }

  /** L'applicazione del receiver legge un segmento ogni 1/readRate secondi, se ce n'è uno. */
  private scheduleRead(): void {
    const rate = this.protocolCfg.readRate;
    if (rate === undefined || this.readHandle || !this.receiver.read) return;
    const r = this.receiver.view();
    if (r.read === undefined || r.read >= r.base) return;
    this.readHandle = this.scheduler.after(1000 / rate, () => {
      this.readHandle = null;
      this.receiver.read?.();
      this.scheduleRead();
    });
  }

  /** Emette lo stato del controllo di flusso e di congestione quando cambia (solo TCP). */
  private checkFlow(): void {
    const flow = this.sender.view().flow;
    if (!flow) return;
    const key = JSON.stringify(flow);
    if (key === this.lastFlow) return;
    this.lastFlow = key;
    this.emit({ type: 'flow', t: this.now, flow });
  }

  private scheduleAuto(delay: Time): void {
    this.autoHandle = this.scheduler.after(delay, () => {
      this.lastAutoAt = this.now;
      // l'applicazione "prova" a inviare: se c'è già un messaggio in attesa non ne accumula altri
      if (this.backlog === 0) this.offer(1);
      if (this.exhausted()) {
        this.autoHandle = null;
        this.autoOn = false;
      } else this.scheduleAuto(this.autoInterval());
    });
  }

  private pump(): void {
    // TCP con la connessione: i primi dati aprono la connessione (le chiamate seguenti non contano)
    if (this.backlog > 0 || (this.autoOn && this.saturated() && !this.exhausted()))
      this.sender.open?.();
    while (this.sender.canAccept()) {
      if (this.backlog === 0) {
        // sorgente satura: un nuovo messaggio è sempre pronto
        if (!this.autoOn || !this.saturated()) break;
        if (this.exhausted()) {
          this.autoOn = false;
          break;
        }
        this.backlog++;
        this.generated++;
      }
      this.backlog--;
      this.sender.accept(this.generated - this.backlog - 1);
    }
    // l'applicazione ha consegnato tutto: TCP con la connessione chiude (FIN)
    if (this.exhausted() && this.backlog === 0) this.sender.close?.();
    this.checkFlow();
  }

  private emit(event: SimEvent): void {
    this.log.push(event);
    this.bus.emit(event);
  }

  private context(side: Side): EndpointContext {
    return {
      now: () => this.now,
      send: (frame, column) => {
        this.channel.transmit(side, frame, column);
      },
      startTimer: (id, duration, column, kind: TimerKind = 'retransmit') => {
        const key = `${side}:${id}`;
        const old = this.timers.get(key);
        if (old) this.scheduler.cancel(old.handle);
        // il timer parte quando il frame è uscito dalla stazione, non quando entra in coda
        const start = Math.max(this.now, this.channel.lastTxEnd(side, column) ?? this.now);
        const retransmit = kind === 'retransmit';
        // campi solo se servono: i registri senza connessione restano quelli di prima
        const extra = {
          ...(retransmit ? {} : { kind }),
          ...(side === 'receiver' ? { side } : {}),
        };
        const info: TimerInfo = { id, start, deadline: start + duration, column, ...extra };
        const handle = this.scheduler.schedule(start + duration, () => {
          this.timers.delete(key);
          // la scadenza di persist timer, TIME_WAIT e ACK ritardato non è un timeout di ritrasmissione
          if (retransmit) this.stats.timeouts++;
          this.emit({ type: 'timeout', t: this.now, id, ...extra });
          if (side === 'sender') this.sender.onTimeout(id);
          else this.receiver.onTimeout?.(id);
          this.pump();
        });
        this.timers.set(key, { info, handle });
        this.emit({ type: 'timer-started', t: this.now, timer: info });
      },
      stopTimer: (id) => {
        const key = `${side}:${id}`;
        const old = this.timers.get(key);
        if (!old) return;
        this.scheduler.cancel(old.handle);
        this.timers.delete(key);
        this.emit({
          type: 'timer-stopped',
          t: this.now,
          id,
          ...(side === 'receiver' ? { side } : {}),
        });
      },
      deliver: (payload) => {
        const expected = this.expectedPayload++;
        const correct = payload === expected;
        this.stats.delivered++;
        if (!correct) this.stats.deliveryErrors++;
        this.emit({ type: 'delivered', t: this.now, payload, expected, correct });
      },
      trace: (code, params = {}) => {
        if (code === 'sender.fastRetransmit') this.stats.fastRetransmits++;
        this.emit({ type: 'trace', t: this.now, side, code, params });
      },
    };
  }
}
