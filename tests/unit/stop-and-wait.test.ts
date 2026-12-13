import { describe, expect, it } from 'vitest';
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

describe('Stop-and-Wait', () => {
  it('impone k = 1 e N = 1 qualunque sia la configurazione richiesta', () => {
    const sim = makeSim({ protocol: 'saw', seqBits: 4, window: 7 });
    expect(sim.config.seqBits).toBe(1);
    expect(sim.config.window).toBe(1);
  });

  it('senza perdite invia un frame per volta, uno ogni RTT', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.offer(3);
    expect(sim.snapshot().flights).toHaveLength(1);
    sim.runUntilIdle();
    expect(delivered(sim)).toEqual([0, 1, 2]);
    expect(retransmitted(sim)).toEqual([]);
    expect(sim.now).toBe(6000);
  });

  it('numeri di sequenza alternati 0,1,0', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.offer(3);
    sim.runUntilIdle();
    const seqs = events(sim, 'frame-sent')
      .filter((e) => e.flight.frame.kind === 'data')
      .map((e) => e.flight.frame.seq);
    expect(seqs).toEqual([0, 1, 0]);
  });

  it('frame perso: scade il timer e il frame viene ritrasmesso', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.addFault(dropData(1));
    sim.offer(3);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([1]);
    expect(delivered(sim)).toEqual([0, 1, 2]);
    expect(sim.snapshot().stats.timeouts).toBe(1);
  });

  it('ACK perso: il duplicato viene riconosciuto e non consegnato due volte', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.addFault(dropAck(1));
    sim.offer(3);
    sim.runUntilIdle();
    expect(dataSent(sim)).toEqual([0, 1, 1, 2]);
    expect(delivered(sim)).toEqual([0, 1, 2]);
    expect(events(sim, 'trace').some((e) => e.code === 'receiver.duplicate')).toBe(true);
  });

  it('timeout prematuro (minore dell’RTT): duplicati, ma consegna corretta', () => {
    const sim = makeSim({ protocol: 'saw', timeout: 1500 });
    sim.offer(4);
    sim.runUntilIdle();
    expect(retransmitted(sim).length).toBeGreaterThan(0);
    expect(delivered(sim)).toEqual(range(4));
    expect(sim.snapshot().stats.deliveryErrors).toBe(0);
  });

  it('l’ACK ripetuto per il duplicato è marcato come duplicato', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.addFault(dropAck(0));
    sim.offer(1);
    sim.runUntilIdle();
    const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack');
    expect(acks.map((e) => e.flight.frame.duplicate ?? false)).toEqual([false, true]);
  });
});
