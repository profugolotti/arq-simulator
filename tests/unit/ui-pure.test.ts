import { initialTab } from '../../src/ui/protocol-help';
import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from '../../src/ui/i18n';
import { formatEvent, formatPercent } from '../../src/ui/format';
import { decodeState, defaultUiState, encodeState } from '../../src/ui/url-state';
import { ellipsize } from '../../src/ui/diagram';
import {
  connByte,
  connColumns,
  connReceiverSlot,
  connSenderSlot,
  connSlotText,
} from '../../src/ui/connection';
import { MSS } from '../../src/core/protocols/tcp';
import { dropWhen, events, isClientFin, isSyn, makeSim } from '../helpers';
import {
  ACK,
  AckSweep,
  ackPill,
  CHANNEL,
  controlLabel,
  FRAME_GAP,
  flightBox,
  frameLength,
  G,
  initialAnchor,
  isControl,
  PX_PER_MS,
  reanchor,
  receiverSlotState,
  sackBlocks,
  sackLabel,
  senderSlotState,
  SMALL_CHAR_W,
  SWEEP_MAX,
  SWEEP_STEP,
  TCP_LABEL_DIGITS,
  TCP_MAX_DISTANCE,
  VACK,
  verticalSpace,
} from '../../src/ui/geometry';
import {
  autoTimeout,
  clampDistance,
  DISTANCE,
  distanceOf,
  formatBitrate,
  formatDuration,
  formatLength,
  linkFigures,
  PROPAGATION_DELAY,
  REAL_CASES,
  transmissionTimeFor,
} from '../../src/ui/distance';
import type { Flight } from '../../src/channel/channel';

describe('i18n', () => {
  it('italiano e inglese hanno le stesse chiavi', () => {
    expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.it).sort());
  });
  it('gli stessi segnaposto in ogni lingua', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(dictionaries.it) as (keyof typeof dictionaries.it)[]) {
      expect(ph(dictionaries.en[k]), k).toEqual(ph(dictionaries.it[k]));
    }
  });
  it('sostituisce i parametri', () => {
    expect(translate('it', 'trace.sender.send', { abs: 4, seq: 0 })).toBe('invia DATA #4 (seq 0)');
    expect(translate('en', 'stats.sent')).toBe('Sent');
  });
});

