import type {
  ClientConnView,
  CongestionControl,
  CongestionPhase,
  EndpointContext,
  Frame,
  ProtocolConfig,
  ProtocolDescriptor,
  ReceiverProtocol,
  ReceiverView,
  SenderProtocol,
  SenderView,
  FlowView,
  TcpState,
} from '../types';
import { modulus, toSeq } from '../seq';

/** Bit dei numeri di sequenza di TCP: si contano byte, il giro arriva dopo 4 GB. */
export const TCP_SEQ_BITS = 32;
/** Dimensione fissa dei segmenti (byte): numeri di sequenza 0, 100, 200… */
export const MSS = 100;
/** Tetto dell'RTO raddoppiato dai timeout (ms), come il massimo suggerito da RFC 6298. */
export const RTO_MAX = 60_000;
/**
 * Granularità dell'orologio G (ms) in RTO = SRTT + max(G, 4·RTTVAR) (RFC 6298). Con un canale
 * perfettamente regolare RTTVAR tende a 0 e senza G l'RTO coinciderebbe con l'RTT: il timer
 * scadrebbe nello stesso istante in cui arriva l'ACK.
 */
export const CLOCK_G = 1;
/** ACK duplicati che fanno scattare la fast retransmit. */
export const DUP_ACK_THRESHOLD = 3;
/** Finestra massima (segmenti): il limite del cursore. Con 32 bit non c'è un limite di sicurezza. */
export const TCP_MAX_WINDOW = 64;

/** ssthresh minima dopo una perdita (segmenti), come in RFC 5681: max(cwnd / 2, 2). */
export const SSTHRESH_MIN = 2;
/** Blocchi SACK al più in un ACK (RFC 2018: 3 con l'opzione dei timestamp). */
export const SACK_MAX_BLOCKS = 3;

/**
 * F9: MSL (durata massima di un segmento nella rete) in multipli dell'RTO iniziale. Nei sistemi
 * reali vale da 30 s a 2 minuti; qui è compressa, e il TIME_WAIT dura 2·MSL.
 */
export const MSL_FACTOR = 2;
/** F9: colonna del disegno di SYN, SYN-ACK e dell'ACK che completa l'apertura (prima dei dati). */
export const SYN_COLUMN = -1;

const TIMER = 'tcp';
const PERSIST = 'persist';
const TIME_WAIT = 'timeWait';
/** Timer di ritrasmissione del server (SYN-ACK, FIN). */
const SERVER_TIMER = 'tcp-server';
/** F9: timer dell'ACK ritardato, nel receiver. */
const DACK_TIMER = 'tcp-dack';
const M = modulus(TCP_SEQ_BITS);

const computeRto = (srtt: number, rttvar: number): number => srtt + Math.max(CLOCK_G, 4 * rttvar);

/**
 * Numero di sequenza (primo byte) del segmento di indice `abs`. Con la connessione (F9) il SYN
 * consuma il numero 0 e i dati partono da 1, come i numeri relativi di Wireshark.
 */
const byteSeq = (abs: number, first = 0): number => toSeq(first + abs * MSS, TCP_SEQ_BITS);

/**
 * Distanza in byte da `from` a `to` modulo 2^32, con segno: in [−2^31, 2^31), come i confronti
 * dei numeri di sequenza di TCP. Positiva se `to` viene dopo `from`.
 */
const distance = (from: number, to: number): number => {
  const d = (((to - from) % M) + M) % M;
  return d < M / 2 ? d : d - M;
};

/** Confronto di finestre in segmenti con frazioni: tollera gli errori di arrotondamento. */
const EPS = 1e-9;

/**
 * TCP affidabile (F5a): numeri in byte, ACK cumulativi del prossimo byte atteso, un solo timer
 * sul segmento più vecchio non riscontrato (RFC 6298), RTO adattivo di Jacobson/Karels con
 * l'algoritmo di Karn, backoff esponenziale e fast retransmit al terzo ACK duplicato.
 *
 * F5b: controllo di flusso (rwnd annunciata dagli ACK, persist timer con la finestra a zero) e
 * controllo di congestione Tahoe o Reno secondo la macchina a stati del Kurose (cwnd in segmenti,
 * con frazioni). Si invia finché i segmenti in volo sono meno di min(⌊cwnd⌋, rwnd); senza
 * controllo di congestione la finestra è min(N, rwnd), che con la lettura "subito" vale N (F5a).
 *
 * F7: NewReno (RFC 6582) completa la fast recovery di Reno. Un ACK parziale ritrasmette subito il
 * buco successivo e lascia in fast recovery fino a `recover`: più perdite nella stessa finestra
 * costano un RTT ciascuna invece di un timeout.
 *
 * F8: con SACK (RFC 2018) il sender tiene la tabella dei segmenti riscontrati dai blocchi. Dalla
 * fast retransmit fino a `recover` (il "recupero", con qualunque controllo di congestione) ogni
 * ACK duplicato, e ogni ACK nuovo che non arriva a `recover`, ritrasmette il primo buco non ancora
 * ritrasmesso: un segmento non riscontrato sotto il più alto riscontrato con SACK. È l'RFC 6675
 * semplificato, senza "pipe"; cwnd segue il controllo di congestione scelto.
 *
 * F9: con la connessione il sender è il client. Apre con il SYN (numero relativo 0, dati da 1),
 * ritrasmesso dal timer con backoff; il SYN-ACK dà la prima misura dell'RTT (se il SYN non è
 * stato ritrasmesso) e il client risponde con un ACK puro. Finiti i dati manda il FIN, sorvegliato
 * dallo stesso timer dei dati; al FIN del server risponde con l'ultimo ACK e resta in TIME_WAIT
 * per 2·MSL, ripetendo l'ACK se il FIN torna. Chiuso, risponde a un FIN tardivo con un RST.
 */
