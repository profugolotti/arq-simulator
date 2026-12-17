import type { ProtocolId } from '../core';
import { ACK, ackPill, G, VACK } from './geometry';

/** Altezza di un frame dati nei campioni della legenda. */
const FRAME_H = 44;
import type { MessageKey } from './i18n';

const NS = 'http://www.w3.org/2000/svg';

type Tr = (key: MessageKey) => string;

/** Piccolo disegno SVG con le stesse classi dell'area di simulazione: segue la palette scelta. */
function swatch(width: number, height: number, build: (svg: SVGSVGElement) => void): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-3 -3 ${width + 6} ${height + 6}`);
  svg.setAttribute('width', String((width + 6) * 0.75));
  svg.setAttribute('height', String((height + 6) * 0.75));
  svg.setAttribute('aria-hidden', 'true');
  build(svg);
  return svg;
}

function shape(svg: SVGSVGElement, cls: string, w: number, h: number, rx: number, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', cls);
  const rect = document.createElementNS(NS, 'rect');
  rect.setAttribute('width', String(w));
  rect.setAttribute('height', String(h));
  rect.setAttribute('rx', String(rx));
  const text = document.createElementNS(NS, 'text');
  text.setAttribute('x', String(w / 2));
  text.setAttribute('y', String(h / 2 + 5));
  text.setAttribute('class', 'seq');
  text.textContent = label;
  g.append(rect, text);
  svg.append(g);
  return g;
}

const slot = (cls: string, label = '3') =>
  swatch(G.slotW, G.slotH, (svg) => shape(svg, `slot ${cls}`, G.slotW, G.slotH, 6, label));

const frame = (cls: string, label = '3', cross = false) =>
  swatch(G.frameW, FRAME_H, (svg) => {
    const g = shape(svg, `flight ${cls}`, G.frameW, FRAME_H, 6, label);
    if (cross) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M6 14 L22 30 M22 14 L6 30');
      p.setAttribute('class', 'cross');
      g.append(p);
    }
  });

/** ACK: pastiglia come nell'area di simulazione (TCP: numero in byte, più larga). */
const ack = (seq: number | string) => {
  const a = ackPill(seq, false);
  return swatch(a.w, ACK.h, (svg) =>
    shape(svg, 'flight f-ack', a.w, ACK.h, ACK.h / 2, String(seq)),
  );
};

const dupAck = (seq: number, dupCount?: number) => {
  const a = ackPill(seq, true, dupCount);
  return swatch(a.w, ACK.h, (svg) => {
    const g = shape(svg, 'flight f-ack f-dup', a.w, ACK.h, ACK.h / 2, String(seq));
    g.querySelector('text')!.setAttribute('x', String(a.numX));
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', String(a.dupX));
    t.setAttribute('y', String(ACK.h / 2 + 4));
    t.setAttribute('class', 'dup');
    t.textContent = a.dupText;
    g.append(t);
  });
};

/** F9: SYN, FIN e RST in pastiglia verticale, del colore di chi li manda. */
const vCtl = (label: string, kind: 'data' | 'ack') => {
  const a = ackPill(label, false, undefined, true);
  return swatch(a.w, a.h, (svg) => {
    const g = shape(svg, `flight f-${kind} f-ctl vertical`, a.w, a.h, VACK.w / 2, '');
    const t = g.querySelector('text')!;
    t.setAttribute('y', String(a.h / 2));
    t.setAttribute('transform', `rotate(-90 ${a.w / 2} ${a.h / 2})`);
    t.append(label);
  });
};

/** TCP: ACK verticale, testo ruotato (come nell'area di simulazione). */
const vAck = (seq: number, dupCount?: number, sackText = '') => {
  const dup = dupCount !== undefined;
  const a = ackPill(seq, dup, dupCount, true, sackText);
  return swatch(a.w, a.h, (svg) => {
    const g = shape(svg, `flight f-ack vertical${dup ? ' f-dup' : ''}`, a.w, a.h, VACK.w / 2, '');
    const t = g.querySelector('text')!;
    t.setAttribute('y', String(a.h / 2));
    t.setAttribute('transform', `rotate(-90 ${a.w / 2} ${a.h / 2})`);
    t.append(String(seq));
    if (dup) {
      const s = document.createElementNS(NS, 'tspan');
      s.setAttribute('class', 'dup');
      s.setAttribute('dx', '3');
      s.textContent = a.dupText;
      t.append(s);
    }
    if (sackText) {
      const s = document.createElementNS(NS, 'tspan');
      s.setAttribute('class', 'sack');
      s.setAttribute('dx', '3');
      s.textContent = sackText;
      t.append(s);
    }
  });
};

/** Timer: `extra` è la classe di persist timer, TIME_WAIT e ACK ritardato (F9). */
const timer = (perFrame: boolean, extra: '' | 'persist' | 'timewait' | 'dack' = '') =>
  swatch(40, 40, (svg) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute(
      'class',
      `timer ${perFrame ? 'timer-frame' : 'timer-window'}${extra ? ` timer-${extra}` : ''}`,
    );
    const r = perFrame ? 9 : extra === 'dack' ? 12 : 17;
    g.setAttribute('transform', 'translate(20 20)');
    const track = document.createElementNS(NS, 'circle');
    track.setAttribute('r', String(r));
    track.setAttribute('class', 'track');
    const arc = document.createElementNS(NS, 'circle');
    arc.setAttribute('r', String(r));
    arc.setAttribute('class', 'arc');
    arc.setAttribute('transform', 'rotate(-90)');
    const c = 2 * Math.PI * r;
    arc.setAttribute('stroke-dasharray', `${c * 0.65} ${c}`);
    g.append(track, arc);
    svg.append(g);
  });

const windowFrame = () =>
  swatch(70, 40, (svg) => {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('class', 'win win-sender');
    r.setAttribute('width', '70');
    r.setAttribute('height', '40');
    r.setAttribute('rx', '8');
    svg.append(r);
  });

function section(title: string, rows: [SVGSVGElement | null, string][]): HTMLElement {
  const sec = document.createElement('section');
  const h = document.createElement('h3');
  h.textContent = title;
  const ul = document.createElement('ul');
  for (const [icon, text] of rows) {
    const li = document.createElement('li');
    const fig = document.createElement('span');
    fig.className = 'legend-icon';
    if (icon) fig.append(icon);
    const span = document.createElement('span');
    span.textContent = text;
    li.append(fig, span);
    ul.append(li);
  }
  sec.append(h, ul);
  return sec;
}

/** Contenuto della legenda per il protocollo in uso (gli stati assenti non vengono mostrati). */
export function buildLegend(
  t: Tr,
  protocol: ProtocolId,
  copies = false,
  /** TCP F5b: lettura lenta, collo di bottiglia; SR F6: finestra del receiver < N (ACK "≤ n"). */
  flow: {
    unread?: boolean;
    bottleneck?: boolean;
    cumulative?: boolean;
    sack?: boolean;
    /** F9: connessione (SYN, FIN, timer del server, TIME_WAIT) e ACK ritardato. */
    conn?: boolean;
    dack?: boolean;
  } = {},
): HTMLElement[] {
  const sr = protocol === 'sr';
  // anche il receiver TCP conserva i segmenti fuori ordine
  const tcp = protocol === 'tcp';
  const buffers = sr || tcp;
  const receiverRows: [SVGSVGElement, string][] = [
    [slot('r-outside'), t('legend.r.outside')],
    [slot('r-expected'), t('legend.r.expected')],
  ];
  if (buffers) receiverRows.push([slot('r-buffered'), t('legend.r.buffered')]);
  if (tcp && flow.unread) receiverRows.push([slot('r-unread'), t('legend.r.unread')]);
  receiverRows.push(
    [slot('r-delivered'), t('legend.r.delivered')],
    [slot('r-error'), t('legend.r.error')],
  );
  return [
    section(t('legend.sender'), [
      [slot('s-blocked'), t('legend.s.blocked')],
      [slot('s-usable'), t('legend.s.usable')],
      [slot('s-sent'), t('legend.s.sent')],
      ...(protocol === 'sr'
        ? ([[slot('s-confirmed'), t('legend.s.confirmed')]] as [SVGSVGElement, string][])
        : []),
      // F8: lo stesso stato, raggiunto con i blocchi SACK
      ...(tcp && flow.sack
        ? ([[slot('s-confirmed'), t('legend.s.sacked')]] as [SVGSVGElement, string][])
        : []),
      [slot('s-acked'), t('legend.s.acked')],
      ...(tcp && flow.conn
        ? ([[slot('s-sent', 'SYN'), t('legend.s.synFin')]] as [SVGSVGElement, string][])
        : []),
    ]),
    section(t('legend.receiver'), receiverRows),
    section(t('legend.frames'), [
      [frame('f-data'), t('legend.f.data')],
      ...(tcp
        ? ([
            [vAck(300), t('legend.f.ack.tcp')],
            [vAck(300, 2), t('legend.f.dup.tcp')],
            ...(flow.sack ? [[vAck(300, 2, 'S500–700 +1'), t('legend.f.sack')]] : []),
            ...(flow.conn
              ? [
                  [vCtl('SYN 0', 'data'), t('legend.f.ctlClient')],
                  [vCtl('SYN 0 ACK 1', 'ack'), t('legend.f.ctlServer')],
                ]
              : []),
          ] as [SVGSVGElement, string][])
        : ([
            [ack(1), t('legend.f.ack')],
            [dupAck(1), t('legend.f.dup')],
            ...(flow.cumulative ? [[ack('≤1'), t('legend.f.cum')]] : []),
          ] as [SVGSVGElement, string][])),
      [frame('f-data f-retx'), t('legend.f.retx')],
      [frame('f-data ghost ghost-lost', '3', true), t('legend.f.lost')],
      ...(tcp && flow.bottleneck
        ? [
            [frame('f-data ghost ghost-overflow', '3', true), t('legend.f.overflow')] as [
              SVGSVGElement,
              string,
            ],
          ]
        : []),
      ...(tcp && flow.unread
        ? [[frame('f-data f-probe'), t('legend.f.probe')] as [SVGSVGElement, string]]
        : []),
      ...(copies ? [[frame('f-data f-copy'), t('legend.f.copy')] as [SVGSVGElement, string]] : []),
    ]),
    section(t('legend.timers'), [
      sr ? [timer(true), t('legend.t.frame')] : [timer(false), t('legend.t.window')],
      ...(tcp && flow.unread
        ? [[timer(false, 'persist'), t('legend.t.persist')] as [SVGSVGElement, string]]
        : []),
      ...(tcp && flow.conn
        ? ([
            [timer(false), t('legend.t.server')],
            [timer(false, 'timewait'), t('legend.t.timeWait')],
          ] as [SVGSVGElement, string][])
        : []),
      ...(tcp && flow.dack
        ? [[timer(false, 'dack'), t('legend.t.dack')] as [SVGSVGElement, string]]
        : []),
      [windowFrame(), t('legend.w')],
    ]),
    section(t('legend.interaction'), [
      [null, t('legend.i.mouse')],
      [null, t('legend.i.touch')],
      [null, t('legend.i.keys')],
    ]),
  ];
}
