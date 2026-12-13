import {
  formatBitrate,
  formatDuration,
  formatLength,
  formatSignificant,
  linkFigures,
  REAL_CASES,
} from './distance';
import { formatPercent } from './format';
import type { Lang, MessageKey } from './i18n';

const NS = 'http://www.w3.org/2000/svg';

type Tr = (key: MessageKey, params?: Record<string, string | number | undefined>) => string;

/** Parti di un testo: "T_{tx}" diventa T con "tx" a pedice. */
function mathParts(text: string): { text: string; sub: boolean }[] {
  return text
    .split(/_\{([^}]*)\}/)
    .map((t, i) => ({ text: t, sub: i % 2 === 1 }))
    .filter((p) => p.text !== '');
}

/** Testo HTML con i pedici (solo nodi di testo e <sub>, niente markup dalle traduzioni). */
function html<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const p of mathParts(text)) {
    if (p.sub) {
      const s = document.createElement('sub');
      s.textContent = p.text;
      e.append(s);
    } else e.append(p.text);
  }
  return e;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.append(e);
  return e;
}

/** Testo SVG con i pedici resi con <tspan>. */
function svgText(parent: Element, x: number, y: number, text: string, cls = '', anchor = 'start') {
  const t = svgEl('text', { x, y, class: cls, 'text-anchor': anchor }, parent);
  let low = false;
  for (const p of mathParts(text)) {
    // il pedice scende di 4 unità; il testo successivo torna alla linea di base
    const dy = p.sub ? (low ? 0 : 4) : low ? -4 : 0;
    const s = svgEl('tspan', p.sub ? { dy, class: 'sub' } : { dy }, t);
    s.textContent = p.text;
    low = p.sub;
  }
  return t;
}

/** Quota verticale con trattini alle estremità ed etichetta. */
function dimension(
  svg: Element,
  x: number,
  y0: number,
  y1: number,
  label: string,
  side: 'l' | 'r',
) {
  const g = svgEl('g', { class: 'dh-dim' }, svg);
  svgEl('path', { d: `M${x - 5} ${y0} H${x + 5} M${x} ${y0} V${y1} M${x - 5} ${y1} H${x + 5}` }, g);
  svgText(
    g,
    side === 'l' ? x - 9 : x + 9,
    (y0 + y1) / 2 + 4,
    label,
    '',
    side === 'l' ? 'end' : 'start',
  );
}

/**
 * Diagramma spazio-tempo di Stop-and-Wait con a = 2: il frame esce in T_tx, arriva dopo
 * T_prop; l'ACK (lunghezza zero) torna in T_prop. Il ciclo dura T_tx + 2·T_prop.
 */
function diagram(t: Tr): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 560 300');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('dh.fig.label'));
  const xs = 210;
  const xr = 450;
  const top = 46;
  const tx = 40;
  const tp = 80;
  const bottom = top + tx + 2 * tp + 24;

  svgText(svg, xs, 24, t('stage.sender'), 'dh-head', 'middle');
  svgText(svg, xr, 24, t('stage.receiver'), 'dh-head', 'middle');
  for (const x of [xs, xr])
    svgEl('path', { d: `M${x} ${top - 8} V${bottom}`, class: 'dh-axis' }, svg);
  // freccia del tempo sull'asse del sender
  svgEl(
    'path',
    {
      d: `M${xs - 6} ${bottom - 8} L${xs} ${bottom + 2} L${xs + 6} ${bottom - 8}`,
      class: 'dh-axis',
    },
    svg,
  );
  svgText(svg, xs - 10, bottom, t('dh.fig.time'), 'dh-muted', 'end');

  // frame dati: parallelogramma fra l'uscita del primo e dell'ultimo bit
  svgEl(
    'polygon',
    {
      points: `${xs},${top} ${xr},${top + tp} ${xr},${top + tp + tx} ${xs},${top + tx}`,
      class: 'dh-data',
    },
    svg,
  );
  svgText(svg, (xs + xr) / 2, top + (tp + tx) / 2 + 4, 'DATA', 'dh-label', 'middle');
  // ACK di lunghezza zero: una linea
  const ackStart = top + tp + tx;
  const ackEnd = ackStart + tp;
  svgEl('path', { d: `M${xr} ${ackStart} L${xs} ${ackEnd}`, class: 'dh-ack' }, svg);
  svgEl(
    'path',
    { d: `M${xs + 12} ${ackEnd - 9} L${xs} ${ackEnd} L${xs + 14} ${ackEnd + 2}`, class: 'dh-ack' },
    svg,
  );
  svgText(svg, (xs + xr) / 2 + 8, (ackStart + ackEnd) / 2 - 8, 'ACK', 'dh-label', 'middle');

  dimension(svg, xs - 14, top, top + tx, 'T_{tx}', 'l');
  dimension(svg, xs - 80, top, ackEnd, 'T_{tx} + 2·T_{prop}', 'l');
  dimension(svg, xr + 14, top, top + tp, 'T_{prop}', 'r');
  dimension(svg, xr + 14, ackStart, ackEnd, 'T_{prop}', 'r');
  return svg;
}

