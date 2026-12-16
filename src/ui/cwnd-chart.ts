/**
 * Vista "cwnd": cwnd e ssthresh nel tempo, rwnd tratteggiata, timeout, fast retransmit e ACK
 * parziali di NewReno segnati,
 * fasi del controllo di congestione come fasce colorate. Il modello raccoglie gli eventi 'flow'
 * della simulazione; il disegno usa gli stessi strumenti del diagramma (colori della palette come
 * variabili CSS nella pagina, valori espliciti nel file esportato).
 */
import type { CongestionPhase, SimEvent, Time } from '../core';
import { cssVar, Draw } from './diagram';
import { formatSeconds } from './format';
import { NS, type Tr } from './help-dom';
import type { Lang } from './i18n';
import type { Palette } from './palettes';

export interface CwndPoint {
  t: Time;
  cwnd: number;
  ssthresh: number;
  rwnd: number;
  phase: CongestionPhase;
}

export interface CwndMark {
  t: Time;
  /** partialAck: NewReno, ACK parziale in fast recovery, il buco successivo riparte subito. */
  kind: 'timeout' | 'fastRetransmit' | 'partialAck';
  /** cwnd prima della reazione alla perdita: il segno sta sulla curva. */
  cwnd: number;
}

export interface PhaseBand {
  from: Time;
  to: Time;
  phase: CongestionPhase;
}

const MARK_OF: Partial<Record<string, CwndMark['kind']>> = {
  'sender.timeout': 'timeout',
  'sender.fastRetransmit': 'fastRetransmit',
  'sender.partialAck': 'partialAck',
};

/** Storia di cwnd, ssthresh e rwnd: solo dati, nessun accesso al DOM. */
export class CwndModel {
  readonly points: CwndPoint[] = [];
  readonly marks: CwndMark[] = [];
  /** Finestra effettiva del sender nel tempo, anche senza controllo di congestione. */
  readonly windows: { t: Time; window: number }[] = [];

  push(e: SimEvent): void {
    if (e.type === 'flow') {
      const f = e.flow;
      // più cambiamenti nello stesso istante (ACK che arrivano insieme): conta l'ultimo
      const last = this.windows.at(-1);
      if (last && last.t === e.t) last.window = f.window;
      else if (last?.window !== f.window) this.windows.push({ t: e.t, window: f.window });
      if (f.cwnd === undefined || f.ssthresh === undefined || f.phase === undefined) return;
      this.points.push({
        t: e.t,
        cwnd: f.cwnd,
        ssthresh: f.ssthresh,
        rwnd: f.rwnd,
        phase: f.phase,
      });
    } else if (e.type === 'trace') {
      const kind = MARK_OF[e.code];
      const last = this.points.at(-1);
      if (kind && last) this.marks.push({ t: e.t, kind, cwnd: last.cwnd });
    }
  }

  /** Media nel tempo di cwnd da t = 0 a `now` (segmenti); NaN prima che il tempo passi. */
  average(now: Time): number {
    return timeAverage(this.points, (p) => p.cwnd, now);
  }

  /** Media nel tempo della finestra effettiva min(cwnd o N, rwnd) (segmenti). */
  windowAverage(now: Time): number {
    return timeAverage(this.windows, (w) => w.window, now);
  }

  /** Intervalli di tempo di ciascuna fase, fino a `now`. */
  phases(now: Time): PhaseBand[] {
    const bands: PhaseBand[] = [];
    for (const p of this.points) {
      if (p.t > now) break;
      const last = bands.at(-1);
      if (last && last.phase === p.phase) continue;
      if (last) last.to = p.t;
      bands.push({ from: p.t, to: now, phase: p.phase });
    }
    return bands.filter((b) => b.to > b.from);
  }

  /** Valore più alto fra cwnd, ssthresh e rwnd (per la scala verticale). */
  maxValue(): number {
    return this.points.reduce((m, p) => Math.max(m, p.cwnd, p.ssthresh, p.rwnd), 0);
  }
}

