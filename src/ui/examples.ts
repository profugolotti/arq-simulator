/**
 * Esempi pronti: ognuno è un link (parametri, azioni programmate, vista) con un titolo e un
 * riquadro "Cosa osservare". I "Prova tu" della spiegazione delle tecniche rimandano qui.
 * Le consegne errate sono ottenute eliminando gli ACK di proposito, non affidate al caso.
 */
import type { ProtocolId } from '../core';
import type { MessageKey } from './i18n';

/**
 * Domanda della modalità lezione (F7): la simulazione si ferma all'istante `at` e chiede che
 * cosa succederà. Testi in `q.<esempio>.<n>` (la domanda), `.a1`…`.a4` (le risposte) e `.why`
 * (la spiegazione), con n contato da 1 nell'ordine dell'elenco.
 */
export interface Question {
  /** Istante virtuale (ms): prima del fenomeno e mai sull'istante di un evento. */
  at: number;
  answers: 3 | 4;
  /** Numero della risposta giusta, da 1. */
  correct: 1 | 2 | 3 | 4;
  /**
   * Corsa a cui vale la domanda: le chiavi del link che cambiano rispetto all'esempio (per
   * esempio `{ cc: 'n' }` dopo aver scelto NewReno nel menu). Assente: l'esempio così com'è.
   */
  when?: Readonly<Record<string, string>>;
}

export interface Example {
  id: string;
  protocol: ProtocolId;
  /** Hash del link, senza palette, lingua e velocità (restano quelle in uso). */
  hash: string;
  /**
   * Istante virtuale (ms) in cui la simulazione si ferma da sola, a fenomeno concluso, per
   * lasciare il tempo di studiarlo. Assente negli esempi in cui si cambiano i parametri: lì, con
   * le domande, la spiegazione completa compare dopo l'ultima risposta.
   */
  stopAt?: number;
  /** Esempio del canale avanzato: nel menu sta nel suo gruppo, non in quello del protocollo. */
  advanced?: boolean;
  /** Domande della modalità lezione, in ordine di tempo per ogni corsa. */
  questions?: readonly Question[];
}

/** "elimina gli ACK delle colonne from…to alla prima trasmissione, a metà strada" */
const dropAcks = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `xa${from + i}.1.500`).join('_');

const NO_LOSS = 'ld=0&la=0&s=1';

