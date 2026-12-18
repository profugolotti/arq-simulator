import { describe, expect, it } from 'vitest';
import { theoreticalUtilization } from '../../src/core';
import { distanceOf } from '../../src/ui/distance';
import { checkAnswer, EXERCISES, parseAnswer } from '../../src/ui/exercises';
import { en } from '../../src/ui/i18n/en';
import { it as itText } from '../../src/ui/i18n/it';
import { decodeState } from '../../src/ui/url-state';

/** Il minimo k con `ok(k)`. */
const minK = (ok: (k: number) => boolean) => [1, 2, 3, 4, 5, 6, 7, 8].find(ok)!;

/**
 * La risposta di ogni esercizio ricalcolata dai parametri del suo link: così "Prova nel
 * simulatore" mostra proprio il caso dell'esercizio.
 */
const EXPECTED: Record<string, (c: ReturnType<typeof decodeState>['config']) => number> = {
  'saw-u': (c) => 100 * theoreticalUtilization(1, distanceOf(c.channel)),
  // T_prop = 9 ms, T_tx = 2 ms
  'saw-a': (c) => (distanceOf(c.channel) === 9 / 2 ? 4.5 : NaN),
  'saw-amax': (c) =>
    theoreticalUtilization(1, distanceOf(c.channel)) === 0.25 ? distanceOf(c.channel) : NaN,
  'gbn-u': (c) => 100 * theoreticalUtilization(c.window, distanceOf(c.channel)),
  // la più piccola finestra con U = 100 %, ed è quella del link
  'gbn-ws': (c) => {
    const ws = Math.ceil(1 + 2 * distanceOf(c.channel));
    return theoreticalUtilization(ws - 1, distanceOf(c.channel)) < 1 && ws === c.window ? ws : NaN;
  },
  'gbn-k': (c) => {
    const k = minK((k) => c.window <= 2 ** k - 1);
    return k === c.seqBits && c.window === 1 + 2 * distanceOf(c.channel) ? k : NaN;
  },
  // senza wr= nel link Wr = Ws, come dice il testo
  'sr-k': (c) => {
    const k = minK((k) => 2 * c.window <= 2 ** k);
    return k === c.seqBits && c.receiverWindow === undefined ? k : NaN;
  },
};

describe('esercizi', () => {
  it.each(EXERCISES.map((e) => [e.id, e] as const))(
    '%s: la risposta segue dai parametri del link',
    (id, ex) => {
      const c = decodeState('#' + ex.hash).config;
      expect(EXPECTED[id], id).toBeDefined();
      expect(EXPECTED[id]!(c)).toBeCloseTo(ex.answer, 6);
      expect(c.channel.lossData).toBe(0);
      expect(c.channel.lossAck).toBe(0);
    },
  );

  it('si scrive con la virgola o il punto, con o senza %', () => {
    expect(parseAnswer('33,3')).toBe(33.3);
    expect(parseAnswer(' 33.3 % ')).toBe(33.3);
    expect(parseAnswer('20%')).toBe(20);
    expect(parseAnswer('')).toBeUndefined();
    expect(parseAnswer('1/3')).toBeUndefined();
    expect(parseAnswer('4,5,1')).toBeUndefined();
    const gbn = EXERCISES.find((e) => e.id === 'gbn-u')!;
    expect(checkAnswer(gbn, '33,3')).toBe('right');
    expect(checkAnswer(gbn, '33')).toBe('right');
    expect(checkAnswer(gbn, '25')).toBe('wrong');
    expect(checkAnswer(gbn, 'un terzo')).toBe('invalid');
    const k = EXERCISES.find((e) => e.id === 'gbn-k')!;
    expect(checkAnswer(k, '4')).toBe('right');
    expect(checkAnswer(k, '4,4')).toBe('wrong');
  });

  it.each([
    ['it', itText],
    ['en', en],
  ] as const)('%s: testo e soluzione per ogni esercizio, niente di più', (_, d) => {
    const dict = d as Record<string, string>;
    const common = [
      'title',
      'intro',
      'answer',
      'answer.aria',
      'check',
      'right',
      'wrong',
      'invalid',
      'solution',
      'try',
    ];
    const expected = new Set([
      ...common.map((k) => `xr.${k}`),
      ...EXERCISES.flatMap((e) => [`xr.${e.id}`, `xr.${e.id}.why`]),
    ]);
    for (const k of expected) expect(dict[k], k).toBeTypeOf('string');
    expect(Object.keys(dict).filter((k) => k.startsWith('xr.') && !expected.has(k))).toEqual([]);
  });
});
