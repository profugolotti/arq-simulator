import { en } from './en';
import { it, type MessageKey, type Messages } from './it';

export type Lang = 'it' | 'en';
export type { MessageKey };

export const dictionaries: Record<Lang, Messages> = { it, en };

/** Traduce `key` sostituendo i segnaposto {nome} con i parametri. */
export function translate(
  lang: Lang,
  key: MessageKey,
  params: Record<string, string | number | undefined> = {},
): string {
  return dictionaries[lang][key].replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = params[name];
    return v === undefined ? m : String(v);
  });
}

/**
 * Testi comuni a tutti i protocolli che con TCP hanno una versione propria, `chiave.tcp`
 * (segmenti invece di frame, vedi docs/glossario.md). Le altre chiavi `.tcp` si scelgono a mano.
 */
export const TCP_TEXTS: ReadonlySet<MessageKey> = new Set<MessageKey>([
  'tip.reset',
  'scenario.tip',
  'legend.frames',
  'legend.f.data',
  'legend.r.error',
  'stats.errors.tip',
  'legend.i.mouse',
  'legend.i.touch',
  'legend.i.keys',
  'stage.label',
  'stage.hint',
  'stats.util.tip',
  'stats.eff.tip',
  'stats.retx.tip',
  'stats.sent.tip',
  'stats.lost.tip',
  'stats.dropped.tip',
  'stats.retxArrived.tip',
  'stats.multiArrived.tip',
  'params.distance',
  'params.distance.tip',
  'params.lossData',
  'params.lossData.tip',
  'params.advanced.what',
  'params.jitter.off',
  'params.jitter.tip',
  'params.reorder.help',
  'params.reorder.tip',
  'params.duplicate.tip',
  'event.reordered',
  'trace.sender.timeout',
  'dg.tip.timer',
  'dg.win.expected',
]);

/** La chiave da usare: con TCP la versione `.tcp` dei testi di TCP_TEXTS. */
export const variantKey = (key: MessageKey, tcp: boolean): MessageKey =>
  tcp && TCP_TEXTS.has(key) ? (`${key}.tcp` as MessageKey) : key;
