import type { Flight } from '../channel/channel';
import type { Frame, ReceiverView, SenderView, Side, Time } from '../core';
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

/** TCP: a sinistra c'è il riquadro con le variabili, che toglie alle code circa 4 caselle. */
export const TCP_GUTTER = G.gutter + 4 * G.pitch;

/** 'confirmed': riscontrato ma ancora nella finestra (Selective Repeat, ACK fuori ordine). */
export type SenderSlotState = 'acked' | 'confirmed' | 'sent' | 'usable' | 'blocked';
export type ReceiverSlotState =
  'delivered' | 'error' | 'unread' | 'buffered' | 'expected' | 'outside';

export function senderSlotState(abs: number, v: SenderView): SenderSlotState {
  if (abs < v.base) return 'acked';
  if (v.acked.has(abs)) return 'confirmed';
  if (abs < v.nextSeq) return 'sent';
  if (abs < v.base + v.window) return 'usable';
  return 'blocked';
}

export function receiverSlotState(
  abs: number,
  v: ReceiverView,
  wrong: ReadonlySet<number>,
): ReceiverSlotState {
  // TCP con lettura lenta: ricevuti in ordine, in attesa che l'applicazione li legga
  const read = v.read ?? v.base;
  if (abs < v.base && abs >= read) return 'unread';
  if (abs < v.base) return wrong.has(abs) ? 'error' : 'delivered';
  if (v.buffered.has(abs)) return 'buffered';
  // il buffer del receiver parte dal primo segmento non letto
  if (abs < read + v.window) return 'expected';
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

/**
 * TCP: l'ACK è una pastiglia verticale, stretta come un segmento, con il testo più piccolo
 * (11 px) ruotato come i numeri dei segmenti: così non invade le colonne vicine.
 */
export const VACK = { w: 20, pad: 6 } as const;
/** Larghezza media di un carattere monospazio a 11 px. */
export const SMALL_CHAR_W = 6.7;

/** Pastiglia dell'ACK: larga (o, in verticale, alta) quanto il numero e l'eventuale "dup n". */
export interface AckLayout {
  w: number;
  h: number;
  /** Centro del numero (se duplicato) e del testo "dup". */
  numX: number;
  dupX: number;
  dupText: string;
  /** TCP con SACK (F8): "S800–900 +1", il primo blocco e quanti altri; vuoto senza blocchi. */
  sackText: string;
}

/**
 * F8: blocchi SACK in breve, per la pastiglia e il diagramma: il primo (il più recente) e "+n"
 * per gli altri, che si leggono per intero nel registro e nel suggerimento.
 */
export function sackLabel(sack: Frame['sack']): string {
  if (!sack?.length) return '';
  const [start, end] = sack[0]!;
  return `S${start}–${end}${sack.length > 1 ? ` +${sack.length - 1}` : ''}`;
}

/** F8: tutti i blocchi SACK, "800–900, 1000–1100" (registro, suggerimenti, aria-label). */
export const sackBlocks = (sack: Frame['sack']): string =>
  (sack ?? []).map(([start, end]) => `${start}–${end}`).join(', ');

export function ackPill(
  seq: number | string,
  duplicate: boolean,
  dupCount?: number,
  vertical = false,
  sackText = '',
): AckLayout {
  // TCP con lettura lenta: "400 w300", numero e finestra annunciata
  const digits = String(seq).length;
  const dupText = dupCount !== undefined ? `dup ${dupCount}` : 'dup';
  if (vertical) {
    // testo ruotato: "400 dup 2 S500–600", un solo rigo lungo la pastiglia
    const chars = digits + (duplicate ? 1 + dupText.length : 0);
    const sackW = sackText ? (1 + sackText.length) * DUP_CHAR_W : 0;
    const h = Math.round(chars * SMALL_CHAR_W + sackW + 2 * VACK.pad);
    return { w: VACK.w, h, numX: VACK.w / 2, dupX: VACK.w / 2, dupText, sackText };
  }
  const h = ACK.h;
  // numeri corti e "dup" semplice: la pastiglia di sempre
  if (digits <= 2 && dupCount === undefined) {
    return {
      w: ACK.w,
      h,
      numX: duplicate ? ACK.numX : ACK.w / 2,
      dupX: ACK.dupX,
      dupText,
      sackText,
    };
  }
  const numW = digits * DIGIT_W;
  const pad = 7;
  if (!duplicate) {
    const w = Math.max(ACK.w, numW + 2 * pad);
    return { w, h, numX: w / 2, dupX: 0, dupText, sackText };
  }
  const dupW = dupText.length * DUP_CHAR_W;
  const w = pad + numW + 5 + dupW + pad;
  return { w, h, numX: pad + numW / 2, dupX: pad + numW + 5 + dupW / 2, dupText, sackText };
}

/** Come si scrive l'ACK: in verticale (TCP) e con la finestra annunciata (lettura lenta). */
export interface AckStyle {
  vertical: boolean;
  window: boolean;
}

/**
 * Scritta della pastiglia di un segmento di controllo, o undefined per dati e ACK puri. Il client
 * scrive il suo numero (SYN 0, FIN 601); il server, che negli altri ACK scrive il riscontro,
 * scrive tutti e due: "SYN 0 ACK 1", "FIN 1 ACK 602".
 */
export function controlLabel(frame: Frame, from: Side): string | undefined {
  if (frame.rst) return 'RST';
  if (!frame.syn && !frame.fin) return undefined;
  const flag = frame.syn ? 'SYN' : 'FIN';
  if (from === 'sender') return `${flag} ${frame.seq}`;
  return `${flag} ${frame.ownSeq ?? 0} ACK ${frame.seq}`;
}

/** Nome breve del segmento per il registro: SYN, SYN-ACK, FIN, RST, DATA o ACK. */
export function segmentKind(frame: Frame): string {
  if (frame.rst) return 'RST';
  if (frame.syn) return frame.kind === 'ack' ? 'SYN-ACK' : 'SYN';
  if (frame.fin) return 'FIN';
  return frame.kind === 'data' ? 'DATA' : 'ACK';
}

export const ackLabel = (f: Flight, s: AckStyle): string =>
  controlLabel(f.frame, f.from) ??
  (s.window && f.frame.window !== undefined
    ? `${f.frame.seq} w${f.frame.window}`
    : // SR con finestra del receiver < N: "≤3" riscontra tutti i frame fino al 3
      `${f.frame.cumulative ? '≤' : ''}${f.frame.seq}`);

export const ackLayoutOf = (f: Flight, s: AckStyle): AckLayout =>
  ackPill(
    ackLabel(f, s),
    f.frame.duplicate === true,
    f.frame.dupCount,
    s.vertical,
    sackLabel(f.frame.sack),
  );

/** Altezza della pastiglia sul canale (per i frame dati non serve: vale quella di sempre). */
export const markerHeight = (f: Flight, s: AckStyle): number =>
  isMarker(f) ? ackLayoutOf(f, s).h : ACK.h;

/**
 * L'ACK è un segnale puntiforme, disegnato a misura fissa. Così anche SYN, FIN e RST di TCP
 * (F9): sono solo intestazione, lunghi come un ACK, anche quando li manda il client.
 */
export const isMarker = (f: Flight): boolean => isControl(f.frame) || f.frame.kind === 'ack';

/** F9: segmento di controllo della connessione (SYN, SYN-ACK, FIN, RST). */
export const isControl = (frame: Frame): boolean =>
  frame.syn === true || frame.fin === true || frame.rst === true;

/**
 * Segmento scartato dalla coda del collo di bottiglia: non è mai partito, lo si disegna come
 * un mozzicone appena sotto i numeri delle caselle, con la crocetta.
 */
export const OVERFLOW_BOX: Box = { y: G.senderY + G.slotH + 27, h: 16 };
/** Ordinata delle etichette temporanee del sender: sotto i numeri e sotto il mozzicone. */
export const SENDER_NOTE_Y = G.senderY + G.slotH + 58;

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

const travel = (f: Flight, markerH: number): number => (isMarker(f) ? SPAN - markerH : SPAN);

/** Distanza percorsa dalla coda del frame (per l'ACK: dalla pastiglia, alta `markerH`). */
export function tailDistance(
  f: Flight,
  anchor: Anchor,
  now: Time,
  markerH: number = ACK.h,
): number {
  if (now <= anchor.t0) return anchor.s0;
  const span = f.arriveAt - anchor.t0;
  if (span <= 0) return travel(f, markerH);
  const p = Math.min(1, (now - anchor.t0) / span);
  return anchor.s0 + (travel(f, markerH) - anchor.s0) * p;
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
export function flightBox(f: Flight, anchor: Anchor, now: Time, markerH: number = ACK.h): Box {
  const tail = tailDistance(f, anchor, now, markerH);
  if (isMarker(f)) {
    const y = f.from === 'sender' ? CHANNEL.top + tail : CHANNEL.bottom - markerH - tail;
    return { y, h: markerH };
  }
  const len = frameLength(f);
  const tx = f.txEnd - f.txStart;
  const out = now < f.txEnd && tx > 0 ? len * Math.max(0, (now - f.txStart) / tx) : len;
  const head = Math.min(SPAN, tail + out);
  const h = Math.max(0, head - tail);
  return f.from === 'sender' ? { y: CHANNEL.top + tail, h } : { y: CHANNEL.bottom - head, h };
}

/** Nuovo ancoraggio dopo un retime: la posizione resta quella attuale. */
export function reanchor(
  before: Flight,
  anchor: Anchor,
  now: Time,
  markerH: number = ACK.h,
): Anchor {
  // ancora in trasmissione: il viaggio della coda non è iniziato, cambia solo l'arrivo
  if (now < before.txEnd) return anchor;
  return { t0: now, s0: tailDistance(before, anchor, now, markerH) };
}

/** Colorazione in successione delle caselle riscontrate: un passo e la durata massima (ms). */
export const SWEEP_STEP = 70;
export const SWEEP_MAX = 350;

/**
 * Animazione dell'ACK cumulativo: quando la base del sender avanza, le caselle appena
 * riscontrate passano a "Riscontrato" una dopo l'altra e solo alla fine il bordo sinistro della
 * finestra le lascia. Le caselle già "Confermate" (Selective Repeat) cambiano subito, senza
 * passo. Un nuovo avanzamento durante l'animazione completa all'istante quella in corso.
 * Il tempo è quello reale (ms), non quello della simulazione: è solo disegno.
 */
export class AckSweep {
  private base: number | undefined;
  private from = 0;
  private order: number[] = [];
  private start = 0;
  private step = 0;

  /**
   * Nuova base del sender. `confirmed`: le caselle confermate nel frame precedente;
   * `instant`: niente animazione (riduci animazioni, salto della vista).
   */
  update(base: number, confirmed: ReadonlySet<number>, now: number, instant = false): void {
    if (this.base === undefined || base < this.base || instant) {
      this.reset(base);
      return;
    }
    if (base === this.base) return;
    const order: number[] = [];
    for (let a = this.base; a < base; a++) if (!confirmed.has(a)) order.push(a);
    this.from = this.base;
    this.base = base;
    this.order = order;
    this.start = now;
    this.step = order.length > 0 ? Math.min(SWEEP_STEP, SWEEP_MAX / order.length) : 0;
  }

  reset(base?: number): void {
    this.base = base;
    this.from = base ?? 0;
    this.order = [];
  }

  /** La casella è riscontrata ma non ancora colorata. */
  pending(abs: number, now: number): boolean {
    const i = this.order.indexOf(abs);
    return i >= 0 && now < this.start + i * this.step;
  }

  /** Dove sta il bordo sinistro della finestra del sender. */
  windowBase(now: number): number {
    const base = this.base ?? 0;
    return now < this.start + this.order.length * this.step ? this.from : base;
  }
}
