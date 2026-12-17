/**
 * Vista "Diagramma": disegna il modello spazio-tempo in SVG, solo per la parte visibile, e
 * produce l'SVG autonomo da esportare (colori della palette scritti nel file, font generico).
 * Non contiene logica protocollare: legge solo DiagramModel.
 */
import type { Time } from '../core';
import { controlText, formatSeconds, textParams, type ConnInfo } from './format';
import { controlLabel, sackBlocks } from './geometry';
import { NS, type Tr } from './help-dom';
import { reattachTips, setSvgTip } from './tip';
import type { Lang, MessageKey } from './i18n';
import type { Palette } from './palettes';
import {
  frameShape,
  layoutLabels,
  type DiagramFrame,
  type DiagramModel,
  type DiagramNote,
  type DiagramTimer,
  type Point,
} from './diagram-model';

export interface DiagramOptions {
  /** Pixel per millisecondo di tempo virtuale. */
  pxPerMs: number;
}

export interface DiagramContext {
  t: Tr;
  lang: Lang;
  /** Finestra di invio N e di ricezione (1 per Stop-and-Wait e Go-Back-N). */
  window: number;
  receiverWindow: number;
  /** Numeri di sequenza disponibili, 2^k. */
  modulus: number;
  /** Solo TCP: dimensione del segmento; le finestre si scrivono in byte. */
  mss?: number;
  /** Solo TCP con la lettura lenta: gli ACK mostrano la finestra annunciata ("w300"). */
  ackWindow?: boolean;
  /** Solo TCP con la connessione (F9): il SYN consuma lo 0, i dati partono da 1. */
  conn?: ConnInfo;
}

/** Livelli di zoom (px per secondo); il terzo è quello iniziale. */
export const ZOOM_LEVELS = [20, 30, 45, 60, 90, 135, 200];
export const ZOOM_INITIAL = 3;

const PAD = 16;
const FONT = 11;
const LINE = 13;

/** Colore da un token della palette: variabile CSS nella pagina, valore esplicito nel file. */
export type Painter = (token: keyof Palette) => string;
export const cssVar: Painter = (token) =>
  `var(--${token.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())})`;

type Props = Record<string, string | number>;

export class Draw {
  constructor(
    private readonly color: Painter,
    /** Nel file esportato si usano attributi di presentazione, nella pagina lo stile. */
    private readonly asAttributes: boolean,
  ) {}

  el<K extends keyof SVGElementTagNameMap>(
    tag: K,
    parent: Element,
    attrs: Props,
    paint: Props = {},
  ): SVGElementTagNameMap[K] {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    for (const [k, v] of Object.entries(paint)) {
      if (this.asAttributes) e.setAttribute(k, String(v));
      // nello stile una dimensione vuole l'unità: Firefox ignora "font-size: 10" (Chrome no)
      else
        e.style.setProperty(k, k === 'font-size' && typeof v === 'number' ? `${v}px` : String(v));
    }
    parent.append(e);
    return e;
  }

  c(token: keyof Palette): string {
    return this.color(token);
  }

  text(parent: Element, x: number, y: number, text: string, anchor: string, paint: Props = {}) {
    const t = this.el(
      'text',
      parent,
      { x, y, 'text-anchor': anchor },
      { fill: this.c('ink'), 'font-size': FONT, ...paint },
    );
    t.textContent = text;
    return t;
  }
}

/** Colonne orizzontali del disegno, da sinistra a destra. */
interface Columns {
  width: number;
  /** Scala del tempo (etichette allineate a destra). */
  ruler: number;
  /** Etichette delle finestre del sender (allineate a sinistra). */
  sWin: number;
  /** Bordo destro della zona dei timer. */
  lanesRight: number;
  laneW: number;
  /** Etichette "seq n" dei frame dati (allineate a sinistra). */
  seqX: number;
  /** Assi del sender e del receiver. */
  xs: number;
  xr: number;
  /** Etichette delle finestre del receiver (allineate a destra). */
  rWin: number;
}

/** Larghezza stimata di un'etichetta di finestra con `size` numeri di sequenza. */
const winWidth = (size: number) => (size > 8 ? 70 : 14 + size * 14);

/** Spazio riservato alle etichette della finestra del receiver, a destra. */
const rWinWidth = (ctx: DiagramContext) =>
  ctx.conn ? 92 : ctx.receiverWindow === 1 || ctx.mss ? 70 : winWidth(ctx.receiverWindow);

/** Frazione dello spazio fra gli assi ceduta alle etichette (40% a sinistra, 60% a destra). */
const SPAN_CUT = 0.15;
/** Carattere delle etichette di finestra e di stato, un po' più piccolo delle altre. */
const WIN_FONT = 10;
/** Passo fra le righe di finestre e stati: con il carattere a 10 px, 13 era stretto. */
const WIN_LINE = 14;

