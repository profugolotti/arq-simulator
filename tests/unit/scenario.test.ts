import { describe, expect, it } from 'vitest';
import {
  actionOf,
  decodeActions,
  encodeActions,
  type ActionOp,
  type ScenarioAction,
  type Simulation,
} from '../../src/core';
import { delivered, events, makeSim, range, retransmitted } from '../helpers';

/** Azione dell'utente sul volo di tipo/colonna indicati, registrata come scenario. */
function act(sim: Simulation, kind: 'data' | 'ack', column: number, op: ActionOp): ScenarioAction {
  const f = sim.snapshot().flights.find((x) => x.frame.kind === kind && x.column === column);
  if (!f) throw new Error(`nessun volo ${kind} ${column}`);
  const a = actionOf(f, sim.now, op);
  if (op === 'drop') sim.dropFlight(f.id);
  else sim.retimeFlight(f.id, op === 'faster' ? 2 : 0.5);
  return a;
}

/** Storia leggibile di una simulazione, senza istanti. */
const story = (sim: Simulation) =>
  sim.log
    .filter((e) => e.type.startsWith('frame-') || e.type === 'timeout' || e.type === 'delivered')
    .map((e) => ('flight' in e ? `${e.type} ${e.flight.frame.kind}${e.flight.column}` : e.type));

describe('scenari: azioni registrate e ripetute', () => {
  it('forma compatta per il link, andata e ritorno; voci non valide ignorate', () => {
    const actions: ScenarioAction[] = [
      { op: 'drop', kind: 'data', column: 3, attempt: 1, progress: 0.5 },
      { op: 'faster', kind: 'ack', column: 5, attempt: 2, progress: 0.31 },
      { op: 'slower', kind: 'data', column: 0, attempt: 1, progress: 0 },
    ];
    const text = encodeActions(actions);
    expect(text).toBe('xd3.1.500_fa5.2.310_sd0.1.0');
    expect(decodeActions(text)).toEqual(actions);
    expect(decodeActions('xd3.1.500_zz_xd1.0.5_xd1.1.2000_')).toEqual([actions[0]]);
  });

  it('azione sulla copia del canale: una "c" finale, i link vecchi restano validi', () => {
    const copy: ScenarioAction = {
      op: 'drop',
      kind: 'ack',
      column: 2,
      attempt: 1,
      progress: 0.4,
      copy: true,
    };
    expect(encodeActions([copy])).toBe('xa2.1.400c');
    expect(decodeActions('xa2.1.400c')).toEqual([copy]);
    expect(decodeActions('xa2.1.400')[0]!.copy).toBeUndefined();
    expect(decodeActions('xa2.1.400cc')).toEqual([]);
  });

  it('un’azione sulla copia registrata si ripete dal link sulla stessa copia', () => {
    const cfg = { protocol: 'sr' as const, seqBits: 4, window: 4, seed: 9 };
    const channel = { duplicate: 0.5, transmissionTime: 100 } as never;
    const a = makeSim({ ...cfg, channel });
    a.offer(6);
    a.advanceTo(600);
    const f = a.snapshot().flights.find((x) => x.copy);
    if (!f) throw new Error('nessuna copia in volo');
    const recorded = [actionOf(f, a.now, 'drop')];
    a.dropFlight(f.id);
    a.runUntilIdle();

    const b = makeSim({ ...cfg, channel });
    b.setScript(decodeActions(encodeActions(recorded)));
    b.offer(6);
    b.runUntilIdle();
    expect(story(b)).toEqual(story(a));
    const dropped = events(b, 'frame-dropped');
    expect(dropped).toHaveLength(1);
    expect(dropped[0]!.flight.copy).toBe(true);
  });

  it('ripetere le azioni registrate dà la stessa simulazione', () => {
    const cfg = { protocol: 'gbn' as const, seqBits: 3, window: 4 };
    const a = makeSim(cfg);
    a.offer(8);
    a.advanceTo(500);
    const recorded = [act(a, 'data', 1, 'drop'), act(a, 'data', 2, 'slower')];
    a.advanceTo(1300);
    recorded.push(act(a, 'ack', 0, 'faster'));
    a.runUntilIdle();

    const b = makeSim(cfg);
    b.setScript(decodeActions(encodeActions(recorded)));
    b.offer(8);
    b.runUntilIdle();
    expect(story(b)).toEqual(story(a));
    expect(events(b, 'frame-dropped')).toHaveLength(1);
    expect(events(b, 'frame-retimed').map((e) => e.factor)).toEqual([0.5, 2]);
  });

  it('la stessa azione vale anche cambiando protocollo', () => {
    const script: ScenarioAction[] = [
      { op: 'drop', kind: 'data', column: 2, attempt: 1, progress: 0.5 },
    ];
    const run = (protocol: 'gbn' | 'sr') => {
      const sim = makeSim({ protocol, seqBits: 3, window: 4 });
      sim.setScript(script);
      sim.offer(6);
      sim.runUntilIdle();
      return sim;
    };
    const gbn = run('gbn');
    const sr = run('sr');
    expect(retransmitted(gbn)).toEqual([2, 3, 4, 5]);
    expect(retransmitted(sr)).toEqual([2]);
    expect(delivered(gbn)).toEqual(range(6));
    expect(delivered(sr)).toEqual(range(6));
  });

  it('più azioni sullo stesso frame si applicano in ordine', () => {
    const sim = makeSim({ protocol: 'saw' });
    sim.setScript([
      { op: 'faster', kind: 'data', column: 0, attempt: 1, progress: 0.2 },
      { op: 'drop', kind: 'data', column: 0, attempt: 1, progress: 0.9 },
    ]);
    sim.offer(1);
    sim.runUntilIdle();
    const [retimed] = events(sim, 'frame-retimed');
    const [dropped] = events(sim, 'frame-dropped');
    expect(retimed?.t).toBe(200);
    // dopo l'accelerazione il viaggio va da 0 a 600: il 90 % cade a 540
    expect(dropped?.t).toBeCloseTo(540);
    expect(retransmitted(sim)).toEqual([0]);
  });
});