describe('stato nell’URL', () => {
  it('codifica e decodifica senza perdite', () => {
    const s = {
      ...defaultUiState,
      palette: 'notte' as const,
      lang: 'en' as const,
      config: { ...defaultUiState.config, protocol: 'sr' as const, seqBits: 4, window: 6 },
    };
    expect(decodeState('#' + encodeState(s))).toEqual(s);
  });
  it('ignora valori non validi e limita gli intervalli', () => {
    const s = decodeState('#p=xyz&k=99&ld=abc&pal=nope&lang=fr');
    expect(s.config.protocol).toBe(defaultUiState.config.protocol);
    expect(s.config.seqBits).toBe(8);
    expect(s.config.channel.lossData).toBe(defaultUiState.config.channel.lossData);
    expect(s.palette).toBe('rame');
    expect(s.lang).toBe('it');
  });
  it('ignora `lez=1` dei link creati con la modalità lezione', () => {
    expect(decodeState('#p=sr&lez=1')).toEqual(decodeState('#p=sr'));
    expect(encodeState(decodeState('#lez=1'))).not.toContain('lez');
  });
  it('azioni dello scenario, vista ed esempio nel link (solo se servono)', () => {
    const s = decodeState('#p=gbn&x=xd2.1.500_fa4.1.250&vista=d&es=gbn-perdita');
    expect(s.actions).toHaveLength(2);
    expect(s.view).toBe('diagram');
    expect(s.example).toBe('gbn-perdita');
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    const plain = encodeState(defaultUiState);
    expect(plain).not.toMatch(/(^|&)(x|vista|es)=/);
    expect(decodeState('#es=<script>').example).toBeUndefined();
  });
  it('TCP F5b nel link: controllo di congestione, lettura e collo di bottiglia solo se usati', () => {
    const s = decodeState('#p=tcp&cc=r&rd=0.5&q=3');
    expect(s.config).toMatchObject({ congestion: 'reno', readRate: 0.5 });
    expect(s.config.channel.bottleneckBuffer).toBe(3);
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    // i link di F5a: Nessuno, lettura "subito", coda illimitata
    const f5a = decodeState('#p=tcp&n=8');
    expect(f5a.config.congestion).toBeUndefined();
    expect(f5a.config.readRate).toBeUndefined();
    expect(f5a.config.channel.bottleneckBuffer).toBeUndefined();
    expect(encodeState(f5a)).not.toMatch(/(^|&)(cc|rd|q)=/);
    // F7: NewReno è cc=n, Tahoe e Reno restano t e r
    for (const [k, cc] of [
      ['t', 'tahoe'],
      ['r', 'reno'],
      ['n', 'newreno'],
    ] as const) {
      const c = decodeState(`#p=tcp&cc=${k}`);
      expect(c.config.congestion).toBe(cc);
      expect(encodeState(c)).toMatch(new RegExp(`(^|&)cc=${k}(&|$)`));
    }
    expect(decodeState('#cc=x&rd=999&q=-4').config).toMatchObject({ readRate: 10 });
    expect(decodeState('#q=-4').config.channel.bottleneckBuffer).toBe(0);
    // un link senza i parametri non eredita quelli della base
    expect(decodeState('#p=tcp', s).config.congestion).toBeUndefined();
  });
  it('TCP F8 nel link: sack=1 solo se attivo, indipendente dal controllo di congestione', () => {
    const s = decodeState('#p=tcp&cc=n&sack=1');
    expect(s.config).toMatchObject({ congestion: 'newreno', sack: true });
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    expect(decodeState('#p=tcp&sack=1').config).toMatchObject({ sack: true });
    expect(decodeState('#p=tcp&sack=1').config.congestion).toBeUndefined();
    // i link di prima non hanno la chiave; valori diversi da 1 non valgono
    expect(decodeState('#p=tcp&cc=n').config.sack).toBeUndefined();
    expect(encodeState(decodeState('#p=tcp&cc=n'))).not.toMatch(/(^|&)sack=/);
    expect(decodeState('#p=tcp&sack=yes').config.sack).toBeUndefined();
    // un link senza la chiave non eredita quella della base
    expect(decodeState('#p=tcp', s).config.sack).toBeUndefined();
  });
  it('TCP F9 nel link: conn=1 con i segmenti da inviare, solo se attiva', () => {
    const s = decodeState('#p=tcp&conn=1&seg=5');
    expect(s.config).toMatchObject({ connection: true, totalMessages: 5 });
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    // senza seg= valgono 12 segmenti; fuori dai limiti si riporta fra 1 e 64
    expect(decodeState('#p=tcp&conn=1').config.totalMessages).toBe(12);
    expect(decodeState('#p=tcp&conn=1&seg=500').config.totalMessages).toBe(64);
    expect(decodeState('#p=tcp&conn=1&seg=0').config.totalMessages).toBe(1);
    // senza la casella nessuna chiave nuova: i link di prima restano uguali
    const old = decodeState('#p=tcp&cc=n&seg=5');
    expect(old.config.connection).toBeUndefined();
    expect(old.config.totalMessages).toBeUndefined();
    expect(encodeState(old)).not.toMatch(/(^|&)(conn|seg)=/);
    expect(decodeState('#p=tcp', s).config.connection).toBeUndefined();
    expect(decodeState('#p=tcp', s).config.totalMessages).toBeUndefined();
  });
  it('SR F6 nel link: finestra del receiver solo se minore di N', () => {
    const s = decodeState('#p=sr&k=3&n=7&wr=1');
    expect(s.config.receiverWindow).toBe(1);
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    // i link di prima: W_r = N, nessuna chiave
    const old = decodeState('#p=sr&k=3&n=4');
    expect(old.config.receiverWindow).toBeUndefined();
    expect(encodeState(old)).not.toMatch(/(^|&)wr=/);
    // W_r ≥ N vale N; con un altro protocollo non compare
    expect(encodeState(decodeState('#p=sr&n=4&wr=4'))).not.toMatch(/(^|&)wr=/);
    expect(encodeState(decodeState('#p=gbn&n=4&wr=2'))).not.toMatch(/(^|&)wr=/);
    expect(decodeState('#wr=-3').config.receiverWindow).toBe(1);
    // un link senza la chiave non eredita quella della base
    expect(decodeState('#p=sr', s).config.receiverWindow).toBeUndefined();
  });
  it('canale avanzato nel link: solo valori diversi da zero, entro i limiti', () => {
    const s = decodeState('#p=gbn&j=0.3&r=0.2&d=0.1');
    expect(s.config.channel).toMatchObject({ jitter: 0.3, reorder: 0.2, duplicate: 0.1 });
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    const plain = encodeState(defaultUiState);
    expect(plain).not.toMatch(/(^|&)(j|r|d)=/);
    // i link creati prima del canale avanzato lo lasciano spento
    expect(decodeState('#p=gbn&ld=0.1').config.channel).toMatchObject({
      jitter: 0,
      reorder: 0,
      duplicate: 0,
    });
    expect(decodeState('#j=9&r=-1&d=abc').config.channel).toMatchObject({
      jitter: 0.5,
      reorder: 0,
      duplicate: 0,
    });
  });
  it('velocità fino a ×16', () => {
    expect(decodeState('#v=16').speed).toBe(16);
    expect(decodeState('#v=64').speed).toBe(16);
  });
});