function columns(width: number, ctx: DiagramContext, lanes: number): Columns {
  const ruler = 40;
  const sWin = 54;
  const lanesRight = sWin + (ctx.mss ? 90 : winWidth(ctx.window)) + 40;
  const rWin = width - 8;
  const rWinW = rWinWidth(ctx);
  const xs0 = lanesRight + 64;
  const xr0 = Math.max(xs0 + 160, rWin - rWinW - 130);
  // assi più vicini: più posto alle etichette dei frame e a quelle delle finestre e degli stati
  const cut = (xr0 - xs0) * SPAN_CUT;
  const xs = xs0 + cut * 0.4;
  const xr = xr0 - cut * 0.6;
  return {
    width,
    ruler,
    sWin,
    lanesRight,
    laneW: Math.min(8, 36 / Math.max(1, lanes)),
    seqX: lanesRight + 8,
    xs,
    xr,
    rWin,
  };
}

/** F9: SYN, SYN-ACK, FIN e RST, disegnati come linee (sono solo intestazione). */
const isControl = (f: DiagramFrame): boolean => f.syn === true || f.fin === true || f.rst === true;

const frameText = (f: DiagramFrame, ctx: DiagramContext) => {
  const t = ctx.t;
  // F9: come la pastiglia della vista Finestre, "SYN 0", "SYN 0 ACK 1"
  const ctl = controlLabel(f, f.from);
  if (ctl !== undefined) return ctl + (f.dup ? ' dup' : '');
  return f.kind === 'data'
    ? t('dg.data', { seq: f.seq })
    : (f.dupCount !== undefined
        ? t('dg.ackDupN', { seq: f.seq, n: f.dupCount })
        : t(f.cum ? 'dg.ackCum' : f.dup ? 'dg.ackDup' : 'dg.ack', { seq: f.seq })) +
        // TCP con la lettura lenta: la finestra annunciata, in byte come nell'intestazione
        // (F8: i blocchi SACK solo nel suggerimento, l'etichetta resterebbe tagliata)
        (ctx.ackWindow && f.window !== undefined ? ` w${f.window}` : '');
};

/** Larghezza media di un carattere delle etichette (11 px, proporzionale). */
const CHAR_W = 6.4;

/** Taglia un'etichetta che supera `width` px, con i puntini di sospensione. */
export function ellipsize(text: string, width: number): string {
  const max = Math.max(1, Math.floor(width / CHAR_W));
  return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…';
}

/** Simbolo dell'esito di un arrivo al receiver, sull'asse del receiver. */
type Outcome = { mark: string; color: keyof Palette; explain: MessageKey };
const OUTCOME: Partial<Record<DiagramNote['code'], Outcome>> = {
  'receiver.accept': { mark: '✓', color: 'ink', explain: 'dg.explain.accept' },
  'receiver.buffer': { mark: '▢', color: 'dataBorder', explain: 'dg.explain.buffer' },
  'receiver.duplicate': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
  'receiver.tcpDuplicate': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
  'receiver.outOfOrder': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
  'receiver.outOfWindow': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
  'receiver.cumulativeAck': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
  'receiver.full': { mark: '✕', color: 'muted', explain: 'dg.explain.discard' },
};

/**
 * Finestra scritta con i numeri di sequenza, come li vede il protocollo:
 * "[6 7 0 1]", oppure "[6…1]" se la finestra è più larga di 8.
 */
export function seqWindow(base: number, size: number, modulus: number): string {
  const seq = (i: number) => (base + i) % modulus;
  if (size > 8) return `[${seq(0)}…${seq(size - 1)}]`;
  return `[${Array.from({ length: size }, (_, i) => seq(i)).join(' ')}]`;
}

/** Fra più etichette ravvicinate (meno di `gap` px) tiene solo l'ultima. */
export function lastOfBursts<T extends { y: number }>(items: T[], gap: number): T[] {
  return items.filter((it, i) => {
    const next = items[i + 1];
    return !next || next.y - it.y >= gap;
  });
}

/** Testo di una nota del receiver, o null se non aggiunge nulla al disegno. */
function noteText(n: DiagramNote, t: Tr): string | null {
  const last = n.params.to !== undefined ? n.params.to - 1 : undefined;
  // una consegna di un solo frame è già detta dal ✓ dell'accettazione
  if (n.code === 'receiver.deliver' && last === n.params.from) return null;
  // TCP: l'ACK inviato si vede già come frame
  if (n.code === 'receiver.sendAck') return null;
  return t(`dg.note.${n.code}` as MessageKey, { ...textParams(n.params), last });
}

