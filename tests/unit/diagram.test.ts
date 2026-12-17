import { describe, expect, it } from 'vitest';
import { Simulation } from '../../src/core';
import {
  DiagramModel,
  frameShape,
  layoutLabels,
  tailAt,
  type DiagramFrame,
} from '../../src/ui/diagram-model';
import { lastOfBursts, seqWindow, timeoutLanes } from '../../src/ui/diagram';
import type { DiagramTimer } from '../../src/ui/diagram-model';
import { dropData, dropWhen, isLastAck, makeSim } from '../helpers';

/** Modello alimentato da tutti gli eventi della simulazione. */
function modelOf(sim: Simulation): DiagramModel {
  const m = new DiagramModel(sim.config.channel.propagationDelay);
  sim.bus.subscribe((e) => m.push(e));
  return m;
}

const lossScenario = (protocol: 'gbn' | 'sr') => {
  const sim = makeSim({
    protocol,
    seqBits: 3,
    window: 4,
    channel: {
      propagationDelay: 1000,
      transmissionTime: 100,
      ackTransmissionTime: 0,
      lossData: 0,
      lossAck: 0,
    },
  });
  const m = modelOf(sim);
  sim.addFault(dropData(1));
  sim.offer(4);
  sim.runUntilIdle();
  return { sim, m };
};

const frame = (over: Partial<DiagramFrame>): DiagramFrame => ({
  id: 1,
  kind: 'data',
  from: 'sender',
  seq: 0,
  column: 0,
  retx: false,
  dup: false,
  copy: false,
  sentAt: 0,
  txStart: 0,
  txEnd: 100,
  breaks: [],
  ...over,
});

describe('diagramma: modello dagli eventi', () => {
  it('Go-Back-N, frame 1 perso: ACK 0 duplicati, timeout, ritrasmissione di 1, 2, 3', () => {
    const { m } = lossScenario('gbn');
    const data = m.frames.filter((f) => f.kind === 'data');
    expect(data.filter((f) => f.retx).map((f) => f.column)).toEqual([1, 2, 3]);
    expect(data.find((f) => f.column === 1 && !f.retx)?.end?.reason).toBe('lost');
    const dups = m.frames.filter((f) => f.kind === 'ack' && f.dup);
    expect(dups.map((f) => f.seq)).toEqual([0, 0]);
    expect(m.notes.filter((n) => n.code === 'receiver.outOfOrder')).toHaveLength(2);
    // un solo timer, riavviato da ogni ACK nuovo: scade una volta
    expect(new Set(m.timers.map((t) => t.lane))).toEqual(new Set([0]));
    expect(m.timers.filter((t) => t.end?.reason === 'timeout')).toHaveLength(1);
    expect(m.timers.some((t) => t.end?.reason === 'restarted')).toBe(true);
  });

  it('Selective Repeat, frame 1 perso: 2 e 3 nel buffer, si ritrasmette solo 1', () => {
    const { m } = lossScenario('sr');
    expect(m.frames.filter((f) => f.retx).map((f) => f.column)).toEqual([1]);
    expect(m.notes.filter((n) => n.code === 'receiver.buffer').map((n) => n.params.abs)).toEqual([
      2, 3,
    ]);
    const deliver = m.notes.filter((n) => n.code === 'receiver.deliver');
    expect(deliver.at(-1)?.params).toMatchObject({ from: 1, to: 4 });
    // un timer per frame: corsie diverse per timer attivi insieme
    expect(Math.max(...m.timers.map((t) => t.lane))).toBeGreaterThan(0);
    const timeout = m.timers.find((t) => t.end?.reason === 'timeout');
    expect(timeout?.column).toBe(1);
    // il timer del frame 1 parte quando il frame è uscito (fine di L/R)
    const first1 = m.frames.find((f) => f.column === 1 && !f.retx)!;
    expect(timeout?.start).toBe(first1.txEnd);
  });

  it('finestre: base del sender dagli spostamenti, atteso del receiver dalle consegne', () => {
    const { m } = lossScenario('gbn');
    const sender = m.windows.filter((w) => w.side === 'sender').map((w) => w.base);
    const receiver = m.windows.filter((w) => w.side === 'receiver').map((w) => w.base);
    expect(sender).toEqual([0, 1, 2, 3, 4]);
    expect(receiver).toEqual([0, 1, 2, 3, 4]);
  });

  it('non mostra il futuro: la perdita compare solo quando accade', () => {
    const sim = makeSim({
      protocol: 'saw',
      channel: { propagationDelay: 1000, transmissionTime: 100, lossData: 1, lossAck: 0 },
    });
    const m = modelOf(sim);
    sim.offer(1);
    sim.advanceBy(300);
    const f = m.frames[0]!;
    expect(f.end).toBeUndefined();
    const shape = frameShape(f, 1000, sim.now)!;
    expect(shape.end).toBeUndefined();
    expect(shape.until).toBe(300);
    sim.advanceBy(1000);
    expect(m.frames[0]!.end?.reason).toBe('lost');
    expect(frameShape(m.frames[0]!, 1000, sim.now)!.end).toBe('lost');
    // i timer non si disegnano prima del loro avvio vero
    expect(m.timers[0]!.start).toBe(100);
  });
});

