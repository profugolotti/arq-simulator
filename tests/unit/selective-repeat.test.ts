import { describe, expect, it } from 'vitest';
import { events, delivered, dropAck, dropData, makeSim, range, retransmitted } from '../helpers';

describe('Selective Repeat', () => {
  it('frame 2 perso: si ritrasmette solo il 2, i successivi restano nel buffer', () => {
    const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4 });
    sim.addFault(dropData(2));
    sim.offer(6);
    sim.advanceTo(1500);
    expect([...sim.snapshot().receiver.buffered]).toEqual([3]);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([2]);
    expect(delivered(sim)).toEqual(range(6));
  });

  it('un timer per ogni frame in volo', () => {
    const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4 });
    sim.offer(4);
    expect(sim.snapshot().timers.map((t) => t.column)).toEqual([0, 1, 2, 3]);
  });

  it('ACK perso: ritrasmissione del solo frame, il receiver ripete l’ACK senza riconsegnare', () => {
    const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4 });
    sim.addFault(dropAck(1));
    sim.offer(4);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([1]);
    expect(delivered(sim)).toEqual(range(4));
    expect(events(sim, 'trace').some((e) => e.code === 'receiver.duplicate')).toBe(true);
  });

  it('la finestra avanza solo quando il frame base è riscontrato', () => {
    const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4 });
    sim.addFault(dropAck(0));
    sim.offer(4);
    sim.advanceTo(2500);
    const s = sim.snapshot().sender;
    expect(s.base).toBe(0);
    expect([...s.acked].sort()).toEqual([1, 2, 3]);
  });

  describe('limite della finestra N ≤ 2^(k−1)', () => {
    const scenario = (window: number) => {
      const sim = makeSim({ protocol: 'sr', seqBits: 2, window });
      for (const a of range(window)) sim.addFault(dropAck(a));
      sim.offer(window * 2);
      sim.runUntilIdle();
      return sim;
    };

    it('con N = 2 (k = 2) la consegna resta corretta', () => {
      const sim = scenario(2);
      expect(sim.snapshot().stats.deliveryErrors).toBe(0);
      expect(delivered(sim)).toEqual(range(4));
    });

    it('con N = 3 > 2^(k−1) un frame vecchio viene consegnato come nuovo', () => {
      expect(scenario(3).snapshot().stats.deliveryErrors).toBeGreaterThan(0);
    });
  });

  it('l’ACK ripetuto per un frame già ricevuto è marcato come duplicato', () => {
    const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4 });
    sim.addFault(dropAck(0));
    sim.offer(1);
    sim.runUntilIdle();
    const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack');
    expect(acks.map((e) => e.flight.frame.duplicate ?? false)).toEqual([false, true]);
  });
});
