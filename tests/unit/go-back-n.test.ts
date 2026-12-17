import { describe, expect, it } from 'vitest';
import { maxRoundTrip, type SimConfig } from '../../src/core';
import {
  events,
  dataSent,
  delivered,
  dropAck,
  dropData,
  makeSim,
  range,
  retransmitted,
} from '../helpers';

describe('Go-Back-N', () => {
  it('senza perdite: pipelining fino a N frame, nessuna ritrasmissione', () => {
    const sim = makeSim({ protocol: 'gbn', seqBits: 3, window: 4 });
    sim.offer(8);
    expect(sim.snapshot().flights).toHaveLength(4);
    sim.runUntilIdle();
    expect(dataSent(sim)).toEqual(range(8));
    expect(delivered(sim)).toEqual(range(8));
    expect(sim.snapshot().timers).toEqual([]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
  });

  it('frame 2 perso con N=4: allo scadere del timer si ritrasmettono 2,3,4,5', () => {
    const sim = makeSim({ protocol: 'gbn', seqBits: 3, window: 4 });
    sim.addFault(dropData(2));
    sim.offer(6);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([2, 3, 4, 5]);
    expect(delivered(sim)).toEqual(range(6));
    expect(events(sim, 'trace').filter((e) => e.code === 'receiver.outOfOrder')).toHaveLength(3);
  });

  it('dopo un timeout il timer riparte quando il frame base ritrasmesso è uscito', () => {
    // L/R lungo (a = 1): i 4 frame ritrasmessi escono uno dopo l'altro
    const sim = makeSim({
      protocol: 'gbn',
      seqBits: 3,
      window: 4,
      timeout: 4000,
      channel: { transmissionTime: 1000, ackTransmissionTime: 0 } as never,
    });
    sim.addFault(dropData(0));
    sim.offer(4);
    sim.runUntilIdle();
    expect(sim.snapshot().stats.timeouts).toBe(1);
    const timeout = events(sim, 'timeout')[0]!;
    const restart = events(sim, 'timer-started').find((e) => e.t === timeout.t)!;
    const resent = events(sim, 'frame-sent').find(
      (e) => e.flight.column === 0 && e.flight.frame.retransmission,
    )!;
    expect(restart.timer.start).toBe(resent.flight.txEnd);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('primo ACK perso: la finestra resta ferma finché l’ACK cumulativo successivo non la fa avanzare di 2', () => {
    const sim = makeSim({
      protocol: 'gbn',
      seqBits: 3,
      window: 4,
      channel: { transmissionTime: 200 } as never,
    });
    sim.addFault(dropAck(0));
    sim.offer(4);
    sim.advanceTo(2599);
    expect(sim.snapshot().sender.base).toBe(0);
    sim.advanceTo(2600);
    expect(sim.snapshot().sender.base).toBe(2);
    const cum = events(sim, 'trace').find((e) => e.code === 'sender.ackCumulative');
    expect(cum?.params).toMatchObject({ seq: 1, from: 0, abs: 1 });
  });

  it('ACK perso: l’ACK cumulativo successivo lo compensa, nessuna ritrasmissione', () => {
    const sim = makeSim({ protocol: 'gbn', seqBits: 3, window: 4 });
    sim.addFault(dropAck(1));
    sim.offer(4);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([]);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('i numeri di sequenza ricominciano da 0 dopo 2^k − 1', () => {
    const sim = makeSim({ protocol: 'gbn', seqBits: 2, window: 3 });
    sim.offer(6);
    sim.runUntilIdle();
    const seqs = events(sim, 'frame-sent')
      .filter((e) => e.flight.frame.kind === 'data')
      .map((e) => e.flight.frame.seq);
    expect(seqs).toEqual([0, 1, 2, 3, 0, 1]);
    expect(delivered(sim)).toEqual(range(6));
  });

  describe('limite della finestra N ≤ 2^k − 1', () => {
    const scenario = (window: number) => {
      const sim = makeSim({ protocol: 'gbn', seqBits: 2, window });
      for (const a of range(window)) sim.addFault(dropAck(a)); // si perdono tutti gli ACK della prima finestra
      sim.offer(window);
      sim.runUntilIdle();
      return sim;
    };

    it('con N = 3 (k = 2) la consegna resta corretta', () => {
      expect(scenario(3).snapshot().stats.deliveryErrors).toBe(0);
    });

    it('con N = 4 = 2^k il receiver scambia le ritrasmissioni per frame nuovi', () => {
      expect(scenario(4).snapshot().stats.deliveryErrors).toBeGreaterThan(0);
    });
  });

  it('frame perso: i frame fuori ordine sono scartati e producono ACK duplicati dell’ultimo in ordine', () => {
    const sim = makeSim({ protocol: 'gbn', seqBits: 3, window: 4 });
    sim.addFault(dropData(1));
    sim.offer(4);
    sim.runUntilIdle();
    const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack');
    // #0 riscontrato normalmente; #2 e #3 fuori ordine → due ACK 0 duplicati
    expect(
      acks.slice(0, 3).map((e) => [e.flight.frame.seq, e.flight.frame.duplicate ?? false]),
    ).toEqual([
      [0, false],
      [0, true],
      [0, true],
    ]);
    const ooo = events(sim, 'trace').find((e) => e.code === 'receiver.outOfOrder');
    expect(ooo?.params).toEqual({ seq: 2, abs: 1, ack: 0 });
    expect(events(sim, 'trace').filter((e) => e.code === 'sender.ackIgnored')).toHaveLength(2);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('jitter: due frame che arrivano nello stesso istante si elaborano in ordine di invio', () => {
    // controesempio della proprietà "jitter senza perdite": il jitter anticiperebbe il frame 1 e il
    // canale lo fa arrivare insieme allo 0; con l'arrotondamento risultava 2·10⁻¹³ ms prima, il
    // receiver lo scartava come fuori ordine e il timer scadeva
    const cfg: Partial<SimConfig> = {
      protocol: 'gbn',
      seed: 33877,
      seqBits: 2,
      window: 2,
      ratePerMinute: Infinity,
      channel: {
        propagationDelay: 1500,
        transmissionTime: 1500 / 10.33,
        ackTransmissionTime: 0,
        lossData: 0,
        lossAck: 0,
        jitter: 0.41,
      },
    };
    const sim = makeSim({ ...cfg, timeout: maxRoundTrip(cfg as SimConfig) + 1 });
    sim.setAutoEmission(true);
    sim.advanceTo(10_000);
    const arrived = events(sim, 'frame-arrived').filter((e) => e.flight.from === 'sender');
    expect(arrived[0]!.t).toBe(arrived[1]!.t);
    expect(arrived.slice(0, 2).map((e) => e.flight.column)).toEqual([0, 1]);
    expect(events(sim, 'trace').filter((e) => e.code === 'receiver.outOfOrder')).toEqual([]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
  });
});
