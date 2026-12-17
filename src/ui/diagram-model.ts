import { MSS } from '../core/protocols/tcp';
/**
 * Modello del diagramma spazio-tempo: dagli eventi della simulazione ricava frame, timer, note e
 * finestre. Funzioni pure, senza DOM: il disegno sta in diagram.ts.
 *
 * Distanza normalizzata: 0 = stazione di partenza, 1 = stazione di arrivo. Il frame è rigido
 * (modello "testa e coda" dello stage): la testa precede la coda di T_tx alla velocità di base.
 * Nulla viene mostrato oltre `now`: perdite e arrivi sono decisi in anticipo dal canale, ma nel
 * diagramma compaiono solo quando accadono.
 */
import type { Frame, Side, SimEvent, Time, TraceCode, TraceParams } from '../core';

export type FrameEnd = 'arrived' | 'lost' | 'dropped';

export interface DiagramFrame {
  id: number;
  kind: 'data' | 'ack';
  from: Side;
  seq: number;
  column: number;
  retx: boolean;
  dup: boolean;
  /** SR con finestra del receiver < N: ACK cumulativo ("≤ n"). */
  cum?: boolean;
  /** TCP: numero del duplicato (1, 2, 3…) contato dal receiver. */
  dupCount?: number;
  /** Copia creata dal canale (duplicazione). */
  copy: boolean;
  /** Solo ACK TCP: finestra annunciata (byte). */
  window?: number;
  /** Solo DATA TCP: sonda del persist timer. */
  probe?: boolean;
  /** Solo ACK TCP con SACK (F8): i blocchi, in byte. */
  sack?: Frame['sack'];
  /** Solo connessione TCP (F9): segmenti di controllo, numero proprio del server, ISN vero. */
  syn?: true;
  fin?: true;
  rst?: true;
  ownSeq?: number;
  isn?: number;
  /** Istante in cui l'evento di invio è stato registrato (può precedere txStart se in coda). */
  sentAt: Time;
  txStart: Time;
  txEnd: Time;
  /** Cambi di velocità: da `at` (≥ txEnd) la velocità viene moltiplicata per `factor`. */
  breaks: { at: Time; factor: number }[];
  end?: { t: Time; reason: FrameEnd };
}

export interface DiagramTimer {
  id: string;
  lane: number;
  column: number;
  start: Time;
  /** F9: timer del server (SYN-ACK e FIN); assente = del sender. */
  side?: 'receiver';
  /** Persist timer e TIME_WAIT (F9); assente = timer di ritrasmissione. */
  kind?: 'persist' | 'timeWait' | 'delayedAck';
  /**
   * Fine: fermato da un ACK, scaduto, o sostituito da un nuovo avvio con lo stesso id.
   * 'persist': scadenza del persist timer di TCP (non è un timeout di ritrasmissione);
   * 'timeWait': fine del TIME_WAIT del client (F9).
   */
  end?: {
    t: Time;
    reason: 'stopped' | 'timeout' | 'restarted' | 'persist' | 'timeWait' | 'delayedAck';
  };
}

export interface DiagramNote {
  t: Time;
  side: Side;
  code: TraceCode | 'wrongDelivery';
  params: TraceParams & { payload?: number; expected?: number };
}

export interface WindowMark {
  t: Time;
  side: Side;
  /** Primo indice assoluto della finestra. */
  base: number;
  /** TCP F5b: ampiezza della finestra del sender in quell'istante, min(cwnd, rwnd). */
  size?: number;
  /** TCP, receiver: rcv_nxt in byte, come nell'ACK (F9: il SYN e il FIN contano un numero). */
  seq?: number;
}

export class DiagramModel {
  readonly frames: DiagramFrame[] = [];
  readonly timers: DiagramTimer[] = [];
  readonly notes: DiagramNote[] = [];
  readonly windows: WindowMark[] = [
    { t: 0, side: 'sender', base: 0 },
    { t: 0, side: 'receiver', base: 0 },
  ];
  /** true dopo il primo ACK di TCP: il receiver si segue con rcv_nxt, non con le consegne. */
  private tcpReceiver = false;
  /** Cresce a ogni evento che cambia il disegno: chi disegna ridisegna solo se cambia. */
  version = 0;

  private byId = new Map<number, DiagramFrame>();
  private openTimers = new Map<string, DiagramTimer>();
  private delivered = 0;

  constructor(readonly propagationDelay: Time) {}