function tooltip(f: DiagramFrame, now: Time, ctx: DiagramContext): string {
  const { t, lang } = ctx;
  const s = (x: Time) => formatSeconds(x, lang);
  const ctl = controlText(f, t);
  const parts = [
    ctl !== undefined
      ? ctl + (f.retx ? t('frame.retx') : '') + (f.dup ? t('frame.dup') : '')
      : f.kind === 'data'
        ? t('frame.data', { abs: f.column, seq: f.seq }) +
          (f.retx ? t('frame.retx') : '') +
          (f.copy ? t('frame.copy') : '')
        : t(f.cum ? 'frame.ackCum' : 'frame.ack', { seq: f.seq }) +
          (f.dup ? t('frame.dup') : '') +
          (f.window !== undefined ? t('frame.rwnd', { w: f.window }) : '') +
          (f.sack?.length ? t('frame.sack', { blocks: sackBlocks(f.sack) }) : '') +
          (f.copy ? t('frame.copy') : ''),
    t('dg.tip.sent', { t: s(f.txStart) }),
  ];
  if (f.probe) parts.splice(1, 0, t('frame.probe'));
  if (f.end && f.end.t <= now) parts.push(t(`dg.tip.${f.end.reason}`, { t: s(f.end.t) }));
  return parts.join(' · ');
}

/** Barra di un timer con le tacche di avvio e di fine. */
function drawTimer(d: Draw, g: Element, x: number, y0: number, y1: number, w: number): void {
  const paint = { stroke: d.c('timer'), fill: 'none' };
  d.el('path', g, { d: `M${x} ${y0} V${y1}` }, { ...paint, 'stroke-width': w });
  d.el('path', g, { d: `M${x - 4} ${y0} H${x + 4}` }, { ...paint, 'stroke-width': 1.5 });
  d.el('path', g, { d: `M${x - 5} ${y1} H${x + 5}` }, { ...paint, 'stroke-width': 2 });
}

/**
 * Timer scaduti entro `now`, ciascuno nella corsia libera più bassa fra quelli scaduti
 * (assegnate su tutta la storia, così non cambiano scorrendo).
 */
export function timeoutLanes(
  timers: readonly DiagramTimer[],
  now: Time,
): { tm: DiagramTimer; lane: number }[] {
  const laneEnd: Time[] = [];
  const out: { tm: DiagramTimer; lane: number }[] = [];
  for (const tm of timers) {
    const end = tm.end;
    if (!end || end.t > now || end.reason === 'stopped') continue;
    // F9: il TIME_WAIT riavviato dal FIN ripetuto si disegna (è il cuore di TCP 13)
    if (end.reason === 'restarted' && tm.kind !== 'timeWait') continue;
    let lane = laneEnd.findIndex((e) => e <= tm.start);
    if (lane < 0) lane = laneEnd.length;
    laneEnd[lane] = end.t;
    out.push({ tm, lane });
  }
  return out;
}

/** Il timer avviato dall'invio di un frame dati, se non è scaduto. */
function frameTimer(model: DiagramModel, f: DiagramFrame): DiagramTimer | undefined {
  return model.timers.find(
    (tm) =>
      !tm.side &&
      tm.column === f.column &&
      Math.abs(tm.start - f.txEnd) < 0.5 &&
      tm.end?.reason !== 'timeout' &&
      tm.end?.reason !== 'persist' &&
      tm.end?.reason !== 'timeWait' &&
      tm.kind === undefined,
  );
}

/** Passo della griglia del tempo: almeno 40 px fra due linee. */
function gridStep(pxPerMs: number): Time {
  return [250, 500, 1000, 2000, 5000, 10_000, 30_000].find((s) => s * pxPerMs >= 40) ?? 60_000;
}

/**
 * Disegna in `g` tutto ciò che cade fra gli istanti `from` e `to` (fino a `now`).
 * Usata sia per la vista sia per l'esportazione.
 */