export const EXAMPLES: Example[] = [
  {
    id: 'saw-distanza',
    protocol: 'saw',
    hash: `p=saw&a=1&${NO_LOSS}`,
    // frame 0 trasmesso fino a 1,5 s, ACK 0 e frame 1 a 4,5 s
    questions: [{ at: 500, answers: 3, correct: 3 }],
  },
  {
    id: 'saw-frame-perso',
    protocol: 'saw',
    hash: `p=saw&a=2&${NO_LOSS}&x=xd1.1.500&vista=d`,
    // arrivato l'ACK del frame 1 ritrasmesso (12,75 s)
    stopAt: 13_000,
    // frame 1 eliminato (4,88 s), timeout (9 s)
    questions: [{ at: 5_100, answers: 3, correct: 2 }],
  },
  {
    id: 'saw-ack-perso',
    protocol: 'saw',
    hash: `p=saw&a=2&${NO_LOSS}&x=xa1.1.500&vista=d`,
    // arrivato l'ACK ripetuto dal receiver (12,75 s)
    stopAt: 13_000,
    questions: [
      // ACK 1 eliminato (6,75 s), timeout e ritrasmissione (9 s); duplicato scartato (11,25 s)
      { at: 7_000, answers: 3, correct: 3 },
      { at: 10_000, answers: 3, correct: 1 },
    ],
  },
  {
    id: 'gbn-finestra',
    protocol: 'gbn',
    hash: `p=gbn&k=3&n=1&a=5.5&${NO_LOSS}`,
    // ACK 0 e frame 1 a 3,3 s
    questions: [{ at: 500, answers: 3, correct: 3 }],
  },
  {
    id: 'gbn-perdita',
    protocol: 'gbn',
    hash: `p=gbn&k=3&n=4&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // arrivato l'ACK 5 dopo le ritrasmissioni (11,6 s)
    stopAt: 12_000,
    questions: [
      // frame 2 eliminato (1,43 s); 3, 4, 5 scartati (2,59 s…); timeout e ritrasmissioni (7,55 s)
      { at: 1_500, answers: 3, correct: 3 },
      { at: 7_400, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'gbn-finestra-errata',
    protocol: 'gbn',
    hash: `p=gbn&k=2&n=4&a=2&${NO_LOSS}&x=${dropAcks(0, 3)}&vista=d`,
    // subito dopo la prima consegna errata (7,5 s)
    stopAt: 8_000,
    // ritrasmessi i vecchi 0…3 (5,25 s), il vecchio 0 consegnato come #4 (7,5 s)
    questions: [{ at: 6_000, answers: 3, correct: 1 }],
  },
  {
    id: 'sr-perdita',
    protocol: 'sr',
    hash: `p=sr&k=3&n=4&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // arrivato l'ACK 2 dopo la consegna del blocco 2…5 (8,1 s)
    stopAt: 8_500,
    questions: [
      // 3 nel buffer (2,59 s), timeout del solo 2 (4,82 s), consegna di 2…5 (6,59 s)
      { at: 1_500, answers: 3, correct: 1 },
      { at: 4_700, answers: 3, correct: 3 },
      { at: 6_000, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'sr-confronto',
    protocol: 'sr',
    hash: `p=gbn&k=3&n=4&a=5.5&ld=0.2&la=0&s=7`,
    // un minuto, per leggere le statistiche
    stopAt: 60_000,
    // il frame 0 perso a caso (0,9 s), timeout a 4,3 s: Go-Back-N rimanda 0…3, SR solo lo 0
    questions: [
      { at: 1_000, answers: 3, correct: 2 },
      { at: 1_000, answers: 3, correct: 1, when: { p: 'sr' } },
    ],
  },
  {
    id: 'sr-finestra-errata',
    protocol: 'sr',
    hash: `p=sr&k=3&n=5&a=2&${NO_LOSS}&x=${dropAcks(0, 4)}&vista=d`,
    // subito dopo la consegna errata (12,75 s)
    stopAt: 13_000,
    // accettati 0…4 (5,25 s), il vecchio 0 nel buffer come #8 (7,5 s)
    questions: [{ at: 6_200, answers: 3, correct: 3 }],
  },
  {
    id: 'sr-finestra-receiver',
    protocol: 'sr',
    hash: `p=sr&k=3&n=4&wr=1&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // Wr = 1: quattro timeout, arrivato l'ACK del 5 ritrasmesso (11,1 s); con Wr = 4 tutto
    // finisce prima (8,1 s)
    stopAt: 11_500,
    questions: [
      // frame 2 eliminato (1,43 s), 1 accettato (2,05 s), il 3 fuori finestra: ACK ≤1 (2,59 s)
      { at: 2_200, answers: 3, correct: 2 },
      // timeout di 2 e 3 (4,82 s, 5,09 s), poi di 4 e 5 (7,55 s, 7,82 s)
      { at: 4_700, answers: 3, correct: 3 },
    ],
  },
  // ---- TCP: percorso a tappe (F6, F7), “TCP 1” … “TCP 10” nell'ordine del menu --
  {
    id: 'tcp-ack-cumulativo',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&${NO_LOSS}&x=xa1.1.500&vista=d`,
    // l'ACK 300 copre l'ACK 200 perso (3,8 s); con Selective Repeat, stesso guasto: timeout del
    // frame 1 (4,6 s) e arrivato l'ACK della ritrasmissione (7,8 s)
    stopAt: 8_000,
    // ACK 200 eliminato (2,8 s), ACK 300 cumulativo (3,8 s); con SR nessuna domanda
    questions: [{ at: 2_900, answers: 3, correct: 3 }],
  },
  {
    id: 'tcp-rto',
    protocol: 'tcp',
    hash: `p=tcp&n=3&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // due soli duplicati (6,8 s), timeout (12,0 s), arrivato l'ACK 500 (15,3 s)
    stopAt: 16_000,
    questions: [
      // dopo i 2 duplicati (6,8 s); poi, ripartito il 200, prima dell'ACK 500 (15,3 s)
      { at: 7_000, answers: 3, correct: 1 },
      { at: 13_000, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'tcp-jitter',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&ld=0&la=0&j=0.5&s=7`,
    // un timeout prematuro all'inizio (4,3 s), poi l'RTO si adatta: un minuto senza timeout
    stopAt: 60_000,
    questions: [
      { at: 4_000, answers: 3, correct: 2 },
      { at: 10_000, answers: 3, correct: 3 },
    ],
  },
  {
    id: 'tcp-fast-retransmit',
    protocol: 'tcp',
    hash: `p=tcp&n=6&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // fast retransmit al terzo duplicato (4,6 s), arrivato l'ACK cumulativo 800 (7,9 s)
    stopAt: 8_500,
    questions: [
      // dopo il secondo duplicato (4,36 s), prima del terzo (4,64 s)
      { at: 4_500, answers: 3, correct: 3 },
      // 300…700 nel buffer (5,32 s), il 200 ritrasmesso arriva a 6,41 s
      { at: 5_500, answers: 3, correct: 1 },
    ],
  },
  {
    id: 'tcp-riordino',
    protocol: 'tcp',
    hash: `p=tcp&n=8&a=5.5&ld=0&la=0&r=0.3&s=19&vista=d`,
    // il segmento 300 ritardato: 3 duplicati e fast retransmit (4,9 s), copia scartata (6,7 s)
    stopAt: 7_000,
    questions: [
      { at: 4_200, answers: 3, correct: 1 },
      { at: 5_500, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'tcp-finestra-zero',
    protocol: 'tcp',
    // l'ACK che riapre la finestra (seconda volta della colonna 3) viene eliminato
    hash: `p=tcp&n=4&a=3&rd=0.5&${NO_LOSS}&x=xa3.2.500`,
    // finestra zero (5 s), sonda del persist timer (14,1 s), finestra riaperta (17,6 s)
    stopAt: 18_500,
    questions: [{ at: 5_300, answers: 3, correct: 3 }],
  },
  {
    id: 'tcp-slow-start',
    protocol: 'tcp',
    hash: `p=tcp&n=10&a=2.5&cc=t&q=3&${NO_LOSS}&vista=c`,
    // slow start fino a 10, scarto e fast retransmit (19,8 s), slow start fino a ssthresh,
    // congestion avoidance (31,8 s), nuova perdita (59,4 s)
    stopAt: 60_000,
    questions: [
      // congestion avoidance a 15 s; duplicati a 18,6 s e 19,2 s, Tahoe a 19,8 s
      { at: 13_200, answers: 3, correct: 2 },
      { at: 19_000, answers: 3, correct: 1 },
    ],
  },
  {
    id: 'tcp-dente-di-sega',
    protocol: 'tcp',
    hash: `p=tcp&n=10&a=2&cc=r&q=4&${NO_LOSS}&vista=c`,
    // tre fast retransmit (24,8 s, 68,3 s, 111,8 s), nessun timeout
    stopAt: 120_000,
    questions: [
      // duplicati a 23,25 s e 24 s, fast recovery a 24,75 s; fine a 30 s
      { at: 24_400, answers: 3, correct: 3 },
      { at: 29_600, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'tcp-tahoe-reno',
    protocol: 'tcp',
    hash: `p=tcp&n=16&a=3&cc=r&${NO_LOSS}&x=xd12.1.300&vista=c`,
    // fast retransmit a 18 s; alla pausa Reno ha consegnato 42 segmenti, Tahoe 32
    stopAt: 32_000,
    questions: [
      // 1200 eliminato (13,6 s); Reno: fine della fast recovery a 23 s; Tahoe: slow start a 18 s
      { at: 13_700, answers: 3, correct: 2 },
      { at: 13_700, answers: 3, correct: 1, when: { cc: 't' } },
    ],
  },
  {
    id: 'tcp-newreno',
    protocol: 'tcp',
    hash: `p=tcp&n=16&a=3&cc=r&${NO_LOSS}&x=xd13.1.300_xd16.1.300&vista=c`,
    // fast retransmit di 13 (19 s). Reno: fine della fast recovery con l'ACK 1600 (24 s) e
    // timeout di 16 (30,7 s), alla pausa 29 consegnati. NewReno: ACK parziale e ritrasmissione
    // di 16 (24 s), fine della fast recovery (27,5 s), nessun timeout, 42 consegnati
    stopAt: 34_000,
    questions: [
      // Reno: l'ACK 1600 arriva a 24 s e chiude la fast recovery
      { at: 23_700, answers: 3, correct: 1 },
      // Reno: 2 duplicati (25 s, 25,5 s), timeout a 30,7 s
      { at: 26_000, answers: 3, correct: 3 },
      // NewReno: lo stesso ACK è parziale, il 1600 riparte subito
      { at: 23_700, answers: 3, correct: 2, when: { cc: 'n' } },
    ],
  },
  {
    id: 'tcp-sack',
    protocol: 'tcp',
    hash: `p=tcp&n=16&a=3&cc=n&sack=1&${NO_LOSS}&x=xd13.1.300_xd16.1.300`,
    // F8: il guasto di TCP 10 con NewReno e SACK. Fast retransmit di 13 (19 s), il 16 riparte al
    // quarto duplicato (19,5 s); l'ACK parziale 1600 (24 s) non ritrasmette niente, fine della
    // fast recovery a 24,5 s (27,5 s senza SACK). Alla pausa 46 consegnati (42 senza SACK)
    stopAt: 34_000,
    questions: [
      // quarto duplicato a 19,5 s, con i blocchi 1700–1900 e 1400–1600
      { at: 19_300, answers: 3, correct: 2 },
      // l'ACK 1600 arriva a 24 s: il 1600 è già ripartito
      { at: 23_800, answers: 3, correct: 2 },
    ],
  },
  // ---- TCP: la connessione (F9) ----------------------------------------------------
  {
    id: 'tcp-connessione',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&conn=1&seg=4&${NO_LOSS}&vista=d`,
    // SYN-ACK al client e dati (3 s), FIN del server al client (7,1 s), server chiuso (8,6 s),
    // fine del TIME_WAIT di 16 s (23,1 s)
    stopAt: 23_500,
    questions: [
      // SYN-ACK in viaggio (1,5…3 s); dopo l'ultimo ACK (7,1 s), prima che arrivi (8,6 s)
      { at: 2_000, answers: 3, correct: 2 },
      { at: 7_500, answers: 3, correct: 3 },
    ],
  },
  {
    id: 'tcp-time-wait',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&conn=1&seg=4&${NO_LOSS}&x=xd-1.1.500_xa4.1.500r&vista=d`,
    // SYN eliminato (0,75 s), ritrasmesso (4 s); ultimo ACK eliminato (11,8 s), FIN del server
    // ritrasmesso (13,6 s), ACK ripetuto e TIME_WAIT riavviato (15,1 s), fine a 31,1 s
    stopAt: 31_500,
    questions: [
      { at: 1_000, answers: 3, correct: 2 },
      { at: 12_000, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'tcp-ack-ritardato',
    protocol: 'tcp',
    hash: `p=tcp&n=10&a=2.5&cc=t&q=3&dack=1&${NO_LOSS}&vista=c`,
    // TCP 7 con l'ACK ritardato: il primo ACK parte allo scadere dell'attesa (3,3 s); prima
    // perdita a 22,8 s (in TCP 7 a 12,6 s), fast retransmit a 30,6 s; congestion avoidance da
    // 46,8 s, cwnd = 7 solo a 56,4 s (in TCP 7 da 31,8 s a 37,2 s)
    stopAt: 60_000,
    questions: [
      { at: 2_500, answers: 3, correct: 2 },
      { at: 47_500, answers: 3, correct: 2 },
    ],
  },
  // ---- canale avanzato (F4): semi scelti perché il fenomeno compaia presto ------------
  {
    id: 'saw-jitter',
    protocol: 'saw',
    advanced: true,
    hash: `p=saw&a=5.5&to=3500&ld=0&la=0&j=0.5&s=1&vista=d`,
    // timeout prematuro (3,8 s), duplicato scartato (4,9 s), ACK ripetuto ignorato (6,3 s)
    stopAt: 6_500,
    questions: [
      { at: 3_600, answers: 3, correct: 1 },
      { at: 5_000, answers: 3, correct: 2 },
    ],
  },
  {
    id: 'adv-riordino',
    protocol: 'gbn',
    advanced: true,
    hash: `p=gbn&k=4&n=4&a=5.5&ld=0&la=0&r=0.3&s=2`,
    // un minuto, per leggere le statistiche
    stopAt: 60_000,
    // il frame 4 ritardato: il 5 arriva prima (Go-Back-N 5,59 s, SR 6,23 s)
    questions: [
      { at: 5_000, answers: 3, correct: 1 },
      { at: 5_000, answers: 3, correct: 2, when: { p: 'sr' } },
    ],
  },
  {
    id: 'adv-copie',
    protocol: 'sr',
    advanced: true,
    hash: `p=sr&k=4&n=4&a=5.5&ld=0&la=0&d=0.3&s=4&vista=d`,
    // copia scartata dal receiver (2,2 s), ACK copiato ignorato dal sender (3,7 s)
    stopAt: 4_000,
    questions: [
      { at: 2_100, answers: 3, correct: 2 },
      { at: 3_600, answers: 3, correct: 1 },
    ],
  },
  {
    id: 'sr-giro',
    protocol: 'sr',
    advanced: true,
    hash: `p=sr&k=3&n=4&a=5.5&ld=0&la=0&r=0.3&s=6&vista=d`,
    // il vecchio frame 0 entra nel buffer come #8 (7,06 s) ed è consegnato (7,14 s)
    stopAt: 7_500,
    // il receiver ha consegnato 0…6 (6,86 s)
    questions: [{ at: 6_950, answers: 3, correct: 3 }],
  },
];

export const exampleById = (id: string | undefined): Example | undefined =>
  EXAMPLES.find((e) => e.id === id);

/**
 * Percorso guidato (F10): tutti gli esempi, uno dopo l'altro. Stop-and-Wait, Go-Back-N e
 * Selective Repeat, poi il canale avanzato (jitter, riordino e copie, che preparano a TCP), poi
 * le tappe di TCP. Nel menu il canale avanzato resta l'ultimo gruppo.
 */
export const PATH: readonly string[] = [
  ...EXAMPLES.filter((e) => e.protocol !== 'tcp' && !e.advanced),
  ...EXAMPLES.filter((e) => e.advanced),
  ...EXAMPLES.filter((e) => e.protocol === 'tcp' && !e.advanced),
].map((e) => e.id);

export const exampleTitle = (id: string) => `ex.${id}.title` as MessageKey;
export const exampleText = (id: string) => `ex.${id}.text` as MessageKey;

/** Schede della spiegazione delle tecniche: una per protocollo, tre per TCP. */
export type HelpTab = ProtocolId | 'tcpcc' | 'tcpconn';

/**
 * Esempi dei "Prova tu" di ogni scheda, nell'ordine dei testi `ph.<scheda>.try1`, `try2`…
 * TCP: la prima scheda ha le tappe 1–5 del percorso, la seconda (flusso e congestione) le 6–11,
 * la terza (connessione) le 12–14.
 */
export const TRY_EXAMPLES: Record<HelpTab, readonly string[]> = {
  saw: ['saw-distanza', 'saw-frame-perso', 'saw-ack-perso'],
  gbn: ['gbn-finestra', 'gbn-perdita', 'gbn-finestra-errata'],
  sr: ['sr-perdita', 'sr-confronto', 'sr-finestra-errata', 'sr-finestra-receiver'],
  tcp: ['tcp-ack-cumulativo', 'tcp-rto', 'tcp-jitter', 'tcp-fast-retransmit', 'tcp-riordino'],
  tcpcc: [
    'tcp-finestra-zero',
    'tcp-slow-start',
    'tcp-dente-di-sega',
    'tcp-tahoe-reno',
    'tcp-newreno',
    'tcp-sack',
  ],
  tcpconn: ['tcp-connessione', 'tcp-time-wait', 'tcp-ack-ritardato'],
};
