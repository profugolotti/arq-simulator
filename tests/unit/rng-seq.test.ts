import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { findAbs, toSeq } from '../../src/core/seq';

describe('RNG con seme', () => {
  it('stesso seme, stessa sequenza', () => {
    const a = createRng(7);
    const b = createRng(7);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });
  it('valori in [0,1)', () => {
    const r = createRng(123);
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('fork: stesse chiavi, stessi numeri, qualunque cosa sia stata estratta prima', () => {
    const a = createRng(7);
    const b = createRng(7);
    b.next();
    b.next();
    expect(a.fork([0, 3, 1]).next()).toBe(b.fork([0, 3, 1]).next());
    expect(a.fork([0, 3, 1]).next()).not.toBe(a.fork([0, 3, 2]).next());
    expect(createRng(8).fork([0, 3, 1]).next()).not.toBe(a.fork([0, 3, 1]).next());
  });
  it('chance(0) è sempre falso, chance(1) sempre vero', () => {
    const r = createRng(1);
    for (let i = 0; i < 100; i++) {
      expect(r.chance(0)).toBe(false);
      expect(r.chance(1)).toBe(true);
    }
  });
});

describe('numeri di sequenza su k bit', () => {
  it('toSeq riduce modulo 2^k', () => {
    expect([0, 1, 2, 3, 4, 5, 8, 9].map((a) => toSeq(a, 2))).toEqual([0, 1, 2, 3, 0, 1, 0, 1]);
  });
  it('findAbs interpreta il numero rispetto alla finestra', () => {
    expect(findAbs(1, 4, 8, 2)).toBe(5);
    expect(findAbs(3, 4, 6, 2)).toBeUndefined();
    expect(findAbs(3, -2, 2, 2)).toBeUndefined();
  });
});
