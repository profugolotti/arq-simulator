import type { Flight } from '../channel/channel';
import type { Snapshot, TimerInfo } from '../core';
import {
  ACK,
  AckSweep,
  ackLabel,
  ackLayoutOf,
  type AckStyle,
  colX,
  flightBox,
  G,
  isMarker,
  isControl,
  receiverSlotState,
  SENDER_NOTE_Y,
  senderSlotState,
  type Anchor,
  type ReceiverSlotState,
  type SenderSlotState,
  type Box,
  verticalSpace,
} from './geometry';

const NS = 'http://www.w3.org/2000/svg';
/** Altezza minima perché il numero di sequenza stia dentro il frame. */
const MIN_LABEL_H = 16;

/** Come si scrive l'ACK (TCP: in verticale; con la lettura lenta anche la finestra, "400 w300"). */
let ackStyle: AckStyle = { vertical: false, window: false };

const ackText = (f: Flight): string => ackLabel(f, ackStyle);
const ackLayout = (f: Flight) => ackLayoutOf(f, ackStyle);
const markerW = (f: Flight): number => ackLayout(f).w;

/** Ascissa del frame: i dati occupano la colonna, l'ACK è centrato sulla colonna. */
const frameX = (f: Flight): number =>
  colX(f.column) +
  1 +
  (!isMarker(f)
    ? 0
    : ackStyle.vertical
      ? (G.frameW - markerW(f)) / 2
      : ACK.x - (markerW(f) - ACK.w) / 2);

/**
 * Adatta un frame dati alla parte visibile: rettangolo alto `h`, numero al centro
 * (in verticale per TCP: i numeri in byte sono più larghi del frame).
 */
function fitFrame(g: SVGGElement, f: Flight, h: number): void {
  if (isMarker(f)) return;
  const rect = g.firstChild as SVGRectElement;
  const text = rect.nextSibling as SVGTextElement;
  rect.setAttribute('height', String(h));
  rect.setAttribute('rx', String(Math.min(6, h / 2)));
  if (g.classList.contains('vertical')) {
    text.setAttribute('y', String(h / 2));
    text.setAttribute('transform', `rotate(-90 ${G.frameW / 2} ${h / 2})`);
    text.style.visibility = h < verticalSpace((text.textContent ?? '').length) ? 'hidden' : '';
    return;
  }
  text.setAttribute('y', String(h / 2 + 5));
  text.style.visibility = h < MIN_LABEL_H ? 'hidden' : '';
}

/** Crocetta di un frame perso, centrata in (cx, cy). */
function crossPath(cx: number, cy: number): string {
  const r = 8;
  return `M${cx - r} ${cy - r} L${cx + r} ${cy + r} M${cx + r} ${cy - r} L${cx - r} ${cy + r}`;
}
/** Spazio fra la colonna delle etichette e la prima casella visibile. */
const VIEW_PAD = 10;
/** Durata dello scorrimento della vista (ms reali). */
const SLIDE_MS = 1400;

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/** Un frame scomparso (perso o eliminato) che resta visibile per un attimo. */
export interface Ghost {
  flight: Flight;
  box: Box;
  until: number;
  /** 'overflow': scartato dalla coda del collo di bottiglia, prima di partire. */
  reason: 'lost' | 'dropped' | 'overflow';
}

/** Breve etichetta sotto una casella del receiver (per esempio un duplicato). */
export interface Note {
  side: 'sender' | 'receiver';
  column: number;
  text: string;
  until: number;
}

