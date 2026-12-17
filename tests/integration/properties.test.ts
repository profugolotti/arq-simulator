import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  isWrapRisk,
  maxRoundTrip,
  protocols,
  type ProtocolId,
  type SimConfig,
} from '../../src/core';
import { MSS } from '../../src/core/protocols/tcp';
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

/**
 * F5b: con il controllo di flusso e di congestione, qualunque siano perdite casuali, canale
 * avanzato, collo di bottiglia e lettura dell'applicazione: consegna completa e ordinata, mai più segmenti nuovi in
 * volo di min(⌊cwnd⌋, rwnd), cwnd ≥ 1, nessun timer residuo.
 */
describe('proprietà TCP F5b', () => {
  it('consegna completa, finestra rispettata, cwnd ≥ 1, nessun timer residuo', () => {
    fc.assert(
      fc.property(
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          congestion: fc.constantFrom(
            'none' as const,
            'tahoe' as const,
            'reno' as const,
            'newreno' as const,
          ),
          a: fc.double({ min: 1, max: 12, noNaN: true }),
          window: fc.integer({ min: 1, max: 24 }),
          buffer: fc.option(fc.integer({ min: 0, max: 8 }), { nil: undefined }),
          readRate: fc.option(fc.double({ min: 0.05, max: 4, noNaN: true }), { nil: undefined }),
          lossData: fc.constantFrom(0, 0.1, 0.25),
          lossAck: fc.constantFrom(0, 0.1, 0.25),
          messages: fc.integer({ min: 1, max: 40 }),
          advanced: fc.constantFrom(0, 0.3),
          sack: fc.boolean(),
          dack: fc.boolean(),
        }),
        (p) => {
          const propagationDelay = 1500;
          const transmissionTime = propagationDelay / p.a;
          const sim = makeSim({
            protocol: 'tcp',
            seed: p.seed,
            window: p.window,
            congestion: p.congestion,
            sack: p.sack,
            delayedAck: p.dack,
            ...(p.readRate !== undefined ? { readRate: p.readRate } : {}),
            timeout: 1.1 * (transmissionTime + 2 * propagationDelay),
            ratePerMinute: Infinity,
            totalMessages: p.messages,
            channel: {
              propagationDelay,
              transmissionTime,
              ackTransmissionTime: 0,
              lossData: p.lossData,
              lossAck: p.lossAck,
              jitter: p.advanced,
              reorder: p.advanced,
              duplicate: p.advanced,
              bottleneckBuffer: p.buffer,
            } as never,
          });
          const violations: string[] = [];
          sim.bus.subscribe((e) => {
            if (e.type === 'flow' && e.flow.cwnd !== undefined && e.flow.cwnd < 1)
              violations.push(`cwnd ${e.flow.cwnd} a ${e.t}`);
            if (e.type !== 'frame-sent') return;
            const f = e.flight.frame;
            if (e.flight.from === 'receiver' && !e.flight.copy) {
              // F8: al più 3 blocchi, solo con SACK, ognuno fatto di segmenti davvero nel buffer
              const blocks = f.sack ?? [];
              if (blocks.length > 3 || (blocks.length > 0 && !p.sack))
                violations.push(`blocchi ${JSON.stringify(blocks)} a ${e.t}`);
              const buffered = sim.snapshot().receiver.buffered;
              for (const [start, end] of blocks)
                for (let b = start; b < end; b += MSS)
                  if (!buffered.has(b / MSS)) violations.push(`blocco ${start}–${end} a ${e.t}`);
              return;
            }
            // F8: mai ritrasmettere un segmento che il receiver ha riscontrato con SACK
            if (f.retransmission && !f.probe && sim.snapshot().sender.acked.has(e.flight.column))
              violations.push(`ritrasmesso il riscontrato ${e.flight.column} a ${e.t}`);
            if (f.retransmission || f.probe || e.flight.copy) return;
            const s = sim.snapshot().sender;
            const w = s.flow!.window;
            if (s.nextSeq - s.base > w) violations.push(`${s.nextSeq - s.base} > ${w} a ${e.t}`);
          });
          sim.setAutoEmission(true);
          sim.runUntilIdle(20_000_000);
          expect(violations).toEqual([]);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().stats.deliveryErrors).toBe(0);
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 200 },
    );
  });
});

/**
 * F9: con la connessione, qualunque siano perdite casuali (anche di SYN, SYN-ACK, FIN e ultimi
 * ACK), canale avanzato, collo di bottiglia, lettura dell'applicazione, controllo di congestione,
 * SACK e ACK ritardato: consegna completa e ordinata, entrambe le stazioni in CLOSED, nessun timer residuo; il
 * client non invia dati prima dell'apertura né dopo il suo FIN.
 */