function drawRange(
  d: Draw,
  g: Element,
  model: DiagramModel,
  now: Time,
  from: Time,
  to: Time,
  width: number,
  ctx: DiagramContext,
  opts: DiagramOptions,
  live: boolean,
  /** Frame dati sulla cui etichetta si trova il mouse: se ne mostra il timer. */
  hovered?: number,
): void {
  const { t } = ctx;
  const px = opts.pxPerMs;
  const y = (time: Time) => PAD + time * px;
  const end = Math.min(to, now);
  // si disegnano solo i timer scaduti; gli altri compaiono passando sull'etichetta del frame.
  // F9: quelli del server hanno le loro corsie, accanto all'asse del receiver
  const inRange = ({ tm }: { tm: DiagramTimer }) => tm.start <= end && tm.end!.t >= from;
  const visibleTimers = timeoutLanes(
    model.timers.filter((tm) => !tm.side),
    now,
  ).filter(inRange);
  const serverTimers = timeoutLanes(
    // l'attesa dell'ACK ritardato non si disegna: si vede dagli ACK, uno ogni due segmenti
    model.timers.filter((tm) => tm.side === 'receiver' && tm.kind !== 'delayedAck'),
    now,
  ).filter(inRange);
  const lanes = Math.max(1, ...visibleTimers.map(({ lane }) => lane + 1));
  const col = columns(width, ctx, lanes);
  const span = col.xr - col.xs;
  const xOf = (f: DiagramFrame, s: number) =>
    f.from === 'sender' ? col.xs + s * span : col.xr - s * span;
  const pt = (f: DiagramFrame, [time, s]: Point) => `${xOf(f, s).toFixed(1)},${y(time).toFixed(1)}`;

  // griglia del tempo
  const step = gridStep(px);
  for (let time = Math.ceil(from / step) * step; time <= end; time += step) {
    if (time < 0) continue;
    d.el(
      'path',
      g,
      { d: `M${col.xs} ${y(time)} H${col.xr}` },
      { stroke: d.c('track'), 'stroke-width': 1, fill: 'none' },
    );
    d.text(
      g,
      col.ruler,
      y(time) + 4,
      `${formatSeconds(time, ctx.lang, step < 1000 ? 2 : 0)} s`,
      'end',
      { fill: d.c('muted'), 'font-size': 10 },
    );
  }

  // assi
  for (const x of [col.xs, col.xr]) {
    d.el(
      'path',
      g,
      { d: `M${x} ${y(Math.max(0, from))} V${y(end)}` },
      { stroke: d.c('ink'), 'stroke-width': 2, fill: 'none' },
    );
  }

  // timer scaduti: un segmento dall'avvio alla scadenza, nella sua corsia
  for (const { tm, lane } of visibleTimers) {
    const x = col.lanesRight - (lane + 0.5) * col.laneW;
    const stop = tm.end!.t;
    const gt = d.el('g', g, {});
    drawTimer(d, gt, x, y(tm.start), y(stop), Math.max(2, col.laneW - 3));
    const reason = tm.end!.reason;
    const label =
      reason === 'persist'
        ? 'dg.persist'
        : reason === 'timeWait'
          ? 'dg.timeWait'
          : reason === 'restarted'
            ? 'dg.timeWaitRestarted'
            : 'dg.timeout';
    d.text(gt, x - 8, y(stop) + 4, t(label), 'end', {
      fill: d.c('timer'),
      'font-weight': 700,
    });
    if (live)
      setSvgTip(
        gt,
        `t${tm.column}-${tm.start}`,
        reason === 'persist'
          ? t('dg.tip.persist')
          : reason === 'timeWait'
            ? t('dg.tip.timeWait')
            : reason === 'restarted'
              ? t('dg.tip.timeWaitRestarted')
              : ctx.conn && tm.column === -1
                ? t('dg.tip.timerSyn')
                : ctx.conn?.segments === tm.column
                  ? t('dg.tip.timerFin')
                  : t('dg.tip.timer', { abs: tm.column }),
      );
  }
  // F9: timer del server scaduti (SYN-ACK o FIN ritrasmesso), appena a destra dell'asse
  for (const { tm, lane } of serverTimers) {
    const x = col.xr + 5 + lane * 5;
    const stop = tm.end!.t;
    const gt = d.el('g', g, {});
    drawTimer(d, gt, x, y(tm.start), y(stop), 3);
    // sopra il punto di partenza della ritrasmissione, che scende verso sinistra
    d.text(gt, col.xr - 6, y(stop) - 4, t('dg.timeout'), 'end', {
      fill: d.c('timer'),
      'font-weight': 700,
    });
    if (live) setSvgTip(gt, `ts${tm.column}-${tm.start}`, t('dg.tip.serverTimer'));
  }

  // frame: parallelogrammi (dati) e linee (ACK di lunghezza zero)
  // esito al receiver di ogni arrivo: compare anche nel suggerimento del frame, così resta
  // leggibile quando la nota a destra viene omessa per mancanza di spazio
  const outcomes = new Map<Time, string[]>();
  for (const n of model.notes) {
    if (n.side !== 'receiver' || n.t < from || n.t > end) continue;
    const text = noteText(n, t);
    if (text) outcomes.set(n.t, [...(outcomes.get(n.t) ?? []), text]);
  }
  const leftLabels: {
    y: number;
    text: string;
    tip: string;
    frame: DiagramFrame;
  }[] = [];
  /** Voci a destra; `order` mette l'esito del frame prima dell'ACK che ne segue. */
  const rightItems: { t: Time; text: string; dup: boolean }[] = [];
  for (const f of model.frames) {
    if (f.txStart > end || (f.end?.t ?? now) < from) continue;
    const shape = frameShape(f, model.propagationDelay, now);
    if (!shape) continue;
    const gf = d.el('g', g, {});
    // F9: SYN, FIN e RST sono solo intestazione: una linea come l'ACK, del colore di chi li manda
    const isAck = f.kind === 'ack' || isControl(f);
    const stroke = d.c(f.kind === 'ack' ? 'ackBorder' : 'dataBorder');
    // la copia del canale a puntini, le ritrasmissioni e gli ACK duplicati a trattini
    const dash: Props = f.copy
      ? { 'stroke-dasharray': '1.5 3', 'stroke-linecap': 'round' }
      : f.retx || f.dup
        ? { 'stroke-dasharray': '5 3' }
        : {};
    if (isAck) {
      d.el(
        'polyline',
        gf,
        { points: shape.tail.map((p) => pt(f, p)).join(' ') },
        { stroke, 'stroke-width': 2.5, fill: 'none', ...dash },
      );
    } else {
      const points = [...shape.head, ...[...shape.tail].reverse()].map((p) => pt(f, p)).join(' ');
      d.el(
        'polygon',
        gf,
        { points },
        {
          fill: d.c('data'),
          'fill-opacity': 0.35,
          stroke: d.c('dataBorder'),
          'stroke-width': 1.5,
          ...dash,
        },
      );
    }
    const last = shape.tail[shape.tail.length - 1]!;
    if (shape.end === 'arrived' && isAck) {
      // punta della freccia lungo l'ultimo tratto
      const prev = shape.tail[shape.tail.length - 2] ?? last;
      const x1 = xOf(f, last[1]);
      const y1 = y(last[0]);
      const dx = x1 - xOf(f, prev[1]);
      const dy = y1 - y(prev[0]);
      const len = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [dx / len, dy / len];
      const wing = (side: number) =>
        `${(x1 - ux * 10 + uy * side * 4.5).toFixed(1)},${(y1 - uy * 10 - ux * side * 4.5).toFixed(1)}`;
      d.el(
        'path',
        gf,
        { d: `M${wing(1)} L${x1.toFixed(1)},${y1.toFixed(1)} L${wing(-1)}` },
        { stroke, 'stroke-width': 2.5, fill: 'none' },
      );
    }
    if (shape.end === 'lost' || shape.end === 'dropped') {
      const headEnd = shape.head[shape.head.length - 1]!;
      const s = (headEnd[1] + last[1]) / 2;
      d.text(gf, xOf(f, s), y(shape.until) + 5, '✕', 'middle', {
        fill: d.c(shape.end === 'lost' ? 'lost' : 'muted'),
        'font-size': 15,
        'font-weight': 700,
      });
    }
    if (live) {
      const outcome =
        f.kind === 'data' && f.end?.reason === 'arrived' && f.end.t <= now
          ? outcomes.get(f.end.t)
          : undefined;
      setSvgTip(gf, `f${f.id}`, [tooltip(f, now, ctx), ...(outcome ?? [])].join(' · '));
    }
    // a metà della trasmissione, ma mai oltre l'istante corrente
    const mid = y(Math.min(now, f.txStart + (f.txEnd - f.txStart) / 2)) + 4;
    // la copia non è una trasmissione della stazione: niente etichetta di invio, solo la linea
    // a puntini (il suggerimento la spiega)
    if (f.copy) continue;
    if (f.from === 'sender') {
      leftLabels.push({
        frame: f,
        y: mid,
        text: frameText(f, ctx),
        tip: [
          tooltip(f, now, ctx),
          ...(isControl(f) ? [] : [t('dg.explain.seq', { max: ctx.modulus - 1 })]),
          ...(f.retx ? [t('dg.explain.retx')] : []),
        ].join('\n'),
      });
    } else if (isControl(f)) {
      // F9: SYN-ACK e FIN del server per primi nella riga, così non finiscono tagliati
      rightItems.unshift({ t: f.txStart, text: frameText(f, ctx), dup: f.dup });
    } else rightItems.push({ t: f.txStart, text: frameText(f, ctx), dup: f.dup });
  }

  // etichette dei frame dati a sinistra dell'asse del sender
  for (const l of layoutLabels(leftLabels, LINE, LINE)) {
    const gl = d.el('g', g, {});
    // il timer del frame, se non è scaduto, compare solo passando sull'etichetta
    const tm = live ? frameTimer(model, l.frame) : undefined;
    let tip = l.tip;
    if (tm) {
      const stop = Math.min(now, tm.end?.t ?? now);
      gl.setAttribute('data-frame', String(l.frame.id));
      if (hovered === l.frame.id) {
        const bar = d.el('g', gl, { class: 'dg-hover' });
        drawTimer(d, bar, col.lanesRight + 2, y(tm.start), y(stop), 3);
      }
      const s = (x: Time) => formatSeconds(x, ctx.lang);
      const key =
        !tm.end || tm.end.t > now
          ? 'dg.tip.timerRunning'
          : tm.end.reason === 'stopped'
            ? 'dg.tip.timerStopped'
            : 'dg.tip.timerRestarted';
      tip += '\n' + t(key, { start: s(tm.start), stop: s(stop) });
    }
    d.text(gl, col.seqX, l.at, l.text, 'start', { 'font-weight': 600 });
    if (live) setSvgTip(gl, `l${l.frame.id}`, tip);
  }

  // a destra, una riga per arrivo: simbolo dell'esito sull'asse e ACK che ne parte
  type Row = {
    y: number;
    mark?: string;
    color?: keyof Palette;
    explain?: MessageKey;
    tip: string[];
    text: string[];
    dup: boolean;
  };
  const rowsAt = new Map<Time, Row>();
  const row = (time: Time): Row => {
    let r = rowsAt.get(time);
    if (!r) rowsAt.set(time, (r = { y: y(time) + 4, tip: [], text: [], dup: false }));
    return r;
  };
  for (const n of model.notes) {
    if (n.side !== 'receiver' || n.t < from || n.t > end) continue;
    const o = OUTCOME[n.code];
    const r = row(n.t);
    if (o && !r.mark) Object.assign(r, o);
    const text = noteText(n, t);
    if (text) r.tip.push(text);
  }
  for (const it of rightItems) {
    const r = row(it.t);
    r.text.push(it.text);
    r.dup ||= it.dup;
  }
  const rows = [...rowsAt.entries()].sort((p, q) => p[0] - q[0]).map(([, r]) => r);
  const wrong = model.notes.filter((n) => n.code === 'wrongDelivery' && n.t >= from && n.t <= end);
  for (const r of layoutLabels(rows, LINE, LINE * 1.5)) {
    const gr = d.el('g', g, {});
    if (r.mark) {
      d.text(gr, col.xr + 12, r.at, r.mark, 'middle', {
        fill: d.c(r.color ?? 'ink'),
        'font-weight': 700,
        'font-size': 13,
      });
    }
    // non oltre l'inizio della colonna delle finestre: il testo intero è nel suggerimento
    const full = r.text.join(' · ');
    const shown = ellipsize(full, col.rWin - rWinWidth(ctx) - 8 - (col.xr + 24));
    if (r.text.length) d.text(gr, col.xr + 24, r.at, shown, 'start');
    if (live) {
      const lines = [
        ...(shown !== full ? [full] : []),
        r.tip.join(' · '),
        ...(r.explain ? [t(r.explain)] : []),
        ...(r.text.length ? [t(r.dup ? 'dg.explain.ackDup' : 'dg.explain.ack')] : []),
      ].filter(Boolean);
      setSvgTip(gr, `r${Math.round(r.at)}`, lines.join('\n'));
    }
  }
  // consegna errata: in evidenza, sotto la riga del suo istante
  // (breve, per non invadere la colonna della finestra; i dettagli nel suggerimento)
  for (const n of wrong) {
    const gw = d.el('g', g, {});
    d.text(gw, col.xr + 24, y(n.t) + 4 + LINE, t('dg.wrongShort'), 'start', {
      fill: d.c('lost'),
      'font-weight': 700,
    });
    if (live) setSvgTip(gw, `w${n.t}`, noteText(n, t) ?? '');
  }

  // finestre, scritte in numeri di sequenza; di più spostamenti ravvicinati resta l'ultimo
  const marks = (side: 'sender' | 'receiver') =>
    lastOfBursts(
      model.windows
        .filter((w) => w.side === side && w.t >= from && w.t <= end)
        // F9: in LISTEN il server non aspetta ancora nulla (il primo numero arriva col SYN)
        .filter((w) => !(ctx.conn && side === 'receiver' && w.seq === undefined))
        .map((w) => {
          const size = side === 'sender' ? (w.size ?? ctx.window) : ctx.receiverWindow;
          const mss = ctx.mss;
          // TCP: finestra del sender in byte (primo…ultimo segmento), del receiver rcv_nxt
          // F9: con la connessione i dati partono dal byte 1
          const byte = (abs: number) => ((ctx.conn ? 1 : 0) + abs * (mss ?? 0)) % ctx.modulus;
          // F9: la finestra non va oltre il FIN, come nella vista Finestre
          const senderWindow = (base: number, n: number) => {
            const fin = ctx.conn?.segments;
            const last = fin === undefined ? base + n - 1 : Math.min(base + n - 1, fin);
            const text = (abs: number) => (abs === fin ? 'FIN' : String(byte(abs)));
            return base === last ? `[${text(base)}]` : `[${text(base)}…${text(last)}]`;
          };
          const text =
            mss !== undefined
              ? side === 'receiver'
                ? t('dg.win.expected', { seq: w.seq ?? byte(w.base) })
                : size === 0
                  ? t('dg.win.zero')
                  : senderWindow(w.base, size)
              : size === 1 && side === 'receiver'
                ? t('dg.win.expected', { seq: w.base % ctx.modulus })
                : seqWindow(w.base, size, ctx.modulus);
          return { y: y(w.t) + 4, text };
        }),
      LINE * 3,
    );
  const [sTip, rTip] = windowTips(ctx);
  // F9: gli stati della connessione nelle stesse colonne, in corsivo, prima delle finestre
  // (le finestre di una raffica si perdono, gli stati no)
  const withStates = (side: 'sender' | 'receiver') =>
    [
      ...marks(side).map((m) => ({ ...m, state: false })),
      ...model.notes
        .filter((n) => n.side === side && n.params.state && n.t >= from && n.t <= end)
        .map((n) => ({ y: y(n.t) + 4, text: n.params.state!, state: true })),
    ].sort((p, q) => p.y - q.y || Number(q.state) - Number(p.state));
  const sideTips = { sender: sTip, receiver: rTip };
  for (const side of ['sender', 'receiver'] as const) {
    const right = side === 'receiver';
    for (const m of layoutLabels(withStates(side), WIN_LINE, WIN_LINE * 2)) {
      const gm = d.el('g', g, {});
      d.text(gm, right ? col.rWin : col.sWin, m.at, m.text, right ? 'end' : 'start', {
        fill: d.c('muted'),
        'font-size': WIN_FONT,
        ...(m.state && { 'font-style': 'italic', 'font-weight': 600 }),
      });
      if (live)
        setSvgTip(
          gm,
          `${right ? 'rw' : 'sw'}${Math.round(m.at)}`,
          m.state ? t(right ? 'dg.explain.serverState' : 'dg.explain.state') : sideTips[side],
        );
    }
  }

  // linea "adesso"
  if (live && now >= from && now <= to) {
    d.el(
      'path',
      g,
      { d: `M${col.xs - 4} ${y(now)} H${col.xr + 4}` },
      { stroke: d.c('accent'), 'stroke-width': 1.5, 'stroke-dasharray': '4 4', fill: 'none' },
    );
  }
}

