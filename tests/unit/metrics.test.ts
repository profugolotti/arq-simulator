import { describe, expect, it } from 'vitest';
import {
  MetricsMeter,
  propagationRatio,
  Simulation,
  theoreticalUtilization,
  type SimConfig,
} from '../../src/core';
import { dropData } from '../helpers';

const TP = 1500;
const TX = 269;

/** Sorgente satura sul canale dell'interfaccia (propagazione 1,5 s, L/R 269 ms). */
function run(cfg: Partial<SimConfig>, until: number, setup?: (sim: Simulation) => void) {
  const sim = new Simulation({
    timeout: 4000,
    ratePerMinute: Infinity,
    ...cfg,
    channel: { propagationDelay: TP, transmissionTime: TX, lossData: 0, lossAck: 0 },
  });
  const meter = new MetricsMeter(TX);
  sim.bus.subscribe((e) => meter.push(e));
  setup?.(sim);
  sim.setAutoEmission(true);
  sim.advanceTo(until);
  return { sim, meter };
}

describe('utilizzo teorico', () => {
  const a = propagationRatio({
    propagationDelay: TP,
    transmissionTime: TX,
    lossData: 0,
    lossAck: 0,
  });

  it('a = Tprop / (L/R) e U = N / (1 + 2a)', () => {
    expect(a).toBeCloseTo(5.576, 2);
    expect(theoreticalUtilization(1, a)).toBeCloseTo(1 / (1 + 2 * a), 10);
    expect(theoreticalUtilization(7, a)).toBeCloseTo(0.576, 2);
  });

  it('con finestra abbastanza grande vale 1', () => {
    expect(theoreticalUtilization(13, a)).toBe(1);
  });

  it('senza tempo di trasmissione non è definito', () => {
    const a0 = propagationRatio({
      propagationDelay: TP,
      transmissionTime: 0,
      lossData: 0,
      lossAck: 0,
    });
    expect(theoreticalUtilization(4, a0)).toBeNaN();
  });
});

describe('utilizzo misurato', () => {
  it('prima che passi del tempo non è definito', () => {
    const m = new MetricsMeter(TX).read(0);
    expect(m.utilization).toBeNaN();
    expect(m.efficiency).toBeNaN();
    expect(m.retransmissionRatio).toBeNaN();
  });

  it('una trasmissione in corso conta solo per la parte già avvenuta', () => {
    const { meter } = run({ protocol: 'saw' }, 100);
    expect(meter.read(100).busy).toBeCloseTo(100, 6);
    expect(meter.read(100).utilization).toBeCloseTo(1, 6);
  });

  it('Stop-and-Wait senza perdite: L/R diviso il ciclo completo, ACK compreso', () => {
    const cycle = 2 * TX + 2 * TP;
    const t = cycle * 30;
    const m = run({ protocol: 'saw' }, t).meter.read(t);
    expect(m.utilization).toBeCloseTo(TX / cycle, 3);
    // il misurato è un po' sotto la formula del libro, che trascura l'ACK
    expect(m.utilization).toBeLessThan(theoreticalUtilization(1, TP / TX));
    expect(m.efficiency).toBeCloseTo(m.utilization, 2);
    expect(m.retransmissionRatio).toBe(0);
  });

  it('con ACK di lunghezza zero il misurato coincide con la formula del libro', () => {
    const a = TP / TX;
    const cycle = TX + 2 * TP;
    const t = cycle * 30;
    for (const window of [1, 4, 7]) {
      const sim = new Simulation({
        protocol: window === 1 ? 'saw' : 'gbn',
        seqBits: 3,
        window,
        timeout: 4000,
        ratePerMinute: Infinity,
        channel: {
          propagationDelay: TP,
          transmissionTime: TX,
          ackTransmissionTime: 0,
          lossData: 0,
          lossAck: 0,
        },
      });
      const meter = new MetricsMeter(TX);
      sim.bus.subscribe((e) => meter.push(e));
      sim.setAutoEmission(true);
      sim.advanceTo(t);
      expect(meter.read(t).utilization).toBeCloseTo(theoreticalUtilization(window, a), 2);
    }
  });

  it('Go-Back-N con N = 13 satura il canale', () => {
    const m = run({ protocol: 'gbn', seqBits: 4, window: 13 }, 60_000).meter.read(60_000);
    expect(m.utilization).toBeGreaterThan(0.98);
  });

  it('con una perdita le ritrasmissioni occupano il canale ma non sono utili', () => {
    const t = 40_000;
    const m = run({ protocol: 'gbn', seqBits: 3, window: 7 }, t, (sim) =>
      sim.addFault(dropData(2)),
    ).meter.read(t);
    expect(m.retransmissionRatio).toBeGreaterThan(0);
    expect(m.efficiency).toBeLessThan(m.utilization - 0.03);
  });
});
