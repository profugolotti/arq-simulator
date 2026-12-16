import type {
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

const TIMER = 'tcp';
const PERSIST = 'persist';
const M = modulus(TCP_SEQ_BITS);

const computeRto = (srtt: number, rttvar: number): number => srtt + Math.max(CLOCK_G, 4 * rttvar);

/** Numero di sequenza (primo byte) del segmento di indice `abs`. */
const byteSeq = (abs: number): number => toSeq(abs * MSS, TCP_SEQ_BITS);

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

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {
    this.cc = cfg.congestion ?? 'none';
    this.sackOn = cfg.sack === true;
    this.ssthresh = cfg.window;
    this.rwnd = cfg.window;
  }

  canAccept(): boolean {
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
      this.ctx.trace('sender.persistProbe', { seq: byteSeq(abs), abs });
      this.transmit(abs, false, true);
      this.ctx.startTimer(PERSIST, this.persistInterval, abs, 'persist');
      return;
    }
    this.transmit(abs, false);
    if (abs === this.una) this.ctx.startTimer(TIMER, this.rto(), abs);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    const off = distance(byteSeq(this.una), frame.seq);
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
    if (this.una === this.nxt) return;
    this.ctx.trace('sender.timeout', { abs: this.una });
    // backoff: l'RTO raddoppia fino al tetto (o resta com'è, se l'ha già superato)
    const rto = this.rto();
    this.backedOff = Math.max(rto, Math.min(2 * rto, RTO_MAX));
    this.ctx.trace('sender.rtoBackoff', { rto: this.backedOff });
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
    };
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
    this.ctx.trace('sender.persistProbe', { seq: byteSeq(this.una), abs: this.una });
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
    if (this.una === this.nxt) this.ctx.stopTimer(TIMER);
    else this.ctx.startTimer(TIMER, this.rto(), this.una);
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
    const una = byteSeq(this.una);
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
      this.ctx.trace('sender.sackRetransmit', { seq: byteSeq(a), abs: a });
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
    const r = this.ctx.now() - (this.sentAt.get(last) ?? this.ctx.now());
    if (this.srtt === undefined || this.rttvar === undefined) {
      this.srtt = r;
      this.rttvar = r / 2;
    } else {
      // prima RTTVAR, con la SRTT vecchia; poi SRTT
      this.rttvar = 0.75 * this.rttvar + 0.25 * Math.abs(this.srtt - r);
      this.srtt = 0.875 * this.srtt + 0.125 * r;
    }
    this.ctx.trace('sender.rttSample', {
      abs: last,
      rtt: r,
      srtt: this.srtt,
      rttvar: this.rttvar,
      rto: computeRto(this.srtt, this.rttvar),
    });
  }

  private transmit(abs: number, retransmission: boolean, probe = false): void {
    const seq = byteSeq(abs);
    this.ctx.send(
      {
        kind: 'data',
        seq,
        payload: this.payloads.get(abs),
        retransmission,
        ...(probe ? { probe } : {}),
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

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    const off = distance(byteSeq(this.next), frame.seq);
    let column = this.next;
    let full = false;
    if (off % MSS !== 0) {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    } else if (off >= 0 && off / MSS < this.rwnd()) {
      const abs = this.next + off / MSS;
      column = abs;
      // F8: anche un duplicato rende recente il suo blocco (RFC 2018)
      if (abs > this.next) this.arrivals.set(abs, ++this.arrivalCount);
      if (this.buffer.has(abs)) {
        this.ctx.trace('receiver.tcpDuplicate', { seq: frame.seq, abs, ack: byteSeq(this.next) });
      } else {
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
        ack: byteSeq(this.next),
      });
    } else if (off >= 0 && this.rwnd() === 0) {
      // buffer pieno (per esempio la sonda del persist timer): scartato, si annuncia rwnd = 0
      full = true;
      column = this.next + off / MSS;
      this.ctx.trace('receiver.full', { seq: frame.seq, abs: column });
    } else {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    }
    const ack = byteSeq(this.next);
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

  read(): boolean {
    if (this.readPtr >= this.next) return false;
    this.deliverUpTo(this.readPtr + 1);
    // la finestra era chiusa: si avvisa il sender che si è riaperta (aggiornamento della finestra)
    if (this.lastWindow === 0 && this.rwnd() > 0) {
      const ack = byteSeq(this.next);
      const window = this.rwnd();
      this.lastWindow = window;
      this.ctx.trace('receiver.windowUpdate', { ack, rwnd: window });
      this.ctx.send(
        { kind: 'ack', seq: ack, window: window * MSS, windowUpdate: true, ...this.sack() },
        Math.max(0, this.next - 1),
      );
    }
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
        .map((b) => [byteSeq(b.start), byteSeq(b.end)] as const),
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
