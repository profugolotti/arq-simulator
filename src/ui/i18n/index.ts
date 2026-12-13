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
