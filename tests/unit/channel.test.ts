import { describe, expect, it } from 'vitest';
import { Channel, type Flight } from '../../src/channel/channel';
import { createRng } from '../../src/core/rng';
import { Scheduler } from '../../src/core/scheduler';

function setup(cfg: Partial<ConstructorParameters<typeof Channel>[2]> = {}) {
  const scheduler = new Scheduler();
  const log: string[] = [];
  const at = (tag: string) => (f: Flight) => log.push(`${tag}:${f.id}@${scheduler.now}`);
  const ch = new Channel(
    scheduler,
    createRng(1),
    { propagationDelay: 1000, transmissionTime: 0, lossData: 0, lossAck: 0, ...cfg },
    {
      onSent: () => {},
      onArrive: at('arrive'),
      onLost: at('lost'),
      onDropped: at('drop'),
      onRetimed: () => {},
    },
  );
  return { scheduler, ch, log };
}

describe('Channel', () => {
  it('consegna dopo il ritardo di propagazione', () => {
    const { scheduler, ch, log } = setup();
    ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    scheduler.runUntil(999);
    expect(log).toEqual([]);
    scheduler.runUntil(1000);
    expect(log).toEqual(['arrive:1@1000']);
  });

  it('il tempo di trasmissione serializza i frame sulla stessa direzione', () => {
    const { scheduler, ch, log } = setup({ transmissionTime: 100 });
    ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    ch.transmit('sender', { kind: 'data', seq: 1 }, 1);
    ch.transmit('receiver', { kind: 'ack', seq: 0 }, 0);
    scheduler.runUntil(5000);
    expect(log).toEqual(['arrive:1@1100', 'arrive:3@1100', 'arrive:2@1200']);
  });

  it('con probabilità di perdita 1 il frame va perso a metà strada', () => {
    const { scheduler, ch, log } = setup({ lossData: 1 });
    const f = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    expect(f.lossAt).toBeGreaterThan(0);
    expect(f.lossAt).toBeLessThan(1000);
    scheduler.runUntil(5000);
    expect(log[0]).toMatch(/^lost:1@/);
  });

  it('la perdita dati non coinvolge gli ACK', () => {
    const { scheduler, ch, log } = setup({ lossData: 1 });
    ch.transmit('receiver', { kind: 'ack', seq: 0 }, 0);
    scheduler.runUntil(5000);
    expect(log).toEqual(['arrive:1@1000']);
  });

  it('drop elimina un frame in volo', () => {
    const { scheduler, ch, log } = setup();
    const f = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    scheduler.runUntil(300);
    expect(ch.drop(f.id)).toBe(true);
    expect(ch.drop(f.id)).toBe(false);
    scheduler.runUntil(5000);
    expect(log).toEqual(['drop:1@300']);
  });

  it('retime durante L/R accelera solo il viaggio: niente arrivo prima dell’ultimo bit', () => {
    const { scheduler, ch } = setup({ propagationDelay: 1500, transmissionTime: 1500 });
    const f = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    scheduler.runUntil(300);
    ch.retime(f.id, 2);
    ch.retime(f.id, 2);
    expect(f.txEnd).toBe(1500);
    // restavano 1500 ms di propagazione dopo txEnd: ×4 → 375 ms
    expect(f.arriveAt).toBe(1875);
  });

  it('un frame perso sparisce dopo essere uscito tutto, a metà strada circa', () => {
    const { ch } = setup({ propagationDelay: 1500, transmissionTime: 1500, lossData: 1 });
    const f = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    expect(f.lossAt).toBeGreaterThanOrEqual(1500 + 1500 * 0.35);
    expect(f.lossAt).toBeLessThanOrEqual(1500 + 1500 * 0.65);
  });

  it('retime accelera il tempo restante', () => {
    const { scheduler, ch, log } = setup();
    const f = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    scheduler.runUntil(200);
    ch.retime(f.id, 2); // restano 800 ms → 400 ms
    scheduler.runUntil(5000);
    expect(log).toEqual(['arrive:1@600']);
  });

  it('le regole di guasto "once" si applicano una sola volta', () => {
    const { scheduler, ch, log } = setup();
    ch.addRule({ match: (f) => f.frame.seq === 0, action: 'drop', once: true });
    ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    scheduler.runUntil(5000);
    expect(log.map((l) => l.split(':')[0])).toEqual(['lost', 'arrive']);
  });

  it('conta le trasmissioni di ogni frame per stazione, tipo e colonna', () => {
    const { ch } = setup();
    const a = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    const b = ch.transmit('sender', { kind: 'data', seq: 0 }, 0);
    const c = ch.transmit('receiver', { kind: 'ack', seq: 0 }, 0);
    const d = ch.transmit('sender', { kind: 'data', seq: 1 }, 1);
    expect([a.attempt, b.attempt, c.attempt, d.attempt]).toEqual([1, 2, 1, 1]);
  });
});