/** Spiegazioni delle etichette di finestra del sender e del receiver. */
function windowTips(ctx: DiagramContext): [string, string] {
  return [
    ctx.t('dg.explain.sWin'),
    ctx.t(
      ctx.mss
        ? 'dg.explain.rcvNxt'
        : ctx.receiverWindow === 1
          ? 'dg.explain.expected'
          : 'dg.explain.rWin',
    ),
  ];
}

/** Titoli: finestra del sender, SENDER, RECEIVER, finestra del receiver. */
function drawHead(d: Draw, g: Element, width: number, ctx: DiagramContext, live: boolean) {
  const col = columns(width, ctx, 1);
  const head = { 'font-weight': 700, 'font-size': 12, 'letter-spacing': '0.06em' };
  const win = { 'font-weight': 700, 'font-size': 11, fill: d.c('muted') };
  const [sTip, rTip] = windowTips(ctx);
  const titled = (x: number, text: string, anchor: string, paint: Props, tip?: string) => {
    const gh = d.el('g', g, {});
    d.text(gh, x, 18, text, anchor, paint);
    if (live && tip) setSvgTip(gh, `h${x}`, tip);
  };
  titled(col.sWin, ctx.t('dg.head.sWin'), 'start', win, sTip);
  titled(col.xs, ctx.t('stage.sender'), 'middle', head);
  titled(col.xr, ctx.t('stage.receiver'), 'middle', head);
  titled(col.rWin, ctx.t('dg.head.rWin'), 'end', win, rTip);
}

