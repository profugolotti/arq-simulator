/**
 * Scenario: le azioni dell'utente sui frame (elimina, accelera, rallenta), registrate in modo da
 * poterle ripetere. Un frame è identificato da tipo, colonna e n-esima trasmissione, non dall'id
 * del volo: così la stessa azione vale anche cambiando protocollo. L'istante è il punto del
 * viaggio (0 = inizio della trasmissione, 1 = arrivo), non il tempo virtuale.
 */
import type { Flight } from '../channel/channel';
import type { FrameKind, Side, Time } from './types';

export type ActionOp = 'drop' | 'faster' | 'slower';

export interface ScenarioAction {
  op: ActionOp;
  kind: 'data' | 'ack';
  column: number;
  /** 1 = prima trasmissione. */
  attempt: number;
  /** Punto del viaggio in [0, 1], in millesimi. */
  progress: number;
  /** true se l'azione riguarda la copia creata dal canale (duplicazione). */
  copy?: boolean;
  /**
   * La stazione che ha inviato il frame, solo se non è quella abituale per il tipo (dati dal
   * sender, ACK dal receiver): con la connessione TCP (F9) anche il client invia ACK.
   */
  from?: Side;
}

/** La stazione che di solito invia un frame di questo tipo. */
export const usualSender = (kind: FrameKind): Side => (kind === 'data' ? 'sender' : 'receiver');

/** true se l'azione riguarda il volo `f` (tipo, colonna, trasmissione, copia e stazione). */
export function actionMatches(a: ScenarioAction, f: Flight): boolean {
  return (
    a.kind === f.frame.kind &&
    a.column === f.column &&
    a.attempt === f.attempt &&
    !!a.copy === !!f.copy &&
    (a.from ?? usualSender(a.kind)) === f.from
  );
}

/** Fattore di velocità di ogni comando (×2 accelera, ÷2 rallenta). */
export const ACTION_FACTOR: Record<Exclude<ActionOp, 'drop'>, number> = { faster: 2, slower: 0.5 };

/** L'azione `op` eseguita adesso sul volo `f`. */
export function actionOf(f: Flight, now: Time, op: ActionOp): ScenarioAction {
  const span = f.arriveAt - f.txStart;
  const raw = span > 0 ? (now - f.txStart) / span : 0;
  return {
    op,
    kind: f.frame.kind,
    column: f.column,
    attempt: f.attempt,
    progress: Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000,
    ...(f.copy ? { copy: true } : {}),
    ...(f.from !== usualSender(f.frame.kind) ? { from: f.from } : {}),
  };
}

const OP_CODE: Record<ActionOp, string> = { drop: 'x', faster: 'f', slower: 's' };
const MAX_ACTIONS = 200;

/**
 * Forma compatta per il link: "xd3.1.500_fa5.2.310" (azione, tipo, colonna, trasmissione, ‰);
 * una "c" finale indica la copia creata dal canale ("xd3.1.500c"), una "r" finale il frame
 * inviato dall'altra stazione ("xa-1.1.500r": l'ACK del client che completa l'apertura TCP).
 */
export function encodeActions(actions: readonly ScenarioAction[]): string {
  return actions
    .map(
      (a) =>
        `${OP_CODE[a.op]}${a.kind === 'data' ? 'd' : 'a'}${a.column}.${a.attempt}.${Math.round(a.progress * 1000)}${a.copy ? 'c' : ''}${a.from ? 'r' : ''}`,
    )
    .join('_');
}

/** Legge la forma compatta; le voci non valide vengono ignorate. */
export function decodeActions(text: string | null | undefined): ScenarioAction[] {
  if (!text) return [];
  const ops = Object.fromEntries(Object.entries(OP_CODE).map(([k, v]) => [v, k as ActionOp]));
  const out: ScenarioAction[] = [];
  for (const item of text.split('_').slice(0, MAX_ACTIONS)) {
    const m = /^([xfs])([da])(-?\d{1,6})\.(\d{1,4})\.(\d{1,4})(c?)(r?)$/.exec(item);
    if (!m) continue;
    const permille = Number(m[5]);
    const attempt = Number(m[4]);
    if (permille > 1000 || attempt < 1) continue;
    const kind = m[2] === 'd' ? 'data' : 'ack';
    out.push({
      op: ops[m[1]!]!,
      kind,
      column: Number(m[3]),
      attempt,
      progress: permille / 1000,
      ...(m[6] ? { copy: true } : {}),
      ...(m[7] ? { from: usualSender(kind) === 'sender' ? 'receiver' : 'sender' } : {}),
    });
  }
  return out;
}
