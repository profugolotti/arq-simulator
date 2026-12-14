import { describe, expect, it } from 'vitest';
import { isWindowUnsafe, normalizeConfig, defaultConfig } from '../../src/core';
import { delivered, events, makeSim, range } from '../helpers';

describe('Simulation', () => {
  it('stesso seme, stessa simulazione (anche con perdite casuali)', () => {
    const run = () => {
      const sim = makeSim({
        protocol: 'gbn',
        seed: 99,
        channel: { lossData: 0.3, lossAck: 0.3 } as never,
      });
      sim.offer(10);
      sim.runUntilIdle();
      return sim.log.map((e) => `${e.type}@${e.t}`);
    };
    expect(run()).toEqual(run());
  });

  it('il timer parte quando l’ultimo bit del frame è uscito, non quando entra in coda', () => {
    const sim = makeSim({
      protocol: 'sr',
      window: 4,
      timeout: 3000,
      channel: { transmissionTime: 300 } as never,
    });
    sim.offer(4);
    const started = sim.log.filter((e) => e.type === 'timer-started').map((e) => e.timer);
    // il quarto frame esce dopo 4 × 300 ms
    expect(started.map((t) => [t.column, t.start, t.deadline])).toEqual([
      [0, 300, 3300],
      [1, 600, 3600],
      [2, 900, 3900],
      [3, 1200, 4200],
    ]);
  });

  it('ACK con tempo di trasmissione proprio (0 = istantaneo)', () => {
    const sim = makeSim({
      protocol: 'saw',
      channel: { transmissionTime: 300, ackTransmissionTime: 0 } as never,
    });
    sim.offer(1);
    sim.runUntilIdle();
    const acks = sim.log.filter((e) => e.type === 'frame-sent' && e.flight.frame.kind === 'ack');
    expect(acks.map((e) => e.type === 'frame-sent' && e.flight.txEnd - e.flight.txStart)).toEqual([
      0,
    ]);
    // andata: 300 + 1000; ritorno: 0 + 1000
    expect(sim.now).toBe(2300);
  });

  it('la generazione automatica produce messaggi al ritmo richiesto', () => {
    const sim = makeSim({ protocol: 'gbn', window: 7, ratePerMinute: 60, totalMessages: 5 });
    sim.setAutoEmission(true);
    sim.advanceTo(4500);
    expect(sim.snapshot().sender.nextSeq).toBe(5);
    expect(sim.autoEmission).toBe(false);
    sim.runUntilIdle();
    expect(delivered(sim)).toEqual(range(5));
  });

  it('cambiare il ritmo non provoca un invio immediato e mantiene la fase', () => {
    const sim = makeSim({ protocol: 'gbn', window: 7, ratePerMinute: 60 });
    sim.setAutoEmission(true);
    sim.advanceTo(500); // primo messaggio a t = 0
    expect(sim.snapshot().sender.nextSeq).toBe(1);
    sim.setRate(30); // intervallo 2 s: prossimo invio a t = 2000
    sim.setRate(30);
    sim.advanceTo(1999);
    expect(sim.snapshot().sender.nextSeq).toBe(1);
    sim.advanceTo(2000);
    expect(sim.snapshot().sender.nextSeq).toBe(2);
  });

  it('sorgente satura: con Avvia la finestra si riempie subito, frame in successione (L/R)', () => {
    const sim = makeSim({
      protocol: 'gbn',
      window: 4,
      ratePerMinute: Infinity,
      channel: { transmissionTime: 300 } as never,
    });
    sim.setAutoEmission(true);
    const starts = sim.snapshot().flights.map((f) => [f.txStart, f.txEnd]);
    // ogni frame inizia esattamente quando il precedente è uscito
    expect(starts).toEqual([
      [0, 300],
      [300, 600],
      [600, 900],
      [900, 1200],
    ]);
  });

  it('sorgente satura con limite di messaggi: si ferma al totale', () => {
    const sim = makeSim({ protocol: 'sr', window: 4, ratePerMinute: Infinity, totalMessages: 6 });
    sim.setAutoEmission(true);
    sim.runUntilIdle();
    expect(delivered(sim)).toEqual(range(6));
    expect(sim.autoEmission).toBe(false);
  });

  it('l’utente può eliminare un frame in volo', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.offer(1);
    const [f] = sim.snapshot().flights;
    sim.advanceTo(500);
    expect(sim.dropFlight(f!.id)).toBe(true);
    sim.runUntilIdle();
    expect(sim.snapshot().stats.dropped).toBe(1);
    expect(delivered(sim)).toEqual([0]);
  });

  it('l’utente può accelerare un frame in volo', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.offer(1);
    const [f] = sim.snapshot().flights;
    sim.retimeFlight(f!.id, 4);
    sim.advanceTo(250);
    expect(delivered(sim)).toEqual([0]);
  });

  it('il registro eventi è immutabile: retime e drop non alterano le voci già emesse', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.offer(1);
    const sent = sim.log.find((e) => e.type === 'frame-sent');
    if (sent?.type !== 'frame-sent') throw new Error('frame-sent mancante');
    const { id, arriveAt } = sent.flight;
    sim.advanceTo(200);
    sim.retimeFlight(id, 2);
    sim.dropFlight(id);
    expect(sent.flight.status).toBe('flying');
    expect(sent.flight.arriveAt).toBe(arriveAt);
  });

  it('normalizeConfig limita la finestra a 2^k', () => {
    expect(normalizeConfig({ ...defaultConfig, seqBits: 2, window: 9 }).window).toBe(4);
  });

  it('isWindowUnsafe segnala le finestre oltre il limite corretto', () => {
    expect(isWindowUnsafe({ ...defaultConfig, protocol: 'gbn', seqBits: 2, window: 3 })).toBe(
      false,
    );
    expect(isWindowUnsafe({ ...defaultConfig, protocol: 'gbn', seqBits: 2, window: 4 })).toBe(true);
    expect(isWindowUnsafe({ ...defaultConfig, protocol: 'sr', seqBits: 3, window: 4 })).toBe(false);
    expect(isWindowUnsafe({ ...defaultConfig, protocol: 'sr', seqBits: 3, window: 5 })).toBe(true);
  });
});

