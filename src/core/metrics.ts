import type { ChannelConfig } from '../channel/channel';
import type { SimEvent } from './simulation';
import type { Time } from './types';

/** Parametro a = ritardo di propagazione / tempo di trasmissione (L/R). */
export function propagationRatio(channel: ChannelConfig): number {
  return channel.transmissionTime > 0 ? channel.propagationDelay / channel.transmissionTime : NaN;
}

/**
 * Utilizzo teorico con la formula del libro: U = min(1, N / (1 + 2a)).
 * Trascura il tempo di trasmissione dell'ACK, che il simulatore invece conta:
 * per questo l'utilizzo misurato risulta un po' più basso.
 */
export function theoreticalUtilization(window: number, a: number): number {
  return Number.isFinite(a) ? Math.min(1, window / (1 + 2 * a)) : NaN;
}

export interface Metrics {
  /** Tempo virtuale trascorso (ms). */
  elapsed: Time;
  /** Tempo in cui il sender ha trasmesso frame dati, ritrasmissioni comprese (ms). */
  busy: Time;
  /** Frazione del tempo in cui il sender trasmette: busy / elapsed (NaN se elapsed = 0). */
  utilization: number;
  /** Frazione del tempo spesa per frame consegnati correttamente (NaN se elapsed = 0 o L/R = 0). */
  efficiency: number;
  /** Ritrasmissioni / frame dati inviati (NaN se nessun frame inviato). */
  retransmissionRatio: number;
}

/**
 * Misura l'uso del canale a partire dagli eventi della simulazione, in modo incrementale:
 * `push` per ogni evento (in ordine), `read` in qualsiasi istante.
 */
export class MetricsMeter {
  /** Tempo di trasmissione dei frame dati la cui trasmissione è già terminata o in corso. */
  private busyTotal = 0;
  /** Trasmissioni dati non ancora terminate a un certo istante: servono per tagliarle a `now`. */
  private open: { start: Time; end: Time }[] = [];
  private sent = 0;
  private retx = 0;
  private correct = 0;

  constructor(private readonly transmissionTime: Time) {}

  push(e: SimEvent): void {
    if (
      e.type === 'frame-sent' &&
      e.flight.from === 'sender' &&
      e.flight.frame.kind === 'data' &&
      !e.flight.copy
    ) {
      const { txStart, txEnd } = e.flight;
      this.busyTotal += txEnd - txStart;
      if (txEnd > e.t) this.open.push({ start: txStart, end: txEnd });
      this.sent++;
      if (e.flight.frame.retransmission) this.retx++;
    } else if (e.type === 'delivered' && e.correct) {
      this.correct++;
    }
  }

  read(now: Time): Metrics {
    this.open = this.open.filter((o) => o.end > now);
    // la parte delle trasmissioni non ancora avvenuta a `now` non conta
    const future = this.open.reduce((s, o) => s + (o.end - Math.max(now, o.start)), 0);
    const busy = this.busyTotal - future;
    const ratio = (x: number, y: number) => (y > 0 ? x / y : NaN);
    return {
      elapsed: now,
      busy,
      utilization: ratio(busy, now),
      efficiency:
        this.transmissionTime > 0 ? ratio(this.correct * this.transmissionTime, now) : NaN,
      retransmissionRatio: ratio(this.retx, this.sent),
    };
  }
}