export class TcpSender implements SenderProtocol {
  /** snd_una e snd_nxt come indici di segmento; i byte sono indice · MSS. */
  private una = 0;
  private nxt = 0;
  private payloads = new Map<number, number>();
  /** Istante della prima trasmissione di ogni segmento in volo (per la misura dell'RTT). */
  private sentAt = new Map<number, number>();
  /** Segmenti in volo ritrasmessi almeno una volta: per Karn non danno misure. */
  private retransmitted = new Set<number>();
  private srtt: number | undefined;
  private rttvar: number | undefined;
  /** RTO raddoppiato dai timeout; undefined = vale quello calcolato. */
  private backedOff: number | undefined;
  private dupAcks = 0;
  /**
   * true se snd_una è già stato ritrasmesso (fast retransmit o timeout): gli ACK duplicati non lo
   * ritrasmettono di nuovo finché un ACK nuovo non fa avanzare snd_una. Dopo un timeout i
   * duplicati vengono dai segmenti già in volo, non da una nuova perdita (la "recover" di NewReno).
   */
  private unaRetransmitted = false;
  /**
   * NewReno (RFC 6582): `recover`, come indice esclusivo, vale snd_nxt all'ingresso in fast
   * recovery. Un ACK nuovo che non arriva fin qui è "parziale" e rivela il buco successivo. Dopo un
   * timeout `recover` non si aggiorna (l'RFC lo farebbe): vale `unaRetransmitted`, come per Reno.
   */
  private recover = 0;
  /** F8: segmenti oltre snd_una riscontrati dai blocchi SACK (la "scoreboard" dell'RFC 6675). */
  private sacked = new Set<number>();
  /** F8: true dalla fast retransmit finché snd_una non arriva a `recover` (solo con SACK). */
  private recovering = false;
  /** F8: segmenti già ritrasmessi nel recupero in corso, fast retransmit compresa. */
  private holesSent = new Set<number>();

  private readonly cc: CongestionControl;
  private readonly sackOn: boolean;
  /** Finestra di congestione e soglia, in segmenti (con frazioni in congestion avoidance). */
  private cwnd = 1;
  private ssthresh: number;
  private phase: CongestionPhase = 'slowStart';
  /** Finestra annunciata dal receiver (segmenti): all'inizio il buffer intero. */
  private rwnd: number;
  /** true mentre la finestra è a zero e il persist timer sonda il receiver. */
  private persisting = false;
  private persistInterval = 0;
  /** Il persist timer è scaduto senza sonde in volo: il prossimo messaggio parte come sonda. */
  private probeDue = false;
  /** Il receiver ha risposto alla sonda senza accettarla (buffer pieno). */
  private probeRefused = false;

  /** F9: numero iniziale vero del client; undefined senza connessione (sempre ESTABLISHED). */
  private readonly isn: number | undefined;
  private state: TcpState;
  private opened = false;
  /** Numero relativo del primo byte di dati: 1 con la connessione (il SYN consuma lo 0). */
  private readonly first: number;
  /** Istante del primo invio del SYN e sue ritrasmissioni (Karn vale anche per il SYN). */
  private synAt = 0;
  private synRetransmitted = false;
  /** Prossimo numero atteso dal server (relativo): 1 dopo il SYN-ACK, 2 dopo il suo FIN. */
  private peerNext = 0;
  /** Colonna del FIN (l'indice dopo l'ultimo segmento di dati); undefined prima della chiusura. */
  private finColumn: number | undefined;
  private finAcked = false;

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {
    this.cc = cfg.congestion ?? 'none';
    this.sackOn = cfg.sack === true;
    this.ssthresh = cfg.window;
    this.rwnd = cfg.window;
    this.isn = cfg.connection?.isn.sender;
    this.state = this.isn === undefined ? 'ESTABLISHED' : 'CLOSED';
    this.first = this.isn === undefined ? 0 : 1;
  }

  /** F9: apertura attiva, con i primi dati dell'applicazione. */
  open(): void {
    if (this.isn === undefined || this.opened) return;
    this.opened = true;
    this.synAt = this.ctx.now();
    this.state = 'SYN_SENT';
    this.sendSyn(false);
    this.ctx.startTimer(TIMER, this.rto(), SYN_COLUMN);
  }

  /** F9: l'applicazione ha consegnato tutti i dati (già trasmessi): parte il FIN. */
  close(): void {
    if (this.isn === undefined || this.state !== 'ESTABLISHED' || this.finColumn !== undefined)
      return;
    this.finColumn = this.nxt;
    this.state = 'FIN_WAIT_1';
    this.sendFin(false);
    // con dati in volo il timer resta sul più vecchio; il FIN avrà il suo quando sarà il primo
    if (this.una === this.nxt) this.ctx.startTimer(TIMER, this.rto(), this.finColumn);
  }

  canAccept(): boolean {
    if (this.state !== 'ESTABLISHED' || this.finColumn !== undefined) return false;
    if (this.persisting) return this.probeDue && this.una === this.nxt;
    return this.nxt < this.una + this.windowSize();
  }

  accept(payload: number): void {
    const abs = this.nxt++;
    this.payloads.set(abs, payload);
    if (this.probeDue) {
      // la sonda: un segmento intero oltre la finestra; la sorveglia il persist timer, non l'RTO
      this.probeDue = false;
      this.probeRefused = false;
      this.ctx.trace('sender.persistProbe', { seq: this.seq(abs), abs });
      this.transmit(abs, false, true);
      this.ctx.startTimer(PERSIST, this.persistInterval, abs, 'persist');
      return;
    }
    this.transmit(abs, false);
    if (abs === this.una) this.ctx.startTimer(TIMER, this.rto(), abs);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    if (this.isn !== undefined && this.onConnFrame(frame)) return;
    if (this.ackFin(frame)) return;
    const off = distance(this.seq(this.una), frame.seq);
    const inFlight = this.nxt - this.una;
    const rwnd = frame.window === undefined ? this.rwnd : Math.floor(frame.window / MSS);
    if (off === 0) {
      if (rwnd !== this.rwnd || frame.windowUpdate) {
        // stesso riscontro, finestra diversa: un aggiornamento della finestra, non un duplicato
        this.rwnd = rwnd;
        this.ctx.trace('sender.windowUpdate', { seq: frame.seq, rwnd });
      } else if (this.persisting || rwnd === 0) {
        // risposta a una sonda: il receiver non ha ancora posto
        if (inFlight > 0) this.probeRefused = true;
        this.ctx.trace('sender.probeAck', { seq: frame.seq, rwnd });
      } else if (inFlight === 0) this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      else {
        this.readSack(frame.sack);
        this.onDuplicate(frame.seq);
      }
      this.checkWindow();
      return;
    }
    if (off < 0 || off % MSS !== 0 || off / MSS > inFlight) {
      // ACK vecchio (superato da uno più recente, per esempio dopo un riordino): non conta
      this.ctx.trace('sender.ackOld', { seq: frame.seq });
      return;
    }
    this.rwnd = rwnd;
    this.onNewAck(frame.seq, this.una + off / MSS, frame.sack);
    this.checkWindow();
  }

