import { Simulation, type SimConfig, type SimEvent } from '../src/core';
import type { Flight } from '../src/channel/channel';

/** Simulazione con canale senza perdite, ritardo 1000 ms, timeout 3000 ms (RTT = 2000). */
export function makeSim(cfg: Partial<SimConfig>): Simulation {
  return new Simulation({
    timeout: 3000,
    ...cfg,
    channel: {
      propagationDelay: 1000,
      transmissionTime: 0,
      lossData: 0,
      lossAck: 0,
      ...cfg.channel,
    },
  });
}

type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

export const events = <T extends SimEvent['type']>(sim: Simulation, type: T): Of<T>[] =>
  sim.log.filter((e): e is Of<T> => e.type === type);

/** Indici assoluti dei frame dati inviati, nell'ordine di invio. */
export const dataSent = (sim: Simulation): number[] =>
  events(sim, 'frame-sent')
    .filter((e) => e.flight.frame.kind === 'data')
    .map((e) => e.flight.column);

export const retransmitted = (sim: Simulation): number[] =>
  events(sim, 'frame-sent')
    .filter((e) => e.flight.frame.retransmission)
    .map((e) => e.flight.column);

export const delivered = (sim: Simulation): number[] =>
  events(sim, 'delivered').map((e) => e.payload);

/** Regola di guasto: perde la prima trasmissione del frame dati di indice `abs`. */
export const dropData = (abs: number) => ({
  match: (f: Flight) => f.frame.kind === 'data' && f.column === abs && !f.frame.retransmission,
  action: 'drop' as const,
  once: true,
});

/** Regola di guasto: perde il primo ACK riferito all'indice `abs`. */
export const dropAck = (abs: number) => ({
  match: (f: Flight) => f.frame.kind === 'ack' && f.column === abs,
  action: 'drop' as const,
  once: true,
});

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** F9: regola che perde una volta (o sempre, con `once` false) i segmenti scelti da `pick`. */
export const dropWhen = (pick: (f: Flight) => boolean, once = true) => ({
  match: pick,
  action: 'drop' as const,
  once,
});

/** F9: segmenti della connessione, per i guasti programmati. */
export const isSyn = (f: Flight) => f.from === 'sender' && !!f.frame.syn;
export const isSynAck = (f: Flight) => f.from === 'receiver' && !!f.frame.syn;
export const isClientFin = (f: Flight) => f.from === 'sender' && !!f.frame.fin;
export const isServerFin = (f: Flight) => f.from === 'receiver' && !!f.frame.fin;
/** L'ACK puro del client che completa l'apertura (riscontra il SYN-ACK: 1). */
export const isOpeningAck = (f: Flight) =>
  f.from === 'sender' && f.frame.kind === 'ack' && f.frame.seq === 1;
/** L'ultimo ACK del client (riscontra il FIN del server: 2). */
export const isLastAck = (f: Flight) =>
  f.from === 'sender' && f.frame.kind === 'ack' && f.frame.seq === 2 && !f.frame.rst;