export interface DiagramNav {
  toEnd: boolean;
  toStart: boolean;
}

export class DiagramView {
  /** La vista segue l'istante corrente; si ferma quando l'utente scorre da sé. */
  follow = true;
  private readonly svg: SVGSVGElement;
  private readonly g: SVGGElement;
  private readonly headSvg: SVGSVGElement;
  private readonly draw = new Draw(cssVar, false);
  private expectedTop = 0;
  private nav: DiagramNav = { toEnd: false, toStart: false };
  private lastKey = '';
  /**
   * Etichetta sotto il mouse. Il disegno si rifà a ogni fotogramma, quindi non basta :hover:
   * lo stato resta qui finché il mouse non si sposta su altro.
   */
  private hovered: number | undefined;

  constructor(
    private readonly scroller: HTMLElement,
    headHost: HTMLElement,
    /** Quali frecce di salto mostrare: alla fine (se non segue), all'inizio (se lontani). */
    private readonly onNav: (nav: DiagramNav) => void,
  ) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.classList.add('diagram-svg');
    this.svg.setAttribute('role', 'img');
    this.g = document.createElementNS(NS, 'g');
    this.svg.append(this.g);
    scroller.append(this.svg);
    this.headSvg = document.createElementNS(NS, 'svg');
    this.headSvg.classList.add('diagram-head-svg');
    this.headSvg.setAttribute('aria-hidden', 'true');
    headHost.append(this.headSvg);
    scroller.addEventListener('pointermove', (e) => {
      const host = e.target instanceof Element ? e.target.closest('[data-frame]') : null;
      this.setHovered(host ? Number(host.getAttribute('data-frame')) : undefined);
    });
    scroller.addEventListener('pointerleave', () => this.setHovered(undefined));
    scroller.addEventListener('scroll', () => {
      // scorrimento non nostro: l'utente vuole rileggere, la vista smette di seguire
      if (this.follow && Math.abs(scroller.scrollTop - this.expectedTop) > 2) this.setFollow(false);
      this.updateNav();
    });
  }

  /** Freccia in basso: torna alla fine e riprende a seguire la simulazione. */
  toEnd(): void {
    this.setFollow(true);
  }

  /** Freccia in alto: torna a t = 0 (la vista smette di seguire). */
  toStart(): void {
    this.setFollow(false);
    this.scroller.scrollTop = 0;
    this.lastKey = '';
    this.updateNav();
  }

  private updateNav(): void {
    const nav: DiagramNav = {
      toEnd: !this.follow,
      // "qualche pagina avanti": più di una schermata dall'inizio
      toStart: this.scroller.scrollTop > this.scroller.clientHeight,
    };
    if (nav.toEnd === this.nav.toEnd && nav.toStart === this.nav.toStart) return;
    this.nav = nav;
    this.onNav(nav);
  }

  private setHovered(id: number | undefined): void {
    if (id === this.hovered) return;
    this.hovered = id;
    this.lastKey = '';
  }

  setFollow(on: boolean): void {
    if (this.follow === on) return;
    this.follow = on;
    this.lastKey = '';
    this.updateNav();
  }

  reset(): void {
    this.scroller.scrollTop = 0;
    this.expectedTop = 0;
    this.lastKey = '';
    this.setFollow(true);
  }

  /** Cambia zoom tenendo fermo l'istante al centro della vista (se non segue `now`). */
  zoomTo(oldPx: number, newPx: number): void {
    const h = this.scroller.clientHeight;
    const center = (this.scroller.scrollTop + h / 2 - PAD) / oldPx;
    this.lastKey = '';
    if (!this.follow) {
      this.svg.setAttribute('height', String(Math.max(h, PAD + center * newPx + h)));
      this.scroller.scrollTop = PAD + center * newPx - h / 2;
      this.expectedTop = this.scroller.scrollTop;
    }
  }

  render(model: DiagramModel, now: Time, ctx: DiagramContext, opts: DiagramOptions): void {
    const width = this.scroller.clientWidth;
    const h = this.scroller.clientHeight;
    if (width === 0) return;
    const px = opts.pxPerMs;
    const key = [
      model.version,
      now,
      width,
      h,
      px,
      ctx.lang,
      this.scroller.scrollTop,
      this.follow,
      this.hovered,
    ].join('|');
    if (key === this.lastKey) return;

    const height = Math.max(h, PAD + now * px + h * 0.35);
    this.svg.setAttribute('width', String(width));
    this.svg.setAttribute('height', String(height));
    this.svg.setAttribute('aria-label', ctx.t('dg.label'));
    if (this.follow) {
      const top = Math.max(0, PAD + now * px - h * 0.7);
      if (Math.abs(this.scroller.scrollTop - top) > 0.5) this.scroller.scrollTop = top;
      this.expectedTop = this.scroller.scrollTop;
    }
    const top = this.scroller.scrollTop;
    const margin = 200 / px;
    const from = (top - PAD) / px - margin;
    const to = (top + h - PAD) / px + margin;

    this.g.replaceChildren();
    drawRange(this.draw, this.g, model, now, from, to, width, ctx, opts, true, this.hovered);

    this.headSvg.setAttribute('width', String(width));
    this.headSvg.setAttribute('height', '26');
    this.headSvg.replaceChildren();
    drawHead(this.draw, this.headSvg, width, ctx, true);
    reattachTips(this.g, this.headSvg);
    this.lastKey = key;
    this.updateNav();
  }
}

