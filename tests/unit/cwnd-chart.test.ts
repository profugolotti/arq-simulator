import { describe, expect, it } from 'vitest';
import { CwndModel, niceStep } from '../../src/ui/cwnd-chart';
import { dropData, makeSim } from '../helpers';

/** Simulazione TCP con Tahoe o Reno e il modello del grafico alimentato dai suoi eventi. */
function run(congestion: 'tahoe' | 'reno' | 'newreno', until: number, lost?: number | number[]) {
  const sim = makeSim({ protocol: 'tcp', window: 16, congestion });
  const model = new CwndModel();
  for (const x of [lost ?? []].flat()) sim.addFault(dropData(x));
  sim.offer(40);
  sim.advanceTo(until);
  for (const e of sim.log) model.push(e);
  return { sim, model };
}

describe('grafico di cwnd: modello', () => {
  // makeSim: RTT 2000 ms, L/R = 0: cwnd 1, 2, 4, 8 a t = 0, 2000, 4000, 6000
  it('media nel tempo: (1·2 + 2·2 + 4·2 + 8·2) / 8 = 3,75', () => {
    const { model } = run('tahoe', 7999);
    expect(model.average(8000)).toBeCloseTo(3.75, 9);
    expect(new CwndModel().average(1000)).toBeNaN();
  });

  it('fasi: slow start fino a cwnd = ssthresh, poi congestion avoidance', () => {
    const { model } = run('tahoe', 12_000);
    expect(model.phases(12_000).map((b) => [b.phase, b.from, b.to])).toEqual([
      ['slowStart', 0, 8000],
      ['congestionAvoidance', 8000, 12_000],
    ]);
  });

  it('Reno: la fast retransmit segnata sulla curva, prima del dimezzamento', () => {
    const { model } = run('reno', 12_000, 7);
    expect(model.marks).toEqual([{ t: 8000, kind: 'fastRetransmit', cwnd: 8 }]);
    expect(model.phases(12_000).map((b) => b.phase)).toEqual([
      'slowStart',
      'fastRecovery',
      'congestionAvoidance',
    ]);
  });

  it('NewReno: l’ACK parziale ha il suo segno, sulla curva prima che cwnd scenda', () => {
    // perdite 7 e 9 (vedi tcp.test): fast retransmit a 8000, ACK parziale 900 a 10 000 con cwnd 10
    const { model } = run('newreno', 12_000, [7, 9]);
    expect(model.marks).toEqual([
      { t: 8000, kind: 'fastRetransmit', cwnd: 8 },
      { t: 10_000, kind: 'partialAck', cwnd: 10 },
    ]);
  });

  it('senza controllo di congestione non c’è niente da disegnare', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    const model = new CwndModel();
    sim.offer(4);
    sim.runUntilIdle();
    for (const e of sim.log) model.push(e);
    expect(model.points).toEqual([]);
  });

  it('finestra media senza controllo di congestione: min(N, rwnd) nel tempo', () => {
    // buffer 4, lettura 1 segm./s (vedi tcp.test): finestra 4 fino a 2000, rwnd 0 fino a 3000
    // (arriva l'aggiornamento), poi 1: (4·2000 + 0·1000 + 1·1000) / 4000 = 2,25
    const sim = makeSim({ protocol: 'tcp', window: 4, readRate: 1 });
    const model = new CwndModel();
    sim.offer(8);
    sim.advanceTo(3999);
    for (const e of sim.log) model.push(e);
    expect(model.windows.slice(0, 3)).toEqual([
      { t: 0, window: 4 },
      { t: 2000, window: 0 },
      { t: 3000, window: 1 },
    ]);
    expect(model.windowAverage(4000)).toBeCloseTo(2.25, 9);
  });

  it('passo delle tacche: al più `max` intervalli', () => {
    expect(niceStep(10_000, 10, [1000, 2000, 5000])).toBe(1000);
    expect(niceStep(45_000, 10, [1000, 2000, 5000])).toBe(5000);
    expect(niceStep(3, 8, [1, 2])).toBe(1);
  });
});
