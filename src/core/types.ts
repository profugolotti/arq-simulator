/**
 * Tipi condivisi del motore di simulazione.
 * Il motore (src/core, src/channel) non dipende dal DOM: gira identico nel browser e nei test.
 */

/** Tempo virtuale in millisecondi. */
export type Time = number;

export type Side = 'sender' | 'receiver';

export type FrameKind = 'data' | 'ack';

/**
 * Un frame così come viaggia sul canale.
 * `seq` è il numero di sequenza trasmesso, già ridotto modulo 2^k: i protocolli
 * non vedono mai l'indice assoluto del frame, esattamente come in un protocollo reale.
 */
export interface Frame {
  kind: FrameKind;
  /**
   * data: numero di sequenza del frame; ack: numero di sequenza riscontrato.
   * TCP: numeri in byte; data = primo byte del segmento, ack = prossimo byte atteso.
   */
  seq: number;
  /** Solo data: il contenuto, cioè l'id del messaggio applicativo (serve a verificare la consegna). */
  payload?: number;
  /** true se il frame è una ritrasmissione (solo per visualizzazione/statistiche). */
  retransmission?: boolean;
  /** Solo ack: true se ripete un riscontro già inviato (ACK duplicato). */
  duplicate?: boolean;
  /** Solo ack TCP duplicato: quante volte di fila il receiver ha ripetuto questo ACK (1, 2, 3…). */
  dupCount?: number;
}

/** Codici di traccia emessi dai protocolli; la UI li traduce (i18n). */
export type TraceCode =
  | 'sender.send'
  | 'sender.retransmit'
  | 'sender.ackAccepted'
  | 'sender.ackCumulative'
  | 'sender.ackIgnored'
  | 'sender.windowSlide'
  | 'sender.timeout'
  | 'sender.ackOld'
  | 'sender.dupAck'
  | 'sender.fastRetransmit'
  | 'sender.fastRetransmitSkipped'
  | 'sender.rttSample'
  | 'sender.rttKarn'
  | 'sender.rtoBackoff'
  | 'receiver.accept'
  | 'receiver.buffer'
  | 'receiver.duplicate'
  | 'receiver.outOfOrder'
  | 'receiver.outOfWindow'
  | 'receiver.deliver'
  | 'receiver.tcpDuplicate'
  | 'receiver.sendAck';

export interface TraceParams {
  seq?: number;
  /** Indice assoluto (posizione nella sequenza dei messaggi), solo informativo. */
  abs?: number;
  from?: number;
  to?: number;
  /** Numero di sequenza dell'ACK inviato in risposta (per esempio a un frame fuori ordine). */
  ack?: number;
  /** TCP: quanti ACK duplicati consecutivi ha ricevuto il sender. */
  count?: number;
  /** TCP: misura dell'RTT e valori aggiornati (ms). */
  rtt?: number;
  srtt?: number;
  rttvar?: number;
  rto?: number;
}

/** Parametri del protocollo letti a ogni uso: `timeout` può cambiare a simulazione in corso. */
export interface ProtocolConfig {
  /** Bit del numero di sequenza: lo spazio dei numeri è 0 … 2^k − 1. */
  seqBits: number;
  /** Ampiezza della finestra di invio (e di ricezione, per SR). */
  window: number;
  /** Timeout di ritrasmissione in ms. */
  timeout: Time;
}

/** Ciò che un endpoint può fare: tutto passa dal motore, nessun accesso diretto al canale. */
export interface EndpointContext {
  now(): Time;
  /** Trasmette un frame. `column` è l'indice assoluto a cui il frame si riferisce (solo per il disegno). */
  send(frame: Frame, column: number): void;
  /** Avvia (o riavvia) il timer `id`. */
  startTimer(id: string, duration: Time, column: number): void;
  stopTimer(id: string): void;
  /** Solo receiver: consegna il payload al livello superiore. */
  deliver(payload: number): void;
  trace(code: TraceCode, params?: TraceParams): void;
}

export interface SenderView {
  /** Primo frame non ancora riscontrato (indice assoluto). */
  base: number;
  /** Prossimo indice assoluto da inviare. */
  nextSeq: number;
  window: number;
  /** Indici ≥ base già riscontrati singolarmente (solo SR). */
  acked: ReadonlySet<number>;
  /** Solo TCP: stima dell'RTT (undefined prima della prima misura), RTO in vigore, ACK duplicati. */
  rtt?: { srtt?: number; rttvar?: number; rto: number; dupAcks: number };
}

export interface ReceiverView {
  /** Primo indice assoluto atteso. */
  base: number;
  /** Ampiezza della finestra di ricezione (1 per Stop-and-Wait e Go-Back-N). */
  window: number;
  /** Indici ricevuti fuori ordine e conservati nel buffer (solo SR). */
  buffered: ReadonlySet<number>;
}

export interface SenderProtocol {
  /** true se la finestra consente di accettare un nuovo messaggio dal livello superiore. */
  canAccept(): boolean;
  /** Accetta un messaggio e lo trasmette. Da chiamare solo se canAccept() è true. */
  accept(payload: number): void;
  onFrame(frame: Frame): void;
  onTimeout(timerId: string): void;
  view(): SenderView;
}

export interface ReceiverProtocol {
  onFrame(frame: Frame): void;
  view(): ReceiverView;
}

export type ProtocolId = 'saw' | 'gbn' | 'sr' | 'tcp';

export interface ProtocolDescriptor {
  id: ProtocolId;
  /** Se definiti, il protocollo impone questi valori (Stop-and-Wait: k=1, N=1). */
  fixedSeqBits?: number;
  fixedWindow?: number;
  /** Finestra massima ammessa (TCP: con 32 bit il limite 2^k non serve). */
  maxWindow?: number;
  /** Finestra massima corretta per k bit (oltre, il protocollo può sbagliare: utile in didattica). */
  safeWindow(seqBits: number): number;
  createSender(ctx: EndpointContext, cfg: ProtocolConfig): SenderProtocol;
  createReceiver(ctx: EndpointContext, cfg: ProtocolConfig): ReceiverProtocol;
}
