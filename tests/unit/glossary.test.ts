import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../../src/ui/glossary';
import { dictionaries, TCP_TEXTS, type Lang, type MessageKey } from '../../src/ui/i18n';

/**
 * Il glossario (docs/glossario.md) in forma di test: le varianti scartate non devono tornare.
 * Poche regole sicure, nessun controllo linguistico generico.
 */
const FORBIDDEN: Record<Lang, RegExp[]> = {
  it: [
    /\bDATA seq\b/, // il frame dati si scrive "DATA 3"
    /\bACK seq\b/, // il numero dell'ACK non è un numero di sequenza
    /\b(SYN|FIN) seq\b/, // come la pastiglia: "SYN 0", "FIN 401"
    /confermat/, // l'ACK riscontra, non conferma
    /Scartati dal buffer/, // il contatore è "Scartati dal router"
    /'/, // apostrofo tipografico ’
  ],
  en: [
    /\bDATA seq\b/,
    /\bACK seq\b/,
    /\b(SYN|FIN) seq\b/,
    /\bconfirmed\b/,
    /\bdropped\b/, // l'utente elimina: "deleted"; router e receiver: "discarded"
    /acknowledgment/, // grafia britannica, come i numeri en-GB
    /Discarded by buffer/,
  ],
};

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('glossario', () => {
  for (const lang of ['it', 'en'] as const) {
    it(`${lang}: nessuna variante vietata`, () => {
      const hits = Object.entries(dictionaries[lang]).flatMap(([key, text]) =>
        FORBIDDEN[lang].filter((re) => re.test(text)).map((re) => `${key}: ${re}`),
      );
      expect(hits).toEqual([]);
    });

    it(`${lang}: i testi comuni hanno la versione TCP, con i segmenti e gli stessi segnaposto`, () => {
      for (const key of TCP_TEXTS) {
        const tcp = dictionaries[lang][`${key}.tcp` as MessageKey];
        expect(tcp, key).toBeDefined();
        expect(placeholders(tcp), key).toEqual(placeholders(dictionaries[lang][key]));
        // i segnaposto ({frame}) non contano: è il testo che non deve dire frame
        expect(tcp.replace(/\{\w+\}/g, ''), key).not.toMatch(/\bframes?\b/i);
      }
    });

    it(`${lang}: la scheda Glossario ha termine e definizione per ogni voce, niente di più`, () => {
      const d = dictionaries[lang] as Record<string, string>;
      const expected = new Set(['gl.intro']);
      for (const { group, terms } of GLOSSARY) {
        expected.add(`gl.group.${group}`);
        for (const id of terms) expected.add(`gl.${id}`).add(`gl.${id}.def`);
      }
      for (const k of expected) expect(d[k], k).toBeTypeOf('string');
      expect(Object.keys(d).filter((k) => k.startsWith('gl.') && !expected.has(k))).toEqual([]);
      const ids = GLOSSARY.flatMap((g) => g.terms);
      expect(new Set(ids).size).toBe(ids.length);
    });
  }
});