describe('perdite casuali legate all’identità del frame', () => {
  it('con lo stesso seme Go-Back-N e Selective Repeat perdono gli stessi frame dati', () => {
    const lostFirst = (protocol: 'gbn' | 'sr') => {
      const sim = makeSim({
        protocol,
        seqBits: 3,
        window: 4,
        seed: 11,
        channel: { propagationDelay: 1000, transmissionTime: 0, lossData: 0.25, lossAck: 0 },
      });
      sim.offer(30);
      sim.runUntilIdle();
      return events(sim, 'frame-lost')
        .filter((e) => e.flight.frame.kind === 'data' && e.flight.attempt === 1)
        .map((e) => e.flight.column)
        .sort((x, y) => x - y);
    };
    const gbn = lostFirst('gbn');
    expect(gbn.length).toBeGreaterThan(3);
    expect(lostFirst('sr')).toEqual(gbn);
  });

  it('collo di bottiglia: gli scartati dalla coda si contano a parte e il protocollo recupera', () => {
    const sim = makeSim({
      protocol: 'gbn',
      window: 6,
      timeout: 3000,
      channel: { transmissionTime: 100, bottleneckBuffer: 2 } as never,
    });
    sim.offer(6);
    // 1 in trasmissione + 2 in coda: i frame 3, 4, 5 sono scartati subito
    sim.advanceTo(0);
    const discarded = events(sim, 'frame-lost').filter((e) => e.flight.overflow);
    expect(discarded.map((e) => [e.flight.column, e.t])).toEqual([
      [3, 0],
      [4, 0],
      [5, 0],
    ]);
    sim.runUntilIdle();
    const s = sim.snapshot().stats;
    expect(s.overflow).toBe(3);
    expect(s.lost).toBe(0);
    expect(delivered(sim)).toEqual(range(6));
  });
});