  push(e: SimEvent): void {
    switch (e.type) {
      case 'frame-sent': {
        const f = e.flight;
        const frame: DiagramFrame = {
          id: f.id,
          kind: f.frame.kind,
          from: f.from,
          seq: f.frame.seq,
          column: f.column,
          retx: f.frame.retransmission === true,
          dup: f.frame.duplicate === true,
          ...(f.frame.cumulative && { cum: true }),
          ...(f.frame.dupCount !== undefined && { dupCount: f.frame.dupCount }),
          ...(f.frame.window !== undefined && { window: f.frame.window }),
          ...(f.frame.probe && { probe: true }),
          ...(f.frame.sack && { sack: f.frame.sack }),
          ...(f.frame.syn && { syn: true }),
          ...(f.frame.fin && { fin: true }),
          ...(f.frame.rst && { rst: true }),
          ...(f.frame.ownSeq !== undefined && { ownSeq: f.frame.ownSeq }),
          ...(f.frame.isn !== undefined && { isn: f.frame.isn }),
          copy: f.copy === true,
          sentAt: e.t,
          txStart: f.txStart,
          txEnd: f.txEnd,
          breaks: [],
        };
        // jitter e riordino: il viaggio non dura T_prop, la velocità iniziale lo compensa
        const travel = f.arriveAt - f.txEnd;
        if (travel > 0 && Math.abs(travel - this.propagationDelay) > 1e-6)
          frame.breaks.push({ at: f.txEnd, factor: this.propagationDelay / travel });
        this.frames.push(frame);
        this.byId.set(f.id, frame);
        break;
      }
      case 'frame-retimed': {
        const frame = this.byId.get(e.flight.id);
        // come Channel.retime: si cambia solo il viaggio, mai la trasmissione
        if (frame) frame.breaks.push({ at: Math.max(e.t, frame.txEnd), factor: e.factor ?? 1 });
        break;
      }
      case 'frame-arrived':
      case 'frame-lost':
      case 'frame-dropped': {
        const frame = this.byId.get(e.flight.id);
        if (frame) {
          const reason: FrameEnd =
            e.type === 'frame-arrived' ? 'arrived' : e.type === 'frame-lost' ? 'lost' : 'dropped';
          frame.end = { t: e.t, reason };
          this.byId.delete(e.flight.id);
        }
        break;
      }
      case 'timer-started': {
        // un nuovo avvio con lo stesso id sostituisce il precedente senza evento di stop
        const key = timerKey(e.timer.id, e.timer.side);
        this.close(key, e.t, 'restarted');
        const busy = new Set([...this.openTimers.values()].map((t) => t.lane));
        let lane = 0;
        while (busy.has(lane)) lane++;
        const timer: DiagramTimer = {
          id: e.timer.id,
          lane,
          column: e.timer.column,
          start: e.timer.start,
          ...(e.timer.side && { side: e.timer.side }),
          ...(e.timer.kind && { kind: e.timer.kind }),
        };
        this.timers.push(timer);
        this.openTimers.set(key, timer);
        break;
      }
      case 'timer-stopped':
        this.close(timerKey(e.id, e.side), e.t, 'stopped');
        break;
      case 'timeout':
        this.close(timerKey(e.id, e.side), e.t, e.kind ?? 'timeout');
        break;
      case 'flow': {
        // TCP: la finestra del sender cambia ampiezza anche senza scorrere (cwnd, rwnd)
        const last = this.windows.filter((w) => w.side === 'sender').at(-1)!;
        if (last.size === e.flow.window) return;
        if (last.t === e.t) last.size = e.flow.window;
        else this.windows.push({ t: e.t, side: 'sender', base: last.base, size: e.flow.window });
        break;
      }
      case 'trace':
        if (e.code === 'sender.windowSlide' && e.params.to !== undefined) {
          const size = this.windows.filter((w) => w.side === 'sender').at(-1)?.size;
          this.windows.push({
            t: e.t,
            side: 'sender',
            base: e.params.to,
            ...(size !== undefined && { size }),
          });
        } else if (e.side === 'receiver') {
          // TCP: il prossimo atteso è rcv_nxt dell'ACK, anche se l'applicazione non ha ancora letto
          if (e.code === 'receiver.sendAck' && e.params.ack !== undefined) {
            this.tcpReceiver = true;
            // un ACK duplicato non sposta rcv_nxt: nessuna nuova etichetta. Il numero resta in
            // byte: con la connessione (F9) i dati partono da 1 e il FIN ne consuma uno
            const seq = e.params.ack;
            const last = this.windows.filter((w) => w.side === 'receiver').at(-1);
            // senza `seq` (il segno iniziale) vale il prossimo atteso in byte, come prima di F9
            if ((last?.seq ?? (last ? last.base * MSS : undefined)) !== seq)
              this.windows.push({ t: e.t, side: 'receiver', base: Math.floor(seq / MSS), seq });
          }
          this.notes.push({ t: e.t, side: 'receiver', code: e.code, params: e.params });
        } else if (e.params.state) {
          // F9: gli stati raggiunti dal client, scritti accanto al suo asse
          this.notes.push({ t: e.t, side: 'sender', code: e.code, params: e.params });
        } else return;
        break;
      case 'delivered':
        // le consegne sono sempre in ordine: il prossimo atteso è il numero di consegne fatte
        this.delivered++;
        if (!this.tcpReceiver)
          this.windows.push({ t: e.t, side: 'receiver', base: this.delivered });
        if (!e.correct) {
          this.notes.push({
            t: e.t,
            side: 'receiver',
            code: 'wrongDelivery',
            params: { payload: e.payload, expected: e.expected },
          });
        }
        break;
      default:
        return;
    }
    this.version++;
  }