describe('proprietà TCP F9: connessione', () => {
  it('consegna completa, entrambe le stazioni in CLOSED, nessun timer residuo', () => {
    fc.assert(
      fc.property(
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          congestion: fc.constantFrom(
            'none' as const,
            'tahoe' as const,
            'reno' as const,
            'newreno' as const,
          ),
          a: fc.double({ min: 1, max: 12, noNaN: true }),
          window: fc.integer({ min: 1, max: 24 }),
          buffer: fc.option(fc.integer({ min: 0, max: 8 }), { nil: undefined }),
          readRate: fc.option(fc.double({ min: 0.05, max: 4, noNaN: true }), { nil: undefined }),
          lossData: fc.constantFrom(0, 0.1, 0.25, 0.4),
          lossAck: fc.constantFrom(0, 0.1, 0.25, 0.4),
          messages: fc.integer({ min: 1, max: 30 }),
          advanced: fc.constantFrom(0, 0.3),
          sack: fc.boolean(),
          dack: fc.boolean(),
          saturated: fc.boolean(),
        }),
        (p) => {
          const propagationDelay = 1500;
          const transmissionTime = propagationDelay / p.a;
          const sim = makeSim({
            protocol: 'tcp',
            seed: p.seed,
            window: p.window,
            congestion: p.congestion,
            sack: p.sack,
            delayedAck: p.dack,
            connection: true,
            ...(p.readRate !== undefined ? { readRate: p.readRate } : {}),
            timeout: 1.1 * (transmissionTime + 2 * propagationDelay),
            ratePerMinute: Infinity,
            totalMessages: p.messages,
            channel: {
              propagationDelay,
              transmissionTime,
              ackTransmissionTime: 0,
              lossData: p.lossData,
              lossAck: p.lossAck,
              jitter: p.advanced,
              reorder: p.advanced,
              duplicate: p.advanced,
              bottleneckBuffer: p.buffer,
            } as never,
          });
          const violations: string[] = [];
          let finSent = false;
          sim.bus.subscribe((e) => {
            if (e.type !== 'frame-sent' || e.flight.from !== 'sender' || e.flight.copy) return;
            const f = e.flight.frame;
            if (f.fin) finSent = true;
            if (f.kind !== 'data' || f.syn || f.fin) return;
            const state = sim.snapshot().sender.conn?.state;
            if (state !== 'ESTABLISHED' && !(state === 'FIN_WAIT_1' && f.retransmission))
              violations.push(`dati in ${state} a ${e.t}`);
            if (finSent && !f.retransmission) violations.push(`dati nuovi dopo il FIN a ${e.t}`);
          });
          if (p.saturated) sim.setAutoEmission(true);
          else sim.offer(p.messages);
          sim.runUntilIdle(50_000_000);
          expect(violations).toEqual([]);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().stats.deliveryErrors).toBe(0);
          const s = sim.snapshot();
          expect([s.sender.conn?.state, s.receiver.conn?.state]).toEqual(['CLOSED', 'CLOSED']);
          expect(s.timers).toEqual([]);
          expect(sim.isIdle()).toBe(true);
        },
      ),
      { numRuns: 300 },
    );
  });
});

/**
 * F6: Selective Repeat con finestra del receiver W_r ≤ N. N è scelto in tutto 1…2^k − 1, poi
 * W_r entro la regola N + W_r ≤ 2^k: così si arriva spesso a N > 2^(k−1), dove un frame vecchio e
 * uno "avanti" possono avere lo stesso numero.
 */
describe('proprietà SR con finestra del receiver', () => {
  const windows = fc.integer({ min: 2, max: 4 }).chain((seqBits) =>
    fc.integer({ min: 1, max: 2 ** seqBits - 1 }).chain((window) =>
      fc.record({
        seqBits: fc.constant(seqBits),
        window: fc.constant(window),
        receiverWindow: fc.integer({ min: 1, max: Math.min(window, 2 ** seqBits - window) }),
      }),
    ),
  );

  it('consegna completa, ordinata e senza duplicati con perdite casuali', () => {
    fc.assert(
      fc.property(
        windows,
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          lossData: fc.double({ min: 0, max: 0.4, noNaN: true }),
          lossAck: fc.double({ min: 0, max: 0.4, noNaN: true }),
          timeout: fc.constantFrom(1500, 2500, 4000),
          transmissionTime: fc.constantFrom(0, 100, 300),
          messages: fc.integer({ min: 1, max: 25 }),
        }),
        (w, p) => {
          const sim = makeSim({
            protocol: 'sr',
            ...w,
            seed: p.seed,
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
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('riordino e copie: consegna corretta quando i numeri non possono fare il giro', () => {
    let ran = 0;
    fc.assert(
      fc.property(
        windows,
        fc.record({
          seed: fc.integer({ min: 1, max: 1_000_000 }),
          jitter: fc.double({ min: 0, max: 0.2, noNaN: true }),
          reorder: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.5, noNaN: true })),
          duplicate: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.5, noNaN: true })),
          lossData: fc.double({ min: 0, max: 0.3, noNaN: true }),
          lossAck: fc.double({ min: 0, max: 0.3, noNaN: true }),
          timeout: fc.constantFrom(1500, 2500, 4000),
          transmissionTime: fc.constantFrom(300, 1200, 2500),
          messages: fc.integer({ min: 1, max: 20 }),
        }),
        (w, p) => {
          const cfg = {
            protocol: 'sr' as const,
            ...w,
            seed: p.seed,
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
          fc.pre(!isWrapRisk(cfg as SimConfig));
          ran++;
          const sim = makeSim(cfg);
          sim.offer(p.messages);
          sim.runUntilIdle();
          expect(sim.isIdle()).toBe(true);
          expect(delivered(sim)).toEqual(range(p.messages));
          expect(sim.snapshot().stats.deliveryErrors).toBe(0);
          expect(sim.snapshot().timers).toEqual([]);
        },
      ),
      { numRuns: 200 },
    );
    expect(ran).toBeGreaterThanOrEqual(100);
  });
});
