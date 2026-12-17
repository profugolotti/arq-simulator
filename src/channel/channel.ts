import type { EventHandle, Scheduler } from '../core/scheduler';
import type { Rng } from '../core/rng';
import type { Frame, Side, Time } from '../core/types';

export interface ChannelConfig {
  /** Ritardo di propagazione da una stazione all'altra (ms). */
  propagationDelay: Time;
  /** Tempo di trasmissione di un frame, L/R (ms). 0 = frame "puntiformi". */
  transmissionTime: Time;
  /** Tempo di trasmissione di un ACK (ms); se assente vale come `transmissionTime`. */
  ackTransmissionTime?: Time;
  /** Probabilità di perdita di un frame dati [0, 1]. */
  lossData: number;
  /** Probabilità di perdita di un ACK [0, 1]. */
  lossAck: number;
  /**
   * Jitter [0, JITTER_MAX]: il viaggio dura T_prop·(1 ± jitter), a caso, ma un frame non arriva
   * mai prima di quello partito subito prima nella stessa direzione (l'ordine resta).
   */
  jitter?: number;
  /** Probabilità che un frame (dati o ACK) subisca un ritardo extra e venga superato [0, 1]. */
  reorder?: number;
  /** Probabilità che il canale consegni anche una copia del frame (dati o ACK) [0, 1]. */
  duplicate?: number;
  /**
   * Collo di bottiglia: quanti frame dati del sender possono attendere in coda di trasmissione
   * (oltre a quello che sta trasmettendo). Un frame che troverebbe la coda piena viene scartato
   * (tail drop). undefined = coda illimitata.
   */
  bottleneckBuffer?: number;
}

/** Jitter massimo (frazione del ritardo di propagazione). */
export const JITTER_MAX = 0.5;
/** Probabilità massima di riordino e di duplicazione (limite dei controlli e dei link). */
export const ADVANCED_MAX = 0.5;
/** Ritardo extra di un frame riordinato, in tempi di trasmissione di un frame dati. */
export const REORDER_EXTRA = { min: 2, max: 4 } as const;
/** Ritardo della copia rispetto all'originale, in ritardi di propagazione. */
export const COPY_DELAY = { min: 0.2, max: 1 } as const;

/**
 * Unità del ritardo extra di riordino: il tempo di trasmissione di un frame dati, anche per gli
 * ACK (che partono al ritmo dei frame dati). Con frame "puntiformi" (L/R = 0) vale T_prop/4.
 */
export function reorderUnit(c: ChannelConfig): Time {
  return c.transmissionTime > 0 ? c.transmissionTime : c.propagationDelay / 4;
}

/** true se almeno uno dei fenomeni del canale avanzato è attivo. */
export function isAdvancedChannel(c: ChannelConfig): boolean {
  return (c.jitter ?? 0) > 0 || (c.reorder ?? 0) > 0 || (c.duplicate ?? 0) > 0;
}

/** Ritardo massimo che un frame può accumulare oltre T_prop (jitter, riordino o copia). */
export function maxExtraDelay(c: ChannelConfig): Time {
  return (
    (c.jitter ?? 0) * c.propagationDelay +
    Math.max(
      (c.reorder ?? 0) > 0 ? REORDER_EXTRA.max * reorderUnit(c) : 0,
      (c.duplicate ?? 0) > 0 ? COPY_DELAY.max * c.propagationDelay : 0,
    )
  );
}

export type FlightStatus = 'flying' | 'arrived' | 'lost' | 'dropped';

/** Un frame in viaggio sul canale. */
export interface Flight {
  readonly id: number;
  readonly frame: Frame;
  readonly from: Side;
  /** Indice assoluto di riferimento, solo per il disegno. */
  readonly column: number;
  /**
   * Quante volte questa stazione ha trasmesso un frame di questo tipo per questa colonna,
   * contando anche questo (1 = prima trasmissione). Con tipo e colonna identifica il frame
   * indipendentemente dal protocollo: serve a perdite casuali e scenari ripetibili.
   */
  readonly attempt: number;
  /** true per la copia creata dal canale (duplicazione): stessa identità dell'originale. */
  readonly copy?: boolean;
  /** true se il frame è stato scartato perché la coda del collo di bottiglia era piena. */
  readonly overflow?: boolean;
  /** true se il canale ha ritardato il frame (riordino). */
  readonly reordered?: boolean;
  /** Istante in cui il primo bit entra nel canale. */
  readonly txStart: Time;
  /** Istante in cui l'ultimo bit entra nel canale. */
  readonly txEnd: Time;
  /** Istante in cui l'ultimo bit arriva (se non perso). */
  arriveAt: Time;
  /** Se il canale lo perde: istante in cui sparisce. */
  lossAt?: Time;
  status: FlightStatus;
}

/** Regola di guasto programmato: decide la sorte di un frame al momento dell'invio. */
export interface FaultRule {
  match: (flight: Flight) => boolean;
  action: 'drop';
  /** Se true la regola si applica una sola volta. */
  once: boolean;
}