/**
 * SVG autonomo di tutto il diagramma, da t = 0 a `now`: colori della palette scritti nel file,
 * font generico, intestazione con i parametri dell'esperimento.
 */
export function exportDiagram(
  model: DiagramModel,
  now: Time,
  ctx: DiagramContext,
  opts: DiagramOptions,
  palette: Palette,
  header: string[],
): string {
  const width = 900;
  const d = new Draw((token) => palette[token], true);
  const svg = document.createElementNS(NS, 'svg');
  const top = 14 + header.length * 18 + 30;
  const height = top + PAD * 2 + now * opts.pxPerMs + 10;
  svg.setAttribute('xmlns', NS);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(Math.ceil(height)));
  svg.setAttribute('viewBox', `0 0 ${width} ${Math.ceil(height)}`);
  svg.setAttribute('font-family', 'sans-serif');
  d.el('rect', svg, { x: 0, y: 0, width, height: Math.ceil(height) }, { fill: palette.bg });
  header.forEach((line, i) =>
    d.text(
      svg,
      16,
      24 + i * 18,
      line,
      'start',
      i === 0 ? { 'font-weight': 700, 'font-size': 14 } : { 'font-size': 12 },
    ),
  );
  const headG = d.el('g', svg, { transform: `translate(0 ${top - 26})` });
  drawHead(d, headG, width, ctx, false);
  const body = d.el('g', svg, { transform: `translate(0 ${top})` });
  drawRange(d, body, model, now, 0, now, width, ctx, opts, false);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
}