  onTimeout(id: string): void {
    if (id === PERSIST) {
      this.onPersist();
      return;
    }
    if (id === TIME_WAIT) {
      this.state = 'CLOSED';
      this.ctx.trace('sender.closed', { state: 'CLOSED' });
      return;
    }
    if (this.state === 'SYN_SENT') {
      this.ctx.trace('sender.timeout', { abs: SYN_COLUMN });
      this.backoff();
      // RFC 5681: un SYN perso non cambia cwnd (vale già 1), niente slow start
      this.synRetransmitted = true;
      this.sendSyn(true);
      this.ctx.startTimer(TIMER, this.rto(), SYN_COLUMN);
      return;
    }
    if (this.una === this.nxt) {
      if (this.finColumn === undefined || this.finAcked) return;
      // F9: scade il timer del FIN, l'ultimo numero non riscontrato
      this.ctx.trace('sender.timeout', { abs: this.finColumn });
      this.backoff();
      if (this.cc !== 'none') this.toSlowStart();
      this.sendFin(true);
      this.ctx.startTimer(TIMER, this.rto(), this.finColumn);
      return;
    }
    this.ctx.trace('sender.timeout', { abs: this.una });
    this.backoff();
    if (this.cc !== 'none') this.toSlowStart();
    // RFC 2018: i blocchi SACK non sono una garanzia (il receiver può scartare quei segmenti)
    this.sacked.clear();
    this.endRecovery();
    // il conteggio dei duplicati continua (coincide con il "dup n" del receiver): se arriva al
    // terzo, il registro spiega perché non c'è la fast retransmit
    this.unaRetransmitted = true;
    this.transmit(this.una, true);
    this.ctx.startTimer(TIMER, this.rto(), this.una);
  }

  view(): SenderView {
    const flow: FlowView = {
      rwnd: this.rwnd,
      window: this.windowSize(),
      persist: this.persisting,
      ...(this.cc === 'none'
        ? {}
        : { cwnd: this.cwnd, ssthresh: this.ssthresh, phase: this.phase }),
    };
    return {
      base: this.una,
      nextSeq: this.nxt,
      // la finestra effettiva: con la lettura "subito" e senza controllo di congestione vale N
      window: this.windowSize(),
      // F8: i segmenti riscontrati con SACK, come i frame confermati di Selective Repeat
      acked: new Set(this.sacked),
      rtt: { srtt: this.srtt, rttvar: this.rttvar, rto: this.rto(), dupAcks: this.dupAcks },
      flow,
      ...(this.isn === undefined ? {} : { conn: this.connView(this.isn) }),
    };
  }

  /** F9: stato e numeri relativi: il SYN consuma lo 0, il FIN il numero dopo l'ultimo byte. */
  private connView(isn: number): ClientConnView {
    const synAcked = this.peerNext > 0;
    return {
      state: this.state,
      isn,
      una: synAcked ? this.seq(this.una) + (this.finAcked ? 1 : 0) : 0,
      nxt: this.opened ? this.seq(this.nxt) + (this.finColumn !== undefined ? 1 : 0) : 0,
    };
  }

  /** Backoff: l'RTO raddoppia fino al tetto (o resta com'è, se l'ha già superato). */
  private backoff(): void {
    const rto = this.rto();
    this.backedOff = Math.max(rto, Math.min(2 * rto, RTO_MAX));
    this.ctx.trace('sender.rtoBackoff', { rto: this.backedOff });
  }

  private seq(abs: number): number {
    return byteSeq(abs, this.first);
  }

  /**
   * F9: i segmenti della connessione (SYN-ACK, FIN del server) e gli ACK che arrivano fuori dallo
   * scambio dei dati. Restituisce true se il segmento è stato gestito qui.
   */
  private onConnFrame(frame: Frame): boolean {
    if (this.state === 'CLOSED') {
      // TIME_WAIT finito: un FIN tardivo del server riceve un RST (gli altri segmenti, niente)
      if (frame.fin) {
        this.ctx.trace('sender.reset', { seq: frame.seq });
        this.ctx.send({ kind: 'ack', seq: frame.seq, rst: true }, this.finColumn ?? SYN_COLUMN);
      }
      return true;
    }
    if (frame.syn) {
      if (this.state === 'SYN_SENT') {
        if (frame.seq !== 1) return true;
        this.peerNext = 1;
        this.ctx.stopTimer(TIMER);
        if (this.synRetransmitted) this.ctx.trace('sender.rttKarn', { abs: SYN_COLUMN });
        else this.addSample(this.ctx.now() - this.synAt, SYN_COLUMN);
        this.backedOff = undefined;
        this.state = 'ESTABLISHED';
        this.ctx.trace('sender.established', { ack: 1, isn: frame.isn, state: 'ESTABLISHED' });
        this.ctx.send({ kind: 'ack', seq: this.peerNext }, SYN_COLUMN);
      } else {
        // SYN-ACK ritrasmesso (l'ACK dell'apertura si è perso): si ripete l'ACK
        this.ctx.trace('sender.synAckDuplicate', { ack: 1 });
        this.ctx.send({ kind: 'ack', seq: 1, duplicate: true }, SYN_COLUMN);
      }
      return true;
    }
    if (frame.fin) {
      // il FIN del server riscontra anche il nostro (seq = FIN + 1) e i dati ancora in volo
      if (this.state === 'FIN_WAIT_1') this.ackFin(frame);
      if (this.state === 'FIN_WAIT_2') {
        this.peerNext = (frame.ownSeq ?? 1) + 1;
        this.state = 'TIME_WAIT';
        const duration = this.timeWait();
        this.ctx.trace('sender.peerFin', { ack: this.peerNext, duration, state: 'TIME_WAIT' });
        this.ctx.send({ kind: 'ack', seq: this.peerNext }, this.finColumn!);
        this.ctx.startTimer(TIME_WAIT, duration, this.finColumn!, 'timeWait');
      } else if (this.state === 'TIME_WAIT') {
        // l'ultimo ACK si è perso: il server ha ritrasmesso il FIN, si risponde e si riparte
        const duration = this.timeWait();
        this.ctx.trace('sender.peerFinDuplicate', { ack: this.peerNext, duration });
        this.ctx.send({ kind: 'ack', seq: this.peerNext, duplicate: true }, this.finColumn!);
        this.ctx.startTimer(TIME_WAIT, duration, this.finColumn!, 'timeWait');
      }
      return true;
    }
    // ACK prima dell'apertura o dopo il riscontro del FIN: niente da fare
    if (this.state === 'SYN_SENT' || this.finAcked) {
      this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      return true;
    }
    return false;
  }

