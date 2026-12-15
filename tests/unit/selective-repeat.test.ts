import { describe, expect, it } from 'vitest';
import { isWindowUnsafe, type SimConfig } from '../../src/core';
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

  describe('finestra del receiver W_r < N', () => {
    const acks = (sim: ReturnType<typeof makeSim>) =>
      events(sim, 'frame-sent')
        .filter((e) => e.flight.frame.kind === 'ack')
        .map((e) => e.flight.frame);

    it('W_r = 1: un frame perso, i successivi sono scartati con un ACK cumulativo', () => {
      const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4, receiverWindow: 1 });
      sim.addFault(dropData(1));
      sim.offer(4);
      sim.advanceTo(1500);
      // 2 e 3 sono fuori dalla finestra del receiver: niente buffer
      expect([...sim.snapshot().receiver.buffered]).toEqual([]);
      expect(sim.snapshot().receiver.window).toBe(1);
      expect(acks(sim).map((f) => [f.seq, f.cumulative ?? false])).toEqual([
        [0, false],
        [0, true],
        [0, true],
      ]);
      sim.runUntilIdle();
      expect(retransmitted(sim)).toEqual([1, 2, 3]);
      expect(delivered(sim)).toEqual(range(4));
    });

    it('frame fuori finestra prima di ogni consegna: ignorato, nessun ACK', () => {
      const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 3, receiverWindow: 1 });
      sim.addFault(dropData(0));
      sim.offer(3);
      sim.advanceTo(1500);
      expect(acks(sim)).toEqual([]);
      expect(events(sim, 'trace').filter((e) => e.code === 'receiver.outOfWindow')).toHaveLength(2);
      sim.runUntilIdle();
      expect(delivered(sim)).toEqual(range(3));
    });

    it('l’ACK cumulativo riscontra tutti i frame fino al suo numero', () => {
      // k = 3, N = 4, W_r = 2: si perdono gli ACK di 0 e 1 e il frame 2; ritrasmessi 0 e 1
      // cadono fuori dalla finestra e ricevono l'ACK cumulativo 1
      const sim = makeSim({ protocol: 'sr', seqBits: 3, window: 4, receiverWindow: 2 });
      sim.addFault(dropAck(0));
      sim.addFault(dropAck(1));
      sim.addFault(dropData(2));
      sim.offer(4);
      sim.advanceTo(2500);
      // il frame 3 è nella finestra del receiver [2 3]: buffer e ACK individuale
      expect(sim.snapshot().sender.base).toBe(0);
      expect([...sim.snapshot().sender.acked]).toEqual([3]);
      sim.runUntilIdle();
      expect(delivered(sim)).toEqual(range(4));
      expect(events(sim, 'trace').some((e) => e.code === 'sender.ackCumulative')).toBe(true);
    });

    // k = 3, N = 7, W_r = 1 (7 + 1 = 8): lo stesso numero 0 può essere il frame 0 o l'8
    const wide: Partial<SimConfig> = { protocol: 'sr', seqBits: 3, window: 7, receiverWindow: 1 };

    it('k = 3, N = 7, W_r = 1: tutti gli ACK persi, i frame vecchi ricevono l’ACK cumulativo', () => {
      const sim = makeSim(wide);
      for (const a of range(7)) sim.addFault(dropAck(a));
      sim.offer(10);
      sim.runUntilIdle();
      expect(delivered(sim)).toEqual(range(10));
      expect(sim.snapshot().stats.deliveryErrors).toBe(0);
      expect(sim.snapshot().timers).toEqual([]);
    });

    it('k = 3, N = 7, W_r = 1: il frame 7 perso, l’8 (numero 0) arriva e non va riscontrato', () => {
      const sim = makeSim(wide);
      sim.addFault(dropData(7));
      sim.offer(12);
      sim.runUntilIdle();
      expect(delivered(sim)).toEqual(range(12));
      expect(sim.snapshot().stats.deliveryErrors).toBe(0);
      expect(retransmitted(sim)[0]).toBe(7);
    });

    it('limite N + W_r ≤ 2^k: entro il limite corretto, oltre un frame vecchio diventa nuovo', () => {
      const unsafe = (seqBits: number, window: number, receiverWindow?: number) =>
        isWindowUnsafe({ ...(wide as SimConfig), seqBits, window, receiverWindow });
      expect(unsafe(3, 7, 1)).toBe(false);
      expect(unsafe(3, 7, 2)).toBe(true);
      expect(unsafe(2, 3, 1)).toBe(false);
      expect(unsafe(2, 3, 2)).toBe(true);
      // W_r assente = N: N ≤ 2^(k−1)
      expect(unsafe(3, 4)).toBe(false);
      expect(unsafe(3, 5)).toBe(true);
      const scenario = (window: number, receiverWindow: number) => {
        const sim = makeSim({ protocol: 'sr', seqBits: 2, window, receiverWindow });
        for (const a of range(window)) sim.addFault(dropAck(a));
        sim.offer(window * 2);
        sim.runUntilIdle();
        return sim;
      };
      // k = 2: N = 3, W_r = 1 è sicuro (3 + 1 = 4)
      const ok = scenario(3, 1);
      expect(ok.snapshot().stats.deliveryErrors).toBe(0);
      expect(delivered(ok)).toEqual(range(6));
      // N = 3, W_r = 2: 5 > 4
      expect(scenario(3, 2).snapshot().stats.deliveryErrors).toBeGreaterThan(0);
    });
  });
});
