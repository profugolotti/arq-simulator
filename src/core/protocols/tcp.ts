import type {
  EndpointContext,
  Frame,
  ProtocolConfig,
  ProtocolDescriptor,
  ReceiverProtocol,
  ReceiverView,
  SenderProtocol,
  SenderView,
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

const TIMER = 'tcp';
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

/**
 * TCP affidabile (F5a): numeri in byte, ACK cumulativi del prossimo byte atteso, un solo timer
 * sul segmento più vecchio non riscontrato (RFC 6298), RTO adattivo di Jacobson/Karels con
 * l'algoritmo di Karn, backoff esponenziale e fast retransmit al terzo ACK duplicato.
 * La finestra è fissa (N segmenti): rwnd e cwnd arrivano in F5b.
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

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  canAccept(): boolean {
    return this.nxt < this.una + this.cfg.window;
  }

  accept(payload: number): void {
    const abs = this.nxt++;
    this.payloads.set(abs, payload);
    this.transmit(abs, false);
    if (abs === this.una) this.ctx.startTimer(TIMER, this.rto(), abs);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    const off = distance(byteSeq(this.una), frame.seq);
    const inFlight = this.nxt - this.una;
    if (off === 0) {
      if (inFlight === 0) this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      else this.onDuplicate(frame.seq);
      return;
    }
    if (off < 0 || off % MSS !== 0 || off / MSS > inFlight) {
      // ACK vecchio (superato da uno più recente, per esempio dopo un riordino): non conta
      this.ctx.trace('sender.ackOld', { seq: frame.seq });
      return;
    }
    this.onNewAck(frame.seq, this.una + off / MSS);
  }

  onTimeout(): void {
    if (this.una === this.nxt) return;
    this.ctx.trace('sender.timeout', { abs: this.una });
    // backoff: l'RTO raddoppia fino al tetto (o resta com'è, se l'ha già superato)
    const rto = this.rto();
    this.backedOff = Math.max(rto, Math.min(2 * rto, RTO_MAX));
    this.ctx.trace('sender.rtoBackoff', { rto: this.backedOff });
    // il conteggio dei duplicati continua (coincide con il "dup n" del receiver): se arriva al
    // terzo, il registro spiega perché non c'è la fast retransmit
    this.unaRetransmitted = true;
    this.transmit(this.una, true);
    this.ctx.startTimer(TIMER, this.rto(), this.una);
  }

  view(): SenderView {
    return {
      base: this.una,
      nextSeq: this.nxt,
      window: this.cfg.window,
      acked: new Set(),
      rtt: { srtt: this.srtt, rttvar: this.rttvar, rto: this.rto(), dupAcks: this.dupAcks },
    };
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
    if (this.dupAcks !== DUP_ACK_THRESHOLD) return;
    if (this.unaRetransmitted) {
      this.ctx.trace('sender.fastRetransmitSkipped', { abs: this.una });
      return;
    }
    this.unaRetransmitted = true;
    this.ctx.trace('sender.fastRetransmit', { seq, abs: this.una });
    this.transmit(this.una, true);
    this.ctx.startTimer(TIMER, this.rto(), this.una);
  }

  private onNewAck(seq: number, newUna: number): void {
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
    }
    this.una = newUna;
    this.dupAcks = 0;
    this.unaRetransmitted = false;
    this.backedOff = undefined;
    this.ctx.trace('sender.windowSlide', { from, to: newUna });
    if (this.una === this.nxt) this.ctx.stopTimer(TIMER);
    else this.ctx.startTimer(TIMER, this.rto(), this.una);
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

  private transmit(abs: number, retransmission: boolean): void {
    const seq = byteSeq(abs);
    this.ctx.send({ kind: 'data', seq, payload: this.payloads.get(abs), retransmission }, abs);
    this.ctx.trace(retransmission ? 'sender.retransmit' : 'sender.send', { seq, abs });
    if (retransmission) this.retransmitted.add(abs);
    else this.sentAt.set(abs, this.ctx.now());
  }
}

/**
 * Receiver TCP: conserva i segmenti fuori ordine (entro la finestra) e risponde subito a ogni
 * segmento con l'ACK cumulativo del prossimo byte atteso, rcv_nxt. Se rcv_nxt non avanza, l'ACK
 * è uguale al precedente: è un ACK duplicato. Niente ACK ritardato.
 */
export class TcpReceiver implements ReceiverProtocol {
  /** rcv_nxt come indice di segmento. */
  private next = 0;
  private buffer = new Map<number, number>();
  private lastAck: number | undefined;
  /** Ripetizioni consecutive dell'ultimo ACK inviato. */
  private repeats = 0;

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    const off = distance(byteSeq(this.next), frame.seq);
    let column = this.next;
    if (off % MSS !== 0) {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    } else if (off >= 0 && off / MSS < this.cfg.window) {
      const abs = this.next + off / MSS;
      column = abs;
      if (this.buffer.has(abs)) {
        this.ctx.trace('receiver.tcpDuplicate', { seq: frame.seq, abs, ack: byteSeq(this.next) });
      } else {
        this.buffer.set(abs, frame.payload ?? -1);
        this.ctx.trace(abs === this.next ? 'receiver.accept' : 'receiver.buffer', {
          seq: frame.seq,
          abs,
        });
        this.deliverInOrder();
      }
    } else if (off < 0 && -off / MSS <= this.next) {
      // segmento già consegnato: l'ACK era andato perso o la ritrasmissione era inutile
      column = this.next + off / MSS;
      this.ctx.trace('receiver.tcpDuplicate', {
        seq: frame.seq,
        abs: column,
        ack: byteSeq(this.next),
      });
    } else {
      this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
    }
    const ack = byteSeq(this.next);
    this.repeats = ack === this.lastAck ? this.repeats + 1 : 0;
    this.lastAck = ack;
    this.ctx.trace('receiver.sendAck', { ack });
    const dup = this.repeats > 0 && { duplicate: true, dupCount: this.repeats };
    this.ctx.send({ kind: 'ack', seq: ack, ...dup }, column);
  }

  view(): ReceiverView {
    return { base: this.next, window: this.cfg.window, buffered: new Set(this.buffer.keys()) };
  }

  private deliverInOrder(): void {
    const from = this.next;
    while (this.buffer.has(this.next)) {
      const payload = this.buffer.get(this.next)!;
      this.buffer.delete(this.next);
      this.ctx.deliver(payload);
      this.next++;
    }
    if (this.next !== from) this.ctx.trace('receiver.deliver', { from, to: this.next });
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