  /** F9: TIME_WAIT = 2·MSL, con MSL legata all'RTO iniziale in vigore (il cursore). */
  private timeWait(): number {
    return 2 * MSL_FACTOR * this.cfg.timeout;
  }

  /**
   * F9: se `frame` riscontra il FIN (un numero dopo l'ultimo byte), riscontra anche i dati ancora
   * in volo e passa in FIN_WAIT_2. Restituisce true in quel caso.
   */
  private ackFin(frame: Frame): boolean {
    if (this.finColumn === undefined || this.finAcked) return false;
    const inFlight = this.nxt - this.una;
    if (distance(this.seq(this.una), frame.seq) !== inFlight * MSS + 1) return false;
    if (frame.window !== undefined) this.rwnd = Math.floor(frame.window / MSS);
    if (inFlight > 0) this.onNewAck(this.seq(this.nxt), this.nxt, frame.sack);
    this.onFinAck();
    return true;
  }

  /** F9: il FIN è riscontrato (tutti i dati lo sono già): si aspetta il FIN del server. */
  private onFinAck(): void {
    this.finAcked = true;
    this.backedOff = undefined;
    this.ctx.stopTimer(TIMER);
    this.state = 'FIN_WAIT_2';
    this.ctx.trace('sender.finAcked', { ack: this.seq(this.nxt) + 1, state: 'FIN_WAIT_2' });
  }

  private sendSyn(retransmission: boolean): void {
    const isn = this.isn!;
    this.ctx.send({ kind: 'data', seq: 0, syn: true, isn, retransmission }, SYN_COLUMN);
    this.ctx.trace(retransmission ? 'sender.synRetransmit' : 'sender.syn', {
      seq: 0,
      isn,
      ...(retransmission ? {} : { state: 'SYN_SENT' as const }),
    });
  }

  private sendFin(retransmission: boolean): void {
    const seq = this.seq(this.finColumn!);
    this.ctx.send(
      { kind: 'data', seq, fin: true, ack: this.peerNext, retransmission },
      this.finColumn!,
    );
    this.ctx.trace(retransmission ? 'sender.finRetransmit' : 'sender.fin', {
      seq,
      abs: this.finColumn!,
      ...(retransmission ? {} : { state: 'FIN_WAIT_1' as const }),
    });
  }

  /** Segmenti che possono essere in volo: min(⌊cwnd⌋, rwnd), oppure min(N, rwnd). */
  private windowSize(): number {
    const cwnd = this.cc === 'none' ? this.cfg.window : Math.floor(this.cwnd + EPS);
    return Math.min(cwnd, this.rwnd);
  }

  /** Perdita (timeout, o 3 duplicati con Tahoe): ssthresh = cwnd / 2, cwnd = 1, slow start. */
  private toSlowStart(): void {
    this.ssthresh = Math.max(this.cwnd / 2, SSTHRESH_MIN);
    this.cwnd = 1;
    this.phase = 'slowStart';
    this.ctx.trace('sender.slowStart', { cwnd: this.cwnd, ssthresh: this.ssthresh });
  }

  /** Dopo ogni ACK: con la finestra a zero e niente in volo parte il persist timer. */
  private checkWindow(): void {
    if (!this.persisting && this.rwnd === 0 && this.una === this.nxt) {
      this.persisting = true;
      this.persistInterval = this.rto();
      this.ctx.trace('sender.zeroWindow', { rto: this.persistInterval });
      this.ctx.startTimer(PERSIST, this.persistInterval, this.nxt, 'persist');
    } else if (this.persisting && this.rwnd > 0) {
      this.persisting = false;
      this.probeDue = false;
      this.ctx.stopTimer(PERSIST);
      this.ctx.trace('sender.windowOpen', { rwnd: this.rwnd });
      if (this.una < this.nxt) {
        // la sonda è ancora senza riscontro: se il receiver l'ha scartata si ritrasmette subito,
        // altrimenti è in viaggio e la sorveglia l'RTO come ogni segmento
        if (this.probeRefused) {
          this.unaRetransmitted = true;
          this.transmit(this.una, true);
        }
        this.ctx.startTimer(TIMER, this.rto(), this.una);
      }
      this.probeRefused = false;
    }
  }

  /**
   * Scadenza del persist timer: si sonda il receiver e l'intervallo raddoppia. Senza dati da
   * inviare la sonda (e il timer) partono con il prossimo messaggio dell'applicazione.
   */
  private onPersist(): void {
    if (!this.persisting) return;
    this.persistInterval = Math.min(2 * this.persistInterval, RTO_MAX);
    if (this.una === this.nxt) {
      this.probeDue = true;
      return;
    }
    // la sonda precedente non ha aperto la finestra: si ripete
    this.probeRefused = false;
    this.ctx.trace('sender.persistProbe', { seq: this.seq(this.una), abs: this.una });
    this.transmit(this.una, true, true);
    this.ctx.startTimer(PERSIST, this.persistInterval, this.una, 'persist');
  }

  /** RTO in vigore: quello raddoppiato dai timeout, altrimenti quello calcolato. */
  private rto(): number {
    if (this.backedOff !== undefined) return this.backedOff;
    // prima della prima misura vale l'RTO iniziale (il cursore, che può cambiare)
    if (this.srtt === undefined || this.rttvar === undefined) return this.cfg.timeout;
    return computeRto(this.srtt, this.rttvar);
  }

