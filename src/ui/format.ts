import type { SimEvent, TraceParams } from '../core';
import { sackBlocks } from './geometry';
import { translate, type Lang, type MessageKey } from './i18n';

export type LogSource = 'sender' | 'receiver' | 'channel';

export interface LogEntry {
  t: number;
  source: LogSource;
  text: string;
  /** Eventi da annunciare anche agli screen reader. */
  important: boolean;
}

/**
 * Trasforma un evento della simulazione in una riga di registro, o null se non va mostrato.
 * `mss` (solo TCP): la finestra avanza in byte, snd_una = indice · MSS.
 */
/** Parametri di una traccia senza i blocchi SACK: solo numeri, pronti per i testi. */
export function textParams(p: TraceParams): Omit<TraceParams, 'sack'> {
  const out = { ...p };
  delete out.sack;
  return out;
}

export function formatEvent(e: SimEvent, lang: Lang, mss?: number): LogEntry | null {
  const tr = (key: MessageKey, params: Record<string, string | number | undefined> = {}) =>
    translate(lang, key, params);
  switch (e.type) {
    case 'trace': {
      const p = textParams(e.params);
      const last = p.to !== undefined ? p.to - 1 : undefined;
      // misure TCP: il motore le tiene esatte, nel registro bastano i millisecondi interi
      const ms = (v: number | undefined) => (v === undefined ? undefined : Math.round(v));
      const times = { rtt: ms(p.rtt), srtt: ms(p.srtt), rttvar: ms(p.rttvar), rto: ms(p.rto) };
      // cwnd e ssthresh in segmenti, con al più due decimali (congestion avoidance)
      const seg = (v: number | undefined) =>
        v === undefined
          ? undefined
          : v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: 2 });
      const windows = {
        cwnd: seg(p.cwnd),
        ssthresh: seg(p.ssthresh),
        // la finestra annunciata nell'ACK, in byte come nell'intestazione del segmento
        win: mss !== undefined && p.rwnd !== undefined ? p.rwnd * mss : undefined,
      };
      // F8: l'ACK con SACK elenca tutti i blocchi
      if (e.code === 'receiver.sendAck' && e.params.sack?.length) {
        return {
          t: e.t,
          source: e.side,
          text: tr('trace.receiver.sendAck.sack', {
            ...p,
            ...windows,
            blocks: sackBlocks(e.params.sack),
          }),
          important: false,
        };
      }
      if (mss !== undefined && e.code === 'sender.windowSlide') {
        return {
          t: e.t,
          source: e.side,
          text: tr('trace.sender.windowSlide.tcp', {
            from: (p.from ?? 0) * mss,
            to: (p.to ?? 0) * mss,
          }),
          important: false,
        };
      }
      return {
        t: e.t,
        source: e.side,
        text: tr(`trace.${e.code}` as MessageKey, { ...p, ...times, ...windows, last }),
        important:
          e.code === 'sender.timeout' ||
          e.code === 'sender.fastRetransmit' ||
          e.code === 'sender.sackRetransmit' ||
          e.code === 'sender.zeroWindow',
      };
    }
    case 'frame-sent': {
      // il canale avanzato spiega nel registro quello che fa: copia e ritardo di riordino
      const f = e.flight;
      if (!f.copy && !f.reordered) return null;
      return {
        t: e.t,
        source: 'channel',
        text: tr(f.copy ? 'event.copy' : 'event.reordered', {
          kind: f.frame.kind === 'data' ? 'DATA' : 'ACK',
          seq: f.frame.seq,
        }),
        important: false,
      };
    }
    case 'frame-lost':
    case 'frame-dropped':
    case 'frame-retimed': {
      const f = e.flight;
      const kind = f.frame.kind === 'data' ? 'DATA' : 'ACK';
      const key: MessageKey =
        e.type === 'frame-lost'
          ? f.overflow
            ? 'event.overflow'
            : 'event.lost'
          : e.type === 'frame-dropped'
            ? 'event.dropped'
            : (e.factor ?? 1) >= 1
              ? 'event.faster'
              : 'event.slower';
      return {
        t: e.t,
        source: 'channel',
        text: tr(key, { kind, seq: f.frame.seq }),
        important: e.type === 'frame-lost',
      };
    }
    case 'delivered':
      return e.correct
        ? null
        : {
            t: e.t,
            source: 'receiver',
            text: tr('event.wrongDelivery', { payload: e.payload, expected: e.expected }),
            important: true,
          };
    default:
      return null;
  }
}

/** Secondi con due decimali, separatore decimale della lingua. */
export function formatSeconds(ms: number, lang: Lang, digits = 2): string {
  return (ms / 1000).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/**
 * Percentuale nella lingua scelta: intera da 10 % in su, un decimale fra 1 % e 10 %,
 * due cifre significative sotto l'1 % (per i casi reali, come 0,012 %); "—" se non definita.
 */
export function formatPercent(v: number, lang: Lang): string {
  if (!Number.isFinite(v)) return '—';
  const p = v * 100;
  const opts: Intl.NumberFormatOptions =
    p > 0 && p < 1
      ? { maximumSignificantDigits: 2 }
      : { minimumFractionDigits: p > 0 && p < 10 ? 1 : 0, maximumFractionDigits: p < 10 ? 1 : 0 };
  return `${p.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', opts)} %`;
}