describe('geometria', () => {
  const sv = { base: 3, nextSeq: 6, window: 4, acked: new Set([4]) };
  it('stati delle caselle del sender', () => {
    expect([2, 3, 4, 5, 6, 7].map((a) => senderSlotState(a, sv))).toEqual([
      'acked',
      'sent',
      'confirmed',
      'sent',
      'usable',
      'blocked',
    ]);
  });
  it('stati delle caselle del receiver', () => {
    const rv = { base: 3, window: 2, buffered: new Set([4]) };
    expect([1, 2, 3, 4, 5].map((a) => receiverSlotState(a, rv, new Set([1])))).toEqual([
      'error',
      'delivered',
      'expected',
      'buffered',
      'outside',
    ]);
  });
  it('TCP con lettura lenta: ricevuti non letti, e il buffer parte dal primo non letto', () => {
    // letti 0…1, ricevuti in ordine 2…3, buffer di 4 segmenti: 2…5, il 5 fuori ordine
    const rv = { base: 4, window: 4, buffered: new Set([5]), read: 2 };
    expect([1, 2, 3, 4, 5, 6].map((a) => receiverSlotState(a, rv, new Set()))).toEqual([
      'delivered',
      'unread',
      'unread',
      'expected',
      'buffered',
      'outside',
    ]);
  });

  const flight = (over: Partial<Flight> = {}): Flight => ({
    id: 1,
    frame: { kind: 'data', seq: 0 },
    from: 'sender',
    column: 0,
    attempt: 1,
    txStart: 0,
    txEnd: 0,
    arriveAt: 1000,
    status: 'flying',
    ...over,
  });

  const SPAN = CHANNEL.bottom - CHANNEL.top;
  /** Frame dati che parte in 0, esce in `tx` e arriva dopo la propagazione. */
  const data = (tx: number) => flight({ txStart: 0, txEnd: tx, arriveAt: tx + PROPAGATION_DELAY });

  it('a frame in fila stanno fra sender e receiver', () => {
    for (const a of [1, 5.5, 12]) {
      const f = data(transmissionTimeFor(a));
      expect(SPAN / (frameLength(f) + FRAME_GAP)).toBeCloseTo(a, 6);
    }
  });

  it('durante L/R il frame esce dalla casella e si allunga, poi viaggia intero', () => {
    const tx = transmissionTimeFor(5.5);
    const f = data(tx);
    const len = frameLength(f);
    const an = initialAnchor(f);
    expect(flightBox(f, an, 0)).toEqual({ y: CHANNEL.top, h: 0 });
    expect(flightBox(f, an, tx / 2).h).toBeCloseTo(len / 2);
    expect(flightBox(f, an, tx)).toEqual({ y: CHANNEL.top, h: len });
    // dopo L/R la coda avanza alla velocità di propagazione
    const later = flightBox(f, an, tx + 500);
    expect(later.y).toBeCloseTo(CHANNEL.top + 500 * PX_PER_MS);
    expect(later.h).toBeCloseTo(len);
  });

  it('all’arrivo la testa entra nel receiver e il frame si accorcia', () => {
    const tx = transmissionTimeFor(1);
    const f = data(tx);
    const an = initialAnchor(f);
    // a = 1: quando la coda lascia il sender la testa è (quasi) al receiver
    expect(flightBox(f, an, tx).h).toBeCloseTo(SPAN - FRAME_GAP);
    const mid = flightBox(f, an, tx + PROPAGATION_DELAY / 2);
    expect(mid.y + mid.h).toBe(CHANNEL.bottom);
    expect(mid.h).toBeCloseTo(SPAN / 2);
    expect(flightBox(f, an, f.arriveAt).h).toBe(0);
  });

  it('l’ACK ha misura fissa e risale dal receiver al sender', () => {
    const ack = flight({
      frame: { kind: 'ack', seq: 0 },
      from: 'receiver',
      txStart: 0,
      txEnd: 0,
      arriveAt: PROPAGATION_DELAY,
    });
    const an = initialAnchor(ack);
    expect(flightBox(ack, an, 0)).toEqual({ y: CHANNEL.bottom - ACK.h, h: ACK.h });
    expect(flightBox(ack, an, PROPAGATION_DELAY)).toEqual({ y: CHANNEL.top, h: ACK.h });
  });

  it('dopo un retime il frame riparte dalla posizione corrente (nessun salto)', () => {
    const f = data(200);
    const an = initialAnchor(f);
    const before = flightBox(f, an, 800);
    const an2 = reanchor(f, an, 800);
    const faster = { ...f, arriveAt: 1000 };
    expect(flightBox(faster, an2, 800)).toEqual(before);
    expect(flightBox(faster, an2, 1000).h).toBe(0);
  });

  it('un retime durante L/R non anticipa la partenza della coda', () => {
    const f = data(200);
    const an = initialAnchor(f);
    expect(reanchor(f, an, 100)).toBe(an);
  });
});