  private onDuplicate(seq: number): void {
    this.dupAcks++;
    this.ctx.trace('sender.dupAck', { seq, count: this.dupAcks });
    if (this.phase === 'fastRecovery') {
      // Reno e NewReno: ogni altro duplicato è un segmento uscito dalla rete, cwnd si gonfia di 1
      this.cwnd += 1;
      this.retransmitHole();
      return;
    }
    if (this.dupAcks > DUP_ACK_THRESHOLD) this.retransmitHole();
    if (this.dupAcks !== DUP_ACK_THRESHOLD) return;
    if (this.unaRetransmitted) {
      this.ctx.trace('sender.fastRetransmitSkipped', { abs: this.una });
      return;
    }
    this.unaRetransmitted = true;
    this.ctx.trace('sender.fastRetransmit', { seq, abs: this.una });
    this.recover = this.nxt;
    if (this.sackOn) {
      this.recovering = true;
      this.holesSent.add(this.una);
    }
    if (this.cc === 'tahoe') this.toSlowStart();
    else if (this.cc === 'reno' || this.cc === 'newreno') {
      this.ssthresh = Math.max(this.cwnd / 2, SSTHRESH_MIN);
      this.cwnd = this.ssthresh + DUP_ACK_THRESHOLD;
      this.phase = 'fastRecovery';
      this.ctx.trace('sender.fastRecovery', { cwnd: this.cwnd, ssthresh: this.ssthresh });
    }
    this.transmit(this.una, true);
    this.ctx.startTimer(TIMER, this.rto(), this.una);
  }

  private onNewAck(seq: number, newUna: number, sack: Frame['sack']): void {
    const from = this.una;
    const last = newUna - 1;
    this.ctx.trace(newUna - from > 1 ? 'sender.ackCumulative' : 'sender.ackAccepted', {
      seq,
      abs: last,
      from,
    });
    this.sample(from, newUna);
    for (let a = from; a < newUna; a++) {
      this.payloads.delete(a);
      this.sentAt.delete(a);
      this.retransmitted.delete(a);
      this.sacked.delete(a);
      this.holesSent.delete(a);
    }
    this.una = newUna;
    this.readSack(sack);
    if (this.recovering && newUna >= this.recover) this.endRecovery();
    // SACK: il nuovo snd_una può essere un buco già ritrasmesso con un ACK duplicato
    const resent = this.holesSent.has(newUna);
    const partial = this.cc === 'newreno' && this.phase === 'fastRecovery' && newUna < this.recover;
    if (partial) this.deflate(seq, newUna - from, resent);
    else this.grow();
    this.dupAcks = 0;
    this.unaRetransmitted = resent;
    this.backedOff = undefined;
    this.ctx.trace('sender.windowSlide', { from, to: newUna });
    if (partial && !resent) {
      // il buco successivo si ritrasmette subito, senza aspettare altri 3 duplicati
      this.unaRetransmitted = true;
      if (this.recovering) this.holesSent.add(this.una);
      this.transmit(this.una, true);
    } else this.retransmitHole();
    // il timer riparte a ogni ACK nuovo, anche parziale (la variante "Slow-but-Steady")
    if (this.una < this.nxt) this.ctx.startTimer(TIMER, this.rto(), this.una);
    // F9: riscontrati tutti i dati, resta da sorvegliare il FIN
    else if (this.finColumn !== undefined && !this.finAcked)
      this.ctx.startTimer(TIMER, this.rto(), this.finColumn);
    else this.ctx.stopTimer(TIMER);
  }

  /**
   * NewReno, ACK parziale (RFC 6582): i segmenti riscontrati hanno lasciato la rete, cwnd scende
   * di altrettanto e sale di 1 per la ritrasmissione; si resta in fast recovery.
   */
  private deflate(seq: number, acked: number, resent: boolean): void {
    this.cwnd = Math.max(1, this.cwnd - acked + 1);
    // con SACK il buco può essere già partito: niente seconda ritrasmissione
    this.ctx.trace(resent ? 'sender.partialAckResent' : 'sender.partialAck', {
      seq,
      abs: this.una,
      cwnd: this.cwnd,
    });
  }

  /**
   * F8: legge i blocchi SACK di un ACK non vecchio. Si scartano i blocchi non allineati ai
   * segmenti o fuori da (snd_una, snd_nxt]: un ACK riordinato può portarne di superati.
   */
  private readSack(blocks: Frame['sack']): void {
    if (!this.sackOn || !blocks) return;
    const una = this.seq(this.una);
    for (const [start, end] of blocks) {
      const a = distance(una, start);
      const b = distance(una, end);
      if (a <= 0 || b <= a || a % MSS !== 0 || b % MSS !== 0 || b / MSS > this.nxt - this.una)
        continue;
      for (let i = this.una + a / MSS; i < this.una + b / MSS; i++) this.sacked.add(i);
    }
  }

  /**
   * F8: durante il recupero ritrasmette il primo buco non ancora ritrasmesso, se c'è: un segmento
   * non riscontrato sotto il più alto riscontrato con SACK e prima di `recover` (una perdita fra i
   * segmenti nuovi inviati durante il recupero è un episodio nuovo). Il timer non riparte.
   */
  private retransmitHole(): void {
    if (!this.recovering) return;
    const end = Math.min(this.recover, Math.max(-1, ...this.sacked));
    for (let a = this.una; a < end; a++) {
      if (this.sacked.has(a) || this.holesSent.has(a)) continue;
      this.holesSent.add(a);
      this.ctx.trace('sender.sackRetransmit', { seq: this.seq(a), abs: a });
      this.transmit(a, true);
      return;
    }
  }

  /** F8: fine del recupero SACK (snd_una ha raggiunto `recover`, o timeout). */
  private endRecovery(): void {
    this.recovering = false;
    this.holesSent.clear();
  }

  /** ACK nuovo: slow start +1, congestion avoidance +1/cwnd, fine della fast recovery. */
  private grow(): void {
    if (this.cc === 'none') return;
    if (this.phase === 'fastRecovery') {
      this.cwnd = this.ssthresh;
      this.phase = 'congestionAvoidance';
      this.ctx.trace('sender.fastRecoveryEnd', { cwnd: this.cwnd, ssthresh: this.ssthresh });
    } else if (this.phase === 'slowStart') {
      this.cwnd += 1;
      if (this.cwnd + EPS >= this.ssthresh) {
        this.phase = 'congestionAvoidance';
        this.ctx.trace('sender.congestionAvoidance', { cwnd: this.cwnd, ssthresh: this.ssthresh });
      }
    } else this.cwnd += 1 / this.cwnd;
  }

