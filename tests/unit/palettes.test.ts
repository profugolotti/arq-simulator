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
    ['testo su ricevuto non letto', p.unreadInk, p.unread],
    ['testo su inviato in attesa', p.pendingInk, p.pending],
    ['testo su riscontrato nella finestra', p.confirmedInk, p.confirmed],
  ])('%s: contrasto ≥ 4.5', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['frame dati sullo sfondo', p.data, p.surface],
    ['ACK sullo sfondo', p.ack, p.surface],
    ['timer sulla traccia', p.timer, p.track],
    ['perdita sullo sfondo', p.lost, p.surface],
    ['numero di casella non inviabile', p.emptyInk, p.surface],
    ['bordo di ricevuto non letto sullo sfondo', p.unreadBorder, p.surface],
    ['bordo di inviato in attesa sullo sfondo', p.pendingBorder, p.surface],
    ['bordo di riscontrato nella finestra sullo sfondo', p.confirmedBorder, p.surface],
    ...(['phaseSs', 'phaseCa', 'phaseFr'] as const).flatMap((ph): [string, string, string][] => [
      [`cwnd sulla fascia ${ph}`, p.data, p[ph]],
      [`ssthresh sulla fascia ${ph}`, p.ack, p[ph]],
      [`testo sulla fascia ${ph}`, p.ink, p[ph]],
    ]),
  ])('%s: contrasto grafico ≥ 3', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });

  it('le tre fasce del grafico di cwnd si distinguono dallo sfondo e fra loro', () => {
    const bands = [p.phaseSs, p.phaseCa, p.phaseFr];
    expect(new Set([...bands, p.surface]).size).toBe(4);
  });

  it('in attesa, riscontrato nella finestra e non letto hanno colori diversi', () => {
    const fills = [p.pending, p.confirmed, p.unread, p.surface];
    expect(new Set(fills).size).toBe(fills.length);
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

describe('colori prima del codice (schermata di caricamento)', () => {
  it('le variabili di :root nello stile di index.html sono quelle della palette predefinita', async () => {
    const { readFileSync } = await import('node:fs');
    const { decodeState } = await import('../../src/ui/url-state');
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!;
    const root = /:root\s*\{([^}]*)\}/.exec(css)![1]!;
    const declared = Object.fromEntries(
      [...root.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [
        m[1],
        m[2]!.toUpperCase(),
      ]),
    );
    expect(Object.keys(declared).length).toBeGreaterThan(0);
    const expected = cssVariables(palettes[decodeState('').palette]);
    for (const [k, v] of Object.entries(declared)) expect(v, k).toBe(expected[k]);
  });
});