describe('diagramma: contorno dei frame', () => {
  it('durante la trasmissione la testa avanza e la coda resta sulla stazione', () => {
    const s = frameShape(frame({}), 1000, 50)!;
    expect(s.head).toEqual([
      [0, 0],
      [50, 0.05],
    ]);
    expect(s.tail).toEqual([
      [0, 0],
      [50, 0],
    ]);
  });

  it('frame arrivato: la testa tocca il receiver a T_prop, la coda a T_tx + T_prop', () => {
    const f = frame({ end: { t: 1100, reason: 'arrived' } });
    const s = frameShape(f, 1000, 5000)!;
    expect(s.until).toBe(1100);
    expect(s.end).toBe('arrived');
    expect(s.head.map(([t, x]) => [t, +x.toFixed(6)])).toEqual([
      [0, 0],
      [100, 0.1],
      [1000, 1],
      [1100, 1],
    ]);
    expect(s.tail).toEqual([
      [0, 0],
      [100, 0],
      [1100, 1],
    ]);
  });

  it('accelerato ×2 a metà strada: la pendenza cambia e arriva prima', () => {
    const f = frame({ breaks: [{ at: 600, factor: 2 }], end: { t: 850, reason: 'arrived' } });
    expect(tailAt(f, 1000, 600)).toBeCloseTo(0.5);
    expect(tailAt(f, 1000, 850)).toBeCloseTo(1);
    const s = frameShape(f, 1000, 900)!;
    expect(s.tail.map(([t]) => t)).toEqual([0, 100, 600, 850]);
  });

  it('frame non ancora partito (in coda): niente da disegnare', () => {
    expect(frameShape(frame({ txStart: 500, txEnd: 600 }), 1000, 400)).toBeNull();
  });

  it('ACK di lunghezza zero: testa e coda coincidono', () => {
    const f = frame({ kind: 'ack', from: 'receiver', txStart: 0, txEnd: 0 });
    const s = frameShape(f, 1000, 500)!;
    expect(s.head.at(-1)).toEqual(s.tail.at(-1));
  });
});

describe('diagramma: etichette', () => {
  it('scende per non sovrapporsi e omette quelle troppo lontane dal loro posto', () => {
    const out = layoutLabels(
      [
        { y: 0, id: 'a' },
        { y: 5, id: 'b' },
        { y: 10, id: 'c' },
        { y: 60, id: 'd' },
      ],
      13,
      13,
    );
    expect(out.map((l) => [l.id, l.at])).toEqual([
      ['a', 0],
      ['b', 13],
      ['d', 60],
    ]);
  });

  it('con a = 12 (frame a 7,5 px) ne resta almeno una ogni due', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ y: i * 7.5 }));
    const out = layoutLabels(items, 13, 13);
    expect(out.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < out.length; i++)
      expect(out[i]!.at - out[i - 1]!.at).toBeGreaterThanOrEqual(13);
  });

  it('finestre in numeri di sequenza, con il giro del modulo', () => {
    expect(seqWindow(6, 4, 8)).toBe('[6 7 0 1]');
    expect(seqWindow(0, 1, 2)).toBe('[0]');
    expect(seqWindow(14, 12, 16)).toBe('[14…9]');
  });

  it('di più spostamenti ravvicinati resta solo l’ultimo', () => {
    const ys = [100, 120, 140, 160, 300, 400, 410].map((y) => ({ y }));
    expect(lastOfBursts(ys, 39).map((m) => m.y)).toEqual([160, 300, 410]);
  });

  it('si disegnano solo i timer scaduti, in corsie che non si sovrappongono', () => {
    const tm = (start: number, t: number, reason: 'timeout' | 'stopped'): DiagramTimer => ({
      id: `${start}`,
      lane: 0,
      column: 0,
      start,
      end: { t, reason },
    });
    const timers = [
      tm(0, 100, 'timeout'),
      tm(10, 50, 'stopped'),
      tm(20, 120, 'timeout'),
      tm(110, 200, 'timeout'),
      tm(130, 300, 'timeout'),
    ];
    const out = timeoutLanes(timers, 250).map(({ tm, lane }) => [tm.start, lane]);
    // lo "stopped" non c'è; quello che scade dopo now neppure
    expect(out).toEqual([
      [0, 0],
      [20, 1],
      [110, 0],
    ]);
  });
});