describe('distanza in frame', () => {
  it('arrotonda al passo e resta fra 1 e 12', () => {
    expect(clampDistance(5.6)).toBe(5.5);
    expect(clampDistance(0.2)).toBe(DISTANCE.min);
    expect(clampDistance(40)).toBe(DISTANCE.max);
    expect(clampDistance(NaN)).toBe(DISTANCE.initial);
  });

  it('a = T_prop / T_tx', () => {
    const c = {
      propagationDelay: 1500,
      transmissionTime: transmissionTimeFor(3),
      lossData: 0,
      lossAck: 0,
    };
    expect(distanceOf(c)).toBe(3);
  });

  it('timeout automatico: andata e ritorno più il 15 %, al mezzo secondo', () => {
    expect(autoTimeout(5.5)).toBe(4000);
    expect(autoTimeout(1)).toBe(5500);
    expect(autoTimeout(12)).toBe(4000);
    for (const a of [1, 2, 5.5, 12]) {
      expect(autoTimeout(a)).toBeGreaterThan(transmissionTimeFor(a) + 2 * PROPAGATION_DELAY);
    }
  });

  it('la distanza viaggia nel link', () => {
    const s = decodeState('#a=2');
    expect(distanceOf(s.config.channel)).toBe(2);
    expect(decodeState('#' + encodeState(s))).toEqual(s);
    expect(distanceOf(decodeState('#a=99').config.channel)).toBe(DISTANCE.max);
    // senza timeout nel link si usa quello automatico; se c'è, si rispetta
    expect(decodeState('#a=1').config.timeout).toBe(5500);
    expect(decodeState('#a=1&to=4000').config.timeout).toBe(4000);
  });

  it('casi reali: a = d·R / (v·L)', () => {
    const fig = Object.fromEntries(REAL_CASES.map((c) => [c.id, linkFigures(c)]));
    expect(fig.lan!.a).toBeCloseTo(0.0417, 3);
    expect(fig.lan!.fullWindow).toBe(2);
    expect(fig.city!.a).toBeCloseTo(4.17, 2);
    expect(fig.backbone!.a).toBeCloseTo(4167, 0);
    expect(fig.satellite!.tprop).toBeCloseTo(0.24, 6);
    expect(fig.satellite!.a).toBeCloseTo(200, 6);
    expect(fig.satellite!.uSaw).toBeCloseTo(1 / 401, 6);
  });

  it('unità di misura', () => {
    expect(formatDuration(0.5e-6, 'it')).toBe('0,5 µs');
    expect(formatDuration(0.0012, 'en')).toBe('1.2 ms');
    expect(formatDuration(0.24, 'it')).toBe('240 ms');
    expect(formatLength(72_000e3, 'it')).toBe('72.000 km');
    expect(formatLength(100, 'en')).toBe('100 m');
    expect(formatBitrate(10e9, 'it')).toBe('10 Gb/s');
    expect(formatBitrate(10e6, 'en')).toBe('10 Mb/s');
  });
});

