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
import { findAbs, modulus, toSeq } from '../seq';

const timerId = (abs: number): string => `sr:${abs}`;

/**
 * Selective Repeat (Kurose-Ross): un timer per ogni frame, ACK individuali,
 * il receiver conserva nel buffer i frame fuori ordine che cadono nella sua finestra.
 * Corretto solo se N + W_r ≤ 2^k (con W_r = N: N ≤ 2^(k−1)): oltre, il receiver può scambiare
 * un frame vecchio per uno nuovo.
 *
 * Finestra del receiver W_r < N: il sender può trasmettere frame oltre la finestra del receiver,
 * e un frame "avanti" può avere lo stesso numero di uno vecchio già consegnato. Il receiver non
 * li distingue, quindi a ogni frame fuori finestra risponde con un ACK cumulativo dell'ultimo
 * frame consegnato in ordine (come Go-Back-N): vale per entrambi i casi.
 */
export class SelectiveRepeatSender implements SenderProtocol {
  private base = 0;
  private nextSeq = 0;
  private payloads = new Map<number, number>();
  private acked = new Set<number>();

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  canAccept(): boolean {
    return this.nextSeq < this.base + this.cfg.window;
  }

  accept(payload: number): void {
    const abs = this.nextSeq++;
    this.payloads.set(abs, payload);
    this.transmit(abs, false);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    if (frame.cumulative) {
      this.onCumulativeAck(frame);
      return;
    }
    const abs = findAbs(frame.seq, this.base, this.nextSeq, this.cfg.seqBits);
    if (abs === undefined || this.acked.has(abs)) {
      this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      return;
    }
    this.ctx.stopTimer(timerId(abs));
    this.acked.add(abs);
    this.ctx.trace('sender.ackAccepted', { seq: frame.seq, abs });
    if (abs === this.base) {
      const from = this.base;
      while (this.acked.has(this.base)) {
        this.acked.delete(this.base);
        this.payloads.delete(this.base);
        this.base++;
      }
      this.ctx.trace('sender.windowSlide', { from, to: this.base });
    }
  }

  /** ACK cumulativo: riscontra tutti i frame fino a quello indicato compreso. */
  private onCumulativeAck(frame: Frame): void {
    // base − 1: il receiver ripete un riscontro che il sender ha già (N + 1 ≤ 2^k numeri distinti)
    const abs = findAbs(frame.seq, this.base - 1, this.nextSeq, this.cfg.seqBits);
    if (abs === undefined || abs < this.base) {
      this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      return;
    }
    const from = this.base;
    this.ctx.trace('sender.ackCumulative', { seq: frame.seq, abs, from });
    for (let a = from; a <= abs; a++) {
      this.ctx.stopTimer(timerId(a));
      this.acked.add(a);
    }
    while (this.acked.has(this.base)) {
      this.acked.delete(this.base);
      this.payloads.delete(this.base);
      this.base++;
    }
    this.ctx.trace('sender.windowSlide', { from, to: this.base });
  }

  onTimeout(id: string): void {
    const abs = Number(id.slice(3));
    if (abs < this.base || abs >= this.nextSeq || this.acked.has(abs)) return;
    this.ctx.trace('sender.timeout', { abs });
    this.transmit(abs, true);
  }

  view(): SenderView {
    return {
      base: this.base,
      nextSeq: this.nextSeq,
      window: this.cfg.window,
      acked: new Set(this.acked),
    };
  }

  private transmit(abs: number, retransmission: boolean): void {
    const seq = toSeq(abs, this.cfg.seqBits);
    this.ctx.send({ kind: 'data', seq, payload: this.payloads.get(abs), retransmission }, abs);
    this.ctx.trace(retransmission ? 'sender.retransmit' : 'sender.send', { seq, abs });
    this.ctx.startTimer(timerId(abs), this.cfg.timeout, abs);
  }
}

export class SelectiveRepeatReceiver implements ReceiverProtocol {
  private base = 0;
  private buffer = new Map<number, number>();

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  /** W_r: finestra del receiver (assente = N). */
  private get receiverWindow(): number {
    return this.cfg.receiverWindow ?? this.cfg.window;
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    const { seqBits, window } = this.cfg;
    const wr = this.receiverWindow;
    const inWindow = findAbs(frame.seq, this.base, this.base + wr, seqBits);
    if (inWindow !== undefined) {
      const dup = this.buffer.has(inWindow);
      if (dup) {
        this.ctx.trace('receiver.duplicate', { seq: frame.seq, abs: inWindow });
      } else {
        this.buffer.set(inWindow, frame.payload ?? -1);
        this.ctx.trace(inWindow === this.base ? 'receiver.accept' : 'receiver.buffer', {
          seq: frame.seq,
          abs: inWindow,
        });
      }
      this.ctx.send({ kind: 'ack', seq: frame.seq, ...(dup && { duplicate: true }) }, inWindow);
      this.deliverInOrder();
      return;
    }
    if (wr < window) {
      // vecchio o avanti? non si può sapere: ACK cumulativo dell'ultimo frame consegnato in ordine
      const last = this.base - 1;
      if (last < 0) {
        // niente ancora consegnato: non può essere vecchio, è avanti
        this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
        return;
      }
      const ack = toSeq(last, seqBits);
      this.ctx.trace('receiver.cumulativeAck', { seq: frame.seq, abs: this.base, ack });
      this.ctx.send({ kind: 'ack', seq: ack, cumulative: true }, last);
      return;
    }
    const old = findAbs(frame.seq, this.base - window, this.base, seqBits);
    if (old !== undefined) {
      // già consegnato: l'ACK precedente è andato perso, va ripetuto
      this.ctx.trace('receiver.duplicate', { seq: frame.seq, abs: old });
      this.ctx.send({ kind: 'ack', seq: frame.seq, duplicate: true }, old);
      return;
    }
    this.ctx.trace('receiver.outOfWindow', { seq: frame.seq });
  }

  view(): ReceiverView {
    return { base: this.base, window: this.receiverWindow, buffered: new Set(this.buffer.keys()) };
  }

  private deliverInOrder(): void {
    const from = this.base;
    while (this.buffer.has(this.base)) {
      const payload = this.buffer.get(this.base)!;
      this.buffer.delete(this.base);
      this.ctx.deliver(payload);
      this.base++;
    }
    if (this.base !== from) this.ctx.trace('receiver.deliver', { from, to: this.base });
  }
}

export const selectiveRepeat: ProtocolDescriptor = {
  id: 'sr',
  // N + W_r ≤ 2^k; con W_r = N (default) N ≤ 2^(k−1)
  safeWindow: (bits, receiverWindow) =>
    receiverWindow === undefined ? modulus(bits) / 2 : modulus(bits) - receiverWindow,
  createSender: (ctx, cfg) => new SelectiveRepeatSender(ctx, cfg),
  createReceiver: (ctx, cfg) => new SelectiveRepeatReceiver(ctx, cfg),
};
