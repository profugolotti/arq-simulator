import {
  autoTimeout,
  clampDistance,
  DISTANCE,
  distanceOf,
  PROPAGATION_DELAY,
  transmissionTimeFor,
} from './distance';
import {
  ADVANCED_MAX,
  decodeActions,
  defaultConfig,
  JITTER_MAX,
  encodeActions,
  type ProtocolId,
  type ScenarioAction,
  type SimConfig,
} from '../core';
import { exampleById } from './examples';
import { paletteIds, type PaletteId } from './palettes';
import type { Lang } from './i18n';

/** Limiti dei parametri di TCP F5b letti dal link (segmenti al secondo, segmenti in coda). */
export const READ_RATE_MIN = 0.05;
export const READ_RATE_MAX = 10;
export const BOTTLENECK_MAX = 64;

/** Stato dell'interfaccia condivisibile via link (hash dell'URL). */
export interface UiState {
  config: SimConfig;
  palette: PaletteId;
  lang: Lang;
  speed: number;
  /** Azioni dell'utente sui frame, ripetute a ogni "Ricomincia". */
  actions: ScenarioAction[];
  view: 'windows' | 'diagram' | 'cwnd';
  /** Esempio aperto dal menu Esempi: mostra il suo riquadro "Cosa osservare". */
  example?: string;
  /** F7: modalità lezione, le domande "cosa succede adesso?" negli esempi che le hanno. */
  questions?: boolean;
}

/** F9: "Segmenti da inviare" con la connessione TCP (`seg=` nel link). */
export const SEGMENTS = { min: 1, max: 64, initial: 12 } as const;

export const defaultUiState: UiState = {
  config: {
    ...defaultConfig,
    // L/R = T_prop / a: i frame della finestra escono uno dopo l'altro; ACK di lunghezza zero
    channel: {
      ...defaultConfig.channel,
      propagationDelay: PROPAGATION_DELAY,
      transmissionTime: transmissionTimeFor(DISTANCE.initial),
      ackTransmissionTime: 0,
      // canale avanzato spento: nel link compaiono solo i valori diversi da zero
      jitter: 0,
      reorder: 0,
      duplicate: 0,
    },
    // poco più del tempo di andata e ritorno: dopo una perdita si aspetta poco
    timeout: autoTimeout(DISTANCE.initial),
    // sorgente satura: la finestra si riempie subito, frame dopo frame (non modificabile)
    ratePerMinute: Infinity,
  },
  palette: 'rame',
  lang: 'it',
  speed: 1,
  actions: [],
  view: 'windows',
};

const protocolIds: ProtocolId[] = ['saw', 'gbn', 'sr', 'tcp'];

export function encodeState(s: UiState): string {
  const c = s.config;
  const q = new URLSearchParams({
    p: c.protocol,
    k: String(c.seqBits),
    n: String(c.window),
    a: String(distanceOf(c.channel)),
    to: String(c.timeout),
    ld: String(c.channel.lossData),
    la: String(c.channel.lossAck),
    s: String(c.seed),
    pal: s.palette,
    lang: s.lang,
    v: String(s.speed),
  });
  // solo se servono, per tenere corti i link senza scenario (e uguali a quelli di prima di F4)
  const ch = c.channel;
  if ((ch.jitter ?? 0) > 0) q.set('j', String(ch.jitter));
  if ((ch.reorder ?? 0) > 0) q.set('r', String(ch.reorder));
  if ((ch.duplicate ?? 0) > 0) q.set('d', String(ch.duplicate));
  // TCP F5b: solo se diversi da "Nessuno", "subito" e coda illimitata (link di F5a invariati)
  // F7: NewReno è `cc=n`
  const cc = { tahoe: 't', reno: 'r', newreno: 'n' } as const;
  if (c.congestion !== undefined && c.congestion !== 'none') q.set('cc', cc[c.congestion]);
  // F8: SACK, solo se attivo
  if (c.sack) q.set('sack', '1');
  // F9: ACK ritardato, solo se attivo
  if (c.delayedAck) q.set('dack', '1');
  // F9: connessione con apertura e chiusura, e quanti segmenti inviare (solo se attiva)
  if (c.connection) {
    q.set('conn', '1');
    q.set('seg', String(c.totalMessages ?? SEGMENTS.initial));
  }
  if (c.readRate !== undefined) q.set('rd', String(c.readRate));
  if (ch.bottleneckBuffer !== undefined) q.set('q', String(ch.bottleneckBuffer));
  // SR F6: finestra del receiver, solo se minore di N (link di prima invariati)
  if (c.protocol === 'sr' && c.receiverWindow !== undefined && c.receiverWindow < c.window)
    q.set('wr', String(c.receiverWindow));
  if (s.actions.length) q.set('x', encodeActions(s.actions));
  if (s.view === 'diagram') q.set('vista', 'd');
  if (s.view === 'cwnd') q.set('vista', 'c');
  if (s.example) q.set('es', s.example);
  // F7: solo con un esempio che ha domande (gli altri link restano come prima)
  if (s.questions && exampleById(s.example)?.questions?.length) q.set('dom', '1');
  return q.toString();
}