describe('formatPercent', () => {
  it('un decimale sotto il 10 %, separatore della lingua', () => {
    expect(formatPercent(0.0823, 'it')).toBe('8,2 %');
    expect(formatPercent(0.0823, 'en')).toBe('8.2 %');
    expect(formatPercent(0.576, 'it')).toBe('58 %');
    expect(formatPercent(0, 'it')).toBe('0 %');
    expect(formatPercent(1, 'en')).toBe('100 %');
    expect(formatPercent(1 / 401, 'it')).toBe('0,25 %');
    expect(formatPercent(0.00012, 'en')).toBe('0.012 %');
  });

  it('valore non definito', () => {
    expect(formatPercent(NaN, 'it')).toBe('—');
  });
});

describe('distanza massima per TCP', () => {
  // lunghezza in pixel di un segmento in volo alla distanza a (come frameLength)
  const segment = (a: number) => (PROPAGATION_DELAY / a) * PX_PER_MS - FRAME_GAP;

  it('a TCP_MAX_DISTANCE il numero di 5 cifre sta nel segmento, un passo oltre no', () => {
    expect(TCP_MAX_DISTANCE).toBe(6);
    expect(segment(TCP_MAX_DISTANCE)).toBeGreaterThanOrEqual(verticalSpace(TCP_LABEL_DIGITS));
    expect(segment(TCP_MAX_DISTANCE + DISTANCE.step)).toBeLessThan(verticalSpace(TCP_LABEL_DIGITS));
  });
});

describe('pastiglia dell’ACK in verticale (TCP)', () => {
  it('stretta come un segmento, alta quanto il testo', () => {
    const a = ackPill('400', false, undefined, true);
    const d = ackPill('400', true, 2, true);
    expect(a.w).toBe(VACK.w);
    expect(a.w).toBeLessThanOrEqual(G.frameW);
    // "400 dup 2" è più lungo di "400"
    expect(d.h).toBeGreaterThan(a.h);
    expect(a.h).toBe(Math.round(3 * SMALL_CHAR_W + 2 * VACK.pad));
  });

  it('F8: con SACK il primo blocco e quanti altri, "S1700–2200 +1"; la pastiglia si allunga', () => {
    const sack = [
      [1700, 2200],
      [1400, 1600],
    ] as const;
    expect(sackLabel(sack)).toBe('S1700–2200 +1');
    expect(sackLabel([[1400, 1600]])).toBe('S1400–1600');
    expect(sackLabel(undefined)).toBe('');
    expect(sackBlocks(sack)).toBe('1700–2200, 1400–1600');
    const d = ackPill('1300', true, 4, true);
    const s = ackPill('1300', true, 4, true, sackLabel(sack));
    expect(s.sackText).toBe('S1700–2200 +1');
    expect(s.w).toBe(VACK.w);
    expect(s.h).toBeGreaterThan(d.h);
    // sta nel canale, con margine
    expect(s.h).toBeLessThan(0.6 * (CHANNEL.bottom - CHANNEL.top));
  });

  it('F8: il registro elenca tutti i blocchi dell’ACK', () => {
    const e = {
      type: 'trace' as const,
      t: 17_500,
      side: 'receiver' as const,
      code: 'receiver.sendAck' as const,
      params: {
        ack: 1300,
        rwnd: 16,
        sack: [
          [1700, 1800],
          [1400, 1600],
        ] as const,
      },
    };
    expect(formatEvent(e, 'it', 100)?.text).toBe(
      'invia ACK 1300 (prossimo byte atteso) con finestra 1600 byte e SACK 1700–1800, 1400–1600 (byte già ricevuti oltre il buco)',
    );
    expect(formatEvent({ ...e, params: { ack: 1300, rwnd: 16 } }, 'en', 100)?.text).toBe(
      'sends ACK 1300 (next expected byte) with window 1600 bytes',
    );
  });
});

