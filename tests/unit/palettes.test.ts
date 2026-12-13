import { describe, expect, it } from 'vitest';
import { contrast, cssVariables, paletteIds, palettes } from '../../src/ui/palettes';

describe.each(paletteIds)('palette %s', (id) => {
  const p = palettes[id];

  it.each([
    ['ink su bg', p.ink, p.bg],
    ['ink su surface', p.ink, p.surface],
    ['muted su surface', p.muted, p.surface],
    ['testo su frame dati', p.dataInk, p.data],
    ['testo su ACK', p.ackInk, p.ack],
    ['testo su riscontrato', p.ackedInk, p.acked],
    ['testo su consegnato', p.deliveredInk, p.delivered],
    ['testo su pulsante principale', p.accentInk, p.accent],
  ])('%s: contrasto ≥ 4.5', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['frame dati sullo sfondo', p.data, p.surface],
    ['ACK sullo sfondo', p.ack, p.surface],
    ['timer sulla traccia', p.timer, p.track],
    ['perdita sullo sfondo', p.lost, p.surface],
    ['numero di casella non inviabile', p.emptyInk, p.surface],
  ])('%s: contrasto grafico ≥ 3', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });

  it('dati e ACK differiscono anche per luminosità', () => {
    expect(contrast(p.data, p.ack)).toBeGreaterThan(1.3);
  });
});

describe('cssVariables', () => {
  it('converte i token in variabili CSS kebab-case', () => {
    expect(cssVariables(palettes.rame)['--data-border']).toBe('#1D3341');
  });
});