/** Media nel tempo di una grandezza a gradini, da t = 0 a `now`. */
function timeAverage<T extends { t: Time }>(
  points: readonly T[],
  value: (p: T) => number,
  now: Time,
): number {
  if (now <= 0 || points.length === 0) return NaN;
  let area = 0;
  points.forEach((p, i) => {
    const end = Math.min(now, points[i + 1]?.t ?? now);
    if (end > p.t) area += value(p) * (end - p.t);
  });
  return area / now;
}

export interface CwndContext {
  t: Tr;
  lang: Lang;
  /** NewReno: la legenda spiega anche il segno dell'ACK parziale. */
  partialAck?: boolean;
}

/** Passo "rotondo" perché fra 0 e `span` ci siano al più `max` tacche. */
export function niceStep(span: number, max: number, steps: readonly number[]): number {
  return steps.find((s) => span / s <= max) ?? steps.at(-1)!;
}

const PAD = { left: 48, right: 18, top: 78, bottom: 36 } as const;
const PHASE_TOKEN: Record<CongestionPhase, keyof Palette> = {
  slowStart: 'phaseSs',
  congestionAvoidance: 'phaseCa',
  fastRecovery: 'phaseFr',
};
const PHASES: CongestionPhase[] = ['slowStart', 'congestionAvoidance', 'fastRecovery'];

/** Spezzata "a gradini": il valore resta costante fino al punto successivo. */
function stepPath(
  points: readonly CwndPoint[],
  value: (p: CwndPoint) => number,
  now: Time,
  x: (t: Time) => number,
  y: (v: number) => number,
): string {
  let d = '';
  points.forEach((p, i) => {
    if (p.t > now) return;
    const v = y(value(p));
    d += i === 0 ? `M${x(p.t)} ${v}` : ` H${x(p.t)} V${v}`;
  });
  const last = points.filter((p) => p.t <= now).at(-1);
  if (last) d += ` H${x(now)}`;
  return d;
}

