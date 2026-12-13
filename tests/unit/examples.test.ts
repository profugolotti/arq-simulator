import { describe, expect, it } from 'vitest';
import { Simulation } from '../../src/core';
import { EXAMPLES, TRY_EXAMPLES, exampleById } from '../../src/ui/examples';
import { decodeState } from '../../src/ui/url-state';
import { delivered, events, retransmitted } from '../helpers';

/** Esegue un esempio come fa l'interfaccia, fino alla sua pausa automatica. */
function run(id: string): Simulation {
  const ex = exampleById(id)!;
  const ui = decodeState('#' + ex.hash);
  const sim = new Simulation(structuredClone(ui.config));
  sim.setScript(ui.actions);
  sim.setAutoEmission(true);
  sim.advanceTo(ex.stopAt ?? 60_000);
  return sim;
}

const traces = (sim: Simulation, code: string) =>
  events(sim, 'trace').filter((e) => e.code === code);

describe('esempi pronti', () => {
  it('ogni "Prova tu" rimanda a un esempio esistente; gli id sono unici', () => {
    const ids = EXAMPLES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.values(TRY_EXAMPLES).flat()) expect(ids).toContain(id);
  });

  it('gli esempi con un guasto si fermano da soli a fenomeno concluso', () => {
    const withFault = EXAMPLES.filter((e) => e.hash.includes('x=') || e.hash.includes('ld=0.2'));
    expect(withFault.length).toBe(7);
    for (const e of withFault) expect(e.stopAt).toBeGreaterThan(0);
  });

  it('Stop-and-Wait, frame perso: timeout e ritrasmissione del solo frame 1', () => {
    const sim = run('saw-frame-perso');
    expect(events(sim, 'frame-dropped').map((e) => e.flight.column)).toEqual([1]);
    expect(retransmitted(sim)).toEqual([1]);
    expect(sim.snapshot().stats.deliveryErrors).toBe(0);
  });

  it('Stop-and-Wait, ACK perso: il receiver scarta il duplicato e ripete l’ACK', () => {
    const sim = run('saw-ack-perso');
    expect(retransmitted(sim)).toEqual([1]);
    expect(traces(sim, 'receiver.duplicate')).toHaveLength(1);
  });

  it('Go-Back-N, frame perso: si ritrasmettono il 2 e i successivi', () => {
    const sim = run('gbn-perdita');
    expect(retransmitted(sim).slice(0, 4)).toEqual([2, 3, 4, 5]);
    // alla pausa i ritrasmessi sono già consegnati
    expect(delivered(sim)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(traces(sim, 'receiver.outOfOrder').length).toBeGreaterThanOrEqual(3);
  });

  it('Selective Repeat, stesso guasto: si ritrasmette solo il 2, gli altri nel buffer', () => {
    const sim = run('sr-perdita');
    expect(retransmitted(sim)).toEqual([2]);
    expect(traces(sim, 'receiver.buffer').length).toBeGreaterThanOrEqual(3);
    expect(delivered(sim)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it.each(['gbn-finestra-errata', 'sr-finestra-errata'])(
    '%s: finestra troppo grande, la consegna errata avviene sempre',
    (id) => {
      const sim = run(id);
      expect(sim.snapshot().stats.deliveryErrors).toBeGreaterThan(0);
    },
  );

  it('confronto Go-Back-N / Selective Repeat: stesse perdite dei frame dati', () => {
    const ex = exampleById('sr-confronto')!;
    const runAs = (protocol: 'gbn' | 'sr') => {
      const ui = decodeState('#' + ex.hash.replace('p=gbn', `p=${protocol}`));
      const sim = new Simulation(structuredClone(ui.config));
      sim.setAutoEmission(true);
      sim.advanceTo(120_000);
      return sim;
    };
    const gbn = runAs('gbn');
    const sr = runAs('sr');
    // confronto sui frame che entrambi hanno trasmesso almeno una volta
    const firstSent = (sim: Simulation) =>
      Math.max(...events(sim, 'frame-sent').map((e) => e.flight.column));
    const upTo = Math.min(firstSent(gbn), firstSent(sr));
    const lost = (sim: Simulation) =>
      events(sim, 'frame-lost')
        .filter((e) => e.flight.frame.kind === 'data' && e.flight.attempt === 1)
        .map((e) => e.flight.column)
        .filter((c) => c <= upTo)
        .sort((x, y) => x - y);
    expect(lost(gbn).length).toBeGreaterThan(3);
    expect(lost(sr)).toEqual(lost(gbn));
  });
});
