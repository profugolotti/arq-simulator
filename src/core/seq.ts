/** Aritmetica dei numeri di sequenza su k bit. */

export const modulus = (seqBits: number): number => 2 ** seqBits;

/** Numero di sequenza trasmesso per l'indice assoluto `abs`. */
export const toSeq = (abs: number, seqBits: number): number => abs % modulus(seqBits);

/**
 * Cerca in [from, to) il primo indice assoluto il cui numero di sequenza vale `seq`.
 * È così che un endpoint reale interpreta un numero modulo 2^k: lo confronta con la propria finestra.
 */
export function findAbs(
  seq: number,
  from: number,
  to: number,
  seqBits: number,
): number | undefined {
  const m = modulus(seqBits);
  for (let a = Math.max(0, from); a < to; a++) if (a % m === seq) return a;
  return undefined;
}
