import { describe, expect, it } from 'vitest';
import { isWrapRisk, maxRoundTrip, MetricsMeter, type SimConfig } from '../../src/core';
import { delivered, dropAck, dropData, events, makeSim, range } from '../helpers';

describe('statistiche del canale avanzato', () => {
  it('ACK perso: la ritrasmissione è inutile e il receiver riceve un duplicato', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.addFault(dropAck(0));
    sim.offer(2);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.retransmissions).toBe(1);
    expect(s.retransmittedArrived).toBe(1);
    expect(s.multipleArrivals).toBe(1);
  });

  it('originale in ritardo che arriva dopo la ritrasmissione: inutile a posteriori', () => {
    // l'originale viene rallentato due volte: arriva dopo le ritrasmissioni, ma è partito prima
    const sim = makeSim({ protocol: 'saw', timeout: 1500 });
    sim.setScript([
      { op: 'slower', kind: 'data', column: 0, attempt: 1, progress: 0.1 },
      { op: 'slower', kind: 'data', column: 0, attempt: 1, progress: 0.1 },
    ]);
    sim.offer(1);
    sim.runUntilIdle();
    const arrivals = events(sim, 'frame-arrived').filter((e) => e.flight.frame.kind === 'data');
    expect(arrivals[0]!.flight.attempt).toBeGreaterThan(1);
    const s = sim.snapshot().stats;
    expect(s.retransmissions).toBeGreaterThan(0);
    expect(s.retransmittedArrived).toBe(s.retransmissions);
  });

  it('frame perso: la ritrasmissione serve e nessun duplicato', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.addFault(dropData(0));
    sim.offer(2);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.retransmissions).toBe(1);
    expect(s.retransmittedArrived).toBe(0);
    expect(s.multipleArrivals).toBe(0);
  });

  it('Go-Back-N: ritrasmettere i frame già arrivati (e scartati) conta come già arrivato', () => {
    // conteggio sulle colonne, indipendente dal protocollo: i frame 2 e 3 erano arrivati
    const sim = makeSim({ protocol: 'gbn', seqBits: 3, window: 4 });
    sim.addFault(dropData(1));
    sim.offer(4);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.retransmissions).toBe(3);
    expect(s.retransmittedArrived).toBe(2);
    expect(s.multipleArrivals).toBe(2);
  });

  it('Stop-and-Wait con jitter: timeout prematuro e ritrasmissione inutile', () => {
    // RTT tra 1000 e 3000 ms, timeout 2100: alcuni ACK arrivano dopo il timeout
    const sim = makeSim({
      protocol: 'saw',
      seed: 3,
      timeout: 2100,
      channel: { jitter: 0.5 } as never,
    });
    sim.offer(20);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.lost).toBe(0);
    expect(s.timeouts).toBeGreaterThan(0);
    expect(s.retransmittedArrived).toBe(s.retransmissions);
    expect(delivered(sim)).toEqual(range(20));
  });

  it('le copie non contano come invii, perdite o tempo di trasmissione', () => {
    const cfg = { duplicate: 1, transmissionTime: 200, lossData: 0, lossAck: 0 } as never;
    const sim = makeSim({ protocol: 'saw', timeout: 10_000, channel: cfg });
    const meter = new MetricsMeter(200);
    sim.bus.subscribe((e) => meter.push(e));
    sim.offer(3);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.framesSent).toBe(3);
    // il receiver risponde anche alle copie: 6 ACK, a loro volta duplicati
    expect(s.acksSent).toBe(6);
    expect(s.copies).toBe(3 + 6);
    expect(s.multipleArrivals).toBe(3);
    expect(s.retransmittedArrived).toBe(0);
    expect(meter.read(sim.now).busy).toBe(600);
    expect(delivered(sim)).toEqual(range(3));
  });

  it('un’azione registrata sulla copia non tocca l’originale', () => {
    const sim = makeSim({ protocol: 'saw', channel: { duplicate: 1 } as never });
    sim.setScript([{ op: 'drop', kind: 'data', column: 0, attempt: 1, progress: 0.3, copy: true }]);
    sim.offer(1);
    sim.runUntilIdle();
    const dropped = events(sim, 'frame-dropped');
    expect(dropped).toHaveLength(1);
    expect(dropped[0]!.flight.copy).toBe(true);
    expect(sim.snapshot().stats.multipleArrivals).toBe(0);
  });
});

describe('avvisi del canale avanzato', () => {
  const cfg = (patch: Partial<SimConfig>, channel: Partial<SimConfig['channel']>): SimConfig =>
    ({
      protocol: 'sr',
      seqBits: 3,
      window: 4,
      timeout: 5000,
      seed: 1,
      ratePerMinute: 60,
      ...patch,
      channel: {
        propagationDelay: 2000,
        transmissionTime: 500,
        ackTransmissionTime: 0,
        lossData: 0,
        lossAck: 0,
        ...channel,
      },
    }) as SimConfig;

  it('RTT massimo: jitter e riordino in entrambe le direzioni', () => {
    // dal momento in cui parte il timer: il tempo di trasmissione del frame dati non conta
    expect(maxRoundTrip(cfg({}, {}))).toBe(4000);
    expect(maxRoundTrip(cfg({}, { jitter: 0.5 }))).toBe(6000);
    expect(maxRoundTrip(cfg({}, { reorder: 0.1 }))).toBe(4000 + 2 * 4 * 500);
    // la copia non ritarda l'originale
    expect(maxRoundTrip(cfg({}, { duplicate: 0.5 }))).toBe(4000);
  });

  it('con il solo jitter l’ordine resta: i numeri di sequenza non fanno il giro', () => {
    expect(isWrapRisk(cfg({ protocol: 'saw' }, { jitter: 0.5 }))).toBe(false);
    expect(isWrapRisk(cfg({}, {}))).toBe(false);
  });

  it('riordino o copie: pericolo con la finestra massima, non con una piccola e k grande', () => {
    expect(isWrapRisk(cfg({}, { reorder: 0.1 }))).toBe(true);
    expect(isWrapRisk(cfg({ protocol: 'saw' }, { duplicate: 0.1 }))).toBe(true);
    expect(isWrapRisk(cfg({ seqBits: 5, window: 2 }, { reorder: 0.1 }))).toBe(false);
    expect(isWrapRisk(cfg({ protocol: 'gbn', seqBits: 4, window: 2 }, { reorder: 0.1 }))).toBe(
      false,
    );
  });

  it('il pericolo è reale: SR con N = 2^(k−1) e riordino consegna un frame vecchio', () => {
    // nessuna perdita: solo riordino e timeout prematuri. Con k = 4 lo stesso caso è corretto.
    const run = (seqBits: number) => {
      const sim = makeSim({
        protocol: 'sr',
        seqBits,
        window: 4,
        seed: 6,
        timeout: 3000,
        channel: { propagationDelay: 1000, transmissionTime: 500, reorder: 0.3 } as never,
      });
      sim.offer(12);
      sim.runUntilIdle();
      return { sim, risk: isWrapRisk(sim.config) };
    };
    const k3 = run(3);
    expect(k3.risk).toBe(true);
    expect(k3.sim.snapshot().stats.lost).toBe(0);
    expect(events(k3.sim, 'delivered').some((e) => !e.correct)).toBe(true);
    const k4 = run(4);
    expect(k4.risk).toBe(false);
    expect(delivered(k4.sim)).toEqual(range(12));
  });
});
