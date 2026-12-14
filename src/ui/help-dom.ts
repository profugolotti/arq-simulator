/** Elementi comuni alle finestre di spiegazione: testo con pedici e piccoli disegni SVG. */
import type { MessageKey } from './i18n';

export const NS = 'http://www.w3.org/2000/svg';

export type Tr = (key: MessageKey, params?: Record<string, string | number | undefined>) => string;

type Part = { text: string; kind: 'sub' | 'sup' | null };

/** Parti di un testo: "T_{tx}" diventa T con "tx" a pedice, "2^{k}" 2 con "k" ad apice. */
export function mathParts(text: string): Part[] {
  const parts: Part[] = [];
  const re = /([_^])\{([^}]*)\}/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), kind: null });
    parts.push({ text: m[2]!, kind: m[1] === '_' ? 'sub' : 'sup' });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), kind: null });
  return parts.filter((p) => p.text !== '');
}

/** Testo HTML con pedici e apici (solo nodi di testo, niente markup dalle traduzioni). */
export function html<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const p of mathParts(text)) {
    if (p.kind) {
      const s = document.createElement(p.kind);
      s.textContent = p.text;
      e.append(s);
    } else e.append(p.text);
  }
  return e;
}

/** Sezione con titolo facoltativo. */
export function section(t: Tr, title: MessageKey | null, ...children: Node[]): HTMLElement {
  const s = document.createElement('section');
  if (title) s.append(html('h3', t(title)));
  s.append(...children);
  return s;
}

/** Elenco puntato di testi tradotti. */
export function list(t: Tr, keys: MessageKey[], params: Record<string, string | number> = {}) {
  const ul = document.createElement('ul');
  for (const k of keys) ul.append(html('li', t(k, params)));
  return ul;
}

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.append(e);
  return e;
}

/** Testo SVG con pedici e apici resi con <tspan>. */
export function svgText(
  parent: Element,
  x: number,
  y: number,
  text: string,
  cls = '',
  anchor = 'start',
) {
  const t = svgEl('text', { x, y, class: cls, 'text-anchor': anchor }, parent);
  // spostamento verticale corrente: il pedice scende di 4, l'apice sale di 5
  let shift = 0;
  for (const p of mathParts(text)) {
    const target = p.kind === 'sub' ? 4 : p.kind === 'sup' ? -5 : 0;
    const s = svgEl('tspan', p.kind ? { dy: target - shift, class: 'sub' } : { dy: -shift }, t);
    s.textContent = p.text;
    shift = target;
  }
  return t;
}

/** Quota verticale con trattini alle estremità ed etichetta. */
export function dimension(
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
 * Schema ARIA "tabs": un clic o le frecce, Home e Fine scelgono la scheda; solo la scheda attiva
 * è raggiungibile con Tab. `onChange` riceve l'indice scelto.
 */
export function setupTabs(
  tabs: HTMLButtonElement[],
  panels: HTMLElement[],
  initial: number,
  onChange?: (index: number) => void,
): (index: number) => void {
  const select = (i: number, focus = false) => {
    tabs.forEach((tab, j) => {
      tab.setAttribute('aria-selected', String(i === j));
      tab.tabIndex = i === j ? 0 : -1;
      panels[j]!.hidden = i !== j;
    });
    if (focus) tabs[i]!.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      select(i);
      onChange?.(i);
    });
    tab.addEventListener('keydown', (e) => {
      // le schede nascoste (per esempio "cwnd" senza Tahoe o Reno) si saltano
      const shown = tabs.map((_, j) => j).filter((j) => !tabs[j]!.hidden);
      const at = shown.indexOf(i);
      const last = shown.length - 1;
      const pos =
        e.key === 'ArrowRight'
          ? (at + 1) % shown.length
          : e.key === 'ArrowLeft'
            ? (at + last) % shown.length
            : e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? last
                : -1;
      if (pos < 0) return;
      const next = shown[pos]!;
      e.preventDefault();
      select(next, true);
      onChange?.(next);
    });
  });
  select(initial);
  return (i) => select(i);
}
