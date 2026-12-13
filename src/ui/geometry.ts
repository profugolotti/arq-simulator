import type { Flight } from '../channel/channel';
import type { ReceiverView, SenderView, Time } from '../core';

/** Geometria dell'area di simulazione (unità SVG = px a scala 1). */
export const G = {
  pitch: 38,
  slotW: 30,
  slotH: 56,
  frameW: 28,
  frameH: 44,
  senderY: 84,
  receiverY: 460,
  height: 540,
  gutter: 120,
} as const;

export const colX = (abs: number): number => abs * G.pitch;

export type SenderSlotState = 'acked' | 'sent' | 'usable' | 'blocked';
export type ReceiverSlotState = 'delivered' | 'error' | 'buffered' | 'expected' | 'outside';

export function senderSlotState(abs: number, v: SenderView): SenderSlotState {
  if (abs < v.base || v.acked.has(abs)) return 'acked';
  if (abs < v.nextSeq) return 'sent';
  if (abs < v.base + v.window) return 'usable';
  return 'blocked';
}

export function receiverSlotState(
  abs: number,
  v: ReceiverView,
  wrong: ReadonlySet<number>,
): ReceiverSlotState {
  if (abs < v.base) return wrong.has(abs) ? 'error' : 'delivered';
  if (v.buffered.has(abs)) return 'buffered';
  if (abs < v.base + v.window) return 'expected';
  return 'outside';
}

/** Ordinata di partenza e di arrivo di un frame (bordo superiore del rettangolo). */
export function flightEnds(from: Flight['from']): { y0: number; y1: number } {
  const top = G.senderY + G.slotH + 4;
  const bottom = G.receiverY - G.frameH - 4;
  return from === 'sender' ? { y0: top, y1: bottom } : { y0: bottom, y1: top };
}

/**
 * Punto di ancoraggio di un frame: da (t0, y0) si muove in linea retta fino a (arriveAt, y1).
 * Quando il frame viene accelerato o rallentato si crea un nuovo ancoraggio nella posizione corrente,
 * così il frame non "salta".
 */
export interface Anchor {
  t0: Time;
  y0: number;
}

/** Posizione del frame dentro la casella della stazione che lo trasmette. */
export function slotY(from: Flight['from']): number {
  return from === 'sender'
    ? G.senderY + (G.slotH - G.frameH) / 2
    : G.receiverY + (G.slotH - G.frameH) / 2;
}

/** Il viaggio vero e proprio inizia quando l'ultimo bit è uscito (txEnd). */
export function initialAnchor(f: Flight): Anchor {
  return { t0: f.txEnd, y0: flightEnds(f.from).y0 };
}

/**
 * Durante la trasmissione (txStart…txEnd) il frame esce dalla casella; poi si propaga fino
 * all'altra stazione. Così il frame successivo parte esattamente quando il precedente è uscito.
 */
export function flightY(f: Flight, anchor: Anchor, now: Time): number {
  const { y0, y1 } = flightEnds(f.from);
  if (now < anchor.t0 && anchor.t0 === f.txEnd) {
    const tx = f.txEnd - f.txStart;
    const p = tx <= 0 ? 1 : Math.max(0, (now - f.txStart) / tx);
    return slotY(f.from) + (y0 - slotY(f.from)) * p;
  }
  const span = f.arriveAt - anchor.t0;
  if (span <= 0) return y1;
  const p = Math.min(1, Math.max(0, (now - anchor.t0) / span));
  return anchor.y0 + (y1 - anchor.y0) * p;
}

/** Nuovo ancoraggio dopo un retime: la posizione resta quella attuale. */
export function reanchor(before: Flight, anchor: Anchor, now: Time): Anchor {
  return { t0: now, y0: flightY(before, anchor, now) };
}

/**
 * Tempi del canale usati dall'interfaccia: non sono parametri modificabili.
 * La propagazione è fissa (il ritmo si regola con la velocità di simulazione) e il tempo di
 * trasmissione è quello che serve a far partire ogni frame appena il precedente è uscito,
 * con uno spazio minimo fra i due.
 */
export const PROPAGATION_DELAY = 1500;
const FRAME_GAP = 4;
export const TRANSMISSION_TIME = Math.round(
  (PROPAGATION_DELAY * (G.frameH + FRAME_GAP)) /
    (flightEnds('sender').y1 - flightEnds('sender').y0),
);
