import type { ProtocolId } from '../core';
import { html, list, NS, section, setupTabs, svgEl, svgText, type Tr } from './help-dom';
import type { MessageKey } from './i18n';
import { exampleTitle, TRY_EXAMPLES, type HelpTab } from './examples';
import { GLOSSARY } from './glossary';

/**
 * Diagrammi spazio-tempo dei protocolli con una perdita. Stesse convenzioni del simulatore:
 * a = 2 come nella spiegazione della distanza, ACK di lunghezza zero che porta il numero del
 * frame riscontrato, timer avviato quando l'ultimo bit del frame è uscito.
 */
const TX = 18;
const TP = 36;
/** Timeout: poco più di un ciclo T_tx + 2·T_prop = 90. */
const TO = 108;

interface FrameSpec {
  seq: number;
  /** Uscita del primo bit dal sender. */
  t: number;
  lost?: boolean;
  retx?: boolean;
}
interface AckSpec {
  seq: number;
  /** Partenza dal receiver (= arrivo dell'ultimo bit del frame). */
  t: number;
  dup?: boolean;
  lost?: boolean;
}
interface NoteSpec {
  t: number;
  text: string;
}
interface TimerSpec {
  /** Avvio; scade dopo TO. */
  t: number;
  label: string;
}
/** Gruppo di segmenti inviati nello stesso RTT (slow start). */
interface RoundSpec {
  from: number;
  to: number;
  label: string;
}
interface DiagramSpec {
  frames: FrameSpec[];
  acks: AckSpec[];
  notes: NoteSpec[];
  /** Timer che scade (assente se la perdita si risolve prima, come con la fast retransmit). */
  timer?: TimerSpec;
  /** Eventi del sender scritti a sinistra (TCP: ACK cumulativo, fast retransmit). */
  marks?: NoteSpec[];
  /** Valori di cwnd accanto al sender, nell'istante in cui cambiano. */
  cwnd?: NoteSpec[];
  rounds?: RoundSpec[];
  /** F9: SYN, FIN e ACK della connessione, linee con l'etichetta dal lato di chi li manda. */
  ctl?: { from: 'sender' | 'receiver'; t: number; label: string }[];
  /** F9: stati della connessione, a sinistra (client) e a destra (server). */
  states?: { side: 'sender' | 'receiver'; t: number; text: string }[];
  /** F9: il TIME_WAIT del client, parentesi senza scritta "timeout". */
  wait?: { from: number; to: number };
  /** Fine del disegno, se va oltre l'ultimo ACK. */
  end?: number;
}

/** Arrivo dell'ultimo bit del frame inviato a t. */
const arrival = (t: number) => t + TX + TP;

/**
 * TCP affidabile, N = 4, segmenti da 100 byte. L'ACK 100 si perde: lo copre l'ACK 200. Il
 * segmento 200 si perde: 300, 400 e 500 danno tre ACK 200 duplicati e la fast retransmit.
 */
function tcpSpec(t: Tr): DiagramSpec {
  const mss = 100;
  const sent: FrameSpec[] = [0, 1, 2, 3].map((i) => ({ seq: i * mss, t: i * TX, lost: i === 2 }));
  // l'ACK 200 riscontra 0 e 100: la finestra avanza di due, partono 400 e 500
  const ack200 = arrival(TX);
  const slide = ack200 + TP;
  const s4 = slide;
  const s5 = slide + TX;
  const dups = [arrival(3 * TX), arrival(s4), arrival(s5)];
  // il terzo duplicato arriva al sender: ritrasmissione immediata del 200
  const retxAt = dups[2]! + TP;
  const buffered = (seq: number, i: number) =>
    t('ph.n.tcp.buffer', { seq, ack: 2 * mss, n: i + 1 });
  return {
    frames: [
      ...sent,
      { seq: 4 * mss, t: s4 },
      { seq: 5 * mss, t: s5 },
      { seq: 2 * mss, t: retxAt, retx: true },
    ],
    acks: [
      { seq: mss, t: arrival(0), lost: true },
      { seq: 2 * mss, t: ack200 },
      ...dups.map((d) => ({ seq: 2 * mss, t: d, dup: true })),
      { seq: 6 * mss, t: arrival(retxAt) },
    ],
    notes: [
      { t: arrival(0), text: t('ph.n.tcp.ok', { seq: 0, ack: mss }) },
      { t: ack200, text: t('ph.n.tcp.ok', { seq: mss, ack: 2 * mss }) },
      ...dups.map((d, i) => ({ t: d, text: buffered((i + 3) * mss, i) })),
      {
        t: arrival(retxAt),
        text: t('ph.n.tcp.deliver', { seq: 2 * mss, ack: 6 * mss, from: 2 * mss, to: 5 * mss }),
      },
    ],
    marks: [
      { t: slide, text: t('ph.tcp.ackCovers', { ack: 2 * mss }) },
      { t: retxAt, text: t('ph.fastRetx') },
    ],
  };
}