  /**
   * Misura dell'RTT sul segmento più recente riscontrato (RFC 6298). Karn: nessuna misura se
   * l'ACK copre un segmento ritrasmesso, perché non si sa a quale trasmissione risponda.
   */
  private sample(from: number, newUna: number): void {
    const last = newUna - 1;
    for (let a = from; a < newUna; a++) {
      if (this.retransmitted.has(a)) {
        this.ctx.trace('sender.rttKarn', { abs: a });
        return;
      }
    }
    this.addSample(this.ctx.now() - (this.sentAt.get(last) ?? this.ctx.now()), last);
  }

  /** Aggiorna SRTT e RTTVAR con la misura `r` (RFC 6298): prima RTTVAR, con la SRTT vecchia. */
  private addSample(r: number, abs: number): void {
    if (this.srtt === undefined || this.rttvar === undefined) {
      this.srtt = r;
      this.rttvar = r / 2;
    } else {
      // prima RTTVAR, con la SRTT vecchia; poi SRTT
      this.rttvar = 0.75 * this.rttvar + 0.25 * Math.abs(this.srtt - r);
      this.srtt = 0.875 * this.srtt + 0.125 * r;
    }
    this.ctx.trace('sender.rttSample', {
      abs,
      rtt: r,
      srtt: this.srtt,
      rttvar: this.rttvar,
      rto: computeRto(this.srtt, this.rttvar),
    });
  }

  private transmit(abs: number, retransmission: boolean, probe = false): void {
    const seq = this.seq(abs);
    this.ctx.send(
      {
        kind: 'data',
        seq,
        payload: this.payloads.get(abs),
        retransmission,
        ...(probe ? { probe } : {}),
        // F9: con la connessione ogni segmento dopo il SYN riscontra il SYN del server
        ...(this.isn === undefined ? {} : { ack: this.peerNext }),
      },
      abs,
    );
    this.ctx.trace(retransmission ? 'sender.retransmit' : 'sender.send', { seq, abs });
    if (retransmission) this.retransmitted.add(abs);
    else this.sentAt.set(abs, this.ctx.now());
  }
}

/**
 * Receiver TCP: conserva i segmenti fuori ordine (entro la finestra) e risponde subito a ogni
 * segmento con l'ACK cumulativo del prossimo byte atteso, rcv_nxt, e la finestra libera rwnd.
 * Se rcv_nxt e rwnd non cambiano, l'ACK è uguale al precedente: è un ACK duplicato. Niente ACK
 * ritardato.
 *
 * F5b: i segmenti in ordine restano nel buffer finché l'applicazione non li legge. Il buffer
 * (N segmenti) parte dal primo byte non letto, quindi rwnd = letti + N − rcv_nxt: il bordo destro
 * della finestra non arretra mai. Con la lettura "subito" letti = rcv_nxt e rwnd = N (F5a).
 *
 * F8: con SACK ogni ACK elenca fino a 3 blocchi contigui di segmenti fuori ordine, per primo quello
 * del segmento arrivato più di recente (RFC 2018); niente blocchi se non ci sono buchi.
 *
 * F9: con la connessione il receiver è il server. Dal LISTEN risponde al SYN con il SYN-ACK,
 * ritrasmesso dal suo timer con backoff; il primo segmento del client che lo riscontra (l'ACK puro
 * o i dati) completa l'apertura. Il FIN si accetta quando tutti i dati prima di lui sono arrivati
 * (uno fuori ordine si ricorda): ACK subito, poi il FIN del server quando l'applicazione ha letto
 * tutto, ritrasmesso finché arriva l'ultimo ACK (o un RST).
 */
export class TcpReceiver implements ReceiverProtocol {
  /** rcv_nxt come indice di segmento. */
  private next = 0;
  /** Primo segmento non ancora letto dall'applicazione. */
  private readPtr = 0;
  /** Segmenti fuori ordine (≥ next) e segmenti in ordine non letti ([readPtr, next)). */
  private buffer = new Map<number, number>();
  private lastAck: number | undefined;
  private lastWindow: number | undefined;
  /** Ripetizioni consecutive dell'ultimo ACK inviato. */
  private repeats = 0;
  /** F8: ordine d'arrivo dei segmenti fuori ordine (≥ next), per mettere primo il blocco recente. */
  private arrivals = new Map<number, number>();
  private arrivalCount = 0;

  /** F9: numero iniziale vero del server; undefined senza connessione (sempre ESTABLISHED). */
  private readonly isn: number | undefined;
  private state: TcpState;
  private readonly first: number;
  /** F9: colonna (indice) del FIN del client, appena se ne conosce la posizione. */
  private finAt: number | undefined;
  /** F9: il FIN è stato accettato (tutti i dati prima di lui ricevuti): rcv_nxt lo comprende. */
  private finReceived = false;
  /** F9: intervallo del timer del server (SYN-ACK, FIN), raddoppiato a ogni scadenza. */
  private interval = 0;
  /** F9: colonna del segmento in ordine che aspetta il suo ACK ritardato. */
  private pendingAck: number | undefined;

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {
    this.isn = cfg.connection?.isn.receiver;
    this.state = this.isn === undefined ? 'ESTABLISHED' : 'LISTEN';
    this.first = this.isn === undefined ? 0 : 1;
  }

  onFrame(frame: Frame): void {
    if (this.isn !== undefined && this.onConnFrame(frame)) return;
    if (frame.kind !== 'data') return;
    if (frame.fin) {
      this.onFin(frame);
      return;
    }
    const off = distance(this.seq(this.next), frame.seq);
    let column = this.next;
    let full = false;
    // F9: solo un segmento nuovo, in ordine e senza buchi dietro può aspettare il suo ACK
    let deferrable = false;
    if (off % MSS !== 0) {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    } else if (off >= 0 && off / MSS < this.rwnd()) {
      const abs = this.next + off / MSS;
      column = abs;
      // F8: anche un duplicato rende recente il suo blocco (RFC 2018)
      if (abs > this.next) this.arrivals.set(abs, ++this.arrivalCount);
      if (this.buffer.has(abs)) {
        this.ctx.trace('receiver.tcpDuplicate', { seq: frame.seq, abs, ack: this.ackNumber() });
      } else {
        // chi riempie un buco (anche in parte) ha l'ACK subito (RFC 5681), e così la sonda
        deferrable = abs === this.next && !this.hasOutOfOrder() && !frame.probe;
        this.buffer.set(abs, frame.payload ?? -1);
        this.ctx.trace(abs === this.next ? 'receiver.accept' : 'receiver.buffer', {
          seq: frame.seq,
          abs,
        });
        this.advance();
      }
    } else if (off < 0 && -off / MSS <= this.next) {
      // segmento già ricevuto: l'ACK era andato perso o la ritrasmissione era inutile
      column = this.next + off / MSS;
      this.ctx.trace('receiver.tcpDuplicate', {
        seq: frame.seq,
        abs: column,
        ack: this.ackNumber(),
      });
    } else if (off >= 0 && this.rwnd() === 0) {
      // buffer pieno (per esempio la sonda del persist timer): scartato, si annuncia rwnd = 0
      full = true;
      column = this.next + off / MSS;
      this.ctx.trace('receiver.full', { seq: frame.seq, abs: column });
    } else {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    }
    const delay = this.cfg.delayedAck;
    if (deferrable && delay && this.pendingAck === undefined) {
      // F9: il primo di due segmenti in ordine aspetta il secondo, al più 2·L/R
      this.pendingAck = column;
      this.ctx.trace('receiver.delayAck', { seq: frame.seq, abs: column });
      this.ctx.startTimer(DACK_TIMER, delay.wait, column, 'delayedAck');
    } else this.reply(column, full);
    this.maybeClose();
  }