export interface DistanceHelpInput {
  lang: Lang;
  /** Valori correnti del simulatore, già formattati. */
  a: string;
  ttx: string;
  n: number;
  u: string;
}

/** Contenuto della finestra "?" accanto alla distanza. */
export function buildDistanceHelp(t: Tr, input: DistanceHelpInput): HTMLElement[] {
  const { lang } = input;
  const section = (title: MessageKey | null, ...children: HTMLElement[]) => {
    const s = document.createElement('section');
    if (title) s.append(html('h3', t(title)));
    s.append(...children);
    return s;
  };
  const list = (keys: MessageKey[]) => {
    const ul = document.createElement('ul');
    for (const k of keys) ul.append(html('li', t(k)));
    return ul;
  };

  const figure = document.createElement('figure');
  figure.className = 'dh-figure';
  figure.append(diagram(t), html('figcaption', t('dh.fig.caption')));

  const table = document.createElement('table');
  table.className = 'dh-table';
  const head = table.createTHead().insertRow();
  const cols: MessageKey[] = [
    'dh.col.link',
    'dh.col.d',
    'dh.col.r',
    'dh.col.tprop',
    'dh.col.ttx',
    'dh.col.a',
    'dh.col.u',
    'dh.col.n',
  ];
  for (const c of cols) {
    const th = html('th', t(c));
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const c of REAL_CASES) {
    const f = linkFigures(c);
    const row = body.insertRow();
    const th = html('th', t(`dh.case.${c.id}`));
    th.scope = 'row';
    row.append(th);
    for (const v of [
      formatLength(c.distance, lang),
      formatBitrate(c.bitrate, lang),
      formatDuration(f.tprop, lang),
      formatDuration(f.ttx, lang),
      formatSignificant(f.a, lang),
      formatPercent(f.uSaw, lang),
      formatSignificant(f.fullWindow, lang),
    ]) {
      row.insertCell().textContent = v;
    }
  }
  const wrap = document.createElement('div');
  wrap.className = 'dh-table-wrap';
  wrap.append(table);

  return [
    section(null, html('p', t('dh.intro')), figure),
    section('dh.times.title', list(['dh.ttx', 'dh.tprop', 'dh.rtd', 'dh.cycle'])),
    section('dh.u.title', list(['dh.a', 'dh.u', 'dh.uN'])),
    section(
      'dh.sim.title',
      html('p', t('dh.sim', { a: input.a, ttx: input.ttx, n: input.n, u: input.u })),
    ),
    section(
      'dh.hyp.title',
      list(['dh.hyp.v', 'dh.hyp.l', 'dh.hyp.ack', 'dh.hyp.proc', 'dh.hyp.loss']),
    ),
    section('dh.cases.title', wrap, html('p', t('dh.cases.note'), 'dh-note')),
  ];
}