  private close(id: string, t: Time, reason: NonNullable<DiagramTimer['end']>['reason']): void {
    const timer = this.openTimers.get(id);
    if (!timer) return;
    timer.end = { t, reason };
    this.openTimers.delete(id);
  }
}

/** Chiave di un timer aperto: il server (F9) ha i suoi. */
const timerKey = (id: string, side?: 'receiver') => (side ? `${side}:${id}` : id);

/** Punto del diagramma: istante e distanza dalla stazione di partenza (0…1). */
export type Point = [t: Time, s: number];

export interface FrameShape {
  /** Bordo anteriore (testa) dall'uscita del primo bit fino a `until`. */
  head: Point[];
  /** Bordo posteriore (coda), nello stesso verso. Per un ACK di lunghezza zero coincide. */
  tail: Point[];
  /** Ultimo istante disegnato: fine del frame o `now`. */
  until: Time;
  /** Come finisce, se è già finito entro `now`. */
  end?: FrameEnd;
}

/** Posizione della coda a `t` (t ≥ txEnd), con i cambi di velocità fino a quel momento. */
export function tailAt(f: DiagramFrame, prop: Time, t: Time): number {
  let s = 0;
  let from = f.txEnd;
  let speed = 1 / prop;
  for (const b of f.breaks) {
    if (b.at >= t) break;
    s += (b.at - from) * speed;
    from = b.at;
    speed *= b.factor;
  }
  return s + Math.max(0, t - from) * speed;
}

/** Istante in cui la coda raggiunge la distanza `s`. */
function timeAtTail(f: DiagramFrame, prop: Time, target: number): Time {
  let s = 0;
  let from = f.txEnd;
  let speed = 1 / prop;
  for (const b of f.breaks) {
    const reach = s + (b.at - from) * speed;
    if (reach >= target) break;
    s = reach;
    from = b.at;
    speed *= b.factor;
  }
  return from + (target - s) / speed;
}

/**
 * Contorno del frame fino a `now`, o `null` se il primo bit non è ancora partito.
 * La testa parte a txStart; la coda resta sulla stazione fino a txEnd.
 */
export function frameShape(f: DiagramFrame, prop: Time, now: Time): FrameShape | null {
  const until = Math.min(now, f.end?.t ?? Infinity);
  if (until < f.txStart) return null;
  const len = (f.txEnd - f.txStart) / prop;
  const clamp = (s: number) => Math.min(1, s);

  const tail: Point[] = [[f.txStart, 0]];
  if (until > f.txEnd) {
    tail.push([f.txEnd, 0]);
    for (const b of f.breaks)
      if (b.at > f.txEnd && b.at < until) tail.push([b.at, tailAt(f, prop, b.at)]);
    tail.push([until, clamp(tailAt(f, prop, until))]);
  } else tail.push([until, 0]);

  const head: Point[] = [[f.txStart, 0]];
  if (until <= f.txEnd) {
    head.push([until, clamp((until - f.txStart) / prop)]);
  } else {
    head.push([f.txEnd, clamp(len)]);
    // la testa arriva quando la coda è a 1 − len: da lì resta sulla stazione di arrivo
    const headIn = len >= 1 ? f.txEnd : timeAtTail(f, prop, 1 - len);
    const bends = f.breaks.map((b) => b.at).filter((at) => at > f.txEnd && at < until);
    if (headIn > f.txEnd && headIn < until) bends.push(headIn);
    bends.sort((x, y) => x - y);
    for (const at of bends) head.push([at, clamp(tailAt(f, prop, at) + len)]);
    head.push([until, clamp(tailAt(f, prop, until) + len)]);
  }
  return { head, tail, until, ...(f.end && f.end.t <= now && { end: f.end.reason }) };
}

/**
 * Colloca etichette lungo una colonna: ognuna vorrebbe stare a `y`, ma deve distare almeno
 * `gap` dalla precedente. Se dovrebbe scendere più di `maxShift` viene omessa (resta nel
 * suggerimento della forma). In ingresso devono essere ordinate per y.
 */
export function layoutLabels<T extends { y: number }>(
  items: T[],
  gap: number,
  maxShift: number,
): (T & { at: number })[] {
  const out: (T & { at: number })[] = [];
  let last = -Infinity;
  for (const it of items) {
    const at = Math.max(it.y, last + gap);
    if (at - it.y > maxShift) continue;
    out.push({ ...it, at });
    last = at;
  }
  return out;
}
