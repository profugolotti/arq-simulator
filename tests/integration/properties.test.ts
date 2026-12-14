import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  isWrapRisk,
  maxRoundTrip,
  protocols,
  type ProtocolId,
  type SimConfig,
} from '../../src/core';
import { delivered, dropData, makeSim, range } from '../helpers';

/**
 * Proprietà fondamentale di ogni protocollo ARQ corretto: con finestra entro il limite,
 * qualunque sia la sequenza di perdite, tutti i messaggi arrivano una sola volta e in ordine.
 */
describe.each<ProtocolId>(['saw', 'gbn', 'sr', 'tcp'])('proprietà ARQ: %s', (protocol) => {
  // TCP: la fast retransmit e l'RTO adattivo cambiano il numero e il momento dei timeout
  const fixedTimeout = protocol !== 'tcp';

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

  it('senza perdite nessun timeout: il timer parte quando il frame è uscito', () => {
    // sorgente satura: i frame della finestra aspettano in coda il loro turno di trasmissione
    fc.assert(
      fc.property(
        fc.record({
          a: fc.double({ min: 1, max: 12, noNaN: true }),
          seqBits: fc.integer({ min: 1, max: 5 }),
          windowPick: fc.double({ min: 0, max: 1, noNaN: true }),
        }),
        (p) => {
          const propagationDelay = 1500;
          const transmissionTime = propagationDelay / p.a;
          const safe = protocols[protocol].safeWindow(p.seqBits);
          const sim = makeSim({
            protocol,
            seqBits: p.seqBits,
            window: 1 + Math.floor(p.windowPick * safe * 0.999),
            // poco più del tempo di andata e ritorno di un frame (ACK di lunghezza zero)
            timeout: 1.1 * (transmissionTime + 2 * propagationDelay),
            ratePerMinute: Infinity,
            channel: { propagationDelay, transmissionTime, ackTransmissionTime: 0 } as never,
          });
          sim.setAutoEmission(true);
          sim.advanceTo(30_000);
          const s = sim.snapshot().stats;
          expect(s.timeouts).toBe(0);
          expect(s.retransmissions).toBe(0);
          expect(s.delivered).toBeGreaterThan(0);
        },
      ),
      { numRuns: 60 },
    );
  });

  it.runIf(fixedTimeout)(
    'una sola perdita, un solo timeout (anche con L/R lungo e finestra piena)',
    () => {
      fc.assert(
        fc.property(
          fc.record({
            a: fc.double({ min: 1, max: 12, noNaN: true }),
            seqBits: fc.integer({ min: 2, max: 4 }),
            lost: fc.integer({ min: 0, max: 5 }),
          }),
          (p) => {
            const propagationDelay = 1500;
            const transmissionTime = propagationDelay / p.a;
            const sim = makeSim({
              protocol,
              seqBits: p.seqBits,
              // finestra massima sicura: la coda di trasmissione è la più lunga possibile
              window: protocols[protocol].safeWindow(p.seqBits),
              timeout: 1.1 * (transmissionTime + 2 * propagationDelay),
              ratePerMinute: Infinity,
              channel: { propagationDelay, transmissionTime, ackTransmissionTime: 0 } as never,
            });
            sim.addFault(dropData(p.lost));
            sim.setAutoEmission(true);
            sim.advanceTo(40_000);
            expect(sim.snapshot().stats.timeouts).toBe(1);
          },
        ),
        { numRuns: 60 },
      );
    },
  );

  it('jitter: l’ordine resta, quindi la consegna è corretta con qualunque jitter', () => {
    fc.assert(
      fc.property(
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          seqBits: fc.integer({ min: 2, max: 4 }),
          windowPick: fc.double({ min: 0, max: 1, noNaN: true }),
          jitter: fc.double({ min: 0, max: 0.5, noNaN: true }),
          lossData: fc.double({ min: 0, max: 0.3, noNaN: true }),
          lossAck: fc.double({ min: 0, max: 0.3, noNaN: true }),
          // anche timeout più brevi del RTT massimo: ritrasmissioni premature
          timeout: fc.constantFrom(1500, 2500, 4000),
          transmissionTime: fc.constantFrom(0, 100, 300),
          messages: fc.integer({ min: 1, max: 15 }),
        }),
        (p) => {
          const safe = protocols[protocol].safeWindow(p.seqBits);
          const sim = makeSim({
            protocol,
            seed: p.seed,
            seqBits: p.seqBits,
            window: 1 + Math.floor(p.windowPick * safe * 0.999),
            timeout: p.timeout,
            channel: {
              propagationDelay: 1000,
              transmissionTime: p.transmissionTime,
              lossData: p.lossData,
              lossAck: p.lossAck,
              jitter: p.jitter,
            },
          });
          sim.offer(p.messages);
          sim.runUntilIdle();
          expect(sim.isIdle()).toBe(true);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 150 },
    );
  });

  it.runIf(fixedTimeout)(
    'jitter senza perdite: con timeout ≥ maxRoundTrip nessun timer scade',
    () => {
      fc.assert(
        fc.property(
          fc.record({
            seed: fc.integer({ min: 1, max: 1_000_000 }),
            a: fc.double({ min: 1, max: 12, noNaN: true }),
            seqBits: fc.integer({ min: 2, max: 4 }),
            windowPick: fc.double({ min: 0, max: 1, noNaN: true }),
            jitter: fc.double({ min: 0, max: 0.5, noNaN: true }),
          }),
          (p) => {
            const propagationDelay = 1500;
            const channel = {
              propagationDelay,
              transmissionTime: propagationDelay / p.a,
              ackTransmissionTime: 0,
              lossData: 0,
              lossAck: 0,
              jitter: p.jitter,
            };
            const safe = protocols[protocol].safeWindow(p.seqBits);
            const base = {
              protocol,
              seed: p.seed,
              seqBits: p.seqBits,
              window: 1 + Math.floor(p.windowPick * safe * 0.999),
              ratePerMinute: Infinity,
              channel,
            };
            const timeout = maxRoundTrip({ ...base, timeout: 0 } as SimConfig) + 1;
            const sim = makeSim({ ...base, timeout });
            sim.setAutoEmission(true);
            sim.advanceTo(40_000);
            expect(sim.snapshot().stats.timeouts).toBe(0);
          },
        ),
        { numRuns: 60 },
      );
    },
  );

  it('riordino e copie: consegna corretta quando i numeri non possono fare il giro', () => {
    fc.assert(
      fc.property(
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          seqBits: fc.integer({ min: 2, max: 5 }),
          windowPick: fc.double({ min: 0, max: 1, noNaN: true }),
          jitter: fc.double({ min: 0, max: 0.2, noNaN: true }),
          // spesso uno dei due è spento: Stop-and-Wait è al sicuro solo con le copie e L/R lungo
          reorder: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.5, noNaN: true })),
          duplicate: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.5, noNaN: true })),
          lossData: fc.double({ min: 0, max: 0.3, noNaN: true }),
          lossAck: fc.double({ min: 0, max: 0.3, noNaN: true }),
          timeout: fc.constantFrom(1500, 2500, 4000),
          transmissionTime: fc.constantFrom(100, 300, 1200, 2500),
          messages: fc.integer({ min: 1, max: 15 }),
        }),
        (p) => {
          const safe = protocols[protocol].safeWindow(p.seqBits);
          const cfg: Partial<SimConfig> = {
            protocol,
            seed: p.seed,
            seqBits: p.seqBits,
            window: 1 + Math.floor(p.windowPick * safe * 0.999),
            timeout: p.timeout,
            ratePerMinute: 60,
            channel: {
              propagationDelay: 1000,
              transmissionTime: p.transmissionTime,
              lossData: p.lossData,
              lossAck: p.lossAck,
              jitter: p.jitter,
              reorder: p.reorder,
              duplicate: p.duplicate,
            },
          };
          fc.pre(!isWrapRisk({ ...(cfg as SimConfig), channel: cfg.channel! }));
          const sim = makeSim(cfg);
          sim.offer(p.messages);
          sim.runUntilIdle();
          expect(sim.isIdle()).toBe(true);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().stats.deliveryErrors).toBe(0);
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe('proprietà TCP', () => {
  it('una sola perdita, una sola ritrasmissione (fast retransmit o timeout, mai premature)', () => {
    fc.assert(
      fc.property(
        fc.record({
          a: fc.double({ min: 1, max: 12, noNaN: true }),
          window: fc.integer({ min: 1, max: 16 }),
          lost: fc.integer({ min: 0, max: 20 }),
        }),
        (p) => {
          const propagationDelay = 1500;
          const transmissionTime = propagationDelay / p.a;
          const sim = makeSim({
            protocol: 'tcp',
            window: p.window,
            timeout: 1.1 * (transmissionTime + 2 * propagationDelay),
            ratePerMinute: Infinity,
            channel: { propagationDelay, transmissionTime, ackTransmissionTime: 0 } as never,
          });
          sim.addFault(dropData(p.lost));
          sim.setAutoEmission(true);
          sim.advanceTo(300_000);
          const s = sim.snapshot().stats;
          expect(s.retransmissions).toBe(1);
          expect(s.timeouts).toBeLessThanOrEqual(1);
          expect(s.deliveryErrors).toBe(0);
        },
      ),
      { numRuns: 100 },
    );
  });
});