/** Disegna il grafico in `g`, largo `width` e alto `height`. */
function drawChart(
  d: Draw,
  g: Element,
  model: CwndModel,
  now: Time,
  width: number,
  height: number,
  ctx: CwndContext,
  family: string,
): void {
  const { t } = ctx;
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  // almeno 10 s di asse, così all'inizio il grafico non è "stirato"
  const span = Math.max(now, 10_000);
  const top = Math.max(4, Math.ceil(model.maxValue() * 1.1));
  const x = (tm: Time) => PAD.left + (tm / span) * w;
  const y = (v: number) => PAD.top + h - (v / top) * h;

  // fasce delle fasi
  for (const b of model.phases(now)) {
    d.el(
      'rect',
      g,
      { x: x(b.from), y: PAD.top, width: x(b.to) - x(b.from), height: h },
      { fill: d.c(PHASE_TOKEN[b.phase]) },
    );
  }

  // griglia e assi
  const yStep = niceStep(top, 8, [1, 2, 4, 5, 8, 10, 16, 20]);
  for (let v = 0; v <= top; v += yStep) {
    d.el(
      'path',
      g,
      { d: `M${PAD.left} ${y(v)} H${PAD.left + w}` },
      {
        stroke: d.c('border'),
        'stroke-width': 1,
        fill: 'none',
      },
    );
    d.text(g, PAD.left - 6, y(v) + 4, String(v), 'end', { fill: d.c('muted'), 'font-size': 11 });
  }
  const xStep = niceStep(span, 10, [1000, 2000, 5000, 10_000, 20_000, 30_000, 60_000, 120_000]);
  for (let tm = 0; tm <= span; tm += xStep) {
    d.el(
      'path',
      g,
      { d: `M${x(tm)} ${PAD.top + h} V${PAD.top + h + 5}` },
      {
        stroke: d.c('muted'),
        'stroke-width': 1,
        fill: 'none',
      },
    );
    d.text(g, x(tm), PAD.top + h + 18, formatSeconds(tm, ctx.lang, 0), 'middle', {
      fill: d.c('muted'),
      'font-size': 11,
    });
  }
  d.el(
    'path',
    g,
    { d: `M${PAD.left} ${PAD.top} V${PAD.top + h} H${PAD.left + w}` },
    {
      stroke: d.c('ink'),
      'stroke-width': 1.5,
      fill: 'none',
    },
  );
  d.text(g, PAD.left + w, PAD.top + h + 32, t('cw.axisTime'), 'end', {
    fill: d.c('muted'),
    'font-size': 11,
  });
  d.text(g, PAD.left - 6, PAD.top - 10, t('cw.axisSegments'), 'start', {
    fill: d.c('muted'),
    'font-size': 11,
  });

  // curve: rwnd tratteggiata, ssthresh, cwnd sopra a tutto
  const pts = model.points;
  const line = (value: (p: CwndPoint) => number, paint: Record<string, string | number>) =>
    d.el('path', g, { d: stepPath(pts, value, now, x, y) }, { fill: 'none', ...paint });
  line((p) => p.rwnd, { stroke: d.c('muted'), 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  line((p) => p.ssthresh, { stroke: d.c('ack'), 'stroke-width': 2 });
  line((p) => p.cwnd, { stroke: d.c('data'), 'stroke-width': 2.5 });

  // perdite: ✕ per il timeout, ▲ per la fast retransmit, △ per l'ACK parziale di NewReno
  for (const m of model.marks) {
    if (m.t > now) continue;
    const cx = x(m.t);
    const cy = y(m.cwnd);
    if (m.kind === 'timeout') {
      const r = 6;
      d.el(
        'path',
        g,
        {
          d: `M${cx - r} ${cy - r} L${cx + r} ${cy + r} M${cx + r} ${cy - r} L${cx - r} ${cy + r}`,
        },
        { stroke: d.c('lost'), 'stroke-width': 3, fill: 'none' },
      );
    } else {
      d.el(
        'path',
        g,
        { d: `M${cx} ${cy - 8} L${cx + 7} ${cy + 5} L${cx - 7} ${cy + 5} Z` },
        triangle(d, m.kind),
      );
    }
  }

  drawLegend(d, g, PAD.left, ctx, family);
}

let measurer: CanvasRenderingContext2D | null | undefined;

/** Larghezza di un'etichetta nel carattere dato; stima per eccesso dove il canvas non c'è. */
function labelWidth(label: string, size: number, family: string): number {
  if (measurer === undefined) {
    try {
      measurer = document.createElement('canvas').getContext('2d');
    } catch {
      measurer = null;
    }
  }
  if (!measurer) return label.length * size * 0.65;
  measurer.font = `${size}px ${family}`;
  return measurer.measureText(label).width;
}

/** Triangolo pieno (fast retransmit) o vuoto (ACK parziale): stesso bordo, stessa forma. */
function triangle(d: Draw, kind: 'fastRetransmit' | 'partialAck'): Record<string, string | number> {
  return {
    fill: d.c(kind === 'fastRetransmit' ? 'ack' : 'surface'),
    stroke: d.c('ackBorder'),
    'stroke-width': kind === 'fastRetransmit' ? 1.5 : 2,
  };
}

/** Legenda in alto: curve e segni sulla prima riga, fasi sulla seconda. */
function drawLegend(d: Draw, g: Element, x0: number, ctx: CwndContext, family: string): void {
  const { t } = ctx;
  const row1 = 18;
  const row2 = 42;
  let x = x0;
  const item = (draw: (cx: number, cy: number) => void, label: string, y: number) => {
    draw(x, y - 4);
    const text = d.text(g, x + 26, y, label, 'start', { 'font-size': 12 });
    // nella pagina si misura il testo così come è disegnato (il canvas può ignorare l'elenco
    // dei caratteri e misurare con un altro); nel file esportato, o a vista nascosta, la stima
    const drawn =
      text.isConnected && typeof text.getComputedTextLength === 'function'
        ? text.getComputedTextLength()
        : 0;
    const width = drawn > 0 ? drawn : labelWidth(label, 12, family);
    // simbolo (20) + spazio (6) + testo misurato + 22 di distacco dalla voce successiva
    x += 26 + Math.ceil(width) + 22;
  };
  const seg = (paint: Record<string, string | number>) => (cx: number, cy: number) =>
    d.el('path', g, { d: `M${cx} ${cy} H${cx + 20}` }, { fill: 'none', ...paint });
  item(seg({ stroke: d.c('data'), 'stroke-width': 2.5 }), 'cwnd', row1);
  item(seg({ stroke: d.c('ack'), 'stroke-width': 2 }), 'ssthresh', row1);
  item(seg({ stroke: d.c('muted'), 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), 'rwnd', row1);
  item(
    (cx, cy) =>
      d.el(
        'path',
        g,
        {
          d: `M${cx + 4} ${cy - 6} L${cx + 16} ${cy + 6} M${cx + 16} ${cy - 6} L${cx + 4} ${cy + 6}`,
        },
        { stroke: d.c('lost'), 'stroke-width': 3, fill: 'none' },
      ),
    t('cw.timeout'),
    row1,
  );
  const tri = (kind: 'fastRetransmit' | 'partialAck') => (cx: number, cy: number) =>
    d.el(
      'path',
      g,
      { d: `M${cx + 10} ${cy - 7} L${cx + 17} ${cy + 6} L${cx + 3} ${cy + 6} Z` },
      triangle(d, kind),
    );
  item(tri('fastRetransmit'), t('cw.fastRetransmit'), row1);
  if (ctx.partialAck) item(tri('partialAck'), t('cw.partialAck'), row1);
  x = x0;
  for (const ph of PHASES) {
    item(
      (cx, cy) =>
        d.el(
          'rect',
          g,
          { x: cx, y: cy - 7, width: 20, height: 14, rx: 3 },
          { fill: d.c(PHASE_TOKEN[ph]), stroke: d.c('border'), 'stroke-width': 1 },
        ),
      t(`phase.${ph}`),
      row2,
    );
  }
}

/** Vista nella pagina: si ridisegna solo se qualcosa è cambiato. */
export class CwndView {
  private readonly svg: SVGSVGElement;
  private readonly draw = new Draw(cssVar, false);
  private lastKey = '';

  constructor(private readonly host: HTMLElement) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.classList.add('cwnd-svg');
    this.svg.setAttribute('role', 'img');
    host.append(this.svg);
    // la legenda misura le etichette: quando arriva il carattere della pagina va rifatta
    void document.fonts?.ready.then(() => this.reset());
  }

  reset(): void {
    this.lastKey = '';
  }

  render(model: CwndModel, now: Time, ctx: CwndContext, height: number): void {
    const width = Math.max(320, this.host.clientWidth);
    // il disegno cambia con i punti, con il tempo (a passi di 1/10 di secondo) e con la lingua
    const key = `${width}|${model.points.length}|${model.marks.length}|${Math.round(now / 100)}|${ctx.lang}|${ctx.partialAck ?? false}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.svg.setAttribute('width', String(width));
    this.svg.setAttribute('height', String(height));
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.svg.setAttribute('aria-label', ctx.t('cw.label'));
    this.svg.replaceChildren();
    drawChart(
      this.draw,
      this.svg,
      model,
      now,
      width,
      height,
      ctx,
      getComputedStyle(this.svg).fontFamily,
    );
  }
}

/** SVG autonomo del grafico, con l'intestazione dei parametri e i colori della palette. */
export function exportCwnd(
  model: CwndModel,
  now: Time,
  ctx: CwndContext,
  palette: Palette,
  header: string[],
): string {
  const width = 900;
  const chart = 460;
  const top = 14 + header.length * 18 + 10;
  const height = top + chart;
  const d = new Draw((token) => palette[token], true);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('xmlns', NS);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('font-family', 'sans-serif');
  d.el('rect', svg, { x: 0, y: 0, width, height }, { fill: palette.surface });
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
  const body = d.el('g', svg, { transform: `translate(0 ${top})` });
  drawChart(d, body, model, now, width, chart, ctx, 'sans-serif');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
}
