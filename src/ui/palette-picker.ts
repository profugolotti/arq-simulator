import { setTip } from './tip';
import type { MessageKey } from './i18n';
import { paletteIds, palettes, type Palette, type PaletteId } from './palettes';

/** Colori mostrati nella striscia di ogni palette. */
const STRIP: (keyof Palette)[] = ['bg', 'data', 'ack', 'delivered', 'accent'];

function strip(id: PaletteId): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = 'swatch';
  for (const token of STRIP) {
    const band = document.createElement('span');
    band.style.background = palettes[id][token];
    s.append(band);
  }
  return s;
}

/**
 * Menu a discesa delle palette con strisce di colore (un <select> nativo mostra solo testo).
 * Schema ARIA "listbox" aperto da un pulsante: frecce, Home e Fine scelgono, Invio o spazio
 * confermano, Esc chiude. Il nome della palette è nell'etichetta accessibile e nel suggerimento.
 */
export class PalettePicker {
  private options = new Map<PaletteId, HTMLLIElement>();
  private selected: PaletteId = 'rame';
  private active = 0;

  constructor(
    private readonly button: HTMLButtonElement,
    private readonly list: HTMLUListElement,
    private readonly current: HTMLElement,
    private readonly onPick: (id: PaletteId) => void,
  ) {
    for (const id of paletteIds) {
      const li = document.createElement('li');
      li.id = `palette-opt-${id}`;
      li.setAttribute('role', 'option');
      li.append(strip(id));
      li.addEventListener('click', () => this.pick(id));
      this.options.set(id, li);
      list.append(li);
    }
    button.addEventListener('click', () => (list.hidden ? this.open() : this.close(false)));
    button.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.open();
      }
    });
    list.addEventListener('keydown', (e) => this.onKey(e));
    // la scelta si chiude quando il fuoco esce dal selettore (clic altrove, Tab)
    list.addEventListener('focusout', (e) => {
      if (!button.parentElement!.contains(e.relatedTarget as Node | null)) this.close(false);
    });
  }

  /** Palette scelta e testi nella lingua corrente. */
  update(selected: PaletteId, t: (key: MessageKey) => string): void {
    this.selected = selected;
    const name = (id: PaletteId) => t(`palette.${id}`);
    const label = `${t('control.palette')}: ${name(selected)}`;
    this.button.setAttribute('aria-label', label);
    setTip(this.button, label);
    this.current.replaceChildren(...strip(selected).childNodes);
    for (const [id, li] of this.options) {
      li.setAttribute('aria-selected', String(id === selected));
      li.setAttribute('aria-label', name(id));
      setTip(li, name(id));
    }
  }

  private open(): void {
    this.list.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
    this.setActive(paletteIds.indexOf(this.selected));
    this.list.focus();
  }

  private close(focusButton: boolean): void {
    if (this.list.hidden) return;
    this.list.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
    if (focusButton) this.button.focus();
  }

  private pick(id: PaletteId): void {
    this.close(true);
    if (id !== this.selected) this.onPick(id);
  }

  private setActive(i: number): void {
    this.active = Math.max(0, Math.min(paletteIds.length - 1, i));
    const id = paletteIds[this.active]!;
    this.options.forEach((li, key) => li.classList.toggle('active', key === id));
    this.list.setAttribute('aria-activedescendant', `palette-opt-${id}`);
  }

  private onKey(e: KeyboardEvent): void {
    const last = paletteIds.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: this.active + 1,
      ArrowUp: this.active - 1,
      Home: 0,
      End: last,
    };
    if (e.key in moves) this.setActive(moves[e.key]!);
    else if (e.key === 'Enter' || e.key === ' ') this.pick(paletteIds[this.active]!);
    else if (e.key === 'Escape') this.close(true);
    else return;
    // tasti gestiti qui: non arrivano alle scorciatoie globali né chiudono altre finestre
    e.preventDefault();
    e.stopPropagation();
  }
}