/**
 * Slow start: cwnd parte da 1 e cresce di 1 a ogni ACK nuovo, quindi in tre RTT partono 1, 2 e
 * 4 segmenti. Il receiver ha posto (rwnd grande), nessuna perdita.
 */
function slowStartSpec(t: Tr): DiagramSpec {
  const mss = 100;
  const frames: FrameSpec[] = [];
  const acks: AckSpec[] = [];
  const notes: NoteSpec[] = [];
  const cwnd: NoteSpec[] = [{ t: 0, text: t('ph.cwnd', { n: 1 }) }];
  const rounds: RoundSpec[] = [];
  let next = 0;
  let w = 1;
  // il canale del sender è libero da `free`; ogni ACK nuovo fa partire due segmenti
  let free = 0;
  const send = (at: number) => {
    const start = Math.max(at, free);
    frames.push({ seq: next * mss, t: start });
    free = start + TX;
    next++;
    return start;
  };
  let round = [send(0)];
  for (let r = 0; r < 3; r++) {
    rounds.push({
      from: round[0]!,
      to: round[round.length - 1]! + TX,
      label: t('ph.cc.round', { n: round.length }),
    });
    const nextRound: number[] = [];
    for (const start of round) {
      const seq = frames.find((f) => f.t === start)!.seq;
      const back = arrival(start);
      acks.push({ seq: seq + mss, t: back });
      notes.push({ t: back, text: t('ph.n.tcp.ok', { seq, ack: seq + mss }) });
      const at = back + TP;
      w++;
      cwnd.push({ t: at, text: t('ph.cwnd', { n: w }) });
      // nell'ultimo RTT disegnato si mostrano solo gli ACK, non i segmenti che farebbero partire
      if (r < 2) nextRound.push(send(at), send(at));
    }
    round = nextRound;
  }
  return { frames, acks, notes, cwnd, rounds };
}

/**
 * F9: apertura in tre segmenti, un segmento di dati, chiusura in quattro e TIME_WAIT. Numeri
 * relativi come nel simulatore; il server chiude appena il client ha chiuso (lettura immediata).
 */
function connSpec(t: Tr): DiagramSpec {
  const syn = 0;
  const synAck = syn + TP;
  const est = synAck + TP;
  const data = est + 6;
  const ack101 = arrival(data);
  const fin = ack101 + TP;
  const ack102 = fin + TP;
  const finServer = ack102 + 24;
  const timeWait = finServer + TP;
  const closed = timeWait + TP;
  const end = timeWait + 96;
  return {
    frames: [{ seq: 1, t: data }],
    acks: [
      { seq: 101, t: ack101 },
      { seq: 102, t: ack102 },
    ],
    notes: [
      { t: ack101, text: t('ph.n.tcp.ok', { seq: 1, ack: 101 }) },
      { t: ack102, text: t('ph.n.tcp.ok', { seq: 'FIN', ack: 102 }) },
    ],
    ctl: [
      { from: 'sender', t: syn, label: 'SYN 0' },
      { from: 'receiver', t: synAck, label: 'SYN 0 ACK 1' },
      { from: 'sender', t: est, label: 'ACK 1' },
      { from: 'sender', t: fin, label: 'FIN 101' },
      { from: 'receiver', t: finServer, label: 'FIN 1 ACK 102' },
      { from: 'sender', t: timeWait, label: 'ACK 2' },
    ],
    states: [
      { side: 'sender', t: syn, text: 'SYN_SENT' },
      { side: 'sender', t: est, text: 'ESTABLISHED' },
      { side: 'sender', t: fin, text: 'FIN_WAIT_1' },
      { side: 'sender', t: ack102 + TP, text: 'FIN_WAIT_2' },
      { side: 'sender', t: timeWait, text: 'TIME_WAIT' },
      { side: 'sender', t: end, text: 'CLOSED' },
      { side: 'receiver', t: syn, text: 'LISTEN' },
      { side: 'receiver', t: synAck, text: 'SYN_RCVD' },
      { side: 'receiver', t: est + TP, text: 'ESTABLISHED' },
      { side: 'receiver', t: ack102, text: 'CLOSE_WAIT' },
      { side: 'receiver', t: finServer, text: 'LAST_ACK' },
      { side: 'receiver', t: closed, text: 'CLOSED' },
    ],
    wait: { from: timeWait, to: end },
    end,
  };
}