export interface StageInput {
  snap: Snapshot;
  anchors: ReadonlyMap<number, Anchor>;
  ghosts: readonly Ghost[];
  notes: readonly Note[];
  wrong: ReadonlySet<number>;
  /** Numero scritto nella casella `abs` (TCP: il primo byte del segmento). */
  slotText: (abs: number) => string;
  /** true se i numeri delle caselle e dei frame dati vanno scritti in verticale (TCP). */
  vertical: boolean;
  /** Etichette già tradotte. */
  windowLabel: string;
  frameLabel: (f: Flight) => string;
  timerText: (msLeft: number) => string;
  /** TCP: scrive la finestra annunciata sulla pastiglia dell'ACK (lettura più lenta di "subito"). */
  ackWindow?: boolean;
  /** Spazio a sinistra per le etichette delle stazioni (TCP: più largo, c'è il riquadro). */
  gutter?: number;
  /**
   * TCP con la connessione (F9): colonne disegnate, dal SYN (−1) al FIN; le caselle oltre il FIN
   * non esistono. Assente = da 0 senza fine.
   */
  columns?: { first: number; last: number };
  /** Testo sotto la casella del sender (assente = l'indice); F9: vuoto per SYN e FIN. */
  indexText?: (abs: number) => string;
  /** Stato delle caselle, se diverso da quello di sempre (F9: SYN e FIN). */
  senderSlot?: (abs: number) => SenderSlotState;
  receiverSlot?: (abs: number) => ReceiverSlotState;
}

export interface StageHandlers {
  drop(id: number): void;
  retime(id: number, factor: number): void;
}

interface Keyed {
  map: Map<string, SVGGElement>;
  used: Set<string>;
}

/**
 * Disegna la simulazione in SVG. È "stupida": riceve uno snapshot e lo rappresenta;
 * le azioni dell'utente sui frame tornano al controller tramite `handlers`.
 */
