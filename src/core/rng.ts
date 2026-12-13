/** Generatore pseudo-casuale con seme (mulberry32): stesso seme, stessa simulazione. */
export interface Rng {
  /** Numero in [0, 1). */
  next(): number;
  /** Numero in [min, max). */
  range(min: number, max: number): number;
  /** true con probabilità p. */
  chance(p: number): boolean;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    chance: (p) => p > 0 && next() < p,
  };
}
