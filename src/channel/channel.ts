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

  constructor(
    private readonly scheduler: Scheduler,
    private readonly rng: Rng,
    public config: ChannelConfig,
    private readonly hooks: ChannelHooks,
  ) {}

  transmit(from: Side, frame: Frame, column: number): Flight {
    const now = this.scheduler.now;
    const { propagationDelay } = this.config;
    const transmissionTime =
      frame.kind === 'ack'
        ? (this.config.ackTransmissionTime ?? this.config.transmissionTime)
        : this.config.transmissionTime;
    const txStart = Math.max(now, this.busyUntil[from]);
    const txEnd = txStart + transmissionTime;
    this.busyUntil[from] = txEnd;
    const key = `${from}|${frame.kind}|${column}`;
    const attempt = (this.attempts.get(key) ?? 0) + 1;
    this.attempts.set(key, attempt);
    const flight: Flight = {
      id: this.nextId++,
      frame,
      from,
      column,
      attempt,
      txStart,
      txEnd,
      arriveAt: txEnd + propagationDelay,
      status: 'flying',
    };

    const p = frame.kind === 'data' ? this.config.lossData : this.config.lossAck;
    // la sorte di un frame dipende solo dal seme e dalla sua identità (tipo, colonna, n-esima
    // trasmissione), non dall'ordine degli invii: con lo stesso seme Go-Back-N e Selective Repeat
    // perdono gli stessi frame
    const fate = this.rng.fork([
      from === 'sender' ? 0 : 1,
      frame.kind === 'data' ? 0 : 1,
      column,
      attempt,
    ]);
    const lost = this.applyRules(flight) || fate.chance(p);
    let handle: EventHandle;
    if (lost) {
      // il frame sparisce a metà strada circa, dopo essere uscito tutto: visibile, ma non arriva
      flight.lossAt = txEnd + propagationDelay * fate.range(0.35, 0.65);
      handle = this.scheduler.schedule(flight.lossAt, () => this.finish(flight, 'lost'));
    } else {
      handle = this.scheduler.schedule(flight.arriveAt, () => this.finish(flight, 'arrived'));
    }
    this.live.set(flight.id, { flight, handle });
    this.hooks.onSent(flight);
    return flight;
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
