import { defaultConfig, type ProtocolId, type SimConfig } from '../core';
import { paletteIds, type PaletteId } from './palettes';
import type { Lang } from './i18n';

/** Stato dell'interfaccia condivisibile via link (hash dell'URL). */
export interface UiState {
  config: SimConfig;
  palette: PaletteId;
  lang: Lang;
  speed: number;
  lesson: boolean;
}

export const defaultUiState: UiState = {
  config: {
    ...defaultConfig,
    // L/R > 0: i frame della finestra escono uno dopo l'altro (raffica), non in parallelo
    channel: { ...defaultConfig.channel, propagationDelay: 1500, transmissionTime: 300 },
    // sorgente satura: con Avvia la finestra si riempie subito, frame dopo frame
    ratePerMinute: Infinity,
  },
  palette: 'rame',
  lang: 'it',
  speed: 1,
  lesson: false,
};

const protocolIds: ProtocolId[] = ['saw', 'gbn', 'sr'];

export function encodeState(s: UiState): string {
  const c = s.config;
  const q = new URLSearchParams({
    p: c.protocol,
    k: String(c.seqBits),
    n: String(c.window),
    d: String(c.channel.propagationDelay),
    tx: String(c.channel.transmissionTime),
    to: String(c.timeout),
    ld: String(c.channel.lossData),
    la: String(c.channel.lossAck),
    r: Number.isFinite(c.ratePerMinute) ? String(c.ratePerMinute) : 'max',
    s: String(c.seed),
    pal: s.palette,
    lang: s.lang,
    v: String(s.speed),
  });
  if (s.lesson) q.set('lez', '1');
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
  const p = q.get('p') as ProtocolId | null;
  const pal = q.get('pal') as PaletteId | null;
  const lang = q.get('lang');
  return {
    config: {
      ...c,
      protocol: p && protocolIds.includes(p) ? p : c.protocol,
      seqBits: num('k', c.seqBits, 1, 8),
      window: num('n', c.window, 1, 256),
      timeout: num('to', c.timeout, 100, 120_000),
      ratePerMinute: q.get('r') === 'max' ? Infinity : num('r', c.ratePerMinute, 1, 600),
      seed: num('s', c.seed, 0, 2 ** 31),
      channel: {
        propagationDelay: num('d', c.channel.propagationDelay, 0, 60_000),
        transmissionTime: num('tx', c.channel.transmissionTime, 0, 60_000),
        lossData: num('ld', c.channel.lossData, 0, 1),
        lossAck: num('la', c.channel.lossAck, 0, 1),
      },
    },
    palette: pal && paletteIds.includes(pal) ? pal : base.palette,
    lang: lang === 'en' || lang === 'it' ? lang : base.lang,
    speed: num('v', base.speed, 0.25, 4),
    lesson: q.get('lez') === '1',
  };
}