export class Stage {
  readonly svg: SVGSVGElement;
  private gWindows: SVGGElement;
  private gSlots: SVGGElement;
  private gTimers: SVGGElement;
  private gFlights: SVGGElement;
  private senderWin: SVGRectElement;
  private receiverWin: SVGRectElement;
  private winLabel: SVGTextElement;
  private gutterMask: SVGRectElement;
  private pools: Record<'sSlot' | 'rSlot' | 'flight' | 'ghost' | 'note' | 'timer', Keyed>;
  private viewX = -VIEW_PAD;
  private viewTarget = -VIEW_PAD;
  private slide: { from: number; start: number } | null = null;
  private winX = { s: 0, r: 0, e: 0 };
  /** Colorazione in successione delle caselle riscontrate dall'ACK cumulativo. */
  private sweep = new AckSweep();
  private confirmed: ReadonlySet<number> = new Set();
  /** Primo disegno dopo un reset: la finestra compare già della sua larghezza. */
  private fresh = true;
  /** Prima colonna disegnata: 0, oppure −1 con la connessione TCP (il SYN). */
  private firstCol = 0;
  private width = 800;
  private vertical = false;
  reducedMotion = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly handlers: StageHandlers,
  ) {
    this.svg = el('svg', { class: 'stage-svg', 'aria-hidden': 'false', role: 'group' });
    this.gWindows = el('g', {}, this.svg);
    this.gSlots = el('g', {}, this.svg);
    this.gTimers = el('g', {}, this.svg);
    this.gFlights = el('g', {}, this.svg);
    this.senderWin = el('rect', { class: 'win win-sender', rx: 10 }, this.gWindows);
    this.receiverWin = el('rect', { class: 'win win-receiver', rx: 10 }, this.gWindows);
    this.winLabel = el('text', { class: 'win-label', y: 22 }, this.gWindows);
    // copre la colonna delle etichette SENDER/RECEIVER: le caselle scorrono "sotto"
    this.gutterMask = el('rect', { class: 'gutter-mask', y: 0, height: G.height }, this.svg);
    const pool = (): Keyed => ({ map: new Map(), used: new Set() });
    this.pools = {
      sSlot: pool(),
      rSlot: pool(),
      flight: pool(),
      ghost: pool(),
      note: pool(),
      timer: pool(),
    };
    host.appendChild(this.svg);
    // il menu contestuale e lo scroll col tasto centrale disturberebbero accelera/rallenta
    this.svg.addEventListener('contextmenu', (e) => e.preventDefault());
    this.svg.addEventListener('auxclick', (e) => e.preventDefault());
    this.svg.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault(); // niente autoscroll col tasto centrale (Windows)
    });
    new ResizeObserver(() => this.measure()).observe(host);
    this.measure();
  }

  private measure(): void {
    this.width = Math.max(320, this.host.clientWidth);
  }

  /** Riporta la vista all'inizio (dopo un reset). */
  resetView(): void {
    this.viewX = -VIEW_PAD;
    this.viewTarget = -VIEW_PAD;
    this.slide = null;
    this.winX = { s: 0, r: 0, e: 0 };
    this.sweep.reset();
    this.fresh = true;
    this.confirmed = new Set();
    // una nuova simulazione riparte dagli id 0, 1, 2…: i frame disegnati della vecchia non vanno
    // riusati (forma, verso del numero e larghezza dell'ACK cambiano con il protocollo)
    for (const name of ['flight', 'ghost', 'note'] as const) {
      for (const g of this.pools[name].map.values()) g.remove();
      this.pools[name].map.clear();
    }
  }

  render(input: StageInput): void {
    const { snap } = input;
    ackStyle = { vertical: input.vertical, window: input.ackWindow === true };
    const s = snap.sender;
    const r = snap.receiver;
    const gutter = input.gutter ?? G.gutter;
    const worldW = this.width - gutter;
    const visibleCols = Math.floor(worldW / G.pitch);
    const cols = input.columns;
    const minCol = cols?.first ?? 0;
    if (minCol !== this.firstCol || this.fresh) {
      // nuova simulazione o colonna del SYN comparsa: la vista parte dalla prima casella
      this.firstCol = minCol;
      this.viewX = this.viewTarget = colX(minCol) - VIEW_PAD;
      this.slide = null;
    }

    // la vista segue la finestra del sender, lasciando qualche casella di storia a sinistra
    // Le code restano ferme e si muove solo la finestra. Quando la finestra supera i 3/4
    // dell'area visibile, la vista scorre con un movimento morbido per riportarla a sinistra
    // (due caselle di storia). VIEW_PAD evita che il bordo della finestra venga tagliato.
    const winRight = colX(s.base + s.window);
    if (winRight - this.viewTarget > (worldW * 3) / 4 || colX(s.base) < this.viewTarget) {
      const target = colX(Math.max(minCol, s.base - 2)) - VIEW_PAD;
      if (target !== this.viewTarget) {
        this.slide = { from: this.viewX, start: performance.now() };
        this.viewTarget = target;
      }
    }
    // salto più largo della vista (si torna da un'altra vista o da una scheda in background):
    // niente scorrimento attraverso le code già consegnate, la vista va subito al punto giusto
    const jump = Math.abs(this.viewTarget - this.viewX) > worldW;
    if (jump) this.slide = null;
    this.viewX = this.slideX();
    this.svg.setAttribute('viewBox', `${this.viewX - gutter} 0 ${worldW + gutter} ${G.height}`);
    this.svg.setAttribute('height', String(G.height));

    this.setAttrs(this.gutterMask, { x: this.viewX - gutter, width: gutter + VIEW_PAD - 6 });

    const first = Math.max(minCol, Math.floor(this.viewX / G.pitch) - 1);
    const last = Math.min(cols?.last ?? Infinity, first + visibleCols + 2);
    // le finestre non vanno oltre l'ultima casella (F9: il FIN)
    const end = cols ? cols.last + 1 : Infinity;
    this.vertical = input.vertical;

    // finestre
    const k = jump ? 1 : 0.25;
    const now = performance.now();
    this.sweep.update(s.base, this.confirmed, now, jump || this.reducedMotion);
    this.confirmed = s.acked;
    // il bordo sinistro aspetta che le caselle riscontrate siano colorate; quello destro no,
    // così i segmenti inviati subito dopo l'ACK restano dentro la finestra
    this.winX.s = this.ease(this.winX.s, colX(this.sweep.windowBase(now)), k);
    this.winX.e = this.ease(
      this.winX.e,
      colX(Math.min(end, s.base + s.window)),
      this.fresh ? 1 : k,
    );
    this.fresh = false;
    // TCP: il buffer del receiver parte dal primo segmento non letto dall'applicazione
    this.winX.r = this.ease(this.winX.r, colX(r.read ?? r.base), k);
    const winW = (n: number) => n * G.pitch - (G.pitch - G.slotW) + 8;
    this.setAttrs(this.senderWin, {
      x: this.winX.s - 4,
      y: G.senderY - 8,
      width: Math.max(0, this.winX.e - this.winX.s - (G.pitch - G.slotW) + 8),
      height: G.slotH + 16,
    });
    this.setAttrs(this.receiverWin, {
      x: this.winX.r - 4,
      y: G.receiverY - 8,
      width: winW(Math.max(0, Math.min(r.window, end - (r.read ?? r.base)))),
      height: G.slotH + 16,
    });
    this.winLabel.setAttribute('x', String(this.winX.s - 4));
    this.winLabel.textContent = input.windowLabel;

    // caselle
    this.begin('sSlot');
    this.begin('rSlot');
    for (let abs = first; abs <= last; abs++) {
      const sg = this.slot('sSlot', abs, G.senderY, input.indexText?.(abs) ?? String(abs));
      const v = input.vertical ? ' vertical' : '';
      const text = input.slotText(abs);
      const state = this.sweep.pending(abs, now)
        ? 'sent'
        : (input.senderSlot?.(abs) ?? senderSlotState(abs, s));
      sg.setAttribute('class', `slot s-${state}${v}`);
      this.slotLabel(sg, text, input.vertical);
      const rg = this.slot('rSlot', abs, G.receiverY);
      const rState = input.receiverSlot?.(abs) ?? receiverSlotState(abs, r, input.wrong);
      rg.setAttribute('class', `slot r-${rState}${v}`);
      this.slotLabel(rg, text, input.vertical);
    }
    this.end('sSlot');
    this.end('rSlot');

    this.renderTimers(snap.timers, snap.now, input);
    this.renderFlights(input);
  }

  /** Posizione della vista durante lo scorrimento: accelera e frena (ease-in-out). */
  private slideX(): number {
    if (!this.slide || this.reducedMotion) return this.viewTarget;
    const p = Math.min(1, (performance.now() - this.slide.start) / SLIDE_MS);
    if (p >= 1) this.slide = null;
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    return this.slide ? this.slide.from + (this.viewTarget - this.slide.from) * e : this.viewTarget;
  }

  private ease(current: number, target: number, k: number): number {
    if (this.reducedMotion || Math.abs(target - current) < 0.5) return target;
    return current + (target - current) * k;
  }

  private setAttrs(e: Element, attrs: Record<string, number | string>): void {
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  }

  private begin(name: keyof Stage['pools']): void {
    this.pools[name].used.clear();
  }

  private end(name: keyof Stage['pools']): void {
    const p = this.pools[name];
    for (const [k, g] of p.map) {
      if (!p.used.has(k)) {
        g.remove();
        p.map.delete(k);
      }
    }
  }

  private take(name: keyof Stage['pools'], key: string, create: () => SVGGElement): SVGGElement {
    const p = this.pools[name];
    p.used.add(key);
    let g = p.map.get(key);
    if (!g) {
      g = create();
      p.map.set(key, g);
    }
    return g;
  }

  /** Casella della colonna `abs`; `index`: il testo sotto la casella (solo il sender). */
  private slot(name: 'sSlot' | 'rSlot', abs: number, y: number, index?: string): SVGGElement {
    const g = this.take(name, String(abs), () => {
      const g = el('g', { transform: `translate(${colX(abs)} ${y})` }, this.gSlots);
      el('rect', { width: G.slotW, height: G.slotH, rx: 6 }, g);
      el('text', { x: G.slotW / 2, y: G.slotH / 2 + 6, class: 'seq' }, g);
      if (index !== undefined) el('text', { x: G.slotW / 2, y: G.slotH + 22, class: 'idx' }, g);
      return g;
    });
    const idx = g.childNodes[2];
    if (index !== undefined && idx && idx.textContent !== index) idx.textContent = index;
    return g;
  }

  /** Numero della casella, orizzontale o (TCP) verticale. */
  private slotLabel(g: SVGGElement, text: string, vertical: boolean): void {
    const t = g.childNodes[1] as SVGTextElement;
    if (t.textContent === text && t.dataset.vertical === String(vertical)) return;
    t.textContent = text;
    t.dataset.vertical = String(vertical);
    const cx = G.slotW / 2;
    const cy = G.slotH / 2;
    if (vertical) {
      t.setAttribute('y', String(cy));
      t.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    } else {
      t.setAttribute('y', String(cy + 6));
      t.removeAttribute('transform');
    }
  }

  private renderTimers(timers: TimerInfo[], now: number, input: StageInput): void {
    this.begin('timer');
    for (const t of timers) {
      const perFrame = t.id.startsWith('sr:');
      const persist = t.kind === 'persist';
      const timeWait = t.kind === 'timeWait';
      // F9: l'attesa dell'ACK ritardato è un timer piccolo, è breve (2·L/R)
      const dack = t.kind === 'delayedAck';
      // il timer parte quando il frame è uscito: fino ad allora resta pieno
      const left = Math.max(0, Math.min(t.deadline - now, t.deadline - t.start));
      const frac = left / Math.max(1, t.deadline - t.start);
      const g = this.take('timer', `${t.side ?? 'sender'}:${t.id}`, () => {
        const g = el(
          'g',
          {
            class: perFrame
              ? 'timer timer-frame'
              : `timer timer-window${persist ? ' timer-persist' : ''}${timeWait ? ' timer-timewait' : ''}${dack ? ' timer-dack' : ''}`,
          },
          this.gTimers,
        );
        const r = perFrame ? 7 : dack ? 12 : 17;
        el('circle', { r, class: 'track' }, g);
        el('circle', { r, class: 'arc', transform: 'rotate(-90)' }, g);
        if (!perFrame) el('text', { y: 4, class: 'timer-text' }, g);
        return g;
      });
      const r = perFrame ? 7 : dack ? 12 : 17;
      // F9: il timer del server sta sopra le sue caselle, una colonna più a destra: così non
      // copre il SYN-ACK e il FIN che partono dalla sua colonna, né l'ACK che li riscontra
      // l'attesa dell'ACK ritardato resta sulla colonna del suo segmento: in quella dopo arriva
      // proprio il segmento che la chiude
      const server = t.side === 'receiver';
      const cx = perFrame
        ? colX(t.column) + G.slotW - 1
        : colX(t.column + (server && !dack ? 1 : 0)) + G.slotW / 2;
      const cy = perFrame ? G.senderY + 1 : server ? G.receiverY - 30 : G.senderY - 30;
      g.setAttribute('transform', `translate(${cx} ${cy})`);
      const arc = g.childNodes[1] as SVGCircleElement;
      const c = 2 * Math.PI * r;
      arc.setAttribute('stroke-dasharray', `${c * frac} ${c}`);
      if (!perFrame) (g.childNodes[2] as SVGTextElement).textContent = input.timerText(left);
    }
    this.end('timer');
  }

  private renderFlights(input: StageInput): void {
    const { snap, anchors } = input;
    this.begin('flight');
    for (const f of snap.flights) {
      const anchor = anchors.get(f.id);
      if (!anchor || snap.now < f.txStart) continue; // ancora in coda di trasmissione
      const g = this.take('flight', String(f.id), () => this.createFlight(f));
      const box = flightBox(f, anchor, snap.now, ackLayout(f).h);
      g.setAttribute('transform', `translate(${frameX(f)} ${box.y})`);
      fitFrame(g, f, box.h);
      g.setAttribute('aria-label', input.frameLabel(f));
    }
    this.end('flight');

    this.begin('ghost');
    for (const gh of input.ghosts) {
      const key = `${gh.flight.id}`;
      const g = this.take('ghost', key, () => {
        const g = this.createFrameShape(gh.flight, this.gFlights);
        g.classList.add('ghost', `ghost-${gh.reason}`);
        fitFrame(g, gh.flight, gh.box.h);
        const w = isMarker(gh.flight) ? markerW(gh.flight) : G.frameW;
        el('path', { d: crossPath(w / 2, gh.box.h / 2), class: 'cross' }, g);
        return g;
      });
      g.setAttribute('transform', `translate(${frameX(gh.flight)} ${gh.box.y})`);
    }
    this.end('ghost');

    this.begin('note');
    for (const n of input.notes) {
      const g = this.take('note', `${n.side}:${n.column}:${n.until}`, () => {
        const g = el('g', { class: 'dup-note' }, this.gFlights);
        el('text', { x: 0, y: 0 }, g);
        return g;
      });
      (g.firstChild as SVGTextElement).textContent = n.text;
      // receiver: sotto la casella; sender: sotto i numeri delle caselle. Allineata a sinistra.
      const y = n.side === 'receiver' ? G.receiverY + G.slotH + 25 : SENDER_NOTE_Y;
      // la colonna −1 (ACK di "nessun frame ancora") è fuori vista: si usa la prima casella
      g.setAttribute('transform', `translate(${colX(Math.max(this.firstCol, n.column))} ${y})`);
    }
    this.end('note');
  }

  private createFrameShape(f: Flight, parent: SVGGElement): SVGGElement {
    const kind = f.frame.kind;
    const dup = kind === 'ack' && f.frame.duplicate === true;
    const vertical = this.vertical ? ' vertical' : '';
    const ctl = isControl(f.frame) ? ' f-ctl' : '';
    const cls = `flight f-${kind}${ctl}${f.frame.retransmission ? ' f-retx' : ''}${dup ? ' f-dup' : ''}${f.copy ? ' f-copy' : ''}${f.frame.probe ? ' f-probe' : ''}${vertical}`;
    const g = el('g', { class: cls }, parent);
    if (isMarker(f) && ackStyle.vertical) {
      // TCP: pastiglia verticale, testo ruotato come i numeri dei segmenti ("400 dup 2")
      const a = ackLayout(f);
      el('rect', { width: a.w, height: a.h, rx: a.w / 2 }, g);
      const t = el(
        'text',
        {
          x: a.w / 2,
          y: a.h / 2,
          class: 'seq',
          transform: `rotate(-90 ${a.w / 2} ${a.h / 2})`,
        },
        g,
      );
      t.append(ackText(f));
      if (dup) el('tspan', { class: 'dup', dx: 3 }, t).textContent = a.dupText;
      // F8: il primo blocco SACK e quanti altri ("S800–900 +1")
      if (a.sackText) el('tspan', { class: 'sack', dx: 3 }, t).textContent = a.sackText;
    } else if (isMarker(f)) {
      // ACK: pastiglia larga quanto il numero; se duplicato, il numero a sinistra e "dup" a destra
      const a = ackLayout(f);
      el('rect', { width: a.w, height: ACK.h, rx: ACK.h / 2 }, g);
      const y = ACK.h / 2 + 5;
      const x = dup ? a.numX : a.w / 2;
      el('text', { x, y, class: 'seq' }, g).textContent = ackText(f);
      if (dup) el('text', { x: a.dupX, y: y - 1, class: 'dup' }, g).textContent = a.dupText;
    } else {
      // frame dati: l'altezza segue la posizione (vedi fitFrame)
      el('rect', { width: G.frameW, height: 0, rx: 6 }, g);
      el('text', { x: G.frameW / 2, y: 0, class: 'seq' }, g).textContent = String(f.frame.seq);
    }
    return g;
  }

  private createFlight(f: Flight): SVGGElement {
    const g = this.createFrameShape(f, this.gFlights);
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.dataset.flightId = String(f.id);
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.pointerType === 'touch' || e.button === 0) this.handlers.drop(f.id);
      else if (e.button === 2) this.handlers.retime(f.id, 2);
      else if (e.button === 1) this.handlers.retime(f.id, 0.5);
    });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') this.handlers.drop(f.id);
      else if (e.key === '+' || e.key === '=') this.handlers.retime(f.id, 2);
      else if (e.key === '-') this.handlers.retime(f.id, 0.5);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    return g;
  }
}
