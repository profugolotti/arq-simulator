/**
 * Glossario dell'app (F10): le voci della scheda “Glossario” della guida, a gruppi. Testi in
 * `gl.group.<gruppo>`, `gl.<voce>` (il termine) e `gl.<voce>.def` (la definizione); le scelte
 * dei termini sono in docs/glossario.md.
 */
export const GLOSSARY: readonly { group: string; terms: readonly string[] }[] = [
  {
    group: 'basic',
    terms: [
      'frame',
      'segment',
      'message',
      'seq',
      'ack',
      'cumulative',
      'dup',
      'timer',
      'retx',
      'delivery',
    ],
  },
  {
    group: 'fate',
    terms: ['lost', 'deleted', 'discarded', 'ignored', 'copy', 'reorder', 'jitter'],
  },
  { group: 'window', terms: ['ws', 'wr', 'vars', 'buffer', 'limit', 'ttx', 'a', 'u', 'eff'] },
  { group: 'tcp', terms: ['mss', 'tcpvars', 'rtt', 'rto', 'fastRetx', 'sack', 'dack'] },
  {
    group: 'tcpcc',
    terms: ['rwnd', 'persist', 'cwnd', 'slowStart', 'ca', 'fastRecovery', 'variants', 'router'],
  },
  { group: 'tcpconn', terms: ['syn', 'isn', 'fin', 'timeWait', 'rst'] },
];
