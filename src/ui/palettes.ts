/** Le quattro palette dell'interfaccia. Ogni token diventa una variabile CSS (--nome-token). */
export interface Palette {
  bg: string;
  surface: string;
  soft: string;
  border: string;
  ink: string;
  muted: string;
  data: string;
  dataBorder: string;
  dataInk: string;
  ack: string;
  ackBorder: string;
  ackInk: string;
  acked: string;
  ackedBorder: string;
  ackedInk: string;
  delivered: string;
  deliveredInk: string;
  empty: string;
  emptyInk: string;
  timer: string;
  track: string;
  lost: string;
  accent: string;
  accentInk: string;
  warnBg: string;
  warnBorder: string;
}

export type PaletteId = 'rame' | 'indaco' | 'notte' | 'contrasto';

export const palettes: Record<PaletteId, Palette> = {
  rame: {
    bg: '#F4F1EA',
    surface: '#FFFDF8',
    soft: '#ECE7DC',
    border: '#DDD6C8',
    ink: '#1F2328',
    muted: '#5C6166',
    data: '#2E4A5C',
    dataBorder: '#1D3341',
    dataInk: '#FFFFFF',
    ack: '#B5532F',
    ackBorder: '#8A3C20',
    ackInk: '#FFFFFF',
    acked: '#D9E1E5',
    ackedBorder: '#9FB1BC',
    ackedInk: '#2E4A5C',
    delivered: '#3A3F44',
    deliveredInk: '#FFFFFF',
    empty: '#B8B0A1',
    emptyInk: '#6E685E',
    timer: '#7D5BA6',
    track: '#E6DDF0',
    lost: '#A62B1F',
    accent: '#2E4A5C',
    accentInk: '#FFFFFF',
    warnBg: '#FBF0DC',
    warnBorder: '#D9A54A',
  },
  indaco: {
    bg: '#F3F4FA',
    surface: '#FFFFFF',
    soft: '#E9EAF5',
    border: '#D7DAEA',
    ink: '#1B1D33',
    muted: '#555A78',
    data: '#3F3D9E',
    dataBorder: '#2B2A75',
    dataInk: '#FFFFFF',
    ack: '#C24E2B',
    ackBorder: '#92381D',
    ackInk: '#FFFFFF',
    acked: '#DCDDF5',
    ackedBorder: '#A3A5DC',
    ackedInk: '#3F3D9E',
    delivered: '#1B1D33',
    deliveredInk: '#FFFFFF',
    empty: '#B3B6CC',
    emptyInk: '#646887',
    timer: '#0E7C72',
    track: '#CDEDEA',
    lost: '#B3261E',
    accent: '#3F3D9E',
    accentInk: '#FFFFFF',
    warnBg: '#FFF3E0',
    warnBorder: '#E0A040',
  },
  notte: {
    bg: '#0F1318',
    surface: '#171C23',
    soft: '#222932',
    border: '#2A323D',
    ink: '#E6EAF0',
    muted: '#9AA5B4',
    data: '#3BA7B5',
    dataBorder: '#7CD3DD',
    dataInk: '#0F1318',
    ack: '#E9A23B',
    ackBorder: '#F6C77A',
    ackInk: '#0F1318',
    acked: '#23404A',
    ackedBorder: '#3BA7B5',
    ackedInk: '#BFE8EE',
    delivered: '#C9D2DD',
    deliveredInk: '#0F1318',
    empty: '#3A4452',
    emptyInk: '#8995A5',
    timer: '#B08CFF',
    track: '#2E2645',
    lost: '#FF6B5E',
    accent: '#3BA7B5',
    accentInk: '#0F1318',
    warnBg: '#2B2416',
    warnBorder: '#B8862E',
  },
  contrasto: {
    bg: '#000000',
    surface: '#000000',
    soft: '#1A1A1A',
    border: '#FFFFFF',
    ink: '#FFFFFF',
    muted: '#E0E0E0',
    data: '#FFFFFF',
    dataBorder: '#FFFFFF',
    dataInk: '#000000',
    ack: '#FFD400',
    ackBorder: '#FFD400',
    ackInk: '#000000',
    acked: '#000000',
    ackedBorder: '#FFFFFF',
    ackedInk: '#FFFFFF',
    delivered: '#00E5FF',
    deliveredInk: '#000000',
    empty: '#8A8A8A',
    emptyInk: '#BDBDBD',
    timer: '#FF4FD8',
    track: '#333333',
    lost: '#FF5050',
    accent: '#FFD400',
    accentInk: '#000000',
    warnBg: '#000000',
    warnBorder: '#FFD400',
  },
};

export const paletteIds = Object.keys(palettes) as PaletteId[];

const kebab = (s: string): string => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

/** Variabili CSS per una palette: { '--data-border': '#1D3341', ... } */
export function cssVariables(p: Palette): Record<string, string> {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [`--${kebab(k)}`, v]));
}

/** Luminanza relativa WCAG 2.x di un colore #RRGGBB. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

/** Rapporto di contrasto WCAG (1…21). */
export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}