export interface ChannelHooks {
  onSent(flight: Flight): void;
  onArrive(flight: Flight): void;
  onLost(flight: Flight): void;
  onDropped(flight: Flight): void;
  onRetimed(flight: Flight): void;
}

/**
 * Canale punto-punto bidirezionale. Ogni direzione è un collegamento FIFO:
 * un frame può iniziare la trasmissione solo quando il precedente è uscito dalla stazione.
 */
export class Channel {
  private nextId = 1;
  private live = new Map<number, { flight: Flight; handle: EventHandle }>();
  private busyUntil: Record<Side, Time> = { sender: 0, receiver: 0 };
  private rules: FaultRule[] = [];
  private attempts = new Map<string, number>();
  /** Arrivo dell'ultimo frame "normale" per direzione: con il jitter nessuno arriva prima. */
  private floor: Record<Side, Time> = { sender: 0, receiver: 0 };

  constructor(
    private readonly scheduler: Scheduler,
    private readonly rng: Rng,
    public config: ChannelConfig,
    private readonly hooks: ChannelHooks,
  ) {}

  transmit(from: Side, frame: Frame, column: number): Flight {
    const now = this.scheduler.now;
    const { propagationDelay } = this.config;
    if (this.queueFull(from, frame)) return this.discard(from, frame, column);
    // SYN, FIN e RST di TCP (F9) sono solo intestazione: lunghi come un ACK
    const transmissionTime =
      frame.kind === 'ack' || frame.syn || frame.fin || frame.rst
        ? (this.config.ackTransmissionTime ?? this.config.transmissionTime)
        : this.config.transmissionTime;
    const txStart = Math.max(now, this.busyUntil[from]);
    const txEnd = txStart + transmissionTime;
    this.busyUntil[from] = txEnd;
    const attempt = this.nextAttempt(from, frame, column);
    const c = this.config;
    // identità del frame: la sua sorte dipende solo dal seme e da questa, non dall'ordine degli
    // invii, così con lo stesso seme Go-Back-N e Selective Repeat subiscono gli stessi guasti
    const identity = [from === 'sender' ? 0 : 1, frame.kind === 'data' ? 0 : 1, column, attempt];

    let travel = propagationDelay;
    const jitter = Math.min(JITTER_MAX, c.jitter ?? 0);
    if (jitter > 0) travel *= 1 + this.rng.fork([...identity, 1]).range(-jitter, jitter);
    // il jitter non cambia l'ordine: al più il frame arriva insieme al precedente. Si calcola
    // l'istante, non il viaggio: (floor − txEnd) + txEnd può valere un soffio meno di floor e il
    // frame verrebbe elaborato prima del precedente; a pari istante decide l'ordine di invio
    const base = Math.max(this.floor[from], txEnd + travel);
    this.floor[from] = base;
    travel = base - txEnd;

    let reordered = false;
    let arriveAt = base;
    if ((c.reorder ?? 0) > 0) {
      const r = this.rng.fork([...identity, 2]);
      if (r.chance(c.reorder ?? 0)) {
        const extra = reorderUnit(c) * r.range(REORDER_EXTRA.min, REORDER_EXTRA.max);
        travel += extra;
        arriveAt += extra;
        reordered = true;
      }
    }

    const flight: Flight = {
      id: this.nextId++,
      frame,
      from,
      column,
      attempt,
      ...(reordered ? { reordered } : {}),
      txStart,
      txEnd,
      arriveAt,
      status: 'flying',
    };
    // le regole programmate valgono per l'originale, non per la copia
    this.launch(flight, travel, this.applyRules(flight), this.rng.fork(identity));

    if ((c.duplicate ?? 0) > 0) {
      const d = this.rng.fork([...identity, 3]);
      if (d.chance(c.duplicate ?? 0)) {
        const copy: Flight = {
          id: this.nextId++,
          frame: { ...frame },
          from,
          column,
          attempt,
          copy: true,
          txStart,
          txEnd,
          arriveAt: base + propagationDelay * d.range(COPY_DELAY.min, COPY_DELAY.max),
          status: 'flying',
        };
        this.launch(copy, copy.arriveAt - txEnd, false, this.rng.fork([...identity, 4]));
      }
    }
    return flight;
  }

  /** Numero della trasmissione (1 = prima) di questo tipo di frame per questa colonna. */
  private nextAttempt(from: Side, frame: Frame, column: number): number {
    const key = `${from}|${frame.kind}|${column}`;
    const attempt = (this.attempts.get(key) ?? 0) + 1;
    this.attempts.set(key, attempt);
    return attempt;
  }

  /** Frame dati del sender in coda, cioè che non hanno ancora iniziato la trasmissione. */
  queued(from: Side): number {
    const now = this.scheduler.now;
    let n = 0;
    for (const { flight } of this.live.values()) {
      if (flight.from === from && !flight.copy && flight.txStart > now) n++;
    }
    return n;
  }

