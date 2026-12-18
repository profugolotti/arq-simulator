/**
 * Esercizi con soluzione numerica (F10) nella finestra "Distanza, tempi e utilizzo": si calcola,
 * si verifica la risposta e poi si controlla nel simulatore con i parametri del link. Testi in
 * `xr.<esercizio>` (il testo) e `xr.<esercizio>.why` (la soluzione).
 */
export interface Exercise {
  id: string;
  /** Risposta giusta, nell'unità dell'esercizio. */
  answer: number;
  /** Scarto ammesso, per i risultati arrotondati (per esempio 33,3 %). */
  tolerance: number;
  /** Unità scritta accanto alla casella, se c'è. */
  unit?: '%';
  /** Parametri del link "Prova nel simulatore", senza palette, lingua e velocità. */
  hash: string;
}

const NO_LOSS = 'ld=0&la=0';

export const EXERCISES: readonly Exercise[] = [
  // U = 1 / (1 + 2·2) = 20 %
  { id: 'saw-u', answer: 20, tolerance: 0.5, unit: '%', hash: `p=saw&a=2&${NO_LOSS}` },
  // a = T_prop / T_tx = 9 / 2
  { id: 'saw-a', answer: 4.5, tolerance: 0, hash: `p=saw&a=4.5&${NO_LOSS}` },
  // 1 / (1 + 2a) = 1/4: a = 1,5
  { id: 'saw-amax', answer: 1.5, tolerance: 0, hash: `p=saw&a=1.5&${NO_LOSS}` },
  // U = 4 / (1 + 11) = 33,3 %
  {
    id: 'gbn-u',
    answer: 100 / 3,
    tolerance: 0.5,
    unit: '%',
    hash: `p=gbn&k=3&n=4&a=5.5&${NO_LOSS}`,
  },
  // Ws ≥ 1 + 2·3 = 7
  { id: 'gbn-ws', answer: 7, tolerance: 0, hash: `p=gbn&k=3&n=7&a=3&${NO_LOSS}` },
  // Ws = 9 ≤ 2^k − 1: k = 4
  { id: 'gbn-k', answer: 4, tolerance: 0, hash: `p=gbn&k=4&n=9&a=4&${NO_LOSS}` },
  // Ws + Wr = 18 ≤ 2^k: k = 5
  { id: 'sr-k', answer: 5, tolerance: 0, hash: `p=sr&k=5&n=9&a=4&${NO_LOSS}` },
];

/** Numero scritto dallo studente: virgola o punto, "%" facoltativo; undefined se non è un numero. */
export function parseAnswer(text: string): number | undefined {
  const s = text.trim().replace(/\s*%$/, '').replace(',', '.');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return undefined;
  return Number(s);
}

/** Esito della verifica: giusta, sbagliata o non leggibile. */
export function checkAnswer(ex: Exercise, text: string): 'right' | 'wrong' | 'invalid' {
  const x = parseAnswer(text);
  if (x === undefined) return 'invalid';
  return Math.abs(x - ex.answer) <= ex.tolerance + 1e-9 ? 'right' : 'wrong';
}