describe('diagramma: canale avanzato', () => {
  it('con jitter, riordino e copie ogni frame arriva sulla stazione nell’istante giusto', () => {
    const sim = new Simulation({
      protocol: 'gbn',
      seqBits: 4,
      window: 4,
      seed: 5,
      channel: {
        propagationDelay: 1000,
        transmissionTime: 100,
        ackTransmissionTime: 0,
        lossData: 0,
        lossAck: 0,
        jitter: 0.5,
        reorder: 0.3,
        duplicate: 0.3,
      },
    });
    const m = modelOf(sim);
    sim.offer(12);
    sim.runUntilIdle();
    const arrived = m.frames.filter((f) => f.end?.reason === 'arrived');
    expect(arrived.some((f) => f.copy)).toBe(true);
    for (const f of arrived) expect(tailAt(f, 1000, f.end!.t)).toBeCloseTo(1, 6);
  });
});

describe('diagramma: connessione TCP (F9)', () => {
  it('senza la connessione: il primo ACK 0 duplicato non aggiunge un "atteso"', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    const m = modelOf(sim);
    sim.addFault(dropData(0));
    sim.offer(4);
    sim.runUntilIdle();
    const rcv = m.windows.filter((w) => w.side === 'receiver');
    // segno iniziale (0), poi solo i nuovi rcv_nxt dopo la ritrasmissione dello 0
    expect(rcv.map((w) => w.seq ?? w.base * 100)).toEqual([0, 400]);
  });

  const run = (setup: (s: ReturnType<typeof makeSim>) => void = () => {}) => {
    const sim = makeSim({ protocol: 'tcp', window: 4, connection: true, totalMessages: 3 });
    const m = modelOf(sim);
    setup(sim);
    sim.offer(3);
    sim.runUntilIdle();
    return m;
  };

  it('segmenti di controllo con i loro campi; rcv_nxt in byte, FIN compreso', () => {
    const m = run();
    const ctl = m.frames.filter((f) => f.syn || f.fin);
    expect(ctl.map((f) => [f.from, f.syn ? 'SYN' : 'FIN', f.seq, f.ownSeq])).toEqual([
      ['sender', 'SYN', 0, undefined],
      ['receiver', 'SYN', 1, 0],
      ['sender', 'FIN', 301, undefined],
      ['receiver', 'FIN', 302, 1],
    ]);
    expect(ctl[0]!.isn).toBeTypeOf('number');
    const rcv = m.windows.filter((w) => w.side === 'receiver' && w.seq !== undefined);
    expect(rcv.map((w) => w.seq)).toEqual([1, 101, 201, 301, 302]);
  });

  it('stati del client come note del sender; TIME_WAIT e timer del server', () => {
    const m = run((s) => s.addFault(dropWhen(isLastAck)));
    const states = m.notes.filter((n) => n.side === 'sender').map((n) => n.params.state);
    expect(states).toEqual([
      'SYN_SENT',
      'ESTABLISHED',
      'FIN_WAIT_1',
      'FIN_WAIT_2',
      'TIME_WAIT',
      'CLOSED',
    ]);
    const tw = m.timers.filter((t) => t.end?.reason === 'timeWait');
    // l'ultimo ACK perso: il FIN ripetuto riavvia il TIME_WAIT
    expect(m.timers.filter((t) => t.id === 'timeWait').map((t) => t.end?.reason)).toEqual([
      'restarted',
      'timeWait',
    ]);
    expect(tw).toHaveLength(1);
    const server = m.timers.filter((t) => t.side === 'receiver');
    expect(server.map((t) => t.end?.reason)).toEqual(['stopped', 'timeout', 'stopped']);
    // nelle corsie del sender: i due TIME_WAIT, il primo finisce dove riparte il secondo
    const lanes = timeoutLanes(
      m.timers.filter((t) => !t.side),
      Infinity,
    );
    expect(lanes.map(({ tm }) => [tm.kind, tm.end?.reason])).toEqual([
      ['timeWait', 'restarted'],
      ['timeWait', 'timeWait'],
    ]);
    expect(lanes[0]!.tm.end!.t).toBe(lanes[1]!.tm.start);
    expect(lanes[0]!.lane).toBe(lanes[1]!.lane);
  });
});
