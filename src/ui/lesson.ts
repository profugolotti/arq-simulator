/**
 * Modalità lezione "cosa succede adesso?" (F7): quali domande valgono per la corsa in atto e in
 * che ordine si pongono. Nessun DOM: app.ts ferma il tempo, mostra la domanda e passa le risposte.
 */
import type { Example, Question } from './examples';
import type { MessageKey } from './i18n';
import { decodeState, type UiState } from './url-state';

/** Testi di una domanda: `q.<esempio>.<n>`, `.a1`…, `.why`. */
export const questionKey = (id: string, n: number, part?: string): MessageKey =>
  `q.${id}.${n}${part ? `.${part}` : ''}` as MessageKey;

/** JSON con le chiavi in ordine: due corse con gli stessi parametri e azioni hanno la stessa firma. */
export function signature(ui: Pick<UiState, 'config' | 'actions'>): string {
  const sorted = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sorted);
    if (v && typeof v === 'object')
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .filter(([, x]) => x !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([k, x]) => [k, sorted(x)]),
      );
    return v;
  };
  return JSON.stringify(sorted({ config: ui.config, actions: ui.actions }));
}

/** Stato del link dell'esempio nella variante `when` (chiavi del link sostituite). */
export function variantState(ex: Example, when?: Question['when']): UiState {
  const q = new URLSearchParams(ex.hash);
  for (const [k, v] of Object.entries(when ?? {})) q.set(k, v);
  return decodeState('#' + q.toString());
}

/** Numeri (da 1) delle domande che valgono per la corsa `ui`: nessuna se è stata cambiata. */
export function questionsFor(ex: Example, ui: Pick<UiState, 'config' | 'actions'>): number[] {
  const sig = signature(ui);
  return (ex.questions ?? []).flatMap((q, i) =>
    signature(variantState(ex, q.when)) === sig ? [i + 1] : [],
  );
}

/** Le domande di una corsa: la prossima da porre, quella aperta, le risposte date. */
export class Lesson {
  private queue: number[];
  /** Domanda aperta (numero da 1) e, dopo la risposta, la scelta. */
  current: { n: number; choice?: number } | undefined;
  private results: boolean[] = [];
  readonly total: number;

  constructor(
    readonly example: Example,
    numbers: readonly number[],
  ) {
    this.queue = [...numbers].sort((a, b) => this.question(a).at - this.question(b).at);
    this.total = numbers.length;
  }

  question(n: number): Question {
    return this.example.questions![n - 1]!;
  }

  /** Istante della prossima domanda; nessuno mentre una domanda è aperta. */
  nextAt(): number | undefined {
    if (this.current) return undefined;
    const n = this.queue[0];
    return n === undefined ? undefined : this.question(n).at;
  }

  /** Una domanda aperta senza risposta: il tempo non deve avanzare. */
  get blocking(): boolean {
    return this.current !== undefined && this.current.choice === undefined;
  }

  /** Apre la prossima domanda e ne restituisce il numero. */
  open(): number {
    const n = this.queue.shift()!;
    this.current = { n };
    return n;
  }

  /** Registra la risposta (una sola per domanda); true se è giusta. */
  answer(choice: number): boolean {
    const c = this.current!;
    const right = choice === this.question(c.n).correct;
    if (c.choice === undefined) {
      c.choice = choice;
      this.results.push(right);
    }
    return right;
  }

  /** Chiude la domanda a cui si è risposto: si riprende. */
  close(): void {
    if (!this.blocking) this.current = undefined;
  }

  /** La corsa è cambiata (un frame eliminato o rallentato): niente più domande. */
  suspend(): void {
    this.queue = [];
  }

  /** Numero d'ordine della domanda aperta fra quelle della corsa (1, 2…). */
  get position(): number {
    return this.results.length + (this.blocking ? 1 : 0);
  }

  get asked(): number {
    return this.results.length;
  }

  get right(): number {
    return this.results.filter(Boolean).length;
  }
}
