/**
 * Riquadro delle spiegazioni (F6): al posto delle etichette native del browser (`title`), un solo
 * riquadro flottante che compare al passaggio del mouse, con il tasto Tab e con i pulsanti "?".
 *
 * Un elemento ha una spiegazione se ha `data-tip` (il testo, già tradotto): `setTip` lo imposta.
 * Il riquadro resta aperto finché il mouse è sull'elemento o sul riquadro stesso (WCAG 1.4.13),
 * si chiude con Esc. Un pulsante "?" (`tipButton`) lo apre e lo tiene aperto fino al clic
 * successivo, per chi usa la LIM o non può restare con il mouse fermo.
 */

const SHOW_DELAY = 350;
const HIDE_DELAY = 150;
const MARGIN = 8;

/** Imposta (o toglie, con testo vuoto) la spiegazione di un elemento. */
export function setTip(el: HTMLElement, text: string): void {
  if (el.dataset.tip === text) return;
  if (text) el.dataset.tip = text;
  else delete el.dataset.tip;
  el.removeAttribute('title');
  tipBox?.refresh(el);
}

/**
 * Piccolo pulsante "?" che apre la spiegazione di `target`. Il nome accessibile dice di che cosa
 * è la spiegazione; il testo lo legge il lettore di schermo dalla descrizione del controllo.
 */
export function tipButton(target: HTMLElement, label: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-tip';
  btn.textContent = '?';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    tipBox?.toggle(target, btn);
  });
  return btn;
}

/**
 * Spiegazione di un elemento SVG ridisegnato a ogni fotogramma: `key` lo identifica fra un disegno
 * e l'altro, così il riquadro aperto resta agganciato (vedi `reattachTips`).
 */
export function setSvgTip(el: SVGElement, key: string, text: string): void {
  if (!text) return;
  el.dataset.tip = text;
  el.dataset.tipKey = key;
}

/** Dopo un ridisegno di `roots`: il riquadro aperto passa all'elemento con la stessa chiave. */
export function reattachTips(...roots: Element[]): void {
  tipBox?.reattach(roots);
}

let tipBox: TipBox | undefined;

/** Il riquadro unico della pagina: va creato una volta, all'avvio dell'interfaccia. */
export function installTipBox(): TipBox {
  tipBox ??= new TipBox();
  return tipBox;
}

export class TipBox {
  readonly el: HTMLDivElement;
  private anchor: HTMLElement | null = null;
  /** In attesa di comparire (il mouse è sopra da meno di SHOW_DELAY). */
  private pending: HTMLElement | null = null;
  private pinnedBy: HTMLButtonElement | null = null;
  private showTimer = 0;
  private hideTimer = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'tip';
    this.el.className = 'tip';
    this.el.setAttribute('role', 'tooltip');
    this.el.hidden = true;
    document.body.append(this.el);

