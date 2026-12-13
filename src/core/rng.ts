/** Generatore pseudo-casuale con seme (mulberry32): stesso seme, stessa simulazione. */
export interface Rng {
  /** Numero in [0, 1). */
  next(): number;
  /** Numero in [min, max). */
  range(min: number, max: number): number;
  /** true con probabilità p. */
  chance(p: number): boolean;
  /**
   * Generatore indipendente, ricavato dal seme e da alcune chiavi: le stesse chiavi danno sempre
   * gli stessi numeri, qualunque cosa sia stata estratta prima.
   */
  fork(keys: readonly number[]): Rng;
}

/** Mescola il seme con le chiavi (moltiplicazioni e scorrimenti sugli interi a 32 bit). */
function mix(seed: number, keys: readonly number[]): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const k of keys) {
    h = Math.imul(h ^ (k >>> 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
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
    fork: (keys) => createRng(mix(seed, keys)),
  };
}
