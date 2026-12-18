import {
  actionOf,
  ADVANCED_MAX,
  isAdvancedChannel,
  isWindowUnsafe,
  isWrapRisk,
  JITTER_MAX,
  maxRoundTrip,
  type ActionOp,
  MetricsMeter,
  modulus,
  normalizeConfig,
  propagationRatio,
  protocols,
  Simulation,
  type ProtocolId,
  type SimConfig,
  type SimEvent,
  type Snapshot,
  theoreticalUtilization,
} from '../core';
import { MSS } from '../core/protocols/tcp';
import type { Flight } from '../channel/channel';
import {
  controlText,
  formatEvent,
  formatPercent,
  formatSeconds,
  textParams,
  type ConnInfo,
  type LogEntry,
} from './format';
import {
  connColumns,
  connReceiverSlot,
  connSenderSlot,
  connSlotText,
  SYN_COLUMN,
} from './connection';
import {
  G,
  flightBox,
  initialAnchor,
  markerHeight,
  OVERFLOW_BOX,
  reanchor,
  sackBlocks,
  TCP_GUTTER,
  TCP_MAX_DISTANCE,
  type Anchor,
} from './geometry';
import { TCP_TEXTS, translate, variantKey, type Lang, type MessageKey } from './i18n';
import { cssVariables, palettes } from './palettes';
import { PalettePicker } from './palette-picker';
import { buildLegend } from './legend';
import { buildDistanceHelp } from './distance-help';
import { buildProtocolHelp } from './protocol-help';
import { EXAMPLES, exampleById, exampleText, exampleTitle, PATH } from './examples';
import { DiagramModel } from './diagram-model';
import { CwndModel, CwndView, exportCwnd } from './cwnd-chart';
import {
  DiagramView,
  exportDiagram,
  ZOOM_INITIAL,
  ZOOM_LEVELS,
  type DiagramContext,
} from './diagram';
import { setupTabs } from './help-dom';
import { installTipBox, setTip, tipButton } from './tip';
import { autoTimeout, DISTANCE, distanceOf, transmissionTimeFor } from './distance';
import { Stage, type Ghost, type Note } from './stage';
import { decodeState, encodeState, SEGMENTS, type UiState } from './url-state';
import { Lesson, questionKey, questionsFor } from './lesson';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} mancante`);
  return e as T;
};

const MAX_LOG = 300;
/** Tempo simulato per ms reale a velocità ×1: 0.56 = 0.7 × 0.8 (due rallentamenti, −30% e −20%). */
const TIME_SCALE = 0.56;

/** Descrizione di un controllo numerico del pannello parametri. */
interface ParamDef {
  id: string;
  label: MessageKey | ((c: SimConfig) => MessageKey);
  /** Spiegazione nel riquadro: che cos'è (può dipendere dal protocollo). */
  tip: MessageKey | ((c: SimConfig) => MessageKey);
  /** Seconda riga della spiegazione, che dipende dal valore (facoltativa). */
  help?: MessageKey | ((c: SimConfig) => MessageKey);
  min: number;
  max: (c: SimConfig) => number;
  step: number;
  get: (c: SimConfig) => number;
  set: (c: SimConfig, v: number) => void;
  show: (v: number, lang: Lang) => string;
  /** true se cambiarlo fa ripartire la simulazione. */
  restart: boolean;
  fixed?: (c: SimConfig) => boolean;
  helpParams?: (c: SimConfig, lang: Lang) => Record<string, string | number>;
  kind?: 'range' | 'number';
  /** Pulsante "?" accanto al nome: apre una finestra di spiegazione (al posto del riquadro). */
  info?: { label: MessageKey; tip: MessageKey; open: (app: App) => void };
  /** Controlli della sezione richiudibile "Canale avanzato". */
  advanced?: boolean;
  /** Visibile solo con questi protocolli (TCP: flusso e congestione, F5b; Wr: tutti tranne TCP). */
  only?: readonly ProtocolId[];
  /** Visibile solo se vale (F9: "Segmenti da inviare" solo con la connessione). */
  when?: (c: SimConfig) => boolean;
}

const sec = (v: number, lang: Lang) => `${formatSeconds(v, lang, v % 1000 === 0 ? 1 : 2)} s`;
const pct = (v: number) => `${Math.round(v * 100)} %`;
const oneDecimal = (v: number, lang: Lang) =>
  v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const isTcp = (c: SimConfig) => c.protocol === 'tcp';
/** Caselle di TCP: SACK (F8), ACK ritardato e connessione (F9). */
const TOGGLES = ['sack', 'dack', 'conn'] as const;
/** SR: finestra del receiver W_r se minore di N, altrimenti undefined (vale N). */
const receiverWindowOf = (c: SimConfig): number | undefined => normalizeConfig(c).receiverWindow;
/** Finestra del receiver Wr per SAW, GBN e SR: fissa a 1, scelta (SR) oppure uguale a Ws. */
const wrOf = (c: SimConfig): number =>
  protocols[c.protocol].fixedReceiverWindow ?? receiverWindowOf(c) ?? c.window;
/** TCP con un controllo di congestione (Tahoe, Reno, NewReno): c'è una cwnd da mostrare. */
const hasCc = (c: SimConfig) => isTcp(c) && (c.congestion ?? 'none') !== 'none';

/** Ritmi di lettura dell'applicazione (segmenti al secondo); undefined = "subito". */
const READ_RATES: readonly (number | undefined)[] = [undefined, 4, 2, 1, 0.5, 0.25, 0.1];
/** Buffer del collo di bottiglia (segmenti in coda); undefined = coda illimitata. */
const BOTTLENECK: readonly (number | undefined)[] = [
  0,
  1,
  2,
  3,
  4,
  6,
  8,
  12,
  16,
  24,
  32,
  undefined,
];

/** Posizione del cursore per un valore (il più vicino, per i valori arrivati da un link). */
function stepIndex(steps: readonly (number | undefined)[], v: number | undefined): number {
  if (v === undefined) return steps.indexOf(undefined);
  let best = 0;
  let dist = Infinity;
  steps.forEach((x, i) => {
    if (x === undefined) return;
    const d = Math.abs(Math.log(x + 1) - Math.log(v + 1));
    if (d < dist) [best, dist] = [i, d];
  });
  return best;
}

/** Il ritmo di lettura scritto per esteso: "subito", "2 segm./s", "1 ogni 4 s". */
function readRateText(v: number | undefined, lang: Lang): string {
  if (v === undefined) return translate(lang, 'params.read.now');
  if (v >= 1) return translate(lang, 'params.read.perSec', { r: v });
  const every = (1 / v).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', {
    maximumFractionDigits: 1,
  });
  return translate(lang, 'params.read.every', { s: every });
}

const bottleneckText = (v: number | undefined, lang: Lang): string =>
  v === undefined ? translate(lang, 'params.bottleneck.none') : String(v);

/** Configurazione per la simulazione: i parametri di F5b valgono solo per TCP. */
function simConfigOf(c: SimConfig): SimConfig {
  const cfg = structuredClone(c);
  if (!isTcp(cfg) || cfg.congestion === 'none') delete cfg.congestion;
  if (!isTcp(cfg) || cfg.readRate === undefined) delete cfg.readRate;
  if (!isTcp(cfg) || !cfg.sack) delete cfg.sack;
  if (!isTcp(cfg) || !cfg.delayedAck) delete cfg.delayedAck;
  // F9: con la connessione i dati sono finiti (poi il client chiude); senza, sorgente infinita
  if (!isTcp(cfg) || !cfg.connection) {
    delete cfg.connection;
    delete cfg.totalMessages;
  } else cfg.totalMessages ??= SEGMENTS.initial;
  if (!isTcp(cfg) || cfg.channel.bottleneckBuffer === undefined)
    delete cfg.channel.bottleneckBuffer;
  if (cfg.protocol !== 'sr') delete cfg.receiverWindow;
  return cfg;
}
/** Bit effettivi: quelli imposti dal protocollo (Stop-and-Wait, TCP) o quelli scelti. */
const bitsOf = (c: SimConfig) => protocols[c.protocol].fixedSeqBits ?? c.seqBits;
const labelOf = (p: ParamDef, c: SimConfig): MessageKey =>
  typeof p.label === 'function' ? p.label(c) : p.label;

const PARAMS: ParamDef[] = [
  {
    id: 'seqBits',
    label: 'params.seqBits',
    tip: 'params.seqBits.tip',
    help: 'params.seqBits.help',
    min: 1,
    max: () => 8,
    step: 1,
    get: (c) => c.seqBits,
    set: (c, v) => (c.seqBits = v),
    show: (v) => String(v),
    restart: true,
    fixed: (c) => protocols[c.protocol].fixedSeqBits !== undefined,
    helpParams: (c) => ({ max: 2 ** c.seqBits - 1 }),
  },
  {
    id: 'window',
    label: (c) => (isTcp(c) ? 'params.window.tcp' : 'params.window'),
    tip: (c) => (isTcp(c) ? 'params.window.tcp.tip' : 'params.window.tip'),
    help: (c) => (isTcp(c) ? 'params.window.tcp.help' : 'params.window.help'),
    min: 1,
    max: (c) => Math.min(64, 2 ** bitsOf(c)),
    step: 1,
    get: (c) => c.window,
    set: (c, v) => {
      c.window = v;
      // la finestra del receiver non supera N; uguale a N vuol dire "assente"
      if ((c.receiverWindow ?? v) >= v) delete c.receiverWindow;
    },
    show: (v) => String(v),
    restart: true,
    fixed: (c) => protocols[c.protocol].fixedWindow !== undefined,
    helpParams: (c) => ({
      safe: protocols[c.protocol].safeWindow(c.seqBits, receiverWindowOf(c)),
      n: c.window,
      mss: MSS,
      bytes: c.window * MSS,
    }),
  },
  {
    id: 'receiverWindow',
    label: 'params.receiverWindow',
    // Stop-and-Wait e Go-Back-N: Wr = 1 fisso, con la sua spiegazione
    tip: (c) =>
      protocols[c.protocol].fixedReceiverWindow !== undefined
        ? `params.receiverWindow.tip.${c.protocol === 'saw' ? 'saw' : 'gbn'}`
        : 'params.receiverWindow.tip',
    help: 'params.receiverWindow.help',
    min: 1,
    max: (c) => protocols[c.protocol].fixedReceiverWindow ?? c.window,
    step: 1,
    get: wrOf,
    set: (c, v) => {
      if (v >= c.window) delete c.receiverWindow;
      else c.receiverWindow = v;
    },
    show: (v) => String(v),
    restart: true,
    only: ['saw', 'gbn', 'sr'],
    fixed: (c) => protocols[c.protocol].fixedReceiverWindow !== undefined,
    helpParams: (c) => ({ m: 2 ** c.seqBits, safe: Math.max(0, 2 ** c.seqBits - c.window) }),
  },
  {
    id: 'distance',
    label: 'params.distance',
    tip: 'params.distance.tip',
    help: (c) => (isTcp(c) ? 'params.distance.tcp.help' : 'params.distance.help'),
    min: DISTANCE.min,
    // TCP: oltre questa distanza il numero in byte non sta più nel segmento in volo
    max: (c) => (isTcp(c) ? TCP_MAX_DISTANCE : DISTANCE.max),
    step: DISTANCE.step,
    get: (c) => distanceOf(c.channel),
    set: (c, v) => {
      c.channel.transmissionTime = transmissionTimeFor(v);
      // il timeout segue il nuovo tempo di andata e ritorno (poi si può cambiare a mano)
      c.timeout = autoTimeout(v);
    },
    show: oneDecimal,
    restart: true,
    helpParams: (c, lang) => ({
      ttx: formatSeconds(c.channel.transmissionTime, lang),
      max: oneDecimal(TCP_MAX_DISTANCE, lang),
    }),
    info: {
      label: 'params.distance.info',
      tip: 'params.distance.info.tip',
      open: (app) => app.openDistanceHelp(),
    },
  },
  {
    id: 'timeout',
    label: (c) => (isTcp(c) ? 'params.timeout.tcp' : 'params.timeout'),
    tip: (c) => (isTcp(c) ? 'params.timeout.tcp.tip' : 'params.timeout.tip'),
    help: (c) => (isTcp(c) ? 'params.timeout.tcp.help' : 'params.timeout.help'),
    min: 500,
    max: () => 30_000,
    step: 100,
    get: (c) => c.timeout,
    set: (c, v) => (c.timeout = v),
    show: sec,
    restart: false,
  },
  {
    id: 'readRate',
    label: 'params.read',
    tip: 'params.read.tip',
    help: (c) => (c.readRate === undefined ? 'params.read.help.now' : 'params.read.help'),
    min: 0,
    max: () => READ_RATES.length - 1,
    step: 1,
    get: (c) => stepIndex(READ_RATES, c.readRate),
    set: (c, v) => {
      const r = READ_RATES[v];
      if (r === undefined) delete c.readRate;
      else c.readRate = r;
    },
    show: (v, lang) => readRateText(READ_RATES[v], lang),
    restart: false,
    only: ['tcp'],
  },
  {
    id: 'bottleneck',
    label: 'params.bottleneck',
    tip: 'params.bottleneck.tip',
    help: (c) =>
      c.channel.bottleneckBuffer === undefined
        ? 'params.bottleneck.help.none'
        : 'params.bottleneck.help',
    min: 0,
    max: () => BOTTLENECK.length - 1,
    step: 1,
    get: (c) => stepIndex(BOTTLENECK, c.channel.bottleneckBuffer),
    set: (c, v) => {
      const k = BOTTLENECK[v];
      if (k === undefined) delete c.channel.bottleneckBuffer;
      else c.channel.bottleneckBuffer = k;
    },
    show: (v, lang) => bottleneckText(BOTTLENECK[v], lang),
    restart: false,
    only: ['tcp'],
    helpParams: (c) => ({ k: c.channel.bottleneckBuffer ?? '∞' }),
  },
  {
    id: 'segments',
    label: 'params.segments',
    tip: 'params.segments.tip',
    min: SEGMENTS.min,
    max: () => SEGMENTS.max,
    step: 1,
    get: (c) => c.totalMessages ?? SEGMENTS.initial,
    set: (c, v) => (c.totalMessages = v),
    show: (v) => String(v),
    restart: true,
    only: ['tcp'],
    when: (c) => c.connection === true,
  },
  {
    id: 'lossData',
    label: 'params.lossData',
    tip: 'params.lossData.tip',
    min: 0,
    max: () => 1,
    step: 0.05,
    get: (c) => c.channel.lossData,
    set: (c, v) => (c.channel.lossData = v),
    show: pct,
    restart: false,
  },
  {
    id: 'lossAck',
    label: 'params.lossAck',
    tip: 'params.lossAck.tip',
    min: 0,
    max: () => 1,
    step: 0.05,
    get: (c) => c.channel.lossAck,
    set: (c, v) => (c.channel.lossAck = v),
    show: pct,
    restart: false,
  },
  {
    id: 'jitter',
    label: 'params.jitter',
    tip: 'params.jitter.tip',
    help: (c) => ((c.channel.jitter ?? 0) > 0 ? 'params.jitter.help' : 'params.jitter.off'),
    min: 0,
    max: () => JITTER_MAX,
    step: 0.05,
    get: (c) => c.channel.jitter ?? 0,
    set: (c, v) => (c.channel.jitter = v),
    show: (v) => `± ${pct(v)}`,
    restart: false,
    advanced: true,
    helpParams: (c, lang) => {
      const j = c.channel.jitter ?? 0;
      const tp = c.channel.propagationDelay;
      return { min: formatSeconds(tp * (1 - j), lang), max: formatSeconds(tp * (1 + j), lang) };
    },
  },
  {
    id: 'reorder',
    label: 'params.reorder',
    tip: 'params.reorder.tip',
    help: 'params.reorder.help',
    min: 0,
    max: () => ADVANCED_MAX,
    step: 0.05,
    get: (c) => c.channel.reorder ?? 0,
    set: (c, v) => (c.channel.reorder = v),
    show: pct,
    restart: false,
    advanced: true,
  },
  {
    id: 'duplicate',
    label: 'params.duplicate',
    tip: 'params.duplicate.tip',
    min: 0,
    max: () => ADVANCED_MAX,
    step: 0.05,
    get: (c) => c.channel.duplicate ?? 0,
    set: (c, v) => (c.channel.duplicate = v),
    show: pct,
    restart: false,
    advanced: true,
  },
];

/** Controller dell'interfaccia: possiede la simulazione, il ciclo di animazione e il DOM. */
export class App {
  private ui: UiState;
  private sim!: Simulation;
  private meter!: MetricsMeter;
  private playing = false;
  private stage: Stage;
  private anchors = new Map<number, Anchor>();
  private lastFlight = new Map<number, Flight>();
  private ghosts: Ghost[] = [];
  private notes: Note[] = [];
  /** Colonna dell'ultimo ACK arrivato al sender: serve a collocare l'etichetta "ignorato". */
  private lastAckColumn: number | undefined;
  private wrong = new Set<number>();
  private deliveredCount = 0;
  private entries: LogEntry[] = [];
  private lastTs = 0;
  private unsubscribe: (() => void) | null = null;
  private palettePicker!: PalettePicker;
  private diagram!: DiagramModel;
  private diagramView!: DiagramView;
  private cwnd!: CwndModel;
  private cwndView!: CwndView;
  private view: 'windows' | 'diagram' | 'cwnd' = 'windows';
  private selectView!: (view: 'windows' | 'diagram' | 'cwnd') => void;
  /** Istante in cui fermarsi da soli: la fine dell'esempio aperto. */
  private stopAt: number | undefined;
  /** L'esempio aperto è arrivato alla sua pausa finale. */
  private exampleDone = false;
  /** F7: domande della corsa in atto (modalità lezione); undefined se non ce ne sono. */
  private lesson: Lesson | undefined;
  private dg = { zoom: ZOOM_INITIAL };
  private paramInputs = new Map<
    string,
    {
      input: HTMLInputElement;
      out: HTMLOutputElement | null;
      help: HTMLElement;
      box: HTMLElement;
      name: HTMLElement;
      tipBtn: HTMLButtonElement | null;
    }
  >();

  constructor() {
    installTipBox();
    this.ui = decodeState(location.hash);
    this.stage = new Stage($('stage-host'), {
      drop: (id) => this.userAction(id, 'drop'),
      retime: (id, factor) => this.userAction(id, factor > 1 ? 'faster' : 'slower'),
    });
    this.stage.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.buildParams();
    this.openAdvancedIfActive();
    this.bindControls();
    this.bindDiagram();
    this.buildExamplesMenu();
    this.applyPalette();
    this.placeRowLabels();
    this.applyLang();
    // Il seme non è un parametro visibile: casuale all'apertura, salvo che arrivi da un link
    // (così uno scenario condiviso si ripete identico).
    if (!new URLSearchParams(location.hash.replace(/^#/, '')).has('s')) this.newSeed();
    this.restart();
    this.showExample();
    requestAnimationFrame((ts) => this.frame(ts));
  }

  private t(key: MessageKey, params: Record<string, string | number | undefined> = {}): string {
    // con TCP i testi comuni parlano di segmenti (docs/glossario.md)
    return translate(this.ui.lang, variantKey(key, isTcp(this.ui.config)), params);
  }

  // ---- simulazione ---------------------------------------------------------------

  /** Azione dell'utente su un frame: si esegue e si registra nello scenario. */
  private userAction(id: number, op: ActionOp): void {
    const f = this.sim.snapshot().flights.find((x) => x.id === id);
    if (!f) return;
    const action = actionOf(f, this.sim.now, op);
    const ok =
      op === 'drop'
        ? this.sim.dropFlight(id)
        : this.sim.retimeFlight(id, op === 'faster' ? 2 : 0.5);
    if (!ok) return;
    // la corsa non è più quella dell'esempio: le domande che restano non varrebbero
    this.lesson?.suspend();
    this.ui.actions.push(action);
    this.showScenario();
    this.updateUrl();
  }

  /**
   * Apre un esempio: parametri, azioni e vista dal suo link; palette, lingua e velocità restano
   * quelle in uso. Parte subito.
   */
  private loadExample(id: string): void {
    const ex = exampleById(id);
    if (!ex) return;
    this.loadLink(ex.hash, id);
  }

  /**
   * Apre i parametri di un link (esempio o esercizio), con palette, lingua e velocità in uso.
   * Senza esempio si chiude il riquadro "Cosa osservare".
   */
  private loadLink(hash: string, example?: string): void {
    const next = decodeState('#' + hash);
    this.ui = {
      ...next,
      palette: this.ui.palette,
      lang: this.ui.lang,
      speed: this.ui.speed,
      ...(example ? { example } : {}),
      ...(this.ui.questions ? { questions: true } : {}),
    };
    $<HTMLSelectElement>('protocol').value = this.ui.config.protocol;
    this.selectView(this.ui.view);
    this.openAdvancedIfActive();
    this.restart();
    this.showExample();
    this.setPlaying(true);
  }

  /** Riquadro "Cosa osservare" dell'esempio aperto. */
  private showExample(): void {
    const ex = exampleById(this.ui.example);
    $('example-note').hidden = !ex;
    if (!ex) return;
    $('example-title').dataset.i18n = exampleTitle(ex.id);
    $('example-body').dataset.i18n = exampleText(ex.id);
    $('example-title').textContent = this.t(exampleTitle(ex.id));
    this.renderLesson();
    this.renderPath();
  }

  /** Percorso guidato (F10): posizione dell'esempio aperto e pulsanti per il precedente e il successivo. */
  private renderPath(): void {
    const i = PATH.indexOf(this.ui.example ?? '');
    if (i < 0) return;
    $('path-position').textContent = this.t('path.position', { n: i + 1, total: PATH.length });
    for (const [id, to, key] of [
      ['path-prev', PATH[i - 1], 'path.prev.aria'],
      ['path-next', PATH[i + 1], 'path.next.aria'],
    ] as const) {
      const b = $<HTMLButtonElement>(id);
      b.disabled = to === undefined;
      if (to) b.setAttribute('aria-label', this.t(key, { title: this.t(exampleTitle(to)) }));
      else b.removeAttribute('aria-label');
    }
  }

  // ---- modalità lezione (F7) -----------------------------------------------------

  /** Domande per la corsa appena partita: solo con l'interruttore acceso e la corsa giusta. */
  private makeLesson(): Lesson | undefined {
    const ex = exampleById(this.ui.example);
    if (!ex?.questions?.length || !this.ui.questions) return undefined;
    const numbers = questionsFor(ex, this.ui);
    return numbers.length ? new Lesson(ex, numbers) : undefined;
  }

  /** Il tempo è arrivato alla prossima domanda: si ferma e la mostra. */
  private askQuestion(): void {
    this.lesson!.open();
    this.setPlaying(false);
    this.renderLesson();
    $('lesson-q').focus();
  }

  private answerQuestion(choice: number): void {
    this.lesson?.answer(choice);
    this.renderLesson();
    $('lesson-continue').focus();
  }

  /** Fine dell'esempio: pausa, il testo completo e il riepilogo delle risposte. */
  private finishExample(): void {
    this.stopAt = undefined;
    this.setPlaying(false);
    this.exampleDone = true;
    $('example-done').hidden = false;
    this.renderLesson();
  }

  /**
   * Interruttore, domanda aperta e riepilogo. Con le domande il testo dell'esempio, che racconta
   * che cosa succede, lascia il posto a un'introduzione fino alla fine: la pausa finale o, negli
   * esempi senza (quelli in cui si cambiano i parametri), la chiusura dell'ultima domanda.
   */
  private renderLesson(): void {
    const ex = exampleById(this.ui.example);
    $('lesson-toggle-box').hidden = !ex?.questions?.length;
    $<HTMLInputElement>('lesson-toggle').checked = !!this.ui.questions;
    const l = this.lesson;
    const done =
      this.exampleDone ||
      (ex?.stopAt === undefined && !!l && !l.current && l.nextAt() === undefined);
    if (ex) {
      const key = l && !done ? 'lesson.intro' : exampleText(ex.id);
      $('example-body').dataset.i18n = key;
      $('example-body').textContent = this.t(key);
    }
    const cur = ex && l?.current;
    $('lesson').hidden = !cur;
    if (ex && l && cur) {
      const q = l.question(cur.n);
      const answered = cur.choice !== undefined;
      $('lesson-number').textContent = this.t('lesson.number', { n: l.position, total: l.total });
      $('lesson-q').textContent = this.t(questionKey(ex.id, cur.n));
      const items = Array.from({ length: q.answers }, (_, i) => {
        const a = i + 1;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lesson-answer';
        const mark = document.createElement('span');
        mark.className = 'mark';
        mark.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = this.t(questionKey(ex.id, cur.n, `a${a}`));
        b.append(mark, text);
        if (answered) {
          b.disabled = true;
          const state = a === q.correct ? 'right' : a === cur.choice ? 'wrong' : undefined;
          if (state) {
            b.classList.add(`is-${state}`);
            mark.textContent = state === 'right' ? '✓' : '✗';
            const sr = document.createElement('span');
            sr.className = 'sr-only';
            sr.textContent = ' ' + this.t(`lesson.mark.${state}`);
            b.append(sr);
          }
        } else b.addEventListener('click', () => this.answerQuestion(a));
        const li = document.createElement('li');
        li.append(b);
        return li;
      });
      $('lesson-answers').replaceChildren(...items);
      $('lesson-feedback').textContent = answered
        ? `${this.t(cur.choice === q.correct ? 'lesson.right' : 'lesson.wrong')} ${this.t(questionKey(ex.id, cur.n, 'why'))}`
        : '';
      $('lesson-continue').hidden = !answered;
    }
    const summary = $('lesson-summary');
    summary.hidden = !(l && done && l.asked > 0);
    if (l)
      summary.textContent = this.t(l.right === 1 ? 'lesson.summary.one' : 'lesson.summary', {
        right: l.right,
        total: l.asked,
      });
  }

  /** Passo singolo: non scavalca la prossima domanda né la fine dell'esempio. */
  private stepOnce(): void {
    this.setPlaying(false);
    if (this.lesson?.blocking) {
      $('lesson-q').focus();
      return;
    }
    if (this.lesson?.current) {
      this.lesson.close();
      this.renderLesson();
    }
    const next = this.sim.nextEventTime();
    const q = this.lesson?.nextAt();
    if (q !== undefined && (next === undefined || next > q)) {
      this.sim.advanceTo(q);
      this.askQuestion();
    } else if (this.stopAt !== undefined && (next === undefined || next > this.stopAt)) {
      this.sim.advanceTo(this.stopAt);
      this.finishExample();
    } else this.sim.step();
  }

  /** Voci del menu Esempi, raggruppate per protocollo. */
  private buildExamplesMenu(): void {
    const menu = $<HTMLSelectElement>('examples');
    // un gruppo per protocollo, più quello del canale avanzato
    const groups = [
      ...(['saw', 'gbn', 'sr', 'tcp'] as const).map((p) => ({
        label: `protocol.${p}` as MessageKey,
        items: EXAMPLES.filter((e) => e.protocol === p && !e.advanced),
      })),
      { label: 'params.advanced' as MessageKey, items: EXAMPLES.filter((e) => e.advanced) },
    ];
    for (const { label, items } of groups) {
      const group = document.createElement('optgroup');
      group.dataset.i18nLabel = label;
      group.label = this.t(label);
      for (const ex of items) {
        const o = document.createElement('option');
        o.value = ex.id;
        o.dataset.i18n = exampleTitle(ex.id);
        o.textContent = this.t(exampleTitle(ex.id));
        group.append(o);
      }
      menu.append(group);
    }
    menu.addEventListener('change', () => {
      const id = menu.value;
      // il menu torna sulla voce "Esempi…": è un elenco di comandi, non uno stato
      menu.value = '';
      this.loadExample(id);
    });
    for (const [id, step] of [
      ['path-prev', -1],
      ['path-next', 1],
    ] as const)
      $(id).addEventListener('click', () => {
        const to = PATH[PATH.indexOf(this.ui.example ?? '') + step];
        if (!to) return;
        this.loadExample(to);
        // all'inizio o alla fine del percorso il pulsante si disattiva: il fuoco passa all'altro
        const here = $<HTMLButtonElement>(id);
        (here.disabled ? $(step < 0 ? 'path-next' : 'path-prev') : here).focus();
      });
    $('example-close').addEventListener('click', () => {
      this.ui.example = undefined;
      this.stopAt = undefined;
      this.lesson = undefined;
      // chiuso l'esempio, se ne tolgono anche le azioni registrate: il prossimo Ricomincia
      // parte pulito, con un seme nuovo (la simulazione in corso resta com'è)
      this.ui.actions = [];
      this.showScenario();
      this.showExample();
      this.updateUrl();
      menu.focus();
    });
  }

  /** Contatore delle azioni registrate accanto ai comandi. */
  private showScenario(): void {
    const n = this.ui.actions.length;
    $('scenario').hidden = n === 0;
    $('scenario-count').textContent =
      n === 1 ? this.t('scenario.one') : this.t('scenario.count', { n });
  }

  private newSeed(): void {
    this.ui.config.seed = Math.floor(Math.random() * 1_000_000);
  }

  private restart(): void {
    this.unsubscribe?.();
    // k e N scelti dall'utente restano nello stato della UI anche quando il protocollo li fissa
    // (Stop-and-Wait): è la Simulation a normalizzare la propria copia.
    const c = this.ui.config;
    // (Stop-and-Wait fissa la finestra: la N scelta resta per quando si torna indietro)
    // TCP: la distanza scende al massimo ammesso (il timeout la segue, come col cursore)
    if (isTcp(c) && distanceOf(c.channel) > TCP_MAX_DISTANCE) {
      c.channel.transmissionTime = transmissionTimeFor(TCP_MAX_DISTANCE);
      c.timeout = autoTimeout(TCP_MAX_DISTANCE);
    }
    if (protocols[c.protocol].fixedWindow === undefined)
      c.window = Math.min(c.window, 2 ** bitsOf(c));
    this.sim = new Simulation(simConfigOf(c));
    // frame o segmento: solo i testi che cambiano con TCP, gli altri possono essere dinamici
    this.applyTexts(TCP_TEXTS);
    this.meter = new MetricsMeter(this.sim.config.channel.transmissionTime);
    this.diagram = new DiagramModel(this.sim.config.channel.propagationDelay);
    this.diagramView.reset();
    this.cwnd = new CwndModel();
    this.cwndView.reset();
    // lo stato iniziale di cwnd è emesso dalla Simulation appena creata, prima dell'iscrizione
    for (const e of this.sim.log) {
      this.cwnd.push(e);
      this.diagram.push(e);
    }
    this.unsubscribe = this.sim.bus.subscribe((e) => this.onEvent(e));
    // la vista cwnd esiste solo con Tahoe o Reno
    $('view-tab-cwnd').hidden = !hasCc(c);
    if (!hasCc(c) && this.view === 'cwnd') {
      this.selectView('windows');
      this.ui.view = 'windows';
    }
    const cc = $<HTMLSelectElement>('param-cc');
    cc.value = c.congestion ?? 'none';
    $<HTMLInputElement>('param-sack').checked = !!c.sack;
    $<HTMLInputElement>('param-dack').checked = !!c.delayedAck;
    $<HTMLInputElement>('param-conn').checked = !!c.connection;
    this.anchors.clear();
    this.lastFlight.clear();
    this.ghosts = [];
    this.notes = [];
    this.wrong.clear();
    this.deliveredCount = 0;
    this.entries = [];
    $('log').replaceChildren();
    this.stage.resetView();
    // con un esempio aperto, a ogni ripartenza ci si ferma di nuovo alla sua conclusione
    this.stopAt = exampleById(this.ui.example)?.stopAt;
    this.exampleDone = false;
    $('example-done').hidden = true;
    this.lesson = this.makeLesson();
    this.renderLesson();
    // le azioni registrate si ripetono sugli stessi frame (prima dei primi invii)
    this.sim.setScript(this.ui.actions);
    this.showScenario();
    // sorgente sempre pronta: la finestra si riempie da sola, il ritmo lo dà la velocità
    this.sim.setAutoEmission(true);
    this.refreshParams();
    this.updateUrl();
  }

  private onEvent(e: SimEvent): void {
    this.meter.push(e);
    this.diagram.push(e);
    this.cwnd.push(e);
    switch (e.type) {
      case 'frame-sent':
        this.anchors.set(e.flight.id, initialAnchor(e.flight));
        this.lastFlight.set(e.flight.id, e.flight);
        break;
      case 'frame-retimed': {
        const before = this.lastFlight.get(e.flight.id);
        const a = this.anchors.get(e.flight.id);
        if (before && a)
          this.anchors.set(e.flight.id, reanchor(before, a, e.t, this.markerH(before)));
        this.lastFlight.set(e.flight.id, e.flight);
        break;
      }
      case 'frame-arrived':
        if (e.flight.frame.kind === 'ack') this.lastAckColumn = e.flight.column;
        this.forget(e.flight.id);
        break;
      case 'frame-lost':
      case 'frame-dropped': {
        const before = this.lastFlight.get(e.flight.id);
        const a = this.anchors.get(e.flight.id);
        if (before && a) {
          // la crocetta resta a lungo: si deve capire quale frame manca
          const life = Math.max(1200, this.sim.config.channel.propagationDelay * 0.9);
          this.ghosts.push({
            flight: before,
            box: e.flight.overflow ? OVERFLOW_BOX : flightBox(before, a, e.t, this.markerH(before)),
            until: e.t + life,
            reason: e.flight.overflow ? 'overflow' : e.type === 'frame-lost' ? 'lost' : 'dropped',
          });
        }
        if (e.flight.overflow) {
          // il segmento non è mai partito: lo si dice sotto la sua casella del sender
          this.notes = [
            ...this.notes.filter((n) => n.side !== 'sender'),
            {
              side: 'sender',
              column: e.flight.column,
              text: this.t('stage.overflow'),
              until: e.t + Math.max(1200, this.sim.config.channel.propagationDelay * 0.8),
            },
          ];
        }
        this.forget(e.flight.id);
        break;
      }
      case 'trace':
        this.noteFor(e);
        break;
      case 'delivered':
        if (!e.correct) this.wrong.add(this.deliveredCount);
        this.deliveredCount++;
        break;
    }
    const entry = formatEvent(e, this.ui.lang, this.mss(), this.conn());
    if (entry) this.addLog(entry);
  }

  /**
   * Etichette temporanee che spiegano un evento sul disegno: duplicato scartato e frame fuori
   * ordine al receiver, ACK ignorato al sender. Una sola per lato, così non si sovrappongono.
   */
  private noteFor(e: Extract<SimEvent, { type: 'trace' }>): void {
    const p = textParams(e.params);
    let note: Note | undefined;
    if (e.code === 'receiver.duplicate' && p.abs !== undefined) {
      note = {
        side: 'receiver',
        column: Number(p.abs),
        text: this.t('stage.duplicate', p),
        until: 0,
      };
    } else if (e.code === 'receiver.outOfOrder' && p.abs !== undefined) {
      note = {
        side: 'receiver',
        column: Number(p.abs),
        text: this.t('stage.outOfOrder', p),
        until: 0,
      };
    } else if (e.code === 'receiver.cumulativeAck' && p.abs !== undefined) {
      note = {
        side: 'receiver',
        column: Number(p.abs),
        text: this.t('stage.cumulativeAck', p),
        until: 0,
      };
    } else if (e.code === 'receiver.tcpDuplicate' && p.abs !== undefined) {
      note = {
        side: 'receiver',
        column: Number(p.abs),
        text: this.t('stage.tcpDuplicate', p),
        until: 0,
      };
    } else if (this.lastAckColumn !== undefined) {
      const key: Partial<Record<typeof e.code, MessageKey>> = {
        'sender.ackIgnored': 'stage.ackIgnored',
        'sender.ackOld': 'stage.ackOld',
        'sender.fastRetransmit': 'stage.fastRetransmit',
      };
      const k = key[e.code];
      if (k) note = { side: 'sender', column: this.lastAckColumn, text: this.t(k, p), until: 0 };
    }
    if (!note) return;
    note.until = e.t + Math.max(1200, this.sim.config.channel.propagationDelay * 0.8);
    this.notes = [...this.notes.filter((n) => n.side !== note.side), note];
  }

  /** Dimensione del segmento se il protocollo numera i byte (TCP), altrimenti undefined. */
  private mss(): number | undefined {
    return this.sim.config.protocol === 'tcp' ? MSS : undefined;
  }

  /** TCP con la connessione (F9): quanti segmenti di dati; undefined senza. */
  private conn(): ConnInfo | undefined {
    const c = this.sim.config;
    return c.protocol === 'tcp' && c.connection
      ? { segments: c.totalMessages ?? SEGMENTS.initial }
      : undefined;
  }

  private forget(id: number): void {
    this.anchors.delete(id);
    this.lastFlight.delete(id);
  }

  private frame(ts: number): void {
    const dt = this.lastTs ? Math.min(100, ts - this.lastTs) : 0;
    this.lastTs = ts;
    if (this.playing) {
      const target = this.sim.now + dt * this.ui.speed * TIME_SCALE;
      const question = this.lesson?.nextAt();
      if (question !== undefined && target >= question) {
        // una domanda: il tempo si ferma esattamente lì, prima del fenomeno
        this.sim.advanceTo(question);
        this.askQuestion();
      } else if (this.stopAt !== undefined && target >= this.stopAt) {
        // fine dell'esempio: si ferma esattamente lì, per lasciare il tempo di studiarlo
        this.sim.advanceTo(this.stopAt);
        this.finishExample();
      } else this.sim.advanceTo(target);
    }
    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  private render(): void {
    const snap = this.sim.snapshot();
    const now = snap.now;
    this.ghosts = this.ghosts.filter((g) => g.until > now);
    this.notes = this.notes.filter((n) => n.until > now);
    if (this.view === 'diagram') {
      this.diagramView.render(this.diagram, now, this.diagramContext(), this.diagramOptions());
    } else if (this.view === 'cwnd') {
      this.cwndView.render(
        this.cwnd,
        now,
        { t: (k, p) => this.t(k, p), lang: this.ui.lang, partialAck: this.isNewReno() },
        G.height,
      );
    } else {
      this.renderStage(snap);
    }
    $('time').textContent = this.t('stage.time', { t: formatSeconds(now, this.ui.lang) });
    this.renderStationInfo(snap);
    this.renderStats(snap);
  }

  /** Spazio a sinistra delle code: TCP ha il riquadro delle variabili. */
  private gutter(): number {
    return this.mss() === undefined ? G.gutter : TCP_GUTTER;
  }

  /**
   * TCP: le variabili in un riquadro, a coppie "nome valore". Il testo è quello tradotto:
   * una riga vuota separa i gruppi, ogni riga si divide al primo spazio.
   */
  private infoBox(id: string, text: string, extra?: string): void {
    const host = $(id);
    const key = text + '|' + (extra ?? '');
    if (host.dataset.key === key) return;
    host.dataset.key = key;
    const box = document.createElement('span');
    box.className = 'info-box';
    for (const group of text.split('\n\n')) {
      const grid = document.createElement('span');
      grid.className = 'info-group';
      for (const line of group.split('\n')) {
        const at = line.indexOf(' ');
        const cell = document.createElement('span');
        cell.className = 'info-cell';
        const k = document.createElement('span');
        k.className = 'info-k';
        k.textContent = line.slice(0, at);
        const v = document.createElement('span');
        v.className = 'info-v';
        v.textContent = line.slice(at + 1);
        // lo spazio resta nel testo: "snd_una 0" anche per i lettori di schermo e i test
        cell.append(k, ' ', v);
        grid.append(cell);
      }
      box.append(grid);
    }
    if (extra) {
      const note = document.createElement('span');
      note.className = 'info-extra';
      note.textContent = extra;
      box.append(note);
    }
    host.replaceChildren(box);
  }

  /** Variabili del sender e del receiver accanto alle righe di caselle. */
  private renderStationInfo(snap: Snapshot): void {
    const mss = this.mss();
    $('view-windows').style.setProperty('--gutter', `${this.gutter()}px`);
    const tcp = mss !== undefined ? '.tcp' : '';
    // F9: il numero iniziale vero di ogni stazione nel suggerimento
    const isn = (v: { conn?: { isn: number } }) =>
      v.conn ? '\n' + this.t('stage.isn', { isn: v.conn.isn }) : '';
    setTip(
      document.querySelector<HTMLElement>('.sender-label')!,
      this.t(`stage.sender.tip${tcp}`) + isn(snap.sender),
    );
    setTip(
      document.querySelector<HTMLElement>('.receiver-label')!,
      this.t(`stage.receiver.tip${tcp}`) + isn(snap.receiver),
    );
    if (mss === undefined) {
      delete $('sender-info').dataset.key;
      delete $('receiver-info').dataset.key;
      $('sender-info').textContent = this.t('stage.senderInfo', {
        base: snap.sender.base,
        next: snap.sender.nextSeq,
      });
      $('receiver-info').textContent = this.t('stage.receiverInfo', { base: snap.receiver.base });
      return;
    }
    // TCP: variabili in byte e stima dell'RTT (in secondi, come il cursore dell'RTO)
    const rtt = snap.sender.rtt;
    const s = (v: number | undefined) =>
      v === undefined ? '—' : `${formatSeconds(v, this.ui.lang)} s`;
    const flow = snap.sender.flow;
    // F9: numeri relativi dal protocollo (SYN e FIN ne consumano uno) e stato della connessione
    const client = snap.sender.conn;
    const server = snap.receiver.conn;
    const state = (c: { state: string } | undefined) =>
      c ? [this.t('stage.connState', { state: c.state })] : [];
    const lines = [
      ...state(client),
      this.t('stage.senderInfo.tcp', {
        una: client ? client.una : snap.sender.base * mss,
        nxt: client ? client.nxt : snap.sender.nextSeq * mss,
        srtt: s(rtt?.srtt),
        rttvar: s(rtt?.rttvar),
        rto: s(rtt?.rto),
      }),
    ];
    // F5b: cwnd, ssthresh e fase; il persist timer quando la finestra è a zero
    if (flow?.cwnd !== undefined && flow.ssthresh !== undefined && flow.phase) {
      lines.push(
        this.t('stage.senderInfo.cc', {
          cwnd: this.segments(flow.cwnd),
          ssthresh: this.segments(flow.ssthresh),
          phase: this.t(`phase.${flow.phase}`),
        }),
      );
    }
    this.infoBox(
      'sender-info',
      lines.join('\n\n'),
      flow?.persist ? this.t('stage.persist') : undefined,
    );
    const slowRead = this.sim.config.readRate !== undefined;
    this.infoBox(
      'receiver-info',
      [
        ...state(server),
        this.t(slowRead ? 'stage.receiverInfo.rwnd' : 'stage.receiverInfo.tcp', {
          // in LISTEN non c'è ancora un numero atteso
          nxt: server ? (server.rcvNxt ?? '—') : snap.receiver.base * mss,
          rwnd: snap.receiver.rwnd ?? 0,
        }),
      ].join('\n\n'),
    );
  }

  /** Segmenti con al più due decimali (cwnd in congestion avoidance). */
  private segments(v: number): string {
    return v.toLocaleString(this.ui.lang === 'it' ? 'it-IT' : 'en-GB', {
      maximumFractionDigits: 2,
    });
  }

  /** Etichetta della finestra del sender. TCP F5b: la finestra effettiva min(cwnd, rwnd). */
  private windowLabel(snap: Snapshot): string {
    const c = this.sim.config;
    const mss = this.mss();
    if (mss === undefined)
      return this.t('stage.window', {
        n: c.window,
        wr: wrOf(c),
        k: c.seqBits,
        max: 2 ** c.seqBits - 1,
      });
    const flow = snap.sender.flow;
    if (flow?.cwnd !== undefined)
      return this.t('stage.window.cc', {
        cwnd: this.segments(flow.cwnd),
        rwnd: flow.rwnd,
        w: flow.window,
      });
    if (flow && c.readRate !== undefined)
      return this.t('stage.window.rwnd', { n: c.window, rwnd: flow.rwnd, w: flow.window });
    return this.t('stage.window.tcp', { n: c.window, bytes: c.window * mss, mss });
  }

  private renderStage(snap: Snapshot): void {
    const c = this.sim.config;
    const mss = this.mss();
    const m = 2 ** c.seqBits;
    const seg = this.conn()?.segments;
    // F9: dal SYN (colonna −1) al FIN (dopo l'ultimo segmento), numeri relativi
    const conn =
      seg === undefined
        ? {}
        : {
            columns: connColumns(seg),
            indexText: (abs: number) => (abs === SYN_COLUMN || abs === seg ? '' : String(abs)),
            senderSlot: (abs: number) => connSenderSlot(abs, snap.sender, seg),
            receiverSlot: (abs: number) => connReceiverSlot(abs, snap.receiver, seg, this.wrong),
          };
    this.stage.render({
      snap,
      anchors: this.anchors,
      ghosts: this.ghosts,
      notes: this.notes,
      wrong: this.wrong,
      ...conn,
      slotText: (abs) =>
        seg !== undefined
          ? connSlotText(abs, seg)
          : String(mss === undefined ? abs % m : (abs * mss) % m),
      vertical: mss !== undefined,
      gutter: this.gutter(),
      windowLabel: this.windowLabel(snap),
      ackWindow: c.readRate !== undefined,
      frameLabel: (f) => this.flightLabel(f),
      timerText: (ms) => formatSeconds(ms, this.ui.lang, 1),
    });
  }

  /** Descrizione di un frame in volo (aria-label): tipo, numeri ed eventuali particolarità. */
  private flightLabel(f: Flight): string {
    const fr = f.frame;
    const extra = (on: unknown, key: MessageKey, p: Record<string, string | number> = {}) =>
      on ? this.t(key, p) : '';
    // F9: SYN, SYN-ACK, FIN e RST con i loro numeri
    const ctl = controlText(fr, (k, p) => this.t(k, p));
    const head =
      ctl ??
      (fr.kind === 'data'
        ? this.t('frame.data', { abs: f.column, seq: fr.seq })
        : this.t(fr.cumulative ? 'frame.ackCum' : 'frame.ack', { seq: fr.seq }));
    return (
      head +
      extra(fr.retransmission, 'frame.retx') +
      extra(fr.probe, 'frame.probe') +
      extra(fr.kind === 'ack' && fr.duplicate, 'frame.dup') +
      extra(ctl === undefined && fr.window !== undefined, 'frame.rwnd', { w: fr.window ?? 0 }) +
      extra(fr.sack?.length, 'frame.sack', { blocks: sackBlocks(fr.sack) }) +
      extra(f.copy, 'frame.copy')
    );
  }

  /** Altezza della pastiglia di un ACK, come la disegna la vista Finestre. */
  private markerH(f: Flight): number {
    return markerHeight(f, {
      vertical: this.mss() !== undefined,
      window: this.sim.config.readRate !== undefined,
    });
  }

  /**
   * Controllo di congestione per le intestazioni degli SVG, con "+ SACK" (F8) e "+ ACK ritardato"
   * (F9) se attivi.
   */
  private ccText(c: SimConfig): string {
    let cc = this.t(`params.cc.${c.congestion ?? 'none'}`);
    if (c.sack) cc = this.t('params.cc.withSack', { cc });
    return c.delayedAck ? this.t('params.cc.withDack', { cc }) : cc;
  }

  /** NewReno in uso: il grafico di cwnd spiega in legenda il segno dell'ACK parziale. */
  private isNewReno(): boolean {
    return this.sim.config.congestion === 'newreno';
  }

  private diagramContext(): DiagramContext {
    return {
      t: (k, p) => this.t(k, p),
      lang: this.ui.lang,
      window: this.sim.config.window,
      receiverWindow: this.sim.snapshot().receiver.window,
      modulus: modulus(this.sim.config.seqBits),
      ...(this.mss() !== undefined && { mss: this.mss() }),
      ...(this.sim.config.readRate !== undefined && { ackWindow: true }),
      ...(this.conn() && { conn: this.conn() }),
    };
  }

  private diagramOptions() {
    return {
      pxPerMs: ZOOM_LEVELS[this.dg.zoom]! / 1000,
    };
  }

  /** Selettore Finestre | Diagramma e comandi della vista diagramma. */
  private bindDiagram(): void {
    const scroller = $('diagram-scroll');
    scroller.style.height = `${G.height}px`;
    this.diagramView = new DiagramView(scroller, $('diagram-head'), (nav) => {
      $('dg-to-end').hidden = !nav.toEnd;
      $('dg-to-start').hidden = !nav.toStart;
    });
    this.cwndView = new CwndView($('cwnd-host'));
    const tabs = [
      $<HTMLButtonElement>('view-tab-windows'),
      $<HTMLButtonElement>('view-tab-diagram'),
      $<HTMLButtonElement>('view-tab-cwnd'),
    ];
    const views = ['windows', 'diagram', 'cwnd'] as const;
    const onView = (i: number) => {
      this.view = views[i]!;
      this.ui.view = this.view;
      $('view-tools').hidden = i === 0;
      // lo zoom vale per il diagramma; il grafico di cwnd si adatta da sé
      $('dg-zoom').hidden = i !== 1;
      // la legenda del grafico misura il testo disegnato: da nascosto non si può, si rifà
      if (this.view === 'cwnd') this.cwndView.reset();
    };
    const select = setupTabs(
      tabs,
      [$('view-windows'), $('view-diagram'), $('view-cwnd')],
      0,
      (i) => {
        onView(i);
        this.updateUrl();
      },
    );
    this.selectView = (view) => {
      const i = views.indexOf(view);
      select(i);
      onView(i);
    };
    this.selectView(this.ui.view);
    const zoom = (delta: number) => {
      const next = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, this.dg.zoom + delta));
      if (next === this.dg.zoom) return;
      this.diagramView.zoomTo(ZOOM_LEVELS[this.dg.zoom]! / 1000, ZOOM_LEVELS[next]! / 1000);
      this.dg.zoom = next;
      $<HTMLButtonElement>('dg-zoom-in').disabled = next === ZOOM_LEVELS.length - 1;
      $<HTMLButtonElement>('dg-zoom-out').disabled = next === 0;
    };
    $('dg-zoom-in').addEventListener('click', () => zoom(1));
    $('dg-zoom-out').addEventListener('click', () => zoom(-1));
    $('dg-to-end').addEventListener('click', () => this.diagramView.toEnd());
    $('dg-to-start').addEventListener('click', () => this.diagramView.toStart());
    $('dg-export').addEventListener('click', () =>
      this.view === 'cwnd' ? this.exportCwndSvg() : this.exportSvg(),
    );
  }

  private exportSvg(): void {
    const c = this.sim.config;
    const lang = this.ui.lang;
    const now = this.sim.now;
    const header = [
      this.t('dg.headerTime', { t: formatSeconds(now, lang) }),
      // TCP: niente k (32 bit fissi) ma la MSS; il timeout è l'RTO iniziale
      this.t(this.mss() === undefined ? 'dg.header' : 'dg.header.tcp', {
        protocol: this.t(`protocol.${c.protocol}`),
        k: c.seqBits,
        mss: this.mss(),
        n: c.window,
        wr: wrOf(c),
        a: oneDecimal(distanceOf(c.channel), lang),
        to: formatSeconds(c.timeout, lang, 1),
        ld: formatPercent(c.channel.lossData, lang),
        la: formatPercent(c.channel.lossAck, lang),
      }),
    ];
    // TCP F5b: controllo di congestione, collo di bottiglia e lettura, se usati
    if (
      isTcp(c) &&
      (c.congestion !== undefined ||
        c.sack === true ||
        c.delayedAck === true ||
        c.channel.bottleneckBuffer !== undefined ||
        c.readRate !== undefined)
    ) {
      header.push(
        this.t('dg.header.flow', {
          cc: this.ccText(c),
          q: bottleneckText(c.channel.bottleneckBuffer, lang),
          read: readRateText(c.readRate, lang),
        }),
      );
    }
    const text = exportDiagram(
      this.diagram,
      now,
      this.diagramContext(),
      this.diagramOptions(),
      palettes[this.ui.palette],
      header,
    );
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `arq-${c.protocol}-diagramma.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /** SVG del grafico di cwnd, con i parametri dell'esperimento nell'intestazione. */
  private exportCwndSvg(): void {
    const c = this.sim.config;
    const lang = this.ui.lang;
    const now = this.sim.now;
    const header = [
      this.t('dg.headerTime', { t: formatSeconds(now, lang) }),
      this.t('cw.header', {
        cc: this.ccText(c),
        n: c.window,
        a: oneDecimal(distanceOf(c.channel), lang),
        q: bottleneckText(c.channel.bottleneckBuffer, lang),
        read: readRateText(c.readRate, lang),
        avg: this.segments(this.cwnd.average(now)),
      }),
    ];
    const text = exportCwnd(
      this.cwnd,
      now,
      { t: (k, p) => this.t(k, p), lang, partialAck: this.isNewReno() },
      palettes[this.ui.palette],
      header,
    );
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `arq-tcp-${c.congestion ?? 'none'}${c.sack ? '-sack' : ''}-cwnd.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private renderStats(snap: Snapshot): void {
    const s = snap.stats;
    const lang = this.ui.lang;
    const m = this.meter.read(snap.now);
    const c = this.sim.config;
    const a = propagationRatio(c.channel);
    // F9, regola dei contatori: Inviati = segmenti del client con numeri propri (dati, SYN, FIN),
    // ACK = riscontri e controlli di entrambe le stazioni; i testi lo dicono
    const connTip = this.conn() ? '.conn' : '';
    type Item = {
      key: MessageKey;
      value: string;
      /** Riga piccola sotto il valore (formula, percentuale). */
      sub?: string;
      bad?: boolean;
      tip?: string;
      metric?: boolean;
    };
    const items: Item[] = [
      {
        key: 'stats.theory',
        value: formatPercent(theoreticalUtilization(c.window, a), lang),
        sub: 'Ws / (1 + 2a)',
        tip: this.t('stats.theory.tip', {
          a: a.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: 1 }),
          n: c.window,
        }),
        metric: true,
      },
      {
        key: 'stats.util',
        value: formatPercent(m.utilization, lang),
        tip: this.t('stats.util.tip'),
        metric: true,
      },
      {
        key: 'stats.eff',
        value: formatPercent(m.efficiency, lang),
        tip: this.t('stats.eff.tip'),
        metric: true,
      },
      { key: 'stats.sent', value: String(s.framesSent), tip: this.t(`stats.sent.tip${connTip}`) },
      {
        key: 'stats.retx',
        value: String(s.retransmissions),
        sub: s.framesSent > 0 ? formatPercent(m.retransmissionRatio, lang) : '',
        tip: this.t(`stats.retx.tip${connTip}`),
      },
      { key: 'stats.acks', value: String(s.acksSent), tip: this.t(`stats.acks.tip${connTip}`) },
      { key: 'stats.lost', value: String(s.lost), tip: this.t('stats.lost.tip') },
      { key: 'stats.dropped', value: String(s.dropped), tip: this.t('stats.dropped.tip') },
      {
        key: 'stats.timeouts',
        value: String(s.timeouts),
        tip: this.t(`stats.timeouts.tip${connTip}`),
      },
      { key: 'stats.delivered', value: String(s.delivered), tip: this.t('stats.delivered.tip') },
      {
        key: 'stats.errors',
        value: String(s.deliveryErrors),
        bad: s.deliveryErrors > 0,
        tip: this.t('stats.errors.tip'),
      },
    ];
    // TCP F5b: con una finestra che cambia Ws / (1 + 2a) non vale; al suo posto la media nel tempo
    // di cwnd (Tahoe, Reno) o della finestra min(N, rwnd) (lettura lenta senza controllo)
    const avg = (v: number) => (Number.isFinite(v) ? this.segments(v) : '—');
    if (hasCc(c)) {
      items[0] = {
        key: 'stats.cwndAvg',
        value: avg(this.cwnd.average(snap.now)),
        sub: this.t('stats.cwndAvg.unit'),
        tip: this.t('stats.cwndAvg.tip'),
        metric: true,
      };
    } else if (isTcp(c) && c.readRate !== undefined) {
      items[0] = {
        key: 'stats.windowAvg',
        value: avg(this.cwnd.windowAverage(snap.now)),
        sub: this.t('stats.cwndAvg.unit'),
        tip: this.t('stats.windowAvg.tip'),
        metric: true,
      };
    }
    const after = items.findIndex((i) => i.key === 'stats.lost') + 1;
    const extra: Item[] = [];
    if (hasCc(c) || (isTcp(c) && c.channel.bottleneckBuffer !== undefined))
      extra.push({
        key: 'stats.overflow',
        value: String(s.overflow),
        tip: this.t('stats.overflow.tip'),
      });
    if (hasCc(c))
      extra.push({
        key: 'stats.fastRetx',
        value: String(s.fastRetransmits),
        tip: this.t('stats.fastRetx.tip'),
      });
    items.splice(after, 0, ...extra);
    // con il canale avanzato: quanto lavoro è stato ripetuto senza bisogno
    const advanced = isAdvancedChannel(c.channel);
    if (advanced) {
      items.splice(
        items.findIndex((i) => i.key === 'stats.retx') + 1,
        0,
        {
          key: 'stats.retxArrived',
          value: String(s.retransmittedArrived),
          tip: this.t('stats.retxArrived.tip'),
        },
        {
          key: 'stats.multiArrived',
          value: String(s.multipleArrivals),
          tip: this.t('stats.multiArrived.tip'),
        },
      );
    }
    const dl = $('stats');
    dl.classList.toggle('advanced', advanced);
    if (dl.children.length !== items.length) {
      dl.replaceChildren(
        ...items.map(() => {
          const d = document.createElement('div');
          d.append(document.createElement('dt'), document.createElement('dd'));
          return d;
        }),
      );
    }
    items.forEach(({ key, value, sub = '', bad, tip, metric }, i) => {
      const d = dl.children[i] as HTMLElement;
      const cls = [bad ? 'bad' : '', metric ? 'metric' : ''].join(' ').trim();
      if (d.className !== cls) d.className = cls;
      setTip(d, tip ?? '');
      d.tabIndex = tip ? 0 : -1;
      const dt = d.children[0]!;
      const label = this.t(key);
      if (dt.textContent !== label) dt.textContent = label;
      const dd = d.children[1] as HTMLElement;
      if (dd.dataset.v !== value + '|' + sub) {
        dd.dataset.v = value + '|' + sub;
        const small = document.createElement('small');
        small.textContent = sub;
        dd.replaceChildren(value, ...(sub ? [small] : []));
      }
    });
  }

  // ---- registro ------------------------------------------------------------------

  private addLog(entry: LogEntry): void {
    this.entries.push(entry);
    const li = this.logItem(entry);
    const list = $('log');
    list.prepend(li);
    while (list.children.length > MAX_LOG) list.lastElementChild?.remove();
    $('log-empty').hidden = true;
    if (entry.important) $('announcer').textContent = entry.text;
  }

  private logItem(entry: LogEntry): HTMLLIElement {
    const li = document.createElement('li');
    li.className = `src-${entry.source}${entry.important ? ' important' : ''}`;
    const span = (cls: string, text: string) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      return s;
    };
    li.append(
      span('t', `${formatSeconds(entry.t, this.ui.lang)} s`),
      span('who', this.t(`log.${entry.source}`)),
      span('msg', entry.text),
    );
    return li;
  }

  /** Ritraduce il registro (cambio lingua) a partire dagli eventi grezzi. */
  private rebuildLog(): void {
    this.entries = this.sim.log
      .map((e) => formatEvent(e, this.ui.lang, this.mss()))
      .filter((e): e is LogEntry => e !== null);
    const items = this.entries
      .slice(-MAX_LOG)
      .reverse()
      .map((e) => this.logItem(e));
    $('log').replaceChildren(...items);
    $('log-empty').hidden = this.entries.length > 0;
  }

  // ---- controlli -----------------------------------------------------------------

  private setPlaying(on: boolean): void {
    if (on && this.lesson?.blocking) {
      // prima la risposta: il tempo resta fermo sulla domanda
      $('lesson-q').focus();
      on = false;
    } else if (on && this.lesson?.current) {
      this.lesson.close();
      this.renderLesson();
    }
    this.playing = on;
    document.body.classList.toggle('playing', on);
    $('play').setAttribute('aria-label', this.t(on ? 'control.pause' : 'control.play'));
    $('play').setAttribute('aria-pressed', String(on));
  }

  private bindControls(): void {
    const protocol = $<HTMLSelectElement>('protocol');
    protocol.value = this.ui.config.protocol;
    protocol.addEventListener('change', () => {
      this.ui.config.protocol = protocol.value as ProtocolId;
      this.restart();
    });

    $('play').addEventListener('click', () => this.setPlaying(!this.playing));
    $('step').addEventListener('click', () => this.stepOnce());
    $('lesson-continue').addEventListener('click', () => this.setPlaying(true));
    $<HTMLInputElement>('lesson-toggle').addEventListener('change', (e) => {
      const on = (e.target as HTMLInputElement).checked;
      if (on) this.ui.questions = true;
      else delete this.ui.questions;
      // accese, l'esempio riparte da capo perché le domande arrivino in ordine; spente, si
      // prosegue e torna il testo completo
      if (on && this.ui.example) this.loadExample(this.ui.example);
      else {
        this.lesson = undefined;
        this.renderLesson();
        this.updateUrl();
      }
    });
    $('reset').addEventListener('click', () => {
      this.setPlaying(false);
      // senza azioni registrate, nuovo seme: perdite diverse a ogni ripartenza. Con uno scenario,
      // o con un esempio aperto (riquadro "Cosa osservare"), si ripete tutto identico, perdite
      // casuali comprese, per seguirlo passo passo. Il link registra il seme in uso.
      if (this.ui.actions.length === 0 && !this.ui.example) this.newSeed();
      this.restart();
    });
    $('scenario-clear').addEventListener('click', () => {
      this.ui.actions = [];
      this.showScenario();
      this.updateUrl();
      $('reset').focus();
    });

    const speed = $<HTMLSelectElement>('speed');
    speed.value = String(this.ui.speed);
    speed.addEventListener('change', () => {
      this.ui.speed = Number(speed.value);
      this.updateUrl();
    });

    this.palettePicker = new PalettePicker(
      $<HTMLButtonElement>('palette'),
      $<HTMLUListElement>('palette-list'),
      $('palette-current'),
      (id) => {
        this.ui.palette = id;
        this.applyPalette();
        this.updateUrl();
      },
    );

    $('legend-open').addEventListener('click', () => this.openLegend());
    $('protocol-help-open').addEventListener('click', () => this.openProtocolHelp());
    for (const id of ['legend', 'distance-help', 'protocol-help']) {
      const dialog = $<HTMLDialogElement>(id);
      $(`${id}-close`).addEventListener('click', () => dialog.close());
      // clic sullo sfondo oscurato: chiude
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
      });
    }

    const lang = $<HTMLSelectElement>('lang');
    lang.value = this.ui.lang;
    lang.addEventListener('change', () => {
      this.ui.lang = lang.value as Lang;
      this.applyLang();
      this.rebuildLog();
      this.refreshParams();
      this.updateUrl();
    });

    document
      .querySelectorAll<HTMLInputElement>('[data-filter]')
      .forEach((cb) =>
        cb.addEventListener('change', () =>
          $('log').classList.toggle(`hide-${cb.dataset.filter}`, !cb.checked),
        ),
      );

    $('export').addEventListener('click', () => this.exportLog());
    // statistiche e registro condividono un riquadro: si sceglie con le schede
    setupTabs(
      [$<HTMLButtonElement>('info-tab-stats'), $<HTMLButtonElement>('info-tab-log')],
      [$('info-stats'), $('info-log')],
      0,
      (i) => ($('log-tools').hidden = i === 0),
    );
    $('copy-link').addEventListener('click', () => {
      void navigator.clipboard?.writeText(location.href).then(() => {
        $('copy-link').textContent = this.t('params.linkCopied');
        setTimeout(() => ($('copy-link').textContent = this.t('params.copyLink')), 1500);
      });
    });

    // scorciatoie da tastiera, ignorate mentre si scrive in un campo
    document.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag) || e.ctrlKey || e.metaKey) return;
      // con una finestra o un elenco aperti i tasti non agiscono sulla simulazione sottostante
      if (document.querySelector('dialog[open]')) return;
      if ((e.target as HTMLElement).closest('[role="listbox"]')) return;
      if (e.key === ' ') {
        e.preventDefault();
        this.setPlaying(!this.playing);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.stepOnce();
      } else if (e.key === '?') {
        e.preventDefault();
        this.openLegend();
      }
    });
  }

  private buildParams(): void {
    const main = $('params');
    // sezione richiudibile: chi parte dalle basi non la vede, il titolo dice se è attiva
    const details = document.createElement('details');
    details.id = 'advanced';
    details.className = 'advanced';
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.dataset.i18n = 'params.advanced';
    const badge = document.createElement('span');
    badge.id = 'advanced-on';
    badge.className = 'badge';
    badge.dataset.i18n = 'params.advanced.on';
    // riga del titolo (con "attivo") e, sotto, che cosa contiene la sezione
    const head = document.createElement('span');
    head.className = 'advanced-title';
    head.append(title, badge);
    const what = document.createElement('span');
    what.className = 'advanced-what';
    what.dataset.i18n = 'params.advanced.what';
    summary.append(head, what);
    const body = document.createElement('div');
    body.className = 'advanced-body';
    details.append(summary, body);
    main.append(
      this.buildCongestionMenu(),
      this.buildToggle('sack', (c, on) => {
        if (on) c.sack = true;
        else delete c.sack;
      }),
      this.buildToggle('dack', (c, on) => {
        if (on) c.delayedAck = true;
        else delete c.delayedAck;
      }),
      this.buildToggle('conn', (c, on) => {
        if (on) {
          c.connection = true;
          c.totalMessages ??= SEGMENTS.initial;
        } else {
          delete c.connection;
          delete c.totalMessages;
        }
      }),
    );
    for (const p of PARAMS) {
      const host = p.advanced ? body : main;
      const box = document.createElement('div');
      box.className = 'param';
      const id = `param-${p.id}`;
      const head = document.createElement('div');
      head.className = 'param-head';
      const label = document.createElement('label');
      label.htmlFor = id;
      head.append(label);
      if (p.info) {
        const info = p.info;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-info';
        btn.textContent = '?';
        btn.dataset.i18nAria = info.label;
        btn.dataset.i18nTip = info.tip;
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.addEventListener('click', () => info.open(this));
        head.append(btn);
      }
      const name = document.createElement('span');
      const out = p.kind === 'number' ? null : document.createElement('output');
      label.append(name);
      // "?" accanto al nome (la distanza ha già il suo, che apre la spiegazione completa)
      const tipBtn = p.info ? null : tipButton(box, '');
      if (tipBtn) label.after(tipBtn);
      if (out) {
        out.htmlFor.add(id);
        head.append(out);
      }
      const input = document.createElement('input');
      input.id = id;
      input.type = p.kind ?? 'range';
      input.min = String(p.min);
      input.step = String(p.step);
      const help = document.createElement('div');
      // la spiegazione compare al passaggio del mouse; i lettori di schermo la leggono comunque
      help.className = 'help sr-only';
      help.id = `${id}-help`;
      input.setAttribute('aria-describedby', help.id);
      box.append(head, input, help);
      host.append(box);
      this.paramInputs.set(p.id, { input, out, help, box, name, tipBtn });

      input.addEventListener('input', () => {
        const v = Number(input.value);
        if (!Number.isFinite(v)) return;
        p.set(this.ui.config, v);
        if (out) out.value = p.show(v, this.ui.lang);
        if (!p.restart) this.applyLive();
      });
      input.addEventListener('change', () => {
        if (p.restart) this.restart();
        else this.updateUrl();
      });
    }
    main.append(details);
  }

  /**
   * Menu "Controllo di congestione" (solo TCP): Nessuno, Tahoe, Reno, NewReno. Cambiarlo fa
   * ripartire.
   */
  private buildCongestionMenu(): HTMLElement {
    const box = document.createElement('div');
    box.className = 'param param-select';
    box.id = 'param-cc-box';
    const label = document.createElement('label');
    label.htmlFor = 'param-cc';
    label.dataset.i18n = 'params.cc';
    const select = document.createElement('select');
    select.id = 'param-cc';
    for (const v of ['none', 'tahoe', 'reno', 'newreno'] as const) {
      const o = document.createElement('option');
      o.value = v;
      o.dataset.i18n = `params.cc.${v}`;
      select.append(o);
    }
    const help = document.createElement('div');
    help.className = 'help sr-only';
    help.id = 'param-cc-help';
    help.dataset.i18n = 'params.cc.help';
    select.setAttribute('aria-describedby', help.id);
    select.addEventListener('change', () => {
      const v = select.value;
      if (v === 'tahoe' || v === 'reno' || v === 'newreno') this.ui.config.congestion = v;
      else delete this.ui.config.congestion;
      this.restart();
    });
    const head = document.createElement('div');
    head.className = 'param-head';
    head.append(label, tipButton(box, ''));
    box.append(head, select, help);
    return box;
  }

  /**
   * Casella di TCP: "SACK" (F8, indipendente dal controllo di congestione), "ACK ritardato" o
   * "Connessione" (F9, apertura e chiusura). Fa ripartire.
   */
  private buildToggle(
    id: (typeof TOGGLES)[number],
    apply: (c: SimConfig, on: boolean) => void,
  ): HTMLElement {
    const box = document.createElement('div');
    box.className = 'param param-check';
    box.id = `param-${id}-box`;
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = `param-${id}`;
    const name = document.createElement('span');
    name.dataset.i18n = `params.${id}`;
    label.append(input, name);
    const help = document.createElement('div');
    help.className = 'help sr-only';
    help.id = `param-${id}-help`;
    help.dataset.i18n = `params.${id}.help`;
    input.setAttribute('aria-describedby', help.id);
    input.addEventListener('change', () => {
      apply(this.ui.config, input.checked);
      this.restart();
    });
    const head = document.createElement('div');
    head.className = 'param-head';
    head.append(label, tipButton(box, ''));
    box.append(head, help);
    return box;
  }

  /** Apre la sezione "Canale avanzato" se il link o l'esempio porta valori non nulli. */
  private openAdvancedIfActive(): void {
    if (isAdvancedChannel(this.ui.config.channel)) $<HTMLDetailsElement>('advanced').open = true;
  }

  /** Applica alla simulazione in corso i parametri che non richiedono un riavvio. */
  private applyLive(): void {
    // perdite, RTO, lettura, collo di bottiglia cambiati a corsa in atto: le domande che restano
    // erano scritte per la corsa dell'esempio
    this.lesson?.suspend();
    const c = simConfigOf(this.ui.config);
    this.sim.setTimeout(c.timeout);
    // la chiave esplicita: togliere il collo di bottiglia vuol dire tornare alla coda illimitata
    this.sim.setChannel({ ...c.channel, bottleneckBuffer: c.channel.bottleneckBuffer });
    this.sim.setReadRate(c.readRate);
    this.refreshLive();
    this.refreshWarning();
  }

  private refreshParams(): void {
    const c = this.ui.config;
    for (const p of PARAMS) {
      const ref = this.paramInputs.get(p.id)!;
      const fixed = p.fixed?.(c) ?? false;
      ref.input.max = String(p.max(c));
      const value = p.get(fixed ? this.sim.config : c);
      ref.input.value = String(value);
      ref.input.disabled = fixed;
      ref.box.classList.toggle('disabled', fixed);
      ref.box.hidden =
        (p.only !== undefined && !p.only.includes(c.protocol)) || (p.when?.(c) ?? true) === false;
      if (ref.out) ref.out.value = p.show(value, this.ui.lang);
      // il nome può dipendere dal protocollo (TCP: "RTO iniziale", "Finestra N (segmenti)")
      const name = this.t(labelOf(p, c));
      ref.name.textContent = name;
      ref.tipBtn?.setAttribute('aria-label', this.t('param.tipButton', { name }));
      this.setHelp(ref, this.paramTip(p, c, fixed));
    }
    $('param-cc-box').hidden = !isTcp(c);
    setTip($('param-cc-box'), this.t('params.cc.help'));
    $('param-cc-box')
      .querySelector('.btn-tip')
      ?.setAttribute('aria-label', this.t('param.tipButton', { name: this.t('params.cc') }));
    for (const id of TOGGLES) {
      const box = $(`param-${id}-box`);
      box.hidden = !isTcp(c);
      setTip(box, this.t(`params.${id}.help`));
      box
        .querySelector('.btn-tip')
        ?.setAttribute('aria-label', this.t('param.tipButton', { name: this.t(`params.${id}`) }));
    }
    this.refreshWarning();
  }

  /** Testi che dipendono dai parametri modificabili a simulazione in corso. */
  private refreshLive(): void {
    const c = this.ui.config;
    // lettura, collo di bottiglia e jitter: la spiegazione dipende dal valore scelto
    for (const id of ['readRate', 'bottleneck', 'jitter']) {
      const p = PARAMS.find((x) => x.id === id)!;
      this.setHelp(this.paramInputs.get(id)!, this.paramTip(p, c, false));
    }
  }

  /** Spiegazione di un parametro: che cos'è, poi il testo che dipende dal valore. */
  private paramTip(p: ParamDef, c: SimConfig, fixed: boolean): string {
    // TCP: i bit non si scelgono, la spiegazione è un'altra
    if (p.id === 'seqBits' && isTcp(c)) return this.t('params.seqBits.tcp');
    const key = (k: NonNullable<ParamDef['help']>) => (typeof k === 'function' ? k(c) : k);
    const values = p.helpParams?.(c, this.ui.lang);
    const second = fixed ? this.t('params.fixed') : p.help && this.t(key(p.help), values);
    return [this.t(key(p.tip), values), second].filter(Boolean).join('\n');
  }

  /** Spiegazione di un controllo: suggerimento al passaggio del mouse e testo per i lettori. */
  private setHelp(ref: { help: HTMLElement; box: HTMLElement }, text: string): void {
    ref.help.textContent = text;
    setTip(ref.box, text);
  }

  private refreshWarning(): void {
    this.refreshAdvancedWarnings();
    const c = this.ui.config;
    const box = $('warning');
    const d = protocols[c.protocol];
    // Stop-and-Wait: finestra fissa; TCP: con 32 bit il limite della finestra non conta
    if (d.fixedWindow !== undefined || isTcp(c)) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const unsafe = isWindowUnsafe(c);
    box.classList.toggle('unsafe', unsafe);
    const wr = receiverWindowOf(c);
    const params = {
      k: c.seqBits,
      safe: d.safeWindow(c.seqBits, wr),
      m: 2 ** c.seqBits,
      max: 2 ** c.seqBits - 1,
      ...(wr !== undefined && { n: c.window, wr }),
    };
    // con riordino o copie il limite non basta: "sicura" solo se il canale non cambia l'ordine
    const key = unsafe ? 'warn.unsafe' : isWrapRisk(c) ? 'warn.safeIfOrdered' : 'warn.safe';
    // SR con finestra del receiver W_r < N: la regola è N + W_r ≤ 2^k
    box.textContent = this.t(wr === undefined ? key : `${key}.wr`, params);
    // spiegazione del limite al passaggio del mouse
    const tip =
      c.protocol !== 'sr' ? 'warn.tip.gbn' : wr === undefined ? 'warn.tip.sr' : 'warn.tip.wr';
    setTip(box, this.t(tip, params));
  }

  /** Avvisi del canale avanzato: timeout che può scadere presto, numeri che fanno il giro. */
  private refreshAdvancedWarnings(): void {
    const c = this.ui.config;
    const advanced = isAdvancedChannel(c.channel);
    $('advanced-on').hidden = !advanced;
    const early = $('warning-timeout');
    const rtt = maxRoundTrip(c);
    // TCP: il cursore è solo l'RTO iniziale, poi l'RTO si adatta da sé
    early.hidden = !advanced || isTcp(c) || c.timeout >= rtt;
    if (!early.hidden) {
      const lang = this.ui.lang;
      early.textContent = this.t('warn.timeoutEarly', {
        rtt: formatSeconds(rtt, lang, 1),
        timeout: formatSeconds(c.timeout, lang, 1),
      });
      setTip(early, this.t('warn.timeoutEarly.tip'));
    }
    const wrap = $('warning-wrap');
    wrap.hidden = !isWrapRisk(c);
    if (!wrap.hidden) {
      const saw = protocols[c.protocol].fixedWindow !== undefined;
      wrap.textContent = this.t(saw ? 'warn.wrap.saw' : 'warn.wrap', {
        safe: protocols[c.protocol].safeWindow(c.seqBits, receiverWindowOf(c)),
      });
      setTip(wrap, this.t('warn.wrap.tip'));
    }
  }

  private applyPalette(): void {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(cssVariables(palettes[this.ui.palette]))) {
      root.style.setProperty(k, v);
    }
    root.style.colorScheme =
      this.ui.palette === 'notte' || this.ui.palette === 'contrasto' ? 'dark' : 'light';
    this.palettePicker.update(this.ui.palette, (k) => this.t(k));
  }

  /** Le etichette SENDER / RECEIVER seguono le righe di caselle disegnate dallo stage. */
  private placeRowLabels(): void {
    (document.querySelector('.sender-label') as HTMLElement).style.top = `${G.senderY + 6}px`;
    (document.querySelector('.receiver-label') as HTMLElement).style.top = `${G.receiverY + 6}px`;
  }

  private applyLang(): void {
    document.documentElement.lang = this.ui.lang;
    document.title = this.t('app.title');
    this.applyTexts();
    this.setPlaying(this.playing);
    this.palettePicker.update(this.ui.palette, (k) => this.t(k));
    this.renderLesson();
    this.renderPath();
  }

  /**
   * Testi fissi della pagina: dipendono dalla lingua e, per frame o segmento, dal protocollo.
   * `only`: solo gli elementi con queste chiavi.
   */
  private applyTexts(only?: ReadonlySet<MessageKey>): void {
    const keep = (key: string | undefined) => !only || only.has(key as MessageKey);
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((e) => {
      if (!keep(e.dataset.i18n)) return;
      e.textContent = this.t(e.dataset.i18n as MessageKey);
    });
    document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((e) => {
      if (!keep(e.dataset.i18nAria)) return;
      e.setAttribute('aria-label', this.t(e.dataset.i18nAria as MessageKey));
    });
    document.querySelectorAll<HTMLElement>('[data-i18n-tip]').forEach((e) => {
      if (!keep(e.dataset.i18nTip)) return;
      setTip(e, this.t(e.dataset.i18nTip as MessageKey));
    });
    document.querySelectorAll<HTMLOptGroupElement>('[data-i18n-label]').forEach((e) => {
      if (!keep(e.dataset.i18nLabel)) return;
      e.label = this.t(e.dataset.i18nLabel as MessageKey);
    });
  }

  private openLegend(): void {
    $('legend-body').replaceChildren(
      ...buildLegend(
        (k) => this.t(k),
        this.ui.config.protocol,
        (this.ui.config.channel.duplicate ?? 0) > 0,
        {
          unread: isTcp(this.ui.config) && this.ui.config.readRate !== undefined,
          bottleneck:
            isTcp(this.ui.config) && this.ui.config.channel.bottleneckBuffer !== undefined,
          cumulative: receiverWindowOf(this.ui.config) !== undefined,
          sack: isTcp(this.ui.config) && this.ui.config.sack === true,
          conn: isTcp(this.ui.config) && this.ui.config.connection === true,
          dack: isTcp(this.ui.config) && this.ui.config.delayedAck === true,
        },
      ),
    );
    const dialog = $<HTMLDialogElement>('legend');
    if (!dialog.open) dialog.showModal();
  }

  /** Finestra "?" della distanza: modello, tempi, ipotesi e casi reali. */
  openDistanceHelp(): void {
    const lang = this.ui.lang;
    const c = this.sim.config;
    const a = distanceOf(c.channel);
    $('distance-help-body').replaceChildren(
      ...buildDistanceHelp((k, p) => this.t(k, p), {
        lang,
        a: oneDecimal(a, lang),
        ttx: formatSeconds(c.channel.transmissionTime, lang),
        n: c.window,
        u: formatPercent(theoreticalUtilization(c.window, a), lang),
        onTry: (hash) => {
          $<HTMLDialogElement>('distance-help').close();
          this.loadLink(hash);
        },
      }),
    );
    const dialog = $<HTMLDialogElement>('distance-help');
    if (!dialog.open) dialog.showModal();
  }

  /** Finestra "?" del protocollo: una scheda per tecnica, aperta su quella in uso. */
  openProtocolHelp(): void {
    const lang = this.ui.lang;
    const c = this.sim.config;
    const a = distanceOf(c.channel);
    $('protocol-help-body').replaceChildren(
      ...buildProtocolHelp((k, p) => this.t(k, p), {
        current: c.protocol,
        a: oneDecimal(a, lang),
        n: c.window,
        u: formatPercent(theoreticalUtilization(c.window, a), lang),
        // con cwnd o con la lettura lenta la finestra cambia: Ws / (1 + 2a) non vale
        variableWindow: hasCc(c) || (isTcp(c) && c.readRate !== undefined),
        connection: isTcp(c) && (!!c.connection || !!c.delayedAck),
        onExample: (id) => {
          $<HTMLDialogElement>('protocol-help').close();
          this.loadExample(id);
        },
      }),
    );
    const dialog = $<HTMLDialogElement>('protocol-help');
    if (!dialog.open) dialog.showModal();
  }

  private updateUrl(): void {
    history.replaceState(null, '', `#${encodeState(this.ui)}`);
  }

  private exportLog(): void {
    const data = JSON.stringify({ config: this.sim.config, events: this.sim.log }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `arq-${this.sim.config.protocol}-registro.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