/** Legge lo stato dall'hash; i valori mancanti o non validi prendono il default. */
export function decodeState(hash: string, base: UiState = defaultUiState): UiState {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const num = (key: string, fallback: number, min: number, max: number): number => {
    const raw = q.get(key);
    if (raw === null || raw.trim() === '') return fallback;
    const v = Number(raw);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  };
  const c = base.config;
  const a = clampDistance(num('a', distanceOf(c.channel), DISTANCE.min, DISTANCE.max));
  const p = q.get('p') as ProtocolId | null;
  const pal = q.get('pal') as PaletteId | null;
  const lang = q.get('lang');
  const cc = q.get('cc');
  const congestion =
    cc === 't' ? 'tahoe' : cc === 'r' ? 'reno' : cc === 'n' ? ('newreno' as const) : undefined;
  const readRate = q.has('rd') ? num('rd', 1, READ_RATE_MIN, READ_RATE_MAX) : undefined;
  const buffer = q.has('q') ? Math.round(num('q', 0, 0, BOTTLENECK_MAX)) : undefined;
  const receiverWindow = q.has('wr') ? Math.round(num('wr', 1, 1, 256)) : undefined;
  // i valori di F5b vengono solo dal link: quelli della base non valgono
  const rest: SimConfig = { ...c };
  delete rest.congestion;
  delete rest.readRate;
  delete rest.receiverWindow;
  delete rest.sack;
  delete rest.delayedAck;
  delete rest.connection;
  delete rest.totalMessages;
  const connection = q.get('conn') === '1';
  const channel = { ...c.channel };
  delete channel.bottleneckBuffer;
  return {
    config: {
      ...rest,
      ...(congestion ? { congestion } : {}),
      ...(readRate !== undefined ? { readRate } : {}),
      ...(receiverWindow !== undefined ? { receiverWindow } : {}),
      ...(q.get('sack') === '1' ? { sack: true } : {}),
      ...(q.get('dack') === '1' ? { delayedAck: true } : {}),
      ...(connection
        ? {
            connection: true,
            totalMessages: Math.round(num('seg', SEGMENTS.initial, SEGMENTS.min, SEGMENTS.max)),
          }
        : {}),
      protocol: p && protocolIds.includes(p) ? p : c.protocol,
      seqBits: num('k', c.seqBits, 1, 8),
      window: num('n', c.window, 1, 256),
      // senza `to=` (link scritti a mano, esempi) il timeout segue la distanza
      timeout: num('to', q.has('a') ? autoTimeout(a) : c.timeout, 100, 120_000),
      seed: num('s', c.seed, 0, 2 ** 31),
      channel: {
        ...channel,
        ...(buffer !== undefined ? { bottleneckBuffer: buffer } : {}),
        transmissionTime: transmissionTimeFor(a),
        lossData: num('ld', c.channel.lossData, 0, 1),
        lossAck: num('la', c.channel.lossAck, 0, 1),
        jitter: num('j', c.channel.jitter ?? 0, 0, JITTER_MAX),
        reorder: num('r', c.channel.reorder ?? 0, 0, ADVANCED_MAX),
        duplicate: num('d', c.channel.duplicate ?? 0, 0, ADVANCED_MAX),
      },
    },
    palette: pal && paletteIds.includes(pal) ? pal : base.palette,
    lang: lang === 'en' || lang === 'it' ? lang : base.lang,
    // `lez=1` (modalità lezione, rimossa) nei link vecchi viene ignorato
    speed: num('v', base.speed, 0.25, 16),
    actions: decodeActions(q.get('x')),
    view: q.get('vista') === 'd' ? 'diagram' : q.get('vista') === 'c' ? 'cwnd' : 'windows',
    ...(/^[a-z0-9-]{1,40}$/.test(q.get('es') ?? '') ? { example: q.get('es')! } : {}),
    ...(q.get('dom') === '1' ? { questions: true } : {}),
  };
}
