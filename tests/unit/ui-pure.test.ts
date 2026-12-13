import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from '../../src/ui/i18n';
import { formatPercent } from '../../src/ui/format';
import { decodeState, defaultUiState, encodeState } from '../../src/ui/url-state';
import {
  flightEnds,
  flightY,
  initialAnchor,
  reanchor,
  receiverSlotState,
  senderSlotState,
  slotY,
} from '../../src/ui/geometry';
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
      lesson: true,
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
});

describe('geometria', () => {
  const sv = { base: 3, nextSeq: 6, window: 4, acked: new Set([4]) };
  it('stati delle caselle del sender', () => {
    expect([2, 3, 4, 5, 6, 7].map((a) => senderSlotState(a, sv))).toEqual([
      'acked',
      'sent',
      'acked',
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

  const flight = (over: Partial<Flight> = {}): Flight => ({
    id: 1,
    frame: { kind: 'data', seq: 0 },
    from: 'sender',
    column: 0,
    txStart: 0,
    txEnd: 0,
    arriveAt: 1000,
    status: 'flying',
    ...over,
  });

  it('il frame si muove linearmente dalla partenza all’arrivo', () => {
    const f = flight();
    const { y0, y1 } = flightEnds('sender');
    const a = initialAnchor(f);
    expect(flightY(f, a, 0)).toBe(y0);
    expect(flightY(f, a, 500)).toBeCloseTo((y0 + y1) / 2);
    expect(flightY(f, a, 2000)).toBe(y1);
  });

  it('durante L/R il frame esce dalla casella, poi si propaga', () => {
    const f = flight({ txStart: 0, txEnd: 200, arriveAt: 1200 });
    const a = initialAnchor(f);
    const { y0, y1 } = flightEnds('sender');
    expect(flightY(f, a, 0)).toBe(slotY('sender'));
    expect(flightY(f, a, 100)).toBeCloseTo((slotY('sender') + y0) / 2);
    expect(flightY(f, a, 200)).toBe(y0);
    expect(flightY(f, a, 700)).toBeCloseTo((y0 + y1) / 2);
  });

  it('dopo un retime il frame riparte dalla posizione corrente (nessun salto)', () => {
    const f = flight();
    const a = initialAnchor(f);
    const yBefore = flightY(f, a, 400);
    const a2 = reanchor(f, a, 400);
    const faster = flight({ arriveAt: 700 });
    expect(flightY(faster, a2, 400)).toBeCloseTo(yBefore);
    expect(flightY(faster, a2, 700)).toBe(flightEnds('sender').y1);
  });
});

describe('formatPercent', () => {
  it('un decimale sotto il 10 %, separatore della lingua', () => {
    expect(formatPercent(0.0823, 'it')).toBe('8,2 %');
    expect(formatPercent(0.0823, 'en')).toBe('8.2 %');
    expect(formatPercent(0.576, 'it')).toBe('58 %');
    expect(formatPercent(0, 'it')).toBe('0 %');
    expect(formatPercent(1, 'en')).toBe('100 %');
  });

  it('valore non definito', () => {
    expect(formatPercent(NaN, 'it')).toBe('—');
  });
});
