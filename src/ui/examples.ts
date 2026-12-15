/**
 * Esempi pronti: ognuno è un link (parametri, azioni programmate, vista) con un titolo e un
 * riquadro "Cosa osservare". I "Prova tu" della spiegazione delle tecniche rimandano qui.
 * Le consegne errate sono ottenute eliminando gli ACK di proposito, non affidate al caso.
 */
import type { ProtocolId } from '../core';
import type { MessageKey } from './i18n';

export interface Example {
  id: string;
  protocol: ProtocolId;
  /** Hash del link, senza palette, lingua e velocità (restano quelle in uso). */
  hash: string;
  /**
   * Istante virtuale (ms) in cui la simulazione si ferma da sola, a fenomeno concluso, per
   * lasciare il tempo di studiarlo. Assente negli esempi in cui si cambiano i parametri.
   */
  stopAt?: number;
  /** Esempio del canale avanzato: nel menu sta nel suo gruppo, non in quello del protocollo. */
  advanced?: boolean;
}

/** "elimina gli ACK delle colonne from…to alla prima trasmissione, a metà strada" */
const dropAcks = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `xa${from + i}.1.500`).join('_');

const NO_LOSS = 'ld=0&la=0&s=1';

export const EXAMPLES: Example[] = [
  { id: 'saw-distanza', protocol: 'saw', hash: `p=saw&a=1&${NO_LOSS}` },
  {
    id: 'saw-frame-perso',
    protocol: 'saw',
    hash: `p=saw&a=2&${NO_LOSS}&x=xd1.1.500&vista=d`,
    // arrivato l'ACK del frame 1 ritrasmesso (12,75 s)
    stopAt: 13_000,
  },
  {
    id: 'saw-ack-perso',
    protocol: 'saw',
    hash: `p=saw&a=2&${NO_LOSS}&x=xa1.1.500&vista=d`,
    // arrivato l'ACK ripetuto dal receiver (12,75 s)
    stopAt: 13_000,
  },
  { id: 'gbn-finestra', protocol: 'gbn', hash: `p=gbn&k=3&n=1&a=5.5&${NO_LOSS}` },
  {
    id: 'gbn-perdita',
    protocol: 'gbn',
    hash: `p=gbn&k=3&n=4&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // arrivato l'ACK 5 dopo le ritrasmissioni (11,6 s)
    stopAt: 12_000,
  },
  {
    id: 'gbn-finestra-errata',
    protocol: 'gbn',
    hash: `p=gbn&k=2&n=4&a=2&${NO_LOSS}&x=${dropAcks(0, 3)}&vista=d`,
    // subito dopo la prima consegna errata (7,5 s)
    stopAt: 8_000,
  },
  {
    id: 'sr-perdita',
    protocol: 'sr',
    hash: `p=sr&k=3&n=4&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // arrivato l'ACK 2 dopo la consegna del blocco 2…5 (8,1 s)
    stopAt: 8_500,
  },
  {
    id: 'sr-confronto',
    protocol: 'sr',
    hash: `p=gbn&k=3&n=4&a=5.5&ld=0.2&la=0&s=7`,
    // un minuto, per leggere le statistiche
    stopAt: 60_000,
  },
  {
    id: 'sr-finestra-errata',
    protocol: 'sr',
    hash: `p=sr&k=3&n=5&a=2&${NO_LOSS}&x=${dropAcks(0, 4)}&vista=d`,
    // subito dopo la consegna errata (12,75 s)
    stopAt: 13_000,
  },
  {
    id: 'sr-finestra-receiver',
    protocol: 'sr',
    hash: `p=sr&k=3&n=4&wr=1&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // Wr = 1: quattro timeout, arrivato l'ACK del 5 ritrasmesso (11,1 s); con Wr = 4 tutto
    // finisce prima (8,1 s)
    stopAt: 11_500,
  },
  // ---- TCP: percorso a tappe (F6, F7), “TCP 1” … “TCP 10” nell'ordine del menu --
  {
    id: 'tcp-ack-cumulativo',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&${NO_LOSS}&x=xa1.1.500&vista=d`,
    // l'ACK 300 copre l'ACK 200 perso (3,8 s); con Selective Repeat, stesso guasto: timeout del
    // frame 1 (4,6 s) e arrivato l'ACK della ritrasmissione (7,8 s)
    stopAt: 8_000,
  },
  {
    id: 'tcp-rto',
    protocol: 'tcp',
    hash: `p=tcp&n=3&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // due soli duplicati (6,8 s), timeout (12,0 s), arrivato l'ACK 500 (15,3 s)
    stopAt: 16_000,
  },
  {
    id: 'tcp-jitter',
    protocol: 'tcp',
    hash: `p=tcp&n=4&a=5.5&ld=0&la=0&j=0.5&s=7`,
    // un timeout prematuro all'inizio (4,3 s), poi l'RTO si adatta: un minuto senza timeout
    stopAt: 60_000,
  },
  {
    id: 'tcp-fast-retransmit',
    protocol: 'tcp',
    hash: `p=tcp&n=6&a=5.5&${NO_LOSS}&x=xd2.1.500&vista=d`,
    // fast retransmit al terzo duplicato (4,6 s), arrivato l'ACK cumulativo 800 (7,9 s)
    stopAt: 8_500,
  },
  {
    id: 'tcp-riordino',
    protocol: 'tcp',
    hash: `p=tcp&n=8&a=5.5&ld=0&la=0&r=0.3&s=19&vista=d`,
    // il segmento 300 ritardato: 3 duplicati e fast retransmit (4,9 s), copia scartata (6,7 s)
    stopAt: 7_000,
  },
  {
    id: 'tcp-finestra-zero',
    protocol: 'tcp',
    // l'ACK che riapre la finestra (seconda volta della colonna 3) viene eliminato
    hash: `p=tcp&n=4&a=3&rd=0.5&${NO_LOSS}&x=xa3.2.500`,
    // finestra zero (5 s), sonda del persist timer (14,1 s), finestra riaperta (17,6 s)
    stopAt: 18_500,
  },
  {
    id: 'tcp-slow-start',
    protocol: 'tcp',
    hash: `p=tcp&n=10&a=2.5&cc=t&q=3&${NO_LOSS}&vista=c`,
    // slow start fino a 10, scarto e fast retransmit (19,8 s), slow start fino a ssthresh,
    // congestion avoidance (31,8 s), nuova perdita (59,4 s)
    stopAt: 60_000,
  },
  {
    id: 'tcp-dente-di-sega',
    protocol: 'tcp',
    hash: `p=tcp&n=10&a=2&cc=r&q=4&${NO_LOSS}&vista=c`,
    // tre fast retransmit (24,8 s, 68,3 s, 111,8 s), nessun timeout
    stopAt: 120_000,
  },
  {
    id: 'tcp-tahoe-reno',
    protocol: 'tcp',
    hash: `p=tcp&n=16&a=3&cc=r&${NO_LOSS}&x=xd12.1.300&vista=c`,
    // fast retransmit a 18 s; alla pausa Reno ha consegnato 42 segmenti, Tahoe 32
    stopAt: 32_000,
  },
  {
    id: 'tcp-newreno',
    protocol: 'tcp',
    hash: `p=tcp&n=16&a=3&cc=r&${NO_LOSS}&x=xd13.1.300_xd16.1.300&vista=c`,
    // fast retransmit di 13 (19 s). Reno: fine della fast recovery con l'ACK 1600 (24 s) e
    // timeout di 16 (30,7 s), alla pausa 29 consegnati. NewReno: ACK parziale e ritrasmissione
    // di 16 (24 s), fine della fast recovery (27,5 s), nessun timeout, 42 consegnati
    stopAt: 34_000,
  },
  // ---- canale avanzato (F4): semi scelti perché il fenomeno compaia presto ------------
  {
    id: 'saw-jitter',
    protocol: 'saw',
    advanced: true,
    hash: `p=saw&a=5.5&to=3500&ld=0&la=0&j=0.5&s=1&vista=d`,
    // timeout prematuro (3,8 s), duplicato scartato (4,9 s), ACK ripetuto ignorato (6,3 s)
    stopAt: 6_500,
  },
  {
    id: 'adv-riordino',
    protocol: 'gbn',
    advanced: true,
    hash: `p=gbn&k=4&n=4&a=5.5&ld=0&la=0&r=0.3&s=2`,
    // un minuto, per leggere le statistiche
    stopAt: 60_000,
  },
  {
    id: 'adv-copie',
    protocol: 'sr',
    advanced: true,
    hash: `p=sr&k=4&n=4&a=5.5&ld=0&la=0&d=0.3&s=4&vista=d`,
    // copia scartata dal receiver (2,2 s), ACK copiato ignorato dal sender (3,7 s)
    stopAt: 4_000,
  },
  {
    id: 'sr-giro',
    protocol: 'sr',
    advanced: true,
    hash: `p=sr&k=3&n=4&a=5.5&ld=0&la=0&r=0.3&s=6&vista=d`,
    // il vecchio frame 0 entra nel buffer come #8 (7,06 s) ed è consegnato (7,14 s)
    stopAt: 7_500,
  },
];

export const exampleById = (id: string | undefined): Example | undefined =>
  EXAMPLES.find((e) => e.id === id);

export const exampleTitle = (id: string) => `ex.${id}.title` as MessageKey;
export const exampleText = (id: string) => `ex.${id}.text` as MessageKey;

/** Schede della spiegazione delle tecniche: una per protocollo, due per TCP. */
export type HelpTab = ProtocolId | 'tcpcc';

/**
 * Esempi dei "Prova tu" di ogni scheda, nell'ordine dei testi `ph.<scheda>.try1`, `try2`…
 * TCP: la prima scheda ha le tappe 1–5 del percorso, la seconda (flusso e congestione) le 6–10.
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
  ],
};
