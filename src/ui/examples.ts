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

/** Esempio di ciascun "Prova tu" (try1, try2, try3) della spiegazione delle tecniche. */
// TCP ha i suoi esempi dal passo 3 di F5a
export const TRY_EXAMPLES: Record<Exclude<ProtocolId, 'tcp'>, [string, string, string]> = {
  saw: ['saw-distanza', 'saw-frame-perso', 'saw-ack-perso'],
  gbn: ['gbn-finestra', 'gbn-perdita', 'gbn-finestra-errata'],
  sr: ['sr-perdita', 'sr-confronto', 'sr-finestra-errata'],
};
