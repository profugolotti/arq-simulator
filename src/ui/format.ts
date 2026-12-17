import type { Frame, SimEvent, TraceCode, TraceParams } from '../core';
import { connByte, SYN_COLUMN } from './connection';
import { controlLabel, sackBlocks } from './geometry';
import { translate, variantKey, type Lang, type MessageKey } from './i18n';

export type LogSource = 'sender' | 'receiver' | 'channel';

export interface LogEntry {
  t: number;
  source: LogSource;
  text: string;
  /** Eventi da annunciare anche agli screen reader. */
  important: boolean;
}

/** Parametri di una traccia senza i blocchi SACK: solo numeri, pronti per i testi. */
export function textParams(p: TraceParams): Omit<TraceParams, 'sack'> {
  const out = { ...p };
  delete out.sack;
  return out;
}

/** TCP con la connessione (F9): quanti segmenti di dati, cioè la colonna del FIN. */
export interface ConnInfo {
  segments: number;
}

/** Il frame nel registro: "DATA 3", "ACK 4" (docs/glossario.md); F9: come la pastiglia, "SYN 0 ACK 1". */
export const frameName = (frame: Frame, from: 'sender' | 'receiver'): string =>
  controlLabel(frame, from) ?? `${frame.kind === 'data' ? 'DATA' : 'ACK'} ${frame.seq}`;

/**
 * Codici che citano una colonna (#n): con la connessione, la colonna −1 è il SYN e quella dopo
 * l'ultimo segmento è il FIN, che hanno un testo loro.
 */
const COLUMN_CODES: Partial<Record<TraceCode, { syn: MessageKey; fin?: MessageKey }>> = {
  'sender.timeout': { syn: 'trace.sender.timeout.syn', fin: 'trace.sender.timeout.fin' },
  'sender.rttSample': { syn: 'trace.sender.rttSample.syn' },
  'sender.rttKarn': { syn: 'trace.sender.rttKarn.syn' },
};

/**
 * Trasforma un evento della simulazione in una riga di registro, o null se non va mostrato.
 * `mss` (solo TCP): la finestra avanza in byte, snd_una = indice · MSS. `conn` (F9): SYN e FIN
 * consumano un numero, i dati partono da 1.
 */
export function formatEvent(
  e: SimEvent,
  lang: Lang,
  mss?: number,
  conn?: ConnInfo,
): LogEntry | null {
  const tr = (key: MessageKey, params: Record<string, string | number | undefined> = {}) =>
    // con TCP (mss definito) i testi comuni parlano di segmenti
    translate(lang, variantKey(key, mss !== undefined), params);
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
        // F9: i dati partono dal byte 1 (il SYN consuma lo 0)
        const byte = (abs: number) => (conn ? connByte(abs, mss) : abs * mss);
        return {
          t: e.t,
          source: e.side,
          text: tr('trace.sender.windowSlide.tcp', {
            from: byte(p.from ?? 0),
            to: byte(p.to ?? 0),
          }),
          important: false,
        };
      }
      // F9: il SYN-ACK inviato dal server ha un testo suo, non "invia ACK 1"
      if (e.code === 'receiver.sendAck' && p.isn !== undefined) {
        return {
          t: e.t,
          source: e.side,
          text: tr('trace.receiver.sendSynAck', { ...p, ...windows }),
          important: false,
        };
      }
      const special = conn ? COLUMN_CODES[e.code] : undefined;
      const key =
        p.abs === SYN_COLUMN ? special?.syn : p.abs === conn?.segments ? special?.fin : undefined;
      return {
        t: e.t,
        source: e.side,
        text: tr(key ?? (`trace.${e.code}` as MessageKey), { ...p, ...times, ...windows, last }),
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
        text: tr(f.copy ? 'event.copy' : 'event.reordered', { frame: frameName(f.frame, f.from) }),
        important: false,
      };
    }
    case 'frame-lost':
    case 'frame-dropped':
    case 'frame-retimed': {
      const f = e.flight;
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
        text: tr(key, { frame: frameName(f.frame, f.from) }),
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

/** Campi di un segmento che servono a descriverlo (F9: anche quelli della connessione). */
export type ControlFields = Pick<Frame, 'kind' | 'seq' | 'syn' | 'fin' | 'rst' | 'ownSeq' | 'isn'>;

/**
 * F9: descrizione di un segmento di controllo per i suggerimenti e i lettori di schermo, con i
 * due numeri del server e l'ISN vero; undefined per dati e ACK puri.
 */
export function controlText(
  f: ControlFields,
  t: (key: MessageKey, params: Record<string, string | number | undefined>) => string,
): string | undefined {
  const own = f.ownSeq ?? 0;
  if (f.rst) return t('frame.rst', {});
  if (f.syn)
    return f.kind === 'ack'
      ? t('frame.synAck', { own, seq: f.seq, isn: f.isn })
      : t('frame.syn', { seq: f.seq, isn: f.isn });
  if (f.fin)
    return f.kind === 'ack'
      ? t('frame.finServer', { own, seq: f.seq })
      : t('frame.fin', { seq: f.seq });
  return undefined;
}