  onTimeout(id: string): void {
    if (id === DACK_TIMER) {
      const column = this.pendingAck;
      if (column === undefined) return;
      this.pendingAck = undefined;
      this.ctx.trace('receiver.delayedAckTimeout', { ack: this.ackNumber() });
      this.reply(column, false);
      return;
    }
    if (id !== SERVER_TIMER) return;
    this.interval = Math.min(2 * this.interval, RTO_MAX);
    if (this.state === 'SYN_RCVD') this.sendSynAck(true);
    else if (this.state === 'LAST_ACK') this.sendFin(true);
    else return;
    this.ctx.startTimer(SERVER_TIMER, this.interval, this.serverColumn());
  }

  /** ACK cumulativo di rcv_nxt con la finestra libera (e i blocchi SACK), duplicato se uguale. */
  private reply(column: number, full: boolean): void {
    this.cancelDelayedAck();
    const ack = this.ackNumber();
    const window = this.rwnd();
    const sack = this.sack();
    this.ctx.trace('receiver.sendAck', { ack, rwnd: window, ...sack });
    if (full) {
      // la risposta a un segmento scartato annuncia la finestra: non è un ACK duplicato
      this.ctx.send({ kind: 'ack', seq: ack, window: window * MSS, ...sack }, column);
      return;
    }
    const same = ack === this.lastAck && window === this.lastWindow;
    this.repeats = same ? this.repeats + 1 : 0;
    this.lastAck = ack;
    this.lastWindow = window;
    const dup = this.repeats > 0 && { duplicate: true, dupCount: this.repeats };
    this.ctx.send({ kind: 'ack', seq: ack, window: window * MSS, ...dup, ...sack }, column);
  }

  /** F9: ogni segmento che porta il riscontro rende inutile l'ACK ritardato in attesa. */
  private cancelDelayedAck(): void {
    if (this.pendingAck === undefined) return;
    this.pendingAck = undefined;
    this.ctx.stopTimer(DACK_TIMER);
  }

  /** Ci sono segmenti fuori ordine nel buffer (oltre rcv_nxt)? */
  private hasOutOfOrder(): boolean {
    for (const a of this.buffer.keys()) if (a >= this.next) return true;
    return false;
  }

  /** rcv_nxt in byte; dopo il FIN, un numero in più (il FIN consuma un numero). */
  private ackNumber(): number {
    return toSeq(this.seq(this.next) + (this.finReceived ? 1 : 0), TCP_SEQ_BITS);
  }

  private seq(abs: number): number {
    return byteSeq(abs, this.first);
  }

  /**
   * F9: SYN, ACK puri e RST del client, e il completamento dell'apertura. Restituisce true se il
   * segmento è stato gestito qui; i dati e i FIN proseguono.
   */
  private onConnFrame(frame: Frame): boolean {
    if (this.state === 'CLOSED') return true;
    if (frame.rst) {
      this.ctx.stopTimer(SERVER_TIMER);
      this.state = 'CLOSED';
      this.ctx.trace('receiver.reset', { state: 'CLOSED' });
      return true;
    }
    if (frame.syn) {
      if (this.state === 'LISTEN') {
        this.state = 'SYN_RCVD';
        this.ctx.trace('receiver.syn', { seq: 0, isn: frame.isn, state: 'SYN_RCVD' });
        this.interval = this.cfg.timeout;
        this.sendSynAck(false);
        this.ctx.startTimer(SERVER_TIMER, this.interval, SYN_COLUMN);
      } else if (this.state === 'SYN_RCVD') {
        // SYN ritrasmesso: il SYN-ACK si è perso o è in ritardo. Lo ritrasmette il timer del
        // server, che con lo stesso RTO iniziale scade proprio quando arriva questo SYN: una
        // risposta in più farebbe partire due SYN-ACK
        this.ctx.trace('receiver.synDuplicate', { seq: 0 });
      }
      return true;
    }
    if (this.state === 'LISTEN') return true;
    if (this.state === 'SYN_RCVD') {
      // il primo segmento che riscontra il SYN-ACK completa l'apertura: l'ACK puro o i dati
      if ((frame.kind === 'ack' ? frame.seq : frame.ack) !== 1) return true;
      this.ctx.stopTimer(SERVER_TIMER);
      this.state = 'ESTABLISHED';
      this.ctx.trace('receiver.established', { ack: 1, state: 'ESTABLISHED' });
      return frame.kind === 'ack';
    }
    if (frame.kind !== 'ack') return false;
    if (this.state === 'LAST_ACK' && frame.seq === 2) {
      this.ctx.stopTimer(SERVER_TIMER);
      this.state = 'CLOSED';
      this.ctx.trace('receiver.closed', { state: 'CLOSED' });
    }
    return true;
  }

  /**
   * F9: il FIN del client. Si accetta se tutti i dati prima di lui sono arrivati; altrimenti se ne
   * ricorda la posizione e si risponde con l'ACK (duplicato) del primo byte mancante.
   */
  private onFin(frame: Frame): void {
    const off = distance(this.seq(this.next), frame.seq);
    let column = this.next;
    if (this.finReceived) {
      column = this.finAt!;
      this.ctx.trace('receiver.finDuplicate', { seq: frame.seq, ack: this.ackNumber() });
    } else if (off === 0) {
      this.finAt = this.next;
      this.receiveFin();
    } else if (off > 0 && off % MSS === 0) {
      this.finAt = this.next + off / MSS;
      column = this.finAt;
      this.ctx.trace('receiver.finOutOfOrder', { seq: frame.seq, ack: this.ackNumber() });
    } else {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    }
    this.reply(column, false);
    this.maybeClose();
  }

