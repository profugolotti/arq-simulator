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
 * Corretto solo se window ≤ 2^(k−1): oltre, il receiver può scambiare un frame vecchio per uno nuovo.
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

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    const { seqBits, window } = this.cfg;
    const inWindow = findAbs(frame.seq, this.base, this.base + window, seqBits);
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
    return { base: this.base, window: this.cfg.window, buffered: new Set(this.buffer.keys()) };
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
  safeWindow: (bits) => modulus(bits) / 2,
  createSender: (ctx, cfg) => new SelectiveRepeatSender(ctx, cfg),
  createReceiver: (ctx, cfg) => new SelectiveRepeatReceiver(ctx, cfg),
};