describe('diagramma: etichette troppo lunghe', () => {
  it('si tagliano con i puntini di sospensione', () => {
    expect(ellipsize('ACK 6000', 100)).toBe('ACK 6000');
    const cut = ellipsize('ACK 6000 · ACK 6100 · ACK 6200', 100);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(Math.floor(100 / 6.4));
  });
});

describe("colorazione in successione dell'ACK cumulativo", () => {
  const none = new Set<number>();
  const pendingAt = (w: AckSweep, t: number, from: number, to: number) => {
    const out: number[] = [];
    for (let a = from; a < to; a++) if (w.pending(a, t)) out.push(a);
    return out;
  };
  it("le caselle si colorano una dopo l'altra, poi si muove la finestra", () => {
    const w = new AckSweep();
    w.update(2, none, 0); // primo disegno: nessuna animazione
    expect(w.windowBase(0)).toBe(2);
    w.update(5, none, 1000);
    expect(pendingAt(w, 1000, 0, 8)).toEqual([3, 4]);
    expect(pendingAt(w, 1000 + SWEEP_STEP, 0, 8)).toEqual([4]);
    expect(pendingAt(w, 1000 + 2 * SWEEP_STEP, 0, 8)).toEqual([]);
    expect(w.windowBase(1000 + 3 * SWEEP_STEP - 1)).toBe(2);
    expect(w.windowBase(1000 + 3 * SWEEP_STEP)).toBe(5);
  });
  it('molte caselle: il ritmo accelera e non si supera la durata massima', () => {
    const w = new AckSweep();
    w.update(0, none, 0);
    w.update(20, none, 0);
    expect(w.windowBase(SWEEP_MAX - 1)).toBe(0);
    expect(w.windowBase(SWEEP_MAX)).toBe(20);
    expect(pendingAt(w, SWEEP_MAX - 1, 0, 20)).toEqual([]);
  });
  it("un nuovo ACK durante l'animazione completa subito quella in corso", () => {
    const w = new AckSweep();
    w.update(0, none, 0);
    w.update(4, none, 0);
    w.update(6, none, 10);
    expect(pendingAt(w, 10, 0, 8)).toEqual([5]);
    expect(w.windowBase(10)).toBe(4);
  });
  it('Selective Repeat: le caselle già confermate non hanno passo', () => {
    const w = new AckSweep();
    w.update(0, none, 0);
    w.update(4, new Set([1, 2, 3]), 0);
    expect(pendingAt(w, 0, 0, 4)).toEqual([]);
    expect(w.windowBase(SWEEP_STEP - 1)).toBe(0);
    expect(w.windowBase(SWEEP_STEP)).toBe(4);
    const v = new AckSweep();
    v.update(0, none, 0);
    v.update(3, new Set([0, 1, 2]), 0);
    expect(v.windowBase(0)).toBe(3);
  });
  it('riduci animazioni, base che torna indietro (reset): tutto subito', () => {
    const w = new AckSweep();
    w.update(0, none, 0);
    w.update(5, none, 0, true);
    expect(w.windowBase(0)).toBe(5);
    expect(pendingAt(w, 0, 0, 8)).toEqual([]);
    w.update(2, none, 0);
    expect(w.windowBase(0)).toBe(2);
  });
});