  private receiveFin(): void {
    this.finReceived = true;
    this.state = 'CLOSE_WAIT';
    this.ctx.trace('receiver.fin', { seq: this.seq(this.next), state: 'CLOSE_WAIT' });
  }

  /** F9: l'applicazione ha letto tutto dopo il FIN del client: il server chiude (il suo FIN). */
  private maybeClose(): void {
    if (this.state !== 'CLOSE_WAIT' || this.readPtr < this.next) return;
    this.state = 'LAST_ACK';
    this.interval = this.cfg.timeout;
    this.sendFin(false);
    this.ctx.startTimer(SERVER_TIMER, this.interval, this.serverColumn());
  }

  /** Colonna dei segmenti del server: quella del SYN o, in chiusura, quella del FIN. */
  private serverColumn(): number {
    return this.state === 'SYN_RCVD' ? SYN_COLUMN : (this.finAt ?? this.next);
  }

  private sendSynAck(retransmission: boolean): void {
    const isn = this.isn!;
    this.ctx.send(
      {
        kind: 'ack',
        seq: 1,
        syn: true,
        ownSeq: 0,
        isn,
        window: this.rwnd() * MSS,
        ...(retransmission ? { retransmission } : {}),
      },
      SYN_COLUMN,
    );
    this.ctx.trace(retransmission ? 'receiver.synAckRetransmit' : 'receiver.sendAck', {
      ack: 1,
      isn,
      rwnd: this.rwnd(),
    });
  }

  private sendFin(retransmission: boolean): void {
    this.cancelDelayedAck();
    const ack = this.ackNumber();
    this.ctx.send(
      {
        kind: 'ack',
        seq: ack,
        fin: true,
        ownSeq: 1,
        window: this.rwnd() * MSS,
        ...(retransmission ? { retransmission } : {}),
      },
      this.serverColumn(),
    );
    this.ctx.trace(retransmission ? 'receiver.finRetransmit' : 'receiver.close', {
      ack,
      ...(retransmission ? {} : { state: 'LAST_ACK' as const }),
    });
  }

  read(): boolean {
    if (this.readPtr >= this.next) return false;
    this.deliverUpTo(this.readPtr + 1);
    // la finestra era chiusa: si avvisa il sender che si è riaperta (aggiornamento della finestra)
    if (this.lastWindow === 0 && this.rwnd() > 0) {
      const ack = this.ackNumber();
      const window = this.rwnd();
      this.lastWindow = window;
      this.cancelDelayedAck();
      this.ctx.trace('receiver.windowUpdate', { ack, rwnd: window });
      this.ctx.send(
        { kind: 'ack', seq: ack, window: window * MSS, windowUpdate: true, ...this.sack() },
        Math.max(0, this.next - 1),
      );
    }
    this.maybeClose();
    return true;
  }

  view(): ReceiverView {
    const outOfOrder = [...this.buffer.keys()].filter((a) => a >= this.next);
    return {
      base: this.next,
      window: this.cfg.window,
      buffered: new Set(outOfOrder),
      read: this.readPtr,
      rwnd: this.rwnd(),
      ...(this.isn === undefined
        ? {}
        : {
            conn: {
              state: this.state,
              isn: this.isn,
              // in LISTEN non c'è ancora un numero atteso
              ...(this.state === 'LISTEN' ? {} : { rcvNxt: this.ackNumber() }),
            },
          }),
    };
  }

  /**
   * F8: l'opzione SACK dell'ACK, se attiva e se ci sono segmenti fuori ordine: i blocchi contigui
   * [inizio, fine) in byte, dal più recente, al più 3. Un array nuovo per ogni ACK.
   */
  private sack(): Pick<Frame, 'sack'> {
    if (!this.cfg.sack || this.arrivals.size === 0) return {};
    const blocks: { start: number; end: number; recent: number }[] = [];
    for (const abs of [...this.arrivals.keys()].sort((a, b) => a - b)) {
      const recent = this.arrivals.get(abs)!;
      const last = blocks[blocks.length - 1];
      if (last && last.end === abs) {
        last.end = abs + 1;
        last.recent = Math.max(last.recent, recent);
      } else blocks.push({ start: abs, end: abs + 1, recent });
    }
    return {
      sack: blocks
        .sort((a, b) => b.recent - a.recent)
        .slice(0, SACK_MAX_BLOCKS)
        .map((b) => [this.seq(b.start), this.seq(b.end)] as const),
    };
  }

  /** Posti liberi nella finestra a partire da rcv_nxt (segmenti). */
  private rwnd(): number {
    return this.readPtr + this.cfg.window - this.next;
  }

  /** I segmenti in ordine avanzano rcv_nxt; con la lettura "subito" sono anche consegnati. */
  private advance(): void {
    const from = this.next;
    while (this.buffer.has(this.next)) this.arrivals.delete(this.next++);
    // F9: il FIN arrivato fuori ordine si accetta quando i dati prima di lui sono tutti arrivati
    if (this.finAt === this.next && !this.finReceived && this.next > from) this.receiveFin();
    // con la lettura lenta i segmenti restano nel buffer: la consegna avviene quando si leggono
    if (this.next === from || this.cfg.readRate !== undefined) return;
    this.deliverUpTo(this.next);
    this.ctx.trace('receiver.deliver', { from, to: this.next });
  }

  private deliverUpTo(end: number): void {
    while (this.readPtr < end) {
      const payload = this.buffer.get(this.readPtr)!;
      this.buffer.delete(this.readPtr);
      this.ctx.deliver(payload);
      this.readPtr++;
    }
  }
}

export const tcp: ProtocolDescriptor = {
  id: 'tcp',
  fixedSeqBits: TCP_SEQ_BITS,
  maxWindow: TCP_MAX_WINDOW,
  safeWindow: () => TCP_MAX_WINDOW,
  createSender: (ctx, cfg) => new TcpSender(ctx, cfg),
  createReceiver: (ctx, cfg) => new TcpReceiver(ctx, cfg),
};
