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
  /**
   * Solo ack SR con finestra del receiver minore di N: riscontra in modo cumulativo tutti i
   * frame fino a `seq` compreso (risposta a un frame fuori dalla finestra del receiver).
   */
  cumulative?: boolean;
  /** Solo ack TCP duplicato: quante volte di fila il receiver ha ripetuto questo ACK (1, 2, 3…). */
  dupCount?: number;
  /** Solo ack TCP: finestra di ricezione annunciata, rwnd, in byte. */
  window?: number;
  /** Solo ack TCP: aggiornamento della finestra (l'applicazione ha letto), non un riscontro nuovo. */
  windowUpdate?: boolean;
  /** Solo data TCP: sonda del persist timer, inviata con la finestra a zero. */
  probe?: boolean;
  /**
   * Solo ack TCP con SACK (F8, RFC 2018): fino a 3 blocchi [inizio, fine) di byte ricevuti fuori
   * ordine, il più recente per primo. Numeri di sequenza modulo 2^32, come `seq`.
   */
  sack?: readonly (readonly [number, number])[];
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
  | 'sender.slowStart'
  | 'sender.congestionAvoidance'
  | 'sender.fastRecovery'
  | 'sender.fastRecoveryEnd'
  | 'sender.partialAck'
  | 'sender.partialAckResent'
  | 'sender.sackRetransmit'
  | 'sender.windowUpdate'
  | 'sender.zeroWindow'
  | 'sender.persistProbe'
  | 'sender.windowOpen'
  | 'sender.probeAck'
  | 'receiver.accept'
  | 'receiver.buffer'
  | 'receiver.duplicate'
  | 'receiver.outOfOrder'
  | 'receiver.outOfWindow'
  | 'receiver.cumulativeAck'
  | 'receiver.deliver'
  | 'receiver.tcpDuplicate'
  | 'receiver.full'
  | 'receiver.windowUpdate'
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
  /** TCP F5b: finestra di congestione e soglia (segmenti), finestra di ricezione (segmenti). */
  cwnd?: number;
  ssthresh?: number;
  rwnd?: number;
  /** TCP F8: blocchi SACK dell'ACK inviato (byte, come nel frame). */
  sack?: Frame['sack'];
}

/** Controllo di congestione di TCP: Nessuno (finestra fissa di F5a), Tahoe, Reno o NewReno (F7). */
export type CongestionControl = 'none' | 'tahoe' | 'reno' | 'newreno';

/** Fase del controllo di congestione. */
export type CongestionPhase = 'slowStart' | 'congestionAvoidance' | 'fastRecovery';

/** Parametri del protocollo letti a ogni uso: `timeout` può cambiare a simulazione in corso. */
export interface ProtocolConfig {
  /** Bit del numero di sequenza: lo spazio dei numeri è 0 … 2^k − 1. */
  seqBits: number;
  /** Ampiezza della finestra di invio, N (e di ricezione per SR, se `receiverWindow` manca). */
  window: number;
  /** Solo SR: finestra del receiver, da 1 a N (assente = N). */
  receiverWindow?: number;
  /** Timeout di ritrasmissione in ms. */
  timeout: Time;
  /** Solo TCP: controllo di congestione (assente = 'none'). */
  congestion?: CongestionControl;
  /**
   * Solo TCP: segmenti al secondo che l'applicazione del receiver legge dal buffer.
   * Assente = "subito": ogni segmento in ordine viene consegnato appena arriva (come in F5a).
   */
  readRate?: number;
  /** Solo TCP: opzione SACK (F8), indipendente dal controllo di congestione. */
  sack?: boolean;
}

/** Ciò che un endpoint può fare: tutto passa dal motore, nessun accesso diretto al canale. */
export interface EndpointContext {
  now(): Time;
  /** Trasmette un frame. `column` è l'indice assoluto a cui il frame si riferisce (solo per il disegno). */
  send(frame: Frame, column: number): void;
  /**
   * Avvia (o riavvia) il timer `id`. `kind` 'persist' (TCP) non è un timer di ritrasmissione:
   * la sua scadenza non conta fra i timeout.
   */
  startTimer(id: string, duration: Time, column: number, kind?: TimerKind): void;
  stopTimer(id: string): void;
  /** Solo receiver: consegna il payload al livello superiore. */
  deliver(payload: number): void;
  trace(code: TraceCode, params?: TraceParams): void;
}

export type TimerKind = 'retransmit' | 'persist';

/** TCP: stato del controllo di flusso e di congestione (segmenti). */
export interface FlowView {
  /** Finestra annunciata dal receiver con l'ultimo ACK. */
  rwnd: number;
  /** Finestra effettiva: min(⌊cwnd⌋, rwnd); senza controllo di congestione vale min(N, rwnd). */
  window: number;
  /** Solo con un controllo di congestione (Tahoe, Reno, NewReno). */
  cwnd?: number;
  ssthresh?: number;
  phase?: CongestionPhase;
  /** true mentre il persist timer sonda una finestra a zero. */
  persist: boolean;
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
  /** Solo TCP: controllo di flusso e di congestione. */
  flow?: FlowView;
}

export interface ReceiverView {
  /** Primo indice assoluto atteso. */
  base: number;
  /** Ampiezza della finestra di ricezione (1 per Stop-and-Wait e Go-Back-N). */
  window: number;
  /** Indici ricevuti fuori ordine e conservati nel buffer (solo SR). */
  buffered: ReadonlySet<number>;
  /**
   * Solo TCP: primo indice non ancora letto dall'applicazione. Gli indici in [read, base) sono
   * "ricevuti, non letti"; senza lettura lenta read = base.
   */
  read?: number;
  /** Solo TCP: finestra di ricezione attuale (segmenti). */
  rwnd?: number;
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
  /**
   * Solo TCP con lettura lenta: l'applicazione legge (e riceve) il primo segmento non letto.
   * Restituisce false se non c'è niente da leggere.
   */
  read?(): boolean;
  view(): ReceiverView;
}

export type ProtocolId = 'saw' | 'gbn' | 'sr' | 'tcp';

export interface ProtocolDescriptor {
  id: ProtocolId;
  /** Se definiti, il protocollo impone questi valori (Stop-and-Wait: k = 1, Ws = 1). */
  fixedSeqBits?: number;
  fixedWindow?: number;
  /** Finestra del receiver Wr imposta dal protocollo (Stop-and-Wait, Go-Back-N: 1); solo per la UI. */
  fixedReceiverWindow?: number;
  /** Finestra massima ammessa (TCP: con 32 bit il limite 2^k non serve). */
  maxWindow?: number;
  /**
   * Finestra massima corretta per k bit (oltre, il protocollo può sbagliare: utile in didattica).
   * SR: dipende anche dalla finestra del receiver W_r (N + W_r ≤ 2^k); assente = W_r uguale a N.
   */
  safeWindow(seqBits: number, receiverWindow?: number): number;
  createSender(ctx: EndpointContext, cfg: ProtocolConfig): SenderProtocol;
  createReceiver(ctx: EndpointContext, cfg: ProtocolConfig): ReceiverProtocol;
}