    document.addEventListener('pointerover', (e) => this.onOver(e));
    document.addEventListener('pointerout', (e) => this.onOut(e));
    document.addEventListener('focusin', (e) => this.onFocus(e));
    document.addEventListener('focusout', () => {
      if (!this.pinnedBy) this.hide();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.el.hidden) this.hide();
    });
    document.addEventListener('click', (e) => {
      if (this.pinnedBy && !this.el.contains(e.target as Node)) this.hide();
    });
    window.addEventListener('resize', () => this.hide());
    window.addEventListener('scroll', () => this.place(), true);
  }

  /** Il testo di `el` è cambiato: se è quello mostrato, si aggiorna. */
  refresh(el: HTMLElement): void {
    if (this.anchor !== el) return;
    if (!el.dataset.tip) this.hide();
    else this.render(el.dataset.tip);
  }

  /** Vedi `reattachTips`: l'elemento mostrato (o in attesa) è stato sostituito da un ridisegno. */
  reattach(roots: Element[]): void {
    const find = (el: HTMLElement | null) => {
      const key = el && !el.isConnected ? el.dataset.tipKey : undefined;
      if (key === undefined) return el;
      const sel = `[data-tip-key="${CSS.escape(key)}"]`;
      for (const r of roots) {
        const found = r.querySelector<HTMLElement>(sel);
        if (found) return found;
      }
      return null;
    };
    // l'attesa continua: alla scadenza si mostra l'elemento ridisegnato (vedi onOver)
    if (this.pending && !this.pending.isConnected) {
      this.pending = find(this.pending);
      if (!this.pending) clearTimeout(this.showTimer);
    }
    if (!this.anchor || this.anchor.isConnected || this.pinnedBy) return;
    const next = find(this.anchor);
    if (!next?.dataset.tip) {
      this.hide();
      return;
    }
    this.anchor = next;
    next.setAttribute('aria-describedby', this.el.id);
    next.dataset.tipDescribed = '';
    this.render(next.dataset.tip);
    this.place();
  }

  /** Pulsante "?": apre la spiegazione e la tiene aperta, o la chiude se era già sua. */
  toggle(target: HTMLElement, btn: HTMLButtonElement): void {
    if (this.pinnedBy === btn) {
      this.hide();
      return;
    }
    this.show(target, btn);
    this.pinnedBy = btn;
    btn.setAttribute('aria-expanded', 'true');
  }

  private anchorOf(node: EventTarget | null): HTMLElement | null {
    const el = node instanceof Element ? node.closest<HTMLElement>('[data-tip]') : null;
    return el && !el.hidden ? el : null;
  }

  private onOver(e: PointerEvent): void {
    if (this.pinnedBy) return;
    if (this.el.contains(e.target as Node)) {
      clearTimeout(this.hideTimer);
      return;
    }
    const a = this.anchorOf(e.target);
    if (!a) return;
    clearTimeout(this.hideTimer);
    // anche quando il testo sotto il mouse viene riscritto il browser ripete pointerover
    if (a === this.anchor || a === this.pending) return;
    clearTimeout(this.showTimer);
    // un riquadro già aperto passa subito all'elemento vicino
    if (!this.el.hidden) this.show(a);
    else {
      this.pending = a;
      // `pending`, non `a`: nel frattempo un ridisegno può averlo sostituito (reattach)
      this.showTimer = window.setTimeout(() => {
        if (this.pending) this.show(this.pending);
      }, SHOW_DELAY);
    }
  }

  private onOut(e: PointerEvent): void {
    if (this.pinnedBy) return;
    const to = e.relatedTarget as Node | null;
    const current = this.anchor ?? this.pending;
    if (to && (this.el.contains(to) || current?.contains(to))) return;
    clearTimeout(this.showTimer);
    this.pending = null;
    if (this.anchor) this.hideTimer = window.setTimeout(() => this.hide(), HIDE_DELAY);
  }

  private onFocus(e: FocusEvent): void {
    const target = e.target as HTMLElement;
    if (this.pinnedBy || !target.matches(':focus-visible')) return;
    const a = this.anchorOf(target);
    if (a) this.show(a);
    else this.hide();
  }

  private show(a: HTMLElement, from: HTMLElement = a): void {
    this.hide();
    const text = a.dataset.tip;
    if (!text) return;
    this.anchor = a;
    this.pending = null;
    this.render(text);
    this.el.hidden = false;
    this.place(from);
    // descrizione accessibile solo se l'elemento non ne ha già una (i parametri sì)
    if (!a.hasAttribute('aria-describedby')) {
      a.setAttribute('aria-describedby', this.el.id);
      a.dataset.tipDescribed = '';
    }
  }

  private hide(): void {
    clearTimeout(this.showTimer);
    clearTimeout(this.hideTimer);
    this.pending = null;
    if (this.anchor && this.anchor.dataset.tipDescribed !== undefined) {
      this.anchor.removeAttribute('aria-describedby');
      delete this.anchor.dataset.tipDescribed;
    }
    this.pinnedBy?.setAttribute('aria-expanded', 'false');
    this.pinnedBy = null;
    this.anchor = null;
    this.el.hidden = true;
  }

  /** Testo su più paragrafi: ogni "\n" va a capo. */
  private render(text: string): void {
    this.el.replaceChildren(
      ...text.split('\n').map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }),
    );
  }

  /**
   * Sotto l'elemento, allineato a sinistra; sopra se sotto non c'è posto; sempre nella finestra.
   * Dentro un contenitore con `data-tip-place="left"` (il pannello dei parametri) va a sinistra
   * del contenitore, così non copre i controlli vicini.
   */
  private place(from: Element | null = this.pinnedBy ?? this.anchor): void {
    if (!from || this.el.hidden) return;
    const r = from.getBoundingClientRect();
    // misura a larghezza piena: vicino al bordo destro un riquadro fisso si restringerebbe
    this.el.style.left = '0px';
    this.el.style.top = '0px';
    const box = this.el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const side = this.anchor?.closest('[data-tip-place="left"]')?.getBoundingClientRect();
    if (side && side.left - box.width - 2 * MARGIN >= 0) {
      this.el.style.left = `${Math.round(side.left - box.width - MARGIN)}px`;
      this.el.style.top = `${Math.round(Math.min(Math.max(MARGIN, r.top), vh - box.height - MARGIN))}px`;
      return;
    }
    const left = Math.min(Math.max(MARGIN, r.left), vw - box.width - MARGIN);
    const below = r.bottom + 6;
    const top =
      below + box.height <= vh - MARGIN ? below : Math.max(MARGIN, r.top - box.height - 6);
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }
}