function specFor(protocol: HelpTab, t: Tr): DiagramSpec {
  if (protocol === 'tcp') return tcpSpec(t);
  if (protocol === 'tcpconn') return connSpec(t);
  if (protocol === 'tcpcc') return slowStartSpec(t);
  const ok = (seq: number) => t('ph.n.ok', { seq });
  if (protocol === 'saw') {
    // 0 arriva; 1 si perde, il timer (avviato a fine trasmissione) scade e 1 riparte
    const lostAt = arrival(0) + TP;
    const timerStart = lostAt + TX;
    const retxAt = timerStart + TO;
    return {
      frames: [
        { seq: 0, t: 0 },
        { seq: 1, t: lostAt, lost: true },
        { seq: 1, t: retxAt, retx: true },
      ],
      acks: [
        { seq: 0, t: arrival(0) },
        { seq: 1, t: arrival(retxAt) },
      ],
      notes: [
        { t: arrival(0), text: ok(0) },
        { t: arrival(retxAt), text: ok(1) },
      ],
      timer: { t: timerStart, label: t('ph.timer.one') },
    };
  }
  // N = 4: 0, 1, 2, 3 uno dopo l'altro, si perde l'1
  const sent: FrameSpec[] = [0, 1, 2, 3].map((seq) => ({ seq, t: seq * TX, lost: seq === 1 }));
  const ack0 = arrival(0);
  if (protocol === 'gbn') {
    // l'ACK 0 fa avanzare la base a 1 e riavvia l'unico timer
    const timerStart = ack0 + TP;
    const retx = [1, 2, 3].map((seq, i) => ({ seq, t: timerStart + TO + i * TX, retx: true }));
    return {
      frames: [...sent, ...retx],
      acks: [
        { seq: 0, t: ack0 },
        { seq: 0, t: arrival(2 * TX), dup: true },
        { seq: 0, t: arrival(3 * TX), dup: true },
        ...retx.map((f) => ({ seq: f.seq, t: arrival(f.t) })),
      ],
      notes: [
        { t: ack0, text: ok(0) },
        { t: arrival(2 * TX), text: t('ph.n.discard', { seq: 2, ack: 0 }) },
        { t: arrival(3 * TX), text: t('ph.n.discard', { seq: 3, ack: 0 }) },
        ...retx.map((f) => ({ t: arrival(f.t), text: ok(f.seq) })),
      ],
      timer: { t: timerStart, label: t('ph.timer.one') },
    };
  }
  // SR: il timer del frame 1 parte quando il frame 1 è uscito; si ritrasmette solo l'1
  const timerStart = 2 * TX;
  const retxAt = timerStart + TO;
  return {
    frames: [...sent, { seq: 1, t: retxAt, retx: true }],
    acks: [
      { seq: 0, t: ack0 },
      { seq: 2, t: arrival(2 * TX) },
      { seq: 3, t: arrival(3 * TX) },
      { seq: 1, t: arrival(retxAt) },
    ],
    notes: [
      { t: ack0, text: ok(0) },
      { t: arrival(2 * TX), text: t('ph.n.buffer', { seq: 2 }) },
      { t: arrival(3 * TX), text: t('ph.n.buffer', { seq: 3 }) },
      { t: arrival(retxAt), text: t('ph.n.deliver', { seq: 1, from: 1, to: 3 }) },
    ],
    timer: { t: timerStart, label: t('ph.timer.frame', { seq: 1 }) },
  };
}

