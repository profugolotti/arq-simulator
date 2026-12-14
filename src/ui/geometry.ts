import type { Flight } from '../channel/channel';
import type { ReceiverView, SenderView, Time } from '../core';
import { DISTANCE, PROPAGATION_DELAY } from './distance';

/** Geometria dell'area di simulazione (unità SVG = px a scala 1). */
export const G = {
  pitch: 38,
  slotW: 30,
  slotH: 56,
  frameW: 28,
  senderY: 84,
  receiverY: 460,
  height: 550,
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

/**
 * Il canale: il frame esce sotto la casella del sender ed entra sopra quella del receiver.
 * Un millisecondo di viaggio corrisponde sempre allo stesso numero di pixel, quindi un frame
 * lungo T_tx occupa SPAN / a pixel: con a = 5,5 ne stanno in fila circa cinque e mezzo.
 */
export const CHANNEL = { top: G.senderY + G.slotH + 4, bottom: G.receiverY - 4 } as const;
const SPAN = CHANNEL.bottom - CHANNEL.top;
export const PX_PER_MS = SPAN / PROPAGATION_DELAY;
/** Spazio visibile fra due frame consecutivi. */
export const FRAME_GAP = 4;

/** Larghezza media di una cifra del numero di un frame (monospazio, 14 px). */
export const DIGIT_W = 8.4;
/** Spazio occupato da un numero scritto in verticale (TCP), con un piccolo margine. */
export const verticalSpace = (digits: number): number => digits * DIGIT_W + 6;
/** Cifre dei numeri in byte di TCP che devono stare nel segmento (fino a 99 900). */
export const TCP_LABEL_DIGITS = 5;

/**
 * Distanza massima (a, a passi del cursore) per TCP: oltre, il segmento in volo è più corto del
 * suo numero in byte scritto in verticale, che quindi non si vedrebbe.
 */
export const TCP_MAX_DISTANCE =
  Math.floor(SPAN / (verticalSpace(TCP_LABEL_DIGITS) + FRAME_GAP) / DISTANCE.step) * DISTANCE.step;
/**
 * L'ACK ha lunghezza zero: lo si disegna come una pastiglia di misura fissa, centrata sulla
 * colonna. Nel duplicato il numero sta a sinistra (numX) e la scritta "dup" a destra (dupX).
 */
export const ACK = { w: 36, h: 22, x: -3, numX: 11, dupX: 25 } as const;

/** Larghezza media di un carattere del testo "dup" (9 px). */
const DUP_CHAR_W = 5.6;

/** Pastiglia dell'ACK: larga quanto il numero (TCP: byte) e l'eventuale "dup n". */
export interface AckLayout {
  w: number;
  /** Centro del numero (se duplicato) e del testo "dup". */
  numX: number;
  dupX: number;
  dupText: string;
}

export function ackPill(seq: number, duplicate: boolean, dupCount?: number): AckLayout {
  const digits = String(seq).length;
  const dupText = dupCount !== undefined ? `dup ${dupCount}` : 'dup';
  // numeri corti e "dup" semplice: la pastiglia di sempre
  if (digits <= 2 && dupCount === undefined) {
    return { w: ACK.w, numX: duplicate ? ACK.numX : ACK.w / 2, dupX: ACK.dupX, dupText };
  }
  const numW = digits * DIGIT_W;
  const pad = 7;
  if (!duplicate) {
    const w = Math.max(ACK.w, numW + 2 * pad);
    return { w, numX: w / 2, dupX: 0, dupText };
  }
  const dupW = dupText.length * DUP_CHAR_W;
  const w = pad + numW + 5 + dupW + pad;
  return { w, numX: pad + numW / 2, dupX: pad + numW + 5 + dupW / 2, dupText };
}

/** L'ACK (o un frame di lunghezza nulla) è un segnale puntiforme, disegnato a misura fissa. */
export const isMarker = (f: Flight): boolean => f.frame.kind === 'ack' || frameLength(f) <= 0;

/** Lunghezza del frame in pixel: proporzionale al tempo di trasmissione. */
export function frameLength(f: Flight): number {
  return Math.max(0, (f.txEnd - f.txStart) * PX_PER_MS - FRAME_GAP);
}

/**
 * Punto di ancoraggio: da (t0, s0) la coda del frame (o l'ACK) avanza in linea retta fino
 * all'altra stazione, dove arriva in `arriveAt`. `s` è la distanza percorsa dal bordo di
 * partenza. Quando il frame viene accelerato o rallentato si crea un nuovo ancoraggio nella
 * posizione corrente, così il frame non "salta".
 */
export interface Anchor {
  t0: Time;
  s0: number;
}

/** Il viaggio della coda inizia quando l'ultimo bit è uscito (txEnd). */
export function initialAnchor(f: Flight): Anchor {
  return { t0: f.txEnd, s0: 0 };
}

const travel = (f: Flight): number => (isMarker(f) ? SPAN - ACK.h : SPAN);

/** Distanza percorsa dalla coda del frame (per l'ACK: dalla pastiglia). */
export function tailDistance(f: Flight, anchor: Anchor, now: Time): number {
  if (now <= anchor.t0) return anchor.s0;
  const span = f.arriveAt - anchor.t0;
  if (span <= 0) return travel(f);
  const p = Math.min(1, (now - anchor.t0) / span);
  return anchor.s0 + (travel(f) - anchor.s0) * p;
}

/** Rettangolo occupato dal frame sul canale (ordinata del bordo superiore e altezza). */
export interface Box {
  y: number;
  h: number;
}

/**
 * Modello "testa e coda": durante la trasmissione (txStart…txEnd) il frame esce dalla casella
 * e si allunga; poi viaggia con lunghezza costante; all'arrivo la testa entra nella casella
 * dell'altra stazione e il frame si accorcia fino a sparire in `arriveAt`.
 */
export function flightBox(f: Flight, anchor: Anchor, now: Time): Box {
  const tail = tailDistance(f, anchor, now);
  if (isMarker(f)) {
    const y = f.from === 'sender' ? CHANNEL.top + tail : CHANNEL.bottom - ACK.h - tail;
    return { y, h: ACK.h };
  }
  const len = frameLength(f);
  const tx = f.txEnd - f.txStart;
  const out = now < f.txEnd && tx > 0 ? len * Math.max(0, (now - f.txStart) / tx) : len;
  const head = Math.min(SPAN, tail + out);
  const h = Math.max(0, head - tail);
  return f.from === 'sender' ? { y: CHANNEL.top + tail, h } : { y: CHANNEL.bottom - head, h };
}

/** Nuovo ancoraggio dopo un retime: la posizione resta quella attuale. */
export function reanchor(before: Flight, anchor: Anchor, now: Time): Anchor {
  // ancora in trasmissione: il viaggio della coda non è iniziato, cambia solo l'arrivo
  if (now < before.txEnd) return anchor;
  return { t0: now, s0: tailDistance(before, anchor, now) };
}
