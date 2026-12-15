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
import { toSeq } from '../seq';

const TIMER = 'saw';
const BITS = 1; // bit alternato: numeri di sequenza 0, 1

/** Stop-and-Wait con bit alternato (rdt 3.0 di Kurose-Ross). */
export class StopAndWaitSender implements SenderProtocol {
  private base = 0;
  private outstanding = false;
  private payload = 0;

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  canAccept(): boolean {
    return !this.outstanding;
  }

  accept(payload: number): void {
    this.payload = payload;
    this.outstanding = true;
    this.transmit(false);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    if (this.outstanding && frame.seq === toSeq(this.base, BITS)) {
      this.ctx.stopTimer(TIMER);
      this.ctx.trace('sender.ackAccepted', { seq: frame.seq, abs: this.base });
      this.outstanding = false;
      this.base++;
      this.ctx.trace('sender.windowSlide', { from: this.base - 1, to: this.base });
    } else {
      this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
    }
  }

  onTimeout(): void {
    if (!this.outstanding) return;
    this.ctx.trace('sender.timeout', { abs: this.base });
    this.transmit(true);
  }

  view(): SenderView {
    return {
      base: this.base,
      nextSeq: this.base + (this.outstanding ? 1 : 0),
      window: 1,
      acked: new Set(),
    };
  }

  private transmit(retransmission: boolean): void {
    const seq = toSeq(this.base, BITS);
    this.ctx.send({ kind: 'data', seq, payload: this.payload, retransmission }, this.base);
    this.ctx.trace(retransmission ? 'sender.retransmit' : 'sender.send', { seq, abs: this.base });
    this.ctx.startTimer(TIMER, this.cfg.timeout, this.base);
  }
}

export class StopAndWaitReceiver implements ReceiverProtocol {
  private expected = 0;

  constructor(private readonly ctx: EndpointContext) {}

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    const fresh = frame.seq === toSeq(this.expected, BITS);
    if (fresh) {
      this.ctx.trace('receiver.accept', { seq: frame.seq, abs: this.expected });
      this.ctx.deliver(frame.payload ?? -1);
      this.expected++;
    } else {
      this.ctx.trace('receiver.duplicate', { seq: frame.seq, abs: this.expected - 1 });
    }
    // si riscontra sempre il numero ricevuto: un ACK duplicato fa capire al sender che il frame è arrivato
    this.ctx.send(
      { kind: 'ack', seq: frame.seq, ...(!fresh && { duplicate: true }) },
      this.expected - 1,
    );
  }

  view(): ReceiverView {
    return { base: this.expected, window: 1, buffered: new Set() };
  }
}

export const stopAndWait: ProtocolDescriptor = {
  id: 'saw',
  fixedSeqBits: BITS,
  fixedWindow: 1,
  fixedReceiverWindow: 1,
  safeWindow: () => 1,
  createSender: (ctx, cfg) => new StopAndWaitSender(ctx, cfg),
  createReceiver: (ctx) => new StopAndWaitReceiver(ctx),
};
