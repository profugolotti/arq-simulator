import type { ChannelConfig } from '../core';
import type { Lang } from './i18n';

/**
 * Distanza fra sender e receiver misurata in frame: è il parametro a = T_prop / T_tx.
 * La propagazione resta fissa (il ritmo dell'animazione non cambia); varia L/R = T_prop / a.
 */
export const PROPAGATION_DELAY = 1500;
export const DISTANCE = { min: 1, max: 12, step: 0.5, initial: 5.5 } as const;

export function clampDistance(a: number): number {
  if (!Number.isFinite(a)) return DISTANCE.initial;
  const v = Math.round(a / DISTANCE.step) * DISTANCE.step;
  return Math.min(DISTANCE.max, Math.max(DISTANCE.min, v));
}

export const transmissionTimeFor = (a: number): number => PROPAGATION_DELAY / a;

/** Distanza (in frame) del canale configurato. */
export function distanceOf(c: ChannelConfig): number {
  return clampDistance(c.transmissionTime > 0 ? c.propagationDelay / c.transmissionTime : NaN);
}

/**
 * Timeout suggerito: tempo di andata e ritorno di un frame (T_tx + 2 T_prop, ACK di lunghezza
 * zero) più il 15 %, arrotondato per eccesso al mezzo secondo.
 */
export function autoTimeout(a: number): number {
  const rtt = transmissionTimeFor(a) + 2 * PROPAGATION_DELAY;
  return Math.ceil((rtt * 1.15) / 500) * 500;
}

// ---- casi reali (finestra "?" accanto alla distanza) ------------------------------

/** Lunghezza dei frame dati: MTU Ethernet, 1500 byte. */
export const FRAME_BITS = 1500 * 8;

export interface LinkCase {
  id: 'lan' | 'city' | 'backbone' | 'satellite';
  /** Distanza percorsa dal segnale (m). */
  distance: number;
  /** Velocità di trasmissione (bit/s). */
  bitrate: number;
  /** Velocità di propagazione (m/s). */
  speed: number;
}

export const REAL_CASES: readonly LinkCase[] = [
  { id: 'lan', distance: 100, bitrate: 1e9, speed: 2e8 },
  { id: 'city', distance: 10e3, bitrate: 1e9, speed: 2e8 },
  { id: 'backbone', distance: 1000e3, bitrate: 10e9, speed: 2e8 },
  // satellite geostazionario: 36 000 km in salita e altrettanti in discesa, nel vuoto
  { id: 'satellite', distance: 72_000e3, bitrate: 10e6, speed: 3e8 },
];

export interface LinkFigures {
  /** Secondi. */
  tprop: number;
  /** Secondi. */
  ttx: number;
  a: number;
  /** Utilizzo di Stop-and-Wait, 1 / (1 + 2a). */
  uSaw: number;
  /** Finestra minima per tenere il canale sempre occupato: ⌈1 + 2a⌉. */
  fullWindow: number;
}

export function linkFigures(c: LinkCase): LinkFigures {
  const tprop = c.distance / c.speed;
  const ttx = FRAME_BITS / c.bitrate;
  const a = tprop / ttx;
  return { tprop, ttx, a, uSaw: 1 / (1 + 2 * a), fullWindow: Math.ceil(1 + 2 * a) };
}

// ---- formattazione con unità di misura ---------------------------------------------

const locale = (lang: Lang) => (lang === 'it' ? 'it-IT' : 'en-GB');

/** Al più due cifre significative, separatori della lingua. */
export function formatSignificant(v: number, lang: Lang): string {
  return v.toLocaleString(
    locale(lang),
    v >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 2 },
  );
}

function withUnit(v: number, units: [number, string][], lang: Lang): string {
  const [scale, unit] = units.find(([s]) => v >= s) ?? units[units.length - 1]!;
  return `${formatSignificant(v / scale, lang)} ${unit}`;
}

export const formatDuration = (s: number, lang: Lang): string =>
  withUnit(
    s,
    [
      [1, 's'],
      [1e-3, 'ms'],
      [1e-6, 'µs'],
    ],
    lang,
  );

export const formatLength = (m: number, lang: Lang): string =>
  withUnit(
    m,
    [
      [1e3, 'km'],
      [1, 'm'],
    ],
    lang,
  );

export const formatBitrate = (bps: number, lang: Lang): string =>
  withUnit(
    bps,
    [
      [1e9, 'Gb/s'],
      [1e6, 'Mb/s'],
      [1e3, 'kb/s'],
      [1, 'b/s'],
    ],
    lang,
  );
