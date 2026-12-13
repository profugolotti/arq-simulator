import { describe, expect, it } from 'vitest';
import { isWrapRisk, Simulation } from '../../src/core';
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

describe('esempi del canale avanzato', () => {
  const stats = (sim: Simulation) => sim.snapshot().stats;

  it('hanno tutti una pausa automatica e stanno nel loro gruppo', () => {
    const adv = EXAMPLES.filter((e) => e.advanced);
    expect(adv.map((e) => e.id)).toEqual(['saw-jitter', 'adv-riordino', 'adv-copie', 'sr-giro']);
    for (const e of adv) expect(e.stopAt).toBeGreaterThan(0);
  });

  it('Stop-and-Wait con jitter: timeout prematuro, duplicato scartato, ACK ignorato', () => {
    const sim = run('saw-jitter');
    const s = stats(sim);
    expect(s.lost).toBe(0);
    expect(s.timeouts).toBeGreaterThan(0);
    expect(s.retransmittedArrived).toBeGreaterThan(0);
    expect(s.multipleArrivals).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.duplicate').length).toBeGreaterThan(0);
    expect(traces(sim, 'sender.ackIgnored').length).toBeGreaterThan(0);
    expect(s.deliveryErrors).toBe(0);
  });

  it('riordino: Selective Repeat ritrasmette meno e consegna di più, nessuno sbaglia', () => {
    const ex = exampleById('adv-riordino')!;
    const runAs = (protocol: 'gbn' | 'sr') => {
      const ui = decodeState('#' + ex.hash.replace('p=gbn', `p=${protocol}`));
      expect(isWrapRisk(ui.config)).toBe(false);
      const sim = new Simulation(structuredClone(ui.config));
      sim.setAutoEmission(true);
      sim.advanceTo(ex.stopAt!);
      return stats(sim);
    };
    const gbn = runAs('gbn');
    const sr = runAs('sr');
    expect(gbn.lost + sr.lost).toBe(0);
    expect(sr.retransmissions).toBeLessThan(gbn.retransmissions);
    expect(sr.delivered).toBeGreaterThan(gbn.delivered);
    expect(gbn.deliveryErrors + sr.deliveryErrors).toBe(0);
  });

  it('copie: il receiver scarta la copia, il sender ignora l’ACK copiato', () => {
    const sim = run('adv-copie');
    expect(isWrapRisk(sim.config)).toBe(false);
    expect(stats(sim).copies).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.duplicate').length).toBeGreaterThan(0);
    expect(traces(sim, 'sender.ackIgnored').length).toBeGreaterThan(0);
    expect(stats(sim).deliveryErrors).toBe(0);
  });

  it('giro dei numeri: senza perdite un frame vecchio è consegnato come nuovo', () => {
    const sim = run('sr-giro');
    expect(isWrapRisk(sim.config)).toBe(true);
    expect(stats(sim).lost).toBe(0);
    expect(stats(sim).deliveryErrors).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.buffer').some((e) => e.params.abs === 8)).toBe(true);
  });
});
