import {
  formatBitrate,
  formatDuration,
  formatLength,
  formatSignificant,
  linkFigures,
  REAL_CASES,
} from './distance';
import { checkAnswer, EXERCISES } from './exercises';
import { formatPercent } from './format';
import {
  dimension,
  html,
  list as listOf,
  NS,
  section as sectionOf,
  svgEl,
  svgText,
  type Tr,
} from './help-dom';
import type { Lang, MessageKey } from './i18n';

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
  /** "Prova nel simulatore" di un esercizio: apre i parametri del suo link. */
  onTry: (hash: string) => void;
}

/**
 * Esercizi (F10): testo, casella con la verifica, soluzione a scomparsa e link al simulatore.
 * La casella accetta virgola o punto; Invio verifica.
 */
function exerciseList(t: Tr, onTry: (hash: string) => void): HTMLElement {
  const ol = document.createElement('ol');
  ol.className = 'xr-list';
  EXERCISES.forEach((ex, i) => {
    const li = document.createElement('li');
    li.className = 'xr';
    const form = document.createElement('form');
    form.className = 'xr-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.className = 'xr-input';
    input.id = `xr-${ex.id}`;
    input.setAttribute('aria-label', t('xr.answer.aria', { n: i + 1 }));
    const label = html('label', t('xr.answer'));
    label.htmlFor = input.id;
    const check = document.createElement('button');
    check.type = 'submit';
    check.className = 'btn-small';
    check.textContent = t('xr.check');
    const feedback = document.createElement('span');
    feedback.className = 'xr-feedback';
    feedback.setAttribute('aria-live', 'polite');
    form.append(label, input);
    if (ex.unit) form.append(html('span', ex.unit, 'xr-unit'));
    form.append(check, feedback);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const result = checkAnswer(ex, input.value);
      feedback.textContent = t(`xr.${result}`);
      feedback.dataset.result = result;
    });
    const solution = document.createElement('details');
    solution.append(
      html('summary', t('xr.solution')),
      html('p', t(`xr.${ex.id}.why` as MessageKey)),
    );
    const tryIt = document.createElement('button');
    tryIt.type = 'button';
    tryIt.className = 'btn-small xr-try';
    tryIt.textContent = t('xr.try');
    tryIt.addEventListener('click', () => onTry(ex.hash));
    li.append(html('p', t(`xr.${ex.id}` as MessageKey)), form, solution, tryIt);
    ol.append(li);
  });
  return ol;
}

/** Contenuto della finestra "?" accanto alla distanza. */
export function buildDistanceHelp(t: Tr, input: DistanceHelpInput): HTMLElement[] {
  const { lang } = input;
  const section = (title: MessageKey | null, ...children: HTMLElement[]) =>
    sectionOf(t, title, ...children);
  const list = (keys: MessageKey[]) => listOf(t, keys);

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
    section('xr.title', html('p', t('xr.intro')), exerciseList(t, input.onTry)),
  ];
}
