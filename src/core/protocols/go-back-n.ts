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

const TIMER = 'gbn';

/**
 * Go-Back-N (Kurose-Ross): un solo timer, associato al frame più vecchio non riscontrato;
 * ACK cumulativi; allo scadere del timer si ritrasmettono tutti i frame in volo.
 */
export class GoBackNSender implements SenderProtocol {
  private base = 0;
  private nextSeq = 0;
  private payloads = new Map<number, number>();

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
    if (abs === this.base) this.ctx.startTimer(TIMER, this.cfg.timeout, this.base);
  }

  onFrame(frame: Frame): void {
    if (frame.kind !== 'ack') return;
    // ACK cumulativo: riscontra tutto fino al frame con quel numero, se è in volo
    const abs = findAbs(frame.seq, this.base, this.nextSeq, this.cfg.seqBits);
    if (abs === undefined) {
      this.ctx.trace('sender.ackIgnored', { seq: frame.seq });
      return;
    }
    const from = this.base;
    this.ctx.trace(abs > from ? 'sender.ackCumulative' : 'sender.ackAccepted', {
      seq: frame.seq,
      abs,
      from,
    });
    for (let a = from; a <= abs; a++) this.payloads.delete(a);
    this.base = abs + 1;
    this.ctx.trace('sender.windowSlide', { from, to: this.base });
    if (this.base === this.nextSeq) this.ctx.stopTimer(TIMER);
    else this.ctx.startTimer(TIMER, this.cfg.timeout, this.base);
  }

  onTimeout(): void {
    if (this.base === this.nextSeq) return;
    this.ctx.trace('sender.timeout', { abs: this.base });
    for (let a = this.base; a < this.nextSeq; a++) this.transmit(a, true);
    // dopo le ritrasmissioni: il timer parte quando il frame base è uscito di nuovo
    this.ctx.startTimer(TIMER, this.cfg.timeout, this.base);
  }

  view(): SenderView {
    return { base: this.base, nextSeq: this.nextSeq, window: this.cfg.window, acked: new Set() };
  }

  private transmit(abs: number, retransmission: boolean): void {
    const seq = toSeq(abs, this.cfg.seqBits);
    this.ctx.send({ kind: 'data', seq, payload: this.payloads.get(abs), retransmission }, abs);
    this.ctx.trace(retransmission ? 'sender.retransmit' : 'sender.send', { seq, abs });
  }
}

export class GoBackNReceiver implements ReceiverProtocol {
  private expected = 0;

  constructor(
    private readonly ctx: EndpointContext,
    private readonly cfg: ProtocolConfig,
  ) {}

  onFrame(frame: Frame): void {
    if (frame.kind !== 'data') return;
    if (frame.seq === toSeq(this.expected, this.cfg.seqBits)) {
      this.ctx.trace('receiver.accept', { seq: frame.seq, abs: this.expected });
      this.ctx.deliver(frame.payload ?? -1);
      this.ctx.send({ kind: 'ack', seq: frame.seq }, this.expected);
      this.expected++;
    } else {
      // fuori ordine: scartato, si ripete l'ACK dell'ultimo frame ricevuto in ordine
      const m = modulus(this.cfg.seqBits);
      const last = this.expected - 1;
      const ack = (last + m) % m;
      this.ctx.trace('receiver.outOfOrder', { seq: frame.seq, abs: this.expected, ack });
      this.ctx.send({ kind: 'ack', seq: ack, duplicate: true }, last);
    }
  }

  view(): ReceiverView {
    return { base: this.expected, window: 1, buffered: new Set() };
  }
}

export const goBackN: ProtocolDescriptor = {
  id: 'gbn',
  safeWindow: (bits) => modulus(bits) - 1,
  fixedReceiverWindow: 1,
  createSender: (ctx, cfg) => new GoBackNSender(ctx, cfg),
  createReceiver: (ctx, cfg) => new GoBackNReceiver(ctx, cfg),
};
