import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { protocols, type ProtocolId } from '../../src/core';
import { delivered, makeSim, range } from '../helpers';

/**
 * Proprietà fondamentale di ogni protocollo ARQ corretto: con finestra entro il limite,
 * qualunque sia la sequenza di perdite, tutti i messaggi arrivano una sola volta e in ordine.
 */
describe.each<ProtocolId>(['saw', 'gbn', 'sr'])('proprietà ARQ: %s', (protocol) => {
  it('consegna completa, ordinata e senza duplicati con perdite casuali', () => {
    fc.assert(
      fc.property(
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          seqBits: fc.integer({ min: 2, max: 4 }),
          windowPick: fc.double({ min: 0, max: 1, noNaN: true }),
          lossData: fc.double({ min: 0, max: 0.4, noNaN: true }),
          lossAck: fc.double({ min: 0, max: 0.4, noNaN: true }),
          timeout: fc.constantFrom(1500, 2500, 4000),
          transmissionTime: fc.constantFrom(0, 100, 300),
          messages: fc.integer({ min: 1, max: 15 }),
        }),
        (p) => {
          const safe = protocols[protocol].safeWindow(p.seqBits);
          const window = 1 + Math.floor(p.windowPick * safe * 0.999);
          const sim = makeSim({
            protocol,
            seed: p.seed,
            seqBits: p.seqBits,
            window,
            timeout: p.timeout,
            channel: {
              propagationDelay: 1000,
              transmissionTime: p.transmissionTime,
              lossData: p.lossData,
              lossAck: p.lossAck,
            },
          });
          sim.offer(p.messages);
          sim.runUntilIdle();
          expect(sim.isIdle()).toBe(true);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().stats.deliveryErrors).toBe(0);
          // a trasmissione conclusa non devono restare timer attivi
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 150 },
    );
  });
});