describe('connessione TCP (F9) nella vista e nel registro', () => {
  const connSim = (setup: (s: ReturnType<typeof makeSim>) => void = () => {}) => {
    const sim = makeSim({ protocol: 'tcp', window: 4, connection: true, totalMessages: 3 });
    setup(sim);
    sim.offer(3);
    return sim;
  };

  it('caselle: SYN nella colonna −1, dati da 1, FIN dopo l’ultimo segmento', () => {
    expect(connColumns(3)).toEqual({ first: -1, last: 3 });
    expect([-1, 0, 1, 2, 3].map((a) => connSlotText(a, 3))).toEqual([
      'SYN',
      '1',
      '101',
      '201',
      'FIN',
    ]);
    expect(connByte(-1)).toBe(0);
    expect(connByte(3)).toBe(301);
  });

  it('stati delle caselle di SYN e FIN dai numeri relativi del protocollo', () => {
    const sim = connSim();
    const slots = () => {
      const s = sim.snapshot();
      return [
        connSenderSlot(-1, s.sender, 3),
        connSenderSlot(3, s.sender, 3),
        connReceiverSlot(-1, s.receiver, 3, new Set()),
        connReceiverSlot(3, s.receiver, 3, new Set()),
      ];
    };
    expect(slots()).toEqual(['sent', 'usable', 'expected', 'expected']);
    sim.advanceTo(1500); // SYN ricevuto
    expect(slots()).toEqual(['sent', 'usable', 'delivered', 'expected']);
    sim.advanceTo(2500); // SYN riscontrato, FIN in volo
    expect(slots()).toEqual(['acked', 'sent', 'delivered', 'expected']);
    sim.advanceTo(3500); // FIN ricevuto
    expect(slots().slice(2)).toEqual(['delivered', 'delivered']);
    sim.advanceTo(4500); // FIN riscontrato
    expect(slots()).toEqual(['acked', 'acked', 'delivered', 'delivered']);
  });

  it('pastiglie: il client scrive il suo numero, il server anche il riscontro', () => {
    const sim = connSim();
    sim.runUntilIdle();
    const labels = events(sim, 'frame-sent')
      .filter((e) => isControl(e.flight.frame))
      .map((e) => controlLabel(e.flight.frame, e.flight.from));
    expect(labels).toEqual(['SYN 0', 'SYN 0 ACK 1', 'FIN 301', 'FIN 1 ACK 302']);
    expect(controlLabel({ kind: 'ack', seq: 2, rst: true }, 'sender')).toBe('RST');
    expect(controlLabel({ kind: 'data', seq: 1 }, 'sender')).toBeUndefined();
  });

  it('registro: SYN e FIN per nome, snd_una dal byte 1, SYN-ACK con il suo testo', () => {
    const sim = connSim((s) => {
      s.addFault(dropWhen(isSyn));
      s.addFault(dropWhen(isClientFin));
    });
    sim.runUntilIdle();
    const conn = { segments: 3 };
    const lines = sim.log
      .map((e) => formatEvent(e, 'it', MSS, conn)?.text)
      .filter((t): t is string => !!t);
    expect(lines).toContain('TIMEOUT sul SYN');
    expect(lines).toContain('TIMEOUT sul FIN');
    expect(lines).toContain('SYN 0 perso');
    expect(lines).toContain('FIN 301 perso');
    expect(lines).toContain('nessuna misura RTT: il SYN è stato ritrasmesso (Karn)');
    expect(lines).toContain('snd_una avanza: 1 → 101');
    expect(lines.some((l) => l.startsWith('invia SYN-ACK: seq 0 (ISN vero '))).toBe(true);
    expect(lines.join('\n')).not.toMatch(/#-1|\{\w+\}|undefined/);
    // senza la connessione i testi restano quelli di prima
    expect(
      formatEvent(
        {
          type: 'frame-lost',
          t: 0,
          flight: { ...events(sim, 'frame-sent')[0]!.flight, frame: { kind: 'data', seq: 3 } },
        },
        'it',
      )?.text,
    ).toBe('DATA seq 3 perso');
  });
});

describe('guida dei protocolli: scheda aperta (F9)', () => {
  it('TCP con la connessione o l’ACK ritardato apre "Connessione", prima di "flusso e congestione"', () => {
    expect(initialTab({ current: 'tcp' })).toBe('tcp');
    expect(initialTab({ current: 'tcp', variableWindow: true })).toBe('tcpcc');
    expect(initialTab({ current: 'tcp', variableWindow: true, connection: true })).toBe('tcpconn');
    expect(initialTab({ current: 'sr', connection: true })).toBe('sr');
  });
});
