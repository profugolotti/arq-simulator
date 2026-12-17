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

describe('Channel avanzato', () => {
  const data = (seq: number) => ({ kind: 'data' as const, seq });

  it('jitter: il viaggio dura T_prop·(1 ± j) e varia da frame a frame', () => {
    const { ch } = setup({ jitter: 0.5, transmissionTime: 2000 });
    const travel = Array.from({ length: 20 }, (_, i) => {
      const f = ch.transmit('sender', data(i % 8), i);
      return f.arriveAt - f.txEnd;
    });
    for (const t of travel) {
      expect(t).toBeGreaterThanOrEqual(500);
      expect(t).toBeLessThanOrEqual(1500);
    }
    expect(new Set(travel.map(Math.round)).size).toBeGreaterThan(10);
  });

  it('jitter: un frame non arriva mai prima di quello partito subito prima', () => {
    const { ch } = setup({ jitter: 0.5, transmissionTime: 50 });
    let last = 0;
    for (let i = 0; i < 200; i++) {
      const f = ch.transmit(i % 2 ? 'receiver' : 'sender', data(i % 8), i);
      if (f.from === 'sender') {
        expect(f.arriveAt).toBeGreaterThanOrEqual(last);
        last = f.arriveAt;
      }
    }
  });

  it('jitter: i frame che arrivano insieme al precedente si elaborano in ordine di invio', () => {
    // l'istante è proprio quello del precedente, non (floor − txEnd) + txEnd arrotondato
    const { ch, scheduler, log } = setup({ jitter: 0.41, transmissionTime: 1000 / 10.33 });
    const sent: number[] = [];
    let together = 0;
    let last = -1;
    for (let i = 0; i < 400; i++) {
      const f = ch.transmit('sender', data(i % 8), i);
      sent.push(f.id);
      if (f.arriveAt === last) together++;
      expect(f.arriveAt).toBeGreaterThanOrEqual(last);
      last = f.arriveAt;
    }
    while (scheduler.runNext());
    expect(together).toBeGreaterThan(50);
    expect(log.map((l) => Number(l.split(/[:@]/)[1]))).toEqual(sent);
  });

  it('jitter: un frame perso sparisce prima del suo arrivo previsto', () => {
    const { ch } = setup({ jitter: 0.5, lossData: 1 });
    for (let i = 0; i < 50; i++) {
      const f = ch.transmit('sender', data(i % 8), i);
      expect(f.lossAt!).toBeGreaterThan(f.txEnd);
      expect(f.lossAt!).toBeLessThan(f.arriveAt);
    }
  });

  it('riordino: il frame ritardato arriva dopo 2–4 T_tx in più ed è superato dai successivi', () => {
    const { scheduler, ch, log } = setup({ reorder: 1, transmissionTime: 100 });
    const f = ch.transmit('sender', data(0), 0);
    expect(f.reordered).toBe(true);
    const extra = f.arriveAt - (f.txEnd + 1000);
    expect(extra).toBeGreaterThanOrEqual(200);
    expect(extra).toBeLessThanOrEqual(400);
    ch.config.reorder = 0;
    for (let i = 1; i <= 4; i++) ch.transmit('sender', data(i), i);
    scheduler.runUntil(10_000);
    // il primo frame arriva dopo almeno uno dei successivi
    expect(log.indexOf('arrive:1@' + f.arriveAt)).toBeGreaterThan(0);
  });

  it('riordino: vale anche per gli ACK, con unità il T_tx dei frame dati', () => {
    const { ch } = setup({ reorder: 1, transmissionTime: 100, ackTransmissionTime: 0 });
    const a = ch.transmit('receiver', { kind: 'ack', seq: 0 }, 0);
    expect(a.reordered).toBe(true);
    expect(a.arriveAt - 1000).toBeGreaterThanOrEqual(200);
  });

  it('i frame ritardati e le copie non frenano i successivi', () => {
    const { ch } = setup({ reorder: 1, duplicate: 1, transmissionTime: 100 });
    ch.transmit('sender', data(0), 0);
    ch.config.reorder = 0;
    ch.config.duplicate = 0;
    const g = ch.transmit('sender', data(1), 1);
    expect(g.arriveAt).toBe(200 + 1000);
  });

  it('duplicazione: una copia con la stessa identità, 0,2–1 T_prop dopo l’originale', () => {
    const sent: Flight[] = [];
    const { scheduler, ch, log } = setup({ duplicate: 1, transmissionTime: 100 });
    const original = ch.transmit('sender', data(0), 0);
    sent.push(...ch.flights());
    expect(sent).toHaveLength(2);
    const copy = sent.find((f) => f.copy)!;
    expect(copy.attempt).toBe(1);
    expect(copy.column).toBe(0);
    expect(copy.frame).toEqual(original.frame);
    expect(copy.arriveAt - original.arriveAt).toBeGreaterThanOrEqual(200);
    expect(copy.arriveAt - original.arriveAt).toBeLessThanOrEqual(1000);
    // la copia non conta come trasmissione e non occupa la stazione
    const next = ch.transmit('sender', data(0), 0);
    expect(next.attempt).toBe(2);
    expect(next.txStart).toBe(100);
    scheduler.runUntil(10_000);
    expect(log.filter((l) => l.startsWith('arrive'))).toHaveLength(4);
  });

  it('duplicazione: le regole programmate valgono solo per l’originale', () => {
    const { scheduler, ch, log } = setup({ duplicate: 1 });
    ch.addRule({ match: () => true, action: 'drop', once: false });
    ch.transmit('sender', data(0), 0);
    scheduler.runUntil(10_000);
    expect(log.map((l) => l.split(':')[0])).toEqual(['lost', 'arrive']);
  });

  it('stessa identità, stessa sorte: jitter, riordino e copie non dipendono dall’ordine di invio', () => {
    const cfg = { jitter: 0.3, reorder: 0.3, duplicate: 0.3, transmissionTime: 0 };
    const a = setup(cfg);
    const b = setup(cfg);
    const fa = [0, 1, 2, 3].map((i) => a.ch.transmit('sender', data(i), i));
    const fb = [3, 2, 1, 0].map((i) => b.ch.transmit('sender', data(i), i)).reverse();
    // senza il vincolo d'ordine (T_tx = 0, stesso istante) gli arrivi dipendono solo dal frame,
    // tranne che per la correzione che impedisce il sorpasso: confrontiamo riordino e copie
    expect(fa.map((f) => f.reordered ?? false)).toEqual(fb.map((f) => f.reordered ?? false));
    const copies = (x: typeof a) =>
      x.ch
        .flights()
        .filter((f) => f.copy)
        .map((f) => f.column)
        .sort();
    expect(copies(a)).toEqual(copies(b));
  });

  describe('collo di bottiglia (tail drop)', () => {
    const tx = (ch: Channel, n: number) =>
      Array.from({ length: n }, (_, i) => ch.transmit('sender', data(i), i));

    it('con K = 2 accetta il frame in trasmissione e 2 in coda, scarta gli altri', () => {
      const { scheduler, ch, log } = setup({ transmissionTime: 100, bottleneckBuffer: 2 });
      const f = tx(ch, 5);
      expect(f.map((x) => x.overflow ?? false)).toEqual([false, false, false, true, true]);
      expect(f.slice(0, 3).map((x) => x.txStart)).toEqual([0, 100, 200]);
      // gli scartati non occupano la linea e spariscono subito, in un evento a parte
      expect(f[3]).toMatchObject({ txStart: 0, txEnd: 0, lossAt: 0 });
      expect(log).toEqual([]);
      scheduler.runUntil(0);
      expect(log).toEqual(['lost:4@0', 'lost:5@0']);
      scheduler.runUntil(5000);
      expect(log.filter((l) => l.startsWith('arrive'))).toEqual([
        'arrive:1@1100',
        'arrive:2@1200',
        'arrive:3@1300',
      ]);
    });

    it('quando un frame inizia la trasmissione si libera un posto in coda', () => {
      const { scheduler, ch } = setup({ transmissionTime: 100, bottleneckBuffer: 2 });
      tx(ch, 3);
      expect(ch.queued('sender')).toBe(2);
      expect(ch.transmit('sender', data(3), 3).overflow).toBeTruthy();
      scheduler.runUntil(100);
      // a t = 100 il secondo frame trasmette: in coda resta solo il terzo
      expect(ch.queued('sender')).toBe(1);
      const g = ch.transmit('sender', data(4), 4);
      expect(g.overflow).toBeUndefined();
      expect(g.txStart).toBe(300);
    });

    it('con K = 0 passa solo il frame che trova la linea libera', () => {
      const { ch } = setup({ transmissionTime: 100, bottleneckBuffer: 0 });
      expect(tx(ch, 3).map((x) => x.overflow ?? false)).toEqual([false, true, true]);
    });

    it('gli ACK del receiver non sono mai scartati', () => {
      const { ch } = setup({ transmissionTime: 100, bottleneckBuffer: 0 });
      const acks = [0, 1, 2].map((i) => ch.transmit('receiver', { kind: 'ack', seq: i }, i));
      expect(acks.every((a) => !a.overflow)).toBe(true);
    });

    it('lo scarto conta come trasmissione ma non consuma i guasti programmati', () => {
      const { scheduler, ch, log } = setup({ transmissionTime: 100, bottleneckBuffer: 0 });
      ch.addRule({ match: (f) => f.column === 1, action: 'drop', once: true });
      tx(ch, 2); // il frame 1 è scartato dalla coda
      scheduler.runUntil(200);
      const again = ch.transmit('sender', data(1), 1);
      expect(again.attempt).toBe(2);
      scheduler.runUntil(5000);
      // id 2 scartato dalla coda; la regola colpisce la seconda trasmissione (id 3), non la prima
      expect(log.map((l) => l.split('@')[0]).sort()).toEqual(['arrive:1', 'lost:2', 'lost:3']);
    });

    it('gli scarti non cambiano la sorte casuale dei frame accettati', () => {
      const cfg = { transmissionTime: 100, lossData: 0.5, jitter: 0.3, reorder: 0.3 };
      const a = setup(cfg);
      const b = setup({ ...cfg, bottleneckBuffer: 1 });
      const fa = tx(a.ch, 2);
      const fb = tx(b.ch, 4);
      expect(fb.map((x) => x.overflow ?? false)).toEqual([false, false, true, true]);
      expect(fb.slice(0, 2).map((x) => [x.arriveAt, x.lossAt, x.reordered])).toEqual(
        fa.map((x) => [x.arriveAt, x.lossAt, x.reordered]),
      );
    });

    it('senza buffer impostato la coda è illimitata', () => {
      const { ch } = setup({ transmissionTime: 100 });
      expect(tx(ch, 50).some((x) => x.overflow)).toBe(false);
    });
  });
});