  /** true se il frame dati del sender dovrebbe attendere e la coda del collo di bottiglia è piena. */
  private queueFull(from: Side, frame: Frame): boolean {
    const k = this.config.bottleneckBuffer;
    if (k === undefined || from !== 'sender' || frame.kind !== 'data') return false;
    // con la linea libera il frame trasmette subito e non entra in coda
    return this.busyUntil[from] > this.scheduler.now && this.queued(from) >= k;
  }

  /**
   * Tail drop: il frame non entra nel canale. Non occupa la linea, non usa il generatore casuale
   * (la sorte degli altri frame non cambia) e non consuma i guasti programmati. Sparisce subito,
   * ma in un evento a parte: il protocollo non viene richiamato mentre sta ancora inviando.
   */
  private discard(from: Side, frame: Frame, column: number): Flight {
    const now = this.scheduler.now;
    const flight: Flight = {
      id: this.nextId++,
      frame,
      from,
      column,
      attempt: this.nextAttempt(from, frame, column),
      overflow: true,
      txStart: now,
      txEnd: now,
      arriveAt: now,
      lossAt: now,
      status: 'flying',
    };
    const handle = this.scheduler.schedule(now, () => this.finish(flight, 'lost'));
    this.live.set(flight.id, { flight, handle });
    this.hooks.onSent(flight);
    return flight;
  }

  /** Mette in viaggio un volo: `fate` decide (perdite casuali) se e dove sparisce. */
  private launch(flight: Flight, travel: Time, forced: boolean, fate: Rng): void {
    const p = flight.frame.kind === 'data' ? this.config.lossData : this.config.lossAck;
    let handle: EventHandle;
    if (forced || fate.chance(p)) {
      // il frame sparisce a metà strada circa, dopo essere uscito tutto: visibile, ma non arriva
      flight.lossAt = flight.txEnd + travel * fate.range(0.35, 0.65);
      handle = this.scheduler.schedule(flight.lossAt, () => this.finish(flight, 'lost'));
    } else {
      handle = this.scheduler.schedule(flight.arriveAt, () => this.finish(flight, 'arrived'));
    }
    this.live.set(flight.id, { flight, handle });
    this.hooks.onSent(flight);
  }

  /** L'utente elimina un frame in volo. */
  drop(id: number): boolean {
    const entry = this.live.get(id);
    if (!entry) return false;
    this.scheduler.cancel(entry.handle);
    this.finish(entry.flight, 'dropped');
    return true;
  }

  /**
   * Cambia la velocità di un frame in volo: il tempo restante viene diviso per `factor`
   * (factor > 1 accelera, factor < 1 rallenta). Può causare riordino: è voluto.
   */
  retime(id: number, factor: number): boolean {
    const entry = this.live.get(id);
    if (!entry || factor <= 0) return false;
    const { flight } = entry;
    // si accelera solo il viaggio: la trasmissione (L/R) non si può abbreviare, quindi un frame
    // non arriva mai prima che il suo ultimo bit sia uscito dalla stazione
    const from = Math.max(this.scheduler.now, flight.txEnd);
    const scale = (t: Time): Time => (t <= from ? t : from + (t - from) / factor);
    flight.arriveAt = scale(flight.arriveAt);
    this.scheduler.cancel(entry.handle);
    if (flight.lossAt !== undefined) {
      flight.lossAt = scale(flight.lossAt);
      entry.handle = this.scheduler.schedule(flight.lossAt, () => this.finish(flight, 'lost'));
    } else {
      entry.handle = this.scheduler.schedule(flight.arriveAt, () => this.finish(flight, 'arrived'));
    }
    this.hooks.onRetimed(flight);
    return true;
  }

  addRule(rule: FaultRule): void {
    this.rules.push(rule);
  }

  /** Fine della trasmissione dell'ultimo frame inviato da `from` per la colonna `column`. */
  lastTxEnd(from: Side, column: number): Time | undefined {
    let end: Time | undefined;
    for (const { flight } of this.live.values()) {
      if (flight.from === from && flight.column === column) end = Math.max(end ?? 0, flight.txEnd);
    }
    return end;
  }

  /** Frame attualmente sul canale. */
  flights(): Flight[] {
    return [...this.live.values()].map((e) => e.flight);
  }

  get inFlight(): number {
    return this.live.size;
  }

  private applyRules(flight: Flight): boolean {
    const i = this.rules.findIndex((r) => r.match(flight));
    if (i < 0) return false;
    if (this.rules[i]!.once) this.rules.splice(i, 1);
    return true;
  }

  private finish(flight: Flight, status: Exclude<FlightStatus, 'flying'>): void {
    if (!this.live.delete(flight.id)) return;
    flight.status = status;
    if (status === 'arrived') this.hooks.onArrive(flight);
    else if (status === 'lost') this.hooks.onLost(flight);
    else this.hooks.onDropped(flight);
  }
}