function diagram(protocol: HelpTab, t: Tr): SVGSVGElement {
  const spec = specFor(protocol, t);
  const xs = 210;
  const xr = 400;
  const top = 46;
  const end = spec.end ?? Math.max(...spec.acks.map((a) => a.t + TP));
  const bottom = top + end + 22;
  const y = (time: number) => top + time;

  const svg = document.createElementNS(NS, 'svg');
  // TCP: le note a destra sono più lunghe (numeri in byte)
  const width = protocol === 'saw' || protocol === 'gbn' || protocol === 'sr' ? 600 : 660;
  svg.setAttribute('viewBox', `0 0 ${width} ${bottom + 12}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t(`ph.${protocol}.figLabel`));

  svgText(svg, xs, 24, t('stage.sender'), 'dh-head', 'middle');
  svgText(svg, xr, 24, t('stage.receiver'), 'dh-head', 'middle');
  for (const x of [xs, xr])
    svgEl('path', { d: `M${x} ${top - 8} V${bottom}`, class: 'dh-axis' }, svg);
  svgEl(
    'path',
    {
      d: `M${xs - 6} ${bottom - 8} L${xs} ${bottom + 2} L${xs + 6} ${bottom - 8}`,
      class: 'dh-axis',
    },
    svg,
  );
  svgText(svg, xs + 10, bottom, t('dh.fig.time'), 'dh-muted', 'start');

  // timer che scade: parentesi a sinistra, dall'avvio al timeout
  const tx = 92;
  if (spec.timer) {
    const t0 = y(spec.timer.t);
    const t1 = t0 + TO;
    const timer = svgEl('g', { class: 'dh-timer' }, svg);
    svgEl('path', { d: `M${tx + 6} ${t0} H${tx} V${t1} H${tx + 6}` }, timer);
    svgText(timer, tx - 8, (t0 + t1) / 2 + 4, spec.timer.label, '', 'end');
    svgText(timer, tx - 8, t1 + 4, t('ph.timeout'), 'dh-strong', 'end');
  }
  // eventi del sender: sopra l'etichetta del frame che parte in quell'istante
  for (const m of spec.marks ?? []) svgText(svg, xs - 8, y(m.t) - 10, m.text, 'dh-strong', 'end');
  // slow start: cwnd accanto al sender e, più a sinistra, i segmenti inviati in ogni RTT
  for (const c of spec.cwnd ?? []) svgText(svg, xs - 78, y(c.t) + 4, c.text, 'dh-strong', 'end');
  for (const r of spec.rounds ?? []) {
    const g = svgEl('g', { class: 'dh-timer' }, svg);
    svgEl('path', { d: `M78 ${y(r.from)} H72 V${y(r.to)} H78` }, g);
    svgText(g, 64, (y(r.from) + y(r.to)) / 2 + 4, r.label, '', 'end');
  }

  for (const f of spec.frames) {
    const y0 = y(f.t);
    // un frame perso sparisce poco oltre metà strada
    const frac = f.lost ? 0.55 : 1;
    const x1 = xs + (xr - xs) * frac;
    const d = TP * frac;
    svgEl(
      'polygon',
      {
        points: `${xs},${y0} ${x1},${y0 + d} ${x1},${y0 + d + TX} ${xs},${y0 + TX}`,
        class: f.retx ? 'dh-data dh-retx' : 'dh-data',
      },
      svg,
    );
    if (f.lost) svgText(svg, x1 + 10, y0 + d + TX / 2 + 5, '✕', 'dh-lost', 'middle');
    svgText(
      svg,
      xs - 8,
      y0 + TX / 2 + 4,
      t(f.retx ? 'ph.f.retx' : 'ph.f.data', { seq: f.seq }),
      'dh-label',
      'end',
    );
  }

  for (const a of spec.acks) {
    const y0 = y(a.t);
    const cls = a.dup ? 'dh-ack dh-dup' : 'dh-ack';
    if (a.lost) {
      // un ACK perso sparisce poco oltre metà strada, come i frame
      const x1 = xr - (xr - xs) * 0.55;
      const y1 = y0 + TP * 0.55;
      svgEl('path', { d: `M${xr} ${y0} L${x1} ${y1}`, class: cls }, svg);
      svgText(svg, x1 - 10, y1 + 5, '✕', 'dh-lost', 'middle');
      continue;
    }
    const y1 = y0 + TP;
    svgEl('path', { d: `M${xr} ${y0} L${xs} ${y1}`, class: cls }, svg);
    // punta della freccia lungo la direzione della linea
    const len = Math.hypot(xr - xs, TP);
    const ux = (xs - xr) / len;
    const uy = TP / len;
    const back = (k: number, side: number) =>
      `${xs - ux * k + uy * side * 5},${y1 - uy * k - ux * side * 5}`;
    svgEl('path', { d: `M${back(11, 1)} L${xs},${y1} L${back(11, -1)}`, class: 'dh-ack' }, svg);
  }

  for (const n of spec.notes) svgText(svg, xr + 10, y(n.t) + 4, n.text, 'dh-note', 'start');

  // F9: segmenti della connessione (solo intestazione: linee con la freccia), stati e TIME_WAIT
  for (const c of spec.ctl ?? []) {
    const client = c.from === 'sender';
    const [x0, x1] = client ? [xs, xr] : [xr, xs];
    const y0 = y(c.t);
    const y1 = y0 + TP;
    const cls = client ? 'dh-ctl' : 'dh-ack';
    svgEl('path', { d: `M${x0} ${y0} L${x1} ${y1}`, class: cls }, svg);
    const len = Math.hypot(x1 - x0, TP);
    const ux = (x1 - x0) / len;
    const uy = TP / len;
    const back = (k: number, side: number) =>
      `${x1 - ux * k + uy * side * 5},${y1 - uy * k - ux * side * 5}`;
    svgEl('path', { d: `M${back(11, 1)} L${x1},${y1} L${back(11, -1)}`, class: cls }, svg);
    if (client) svgText(svg, xs - 8, y0 + 4, c.label, 'dh-label', 'end');
    else svgText(svg, xr + 10, y0 + 4, c.label, 'dh-label', 'start');
  }
  for (const st of spec.states ?? []) {
    const left = st.side === 'sender';
    svgText(svg, left ? 12 : width - 12, y(st.t) + 4, st.text, 'dh-state', left ? 'start' : 'end');
  }
  if (spec.wait) {
    const g = svgEl('g', { class: 'dh-timer' }, svg);
    const x = 112;
    svgEl('path', { d: `M${x + 6} ${y(spec.wait.from)} H${x} V${y(spec.wait.to)} H${x + 6}` }, g);
    svgText(g, x + 10, (y(spec.wait.from) + y(spec.wait.to)) / 2 + 4, '2·MSL', '', 'start');
  }
  return svg;
}

export interface ProtocolHelpInput {
  /** Protocollo in uso: la sua scheda è aperta e mostra i valori correnti. */
  current: ProtocolId;
  a: string;
  n: number;
  u: string;
  /**
   * TCP con Tahoe, Reno o lettura lenta: la finestra cambia, U = Ws / (1 + 2a) non si mostra e la
   * guida si apre sulla scheda "TCP: flusso e congestione".
   */
  variableWindow?: boolean;
  /** F9: TCP con la connessione o l'ACK ritardato: la guida si apre sulla scheda "Connessione". */
  connection?: boolean;
  /** Apre l'esempio di un "Prova tu". */
  onExample: (id: string) => void;
}

const ORDER: HelpTab[] = ['saw', 'gbn', 'sr', 'tcp', 'tcpcc', 'tcpconn'];

/** Scheda aperta all'inizio: quella del protocollo in uso. */
export function initialTab(
  input: Pick<ProtocolHelpInput, 'current' | 'variableWindow' | 'connection'>,
): HelpTab {
  if (input.current !== 'tcp') return input.current;
  return input.connection ? 'tcpconn' : input.variableWindow ? 'tcpcc' : 'tcp';
}

const tabLabel = (p: HelpTab): MessageKey =>
  p === 'tcp' || p === 'tcpcc' || p === 'tcpconn' ? `ph.tab.${p}` : `protocol.${p}`;

/** "Prova tu": ogni voce ha il pulsante che apre l'esempio corrispondente. */
function tryList(
  ids: readonly string[],
  text: (i: number) => MessageKey,
  t: Tr,
  onExample: (id: string) => void,
): HTMLElement {
  const ul = document.createElement('ul');
  ul.className = 'try-list';
  ids.forEach((id, i) => {
    const li = html('li', t(text(i)));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-small try-open';
    btn.textContent = t('ph.try.open');
    btn.setAttribute('aria-label', `${t('ph.try.open')}: ${t(exampleTitle(id))}`);
    btn.addEventListener('click', () => onExample(id));
    li.append(' ', btn);
    ul.append(li);
  });
  return ul;
}

function figureOf(p: HelpTab, t: Tr): HTMLElement {
  const figure = document.createElement('figure');
  figure.className = 'dh-figure';
  figure.append(diagram(p, t), html('figcaption', t(`ph.${p}.fig`)));
  return figure;
}

function panel(p: HelpTab, t: Tr, input: ProtocolHelpInput): HTMLElement[] {
  const k = (s: string) => `ph.${p}.${s}` as MessageKey;
  const tryIt = section(
    t,
    'ph.try.title',
    tryList(TRY_EXAMPLES[p], (i) => k(`try${i + 1}`), t, input.onExample),
  );
  // TCP, terza scheda (F9): apertura, chiusura, stati, numeri relativi, ACK ritardato
  if (p === 'tcpconn')
    return [
      section(t, null, html('p', t(k('idea'))), figureOf(p, t)),
      section(t, 'ph.open.title', html('p', t(k('open'))), html('p', t(k('seq')))),
      section(t, 'ph.close.title', html('p', t(k('close'))), html('p', t(k('timeWait')))),
      section(t, 'ph.dack.title', html('p', t(k('dack')))),
      tryIt,
    ];
  // TCP, seconda scheda: controllo di flusso e di congestione, senza le sezioni dei protocolli
  if (p === 'tcpcc')
    return [
      section(t, null, html('p', t(k('idea'))), figureOf(p, t)),
      section(t, 'ph.flow.title', html('p', t(k('flow')))),
      section(t, 'ph.cwnd.title', html('p', t(k('cwnd'))), html('p', t(k('tahoeReno')))),
      section(t, 'ph.multi.title', html('p', t(k('multi'))), html('p', t(k('sack')))),
      section(t, 'ph.eff.title', html('p', t(k('eff')))),
      tryIt,
    ];
  const seq = [html('p', t(k('seq')))];
  // solo TCP: la dimensione del segmento e il legame con MTU e frammentazione IP
  if (p === 'tcp') seq.push(html('p', t('ph.tcp.mss')));
  const eff = [html('p', t(k('eff'))), html('p', t(k('loss')))];
  if (p === input.current && !input.variableWindow)
    eff.push(html('p', t('ph.now', { a: input.a, n: input.n, u: input.u })));
  return [
    section(t, null, html('p', t(k('idea'))), figureOf(p, t)),
    section(t, 'ph.how.title', list(t, [k('s'), k('r'), k('ack')])),
    section(t, 'ph.seq.title', ...seq),
    section(t, 'ph.eff.title', ...eff),
    section(t, 'ph.pro.title', list(t, [k('pro'), k('con')])),
    tryIt,
  ];
}

/** Scheda del glossario (F10): un elenco di definizioni per gruppo. */
function glossaryPanel(t: Tr): HTMLElement[] {
  const groups = GLOSSARY.map(({ group, terms }) => {
    const dl = document.createElement('dl');
    dl.className = 'glossary';
    for (const id of terms)
      dl.append(
        html('dt', t(`gl.${id}` as MessageKey)),
        html('dd', t(`gl.${id}.def` as MessageKey)),
      );
    return section(t, `gl.group.${group}` as MessageKey, dl);
  });
  return [section(t, null, html('p', t('gl.intro'))), ...groups];
}

/**
 * Contenuto della finestra "?" accanto al protocollo: una scheda per tecnica, tre per TCP, e il
 * glossario (schema ARIA "tabs": frecce, Home e Fine spostano la scheda attiva).
 */
export function buildProtocolHelp(t: Tr, input: ProtocolHelpInput): HTMLElement[] {
  const tablist = document.createElement('div');
  tablist.className = 'tabs';
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', t('ph.tabs'));

  const tabs: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];
  const add = (id: string, label: string, content: HTMLElement[]) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `ph-tab-${id}`;
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', `ph-panel-${id}`);
    tab.textContent = label;
    tabs.push(tab);

    const pane = document.createElement('div');
    pane.id = `ph-panel-${id}`;
    pane.className = 'tab-panel';
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-labelledby', tab.id);
    pane.tabIndex = 0;
    pane.append(...content);
    panels.push(pane);
  };
  for (const p of ORDER) add(p, t(tabLabel(p)), panel(p, t, input));
  add('glossary', t('ph.tab.glossary'), glossaryPanel(t));

  tablist.append(...tabs);
  setupTabs(tabs, panels, ORDER.indexOf(initialTab(input)));
  return [tablist, ...panels];
}
