import { describe, expect, it } from 'vitest';
import { isWrapRisk, normalizeConfig, type SimConfig } from '../../src/core';
import { CLOCK_G, RTO_MAX } from '../../src/core/protocols/tcp';
import { decodeActions } from '../../src/core/scenario';
import type { Flight } from '../../src/channel/channel';
import { delivered, dropAck, dropData, events, makeSim, range, retransmitted } from '../helpers';

/** Parametri delle tracce del sender con un certo codice, nell'ordine. */
const traces = (sim: ReturnType<typeof makeSim>, code: string) =>
  events(sim, 'trace')
    .filter((e) => e.code === code)
    .map((e) => e.params);

const sentSeqs = (sim: ReturnType<typeof makeSim>, kind: 'data' | 'ack') =>
  events(sim, 'frame-sent')
    .filter((e) => e.flight.frame.kind === kind)
    .map((e) => e.flight.frame.seq);

// makeSim: ritardo 1000 ms, L/R = 0, RTO iniziale 3000 ms; quindi ogni misura dell'RTT vale 2000 ms
describe('TCP (F5a)', () => {
  it('numeri in byte: DATA 0, 100, 200 e ACK del prossimo byte atteso', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    sim.offer(3);
    sim.runUntilIdle();
    expect(sentSeqs(sim, 'data')).toEqual([0, 100, 200]);
    expect(sentSeqs(sim, 'ack')).toEqual([100, 200, 300]);
    expect(delivered(sim)).toEqual(range(3));
  });

  it('32 bit fissati, finestra al più 64, nessun rischio di giro dei numeri', () => {
    const cfg = { protocol: 'tcp', seqBits: 3, window: 1000 } as SimConfig;
    expect(normalizeConfig(cfg)).toMatchObject({ seqBits: 32, window: 64 });
    const channel = {
      propagationDelay: 1000,
      transmissionTime: 0,
      lossData: 0,
      lossAck: 0,
      jitter: 0.5,
      reorder: 0.5,
      duplicate: 0.5,
    };
    expect(isWrapRisk({ ...cfg, window: 64, channel })).toBe(false);
  });

  it('segmento perso in mezzo: 3 ACK duplicati, fast retransmit, nessun timeout', () => {
    const sim = makeSim({ protocol: 'tcp', window: 8 });
    sim.addFault(dropData(2));
    sim.offer(8);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([2]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
    // i segmenti 3…7 producono 5 ACK 200 duplicati: solo il terzo fa ritrasmettere
    expect(traces(sim, 'sender.dupAck').map((p) => p.count)).toEqual([1, 2, 3, 4, 5]);
    expect(traces(sim, 'sender.fastRetransmit')).toEqual([{ seq: 200, abs: 2 }]);
    const retx = events(sim, 'frame-sent').find((e) => e.flight.frame.retransmission);
    expect(retx?.t).toBe(2000);
    // il receiver ha marcato come duplicati gli ACK che ripetono 200
    const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack');
    const dups = acks.filter((e) => e.flight.frame.duplicate).map((e) => e.flight.frame);
    expect(dups.map((f) => [f.seq, f.dupCount])).toEqual([
      [200, 1],
      [200, 2],
      [200, 3],
      [200, 4],
      [200, 5],
    ]);
    // la ritrasmissione colma il buco: un solo ACK cumulativo 800
    expect(sentSeqs(sim, 'ack').at(-1)).toBe(800);
    expect(delivered(sim)).toEqual(range(8));
  });

  it('due soli ACK duplicati non bastano: si aspetta il timeout', () => {
    const sim = makeSim({ protocol: 'tcp', window: 3 });
    sim.addFault(dropData(0));
    sim.offer(3);
    sim.runUntilIdle();
    expect(traces(sim, 'sender.fastRetransmit')).toEqual([]);
    expect(events(sim, 'timeout').map((e) => e.t)).toEqual([3000]);
    expect(retransmitted(sim)).toEqual([0]);
    expect(delivered(sim)).toEqual(range(3));
  });

  it('dopo un timeout i 3 duplicati dei segmenti già in volo non ritrasmettono di nuovo', () => {
    // RTO iniziale 1500 < RTT: il timeout arriva prima dei duplicati generati da 1, 2 e 3
    const sim = makeSim({ protocol: 'tcp', window: 4, timeout: 1500 });
    sim.addFault(dropData(0));
    sim.offer(4);
    sim.runUntilIdle();
    expect(events(sim, 'timeout').map((e) => e.t)).toEqual([1500]);
    expect(traces(sim, 'sender.fastRetransmit')).toEqual([]);
    expect(traces(sim, 'sender.fastRetransmitSkipped')).toEqual([{ abs: 0 }]);
    expect(retransmitted(sim)).toEqual([0]);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('il conteggio dei duplicati continua dopo il timeout, come il "dup n" del receiver', () => {
    // L/R = 600: i duplicati arrivano a 3200, 3800 e 4400; il timer del segmento 0 (avviato a
    // 600, a fine trasmissione) scade a 3600, fra il primo e il secondo
    const sim = makeSim({
      protocol: 'tcp',
      window: 4,
      timeout: 3000,
      channel: { transmissionTime: 600, ackTransmissionTime: 0 } as never,
    });
    sim.addFault(dropData(0));
    sim.offer(4);
    sim.runUntilIdle();
    expect(events(sim, 'timeout').map((e) => e.t)).toEqual([3600]);
    expect(traces(sim, 'sender.dupAck').map((p) => p.count)).toEqual([1, 2, 3]);
    expect(traces(sim, 'sender.fastRetransmitSkipped')).toEqual([{ abs: 0 }]);
    expect(retransmitted(sim)).toEqual([0]);
  });

  it('ultimo segmento perso: nessun ACK duplicato, scade l’RTO calcolato', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    sim.addFault(dropData(3));
    sim.offer(4);
    sim.runUntilIdle();
    // tre misure di 2000 ms: RTO 6000, 5000, 4250; il timer riparte con l'ultimo ACK (t = 2000)
    expect(events(sim, 'timeout').map((e) => e.t)).toEqual([6250]);
    expect(retransmitted(sim)).toEqual([3]);
    expect(traces(sim, 'sender.rtoBackoff')).toEqual([{ rto: 8500 }]);
    // Karn: l'ACK del segmento ritrasmesso non dà misure
    expect(traces(sim, 'sender.rttSample')).toHaveLength(3);
    expect(traces(sim, 'sender.rttKarn')).toEqual([{ abs: 3 }]);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('ACK perso: l’ACK cumulativo successivo lo sostituisce, nessuna ritrasmissione', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    sim.addFault(dropAck(1));
    sim.offer(4);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
    expect(traces(sim, 'sender.ackCumulative')).toEqual([{ seq: 300, abs: 2, from: 1 }]);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('ACK dell’unico segmento perso: ritrasmissione, il receiver scarta e ripete l’ACK', () => {
    const sim = makeSim({ protocol: 'tcp', window: 1 });
    sim.addFault(dropAck(0));
    sim.offer(1);
    sim.runUntilIdle();
    expect(retransmitted(sim)).toEqual([0]);
    expect(traces(sim, 'receiver.tcpDuplicate')).toEqual([{ seq: 0, abs: 0, ack: 100 }]);
    const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack');
    expect(acks.map((e) => [e.flight.frame.seq, e.flight.frame.duplicate ?? false])).toEqual([
      [100, false],
      [100, true],
    ]);
    expect(delivered(sim)).toEqual([0]);
  });

  it('ACK vecchio arrivato dopo uno più recente (riordino): ignorato', () => {
    const sim = makeSim({ protocol: 'tcp', window: 2 });
    // l'ACK 100 rallenta subito: arriva dopo l'ACK 200, che riscontra già tutto
    sim.setScript([{ op: 'slower', kind: 'ack', column: 0, attempt: 1, progress: 0 }]);
    sim.offer(2);
    sim.runUntilIdle();
    expect(traces(sim, 'sender.ackCumulative')).toEqual([{ seq: 200, abs: 1, from: 0 }]);
    expect(traces(sim, 'sender.ackOld')).toEqual([{ seq: 100 }]);
    expect(traces(sim, 'sender.dupAck')).toEqual([]);
  });

  describe('RTO adattivo (Jacobson/Karels, RFC 6298)', () => {
    it('misure costanti di 2000 ms: valori calcolati a mano', () => {
      const sim = makeSim({ protocol: 'tcp', window: 1 });
      sim.offer(3);
      sim.runUntilIdle();
      expect(traces(sim, 'sender.rttSample')).toEqual([
        // prima misura: SRTT = R, RTTVAR = R/2, RTO = SRTT + 4·RTTVAR
        { abs: 0, rtt: 2000, srtt: 2000, rttvar: 1000, rto: 6000 },
        // RTTVAR = 3/4·1000 + 1/4·|2000 − 2000| = 750
        { abs: 1, rtt: 2000, srtt: 2000, rttvar: 750, rto: 5000 },
        { abs: 2, rtt: 2000, srtt: 2000, rttvar: 562.5, rto: 4250 },
      ]);
      expect(sim.snapshot().sender.rtt).toEqual({
        srtt: 2000,
        rttvar: 562.5,
        rto: 4250,
        dupAcks: 0,
      });
    });

    it('l’RTT cresce: RTTVAR si aggiorna con la SRTT vecchia, poi la SRTT', () => {
      const sim = makeSim({ protocol: 'tcp', window: 1 });
      sim.offer(1);
      sim.runUntilIdle();
      sim.setChannel({ propagationDelay: 2000 });
      sim.offer(1);
      sim.runUntilIdle();
      // R = 4000: RTTVAR = 3/4·1000 + 1/4·|2000 − 4000| = 1250; SRTT = 7/8·2000 + 1/8·4000 = 2250
      expect(traces(sim, 'sender.rttSample').at(-1)).toEqual({
        abs: 1,
        rtt: 4000,
        srtt: 2250,
        rttvar: 1250,
        rto: 7250,
      });
    });

    it('prima della prima misura vale l’RTO iniziale, anche se cambia durante la simulazione', () => {
      const sim = makeSim({ protocol: 'tcp', window: 1 });
      expect(sim.snapshot().sender.rtt).toEqual({ rto: 3000, dupAcks: 0 });
      sim.setTimeout(1500);
      sim.addFault(dropData(0));
      sim.offer(1);
      sim.runUntilIdle();
      expect(events(sim, 'timeout').map((e) => e.t)).toEqual([1500]);
    });

    it('backoff: l’RTO raddoppia a ogni timeout fino al tetto, poi torna al valore calcolato', () => {
      const sim = makeSim({ protocol: 'tcp', window: 1 });
      // le prime 6 trasmissioni del segmento 0 si perdono
      sim.addFault({
        match: (f: Flight) => f.frame.kind === 'data' && f.attempt <= 6,
        action: 'drop',
        once: false,
      });
      sim.offer(1);
      sim.runUntilIdle();
      expect(traces(sim, 'sender.rtoBackoff').map((p) => p.rto)).toEqual([
        6000,
        12000,
        24000,
        48000,
        RTO_MAX,
        RTO_MAX,
      ]);
      expect(events(sim, 'timeout').map((e) => e.t)).toEqual([
        3000, 9000, 21000, 45000, 93000, 153000,
      ]);
      // l'ACK fa avanzare snd_una: per Karn nessuna misura, l'RTO torna quello iniziale
      expect(traces(sim, 'sender.rttSample')).toEqual([]);
      expect(sim.snapshot().sender.rtt?.rto).toBe(3000);
    });

    it('dopo il backoff l’RTO torna a quello calcolato dalle misure', () => {
      const sim = makeSim({ protocol: 'tcp', window: 1 });
      sim.addFault(dropData(1));
      sim.offer(2);
      sim.runUntilIdle();
      // misura del segmento 0: RTO 6000; timeout del segmento 1 → 12000; l'ACK lo riporta a 6000
      expect(traces(sim, 'sender.rtoBackoff')).toEqual([{ rto: 12000 }]);
      expect(sim.snapshot().sender.rtt?.rto).toBe(6000);
    });

    it('Karn: nessuna misura se l’ACK copre un segmento ritrasmesso, anche non l’ultimo', () => {
      const sim = makeSim({ protocol: 'tcp', window: 8 });
      sim.addFault(dropData(2));
      sim.offer(8);
      sim.runUntilIdle();
      // l'ACK 800 riscontra 2 (ritrasmesso) e 3…7 (no): la misura su 7 sarebbe gonfiata
      expect(traces(sim, 'sender.rttSample').map((p) => p.abs)).toEqual([0, 1]);
      expect(traces(sim, 'sender.rttKarn')).toEqual([{ abs: 2 }]);
    });
  });

  it.each([1, 4])(
    'canale regolare senza perdite, a lungo (N = %i): RTTVAR → 0 ma nessun timeout (G)',
    (window) => {
      const sim = makeSim({ protocol: 'tcp', window, ratePerMinute: Infinity });
      sim.setAutoEmission(true);
      sim.advanceTo(600_000);
      expect(sim.snapshot().stats.timeouts).toBe(0);
      expect(sim.snapshot().sender.rtt?.rto).toBe(2000 + CLOCK_G);
    },
  );

  it('un solo timer, sul segmento più vecchio non riscontrato', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4 });
    sim.offer(4);
    expect(sim.snapshot().timers.map((t) => t.column)).toEqual([0]);
    sim.advanceTo(2000);
    expect(sim.snapshot().timers).toEqual([]);
  });
});

/** Valori di cwnd emessi dagli eventi 'flow', nell'ordine (solo i cambiamenti). */
const cwndAt = (sim: ReturnType<typeof makeSim>, t: number) =>
  events(sim, 'flow')
    .filter((e) => e.t <= t)
    .at(-1)?.flow;

const newDataAt = (sim: ReturnType<typeof makeSim>) =>
  events(sim, 'frame-sent')
    .filter((e) => e.flight.frame.kind === 'data' && !e.flight.frame.retransmission)
    .map((e): [number, number] => [e.t, e.flight.column]);

// makeSim: ritardo 1000 ms, L/R = 0: ogni giro (RTT) dura 2000 ms e i segmenti partono insieme
describe('TCP F5b: controllo di congestione', () => {
  const sim = (congestion: 'none' | 'tahoe' | 'reno', window = 16) =>
    makeSim({ protocol: 'tcp', window, congestion });

  it('senza controllo di congestione la finestra resta N (F5a)', () => {
    const s = sim('none', 4);
    s.offer(8);
    s.runUntilIdle();
    expect(newDataAt(s).filter(([t]) => t === 0)).toHaveLength(4);
    expect(events(s, 'flow').every((e) => e.flow.cwnd === undefined)).toBe(true);
  });

  it('slow start: cwnd parte da 1 e raddoppia a ogni RTT fino a ssthresh = buffer (16)', () => {
    const s = sim('tahoe');
    s.offer(40);
    s.advanceTo(8000);
    // segmenti nuovi per giro: 1, 2, 4, 8, 16
    const perRound = [0, 2000, 4000, 6000, 8000].map(
      (t) => newDataAt(s).filter(([x]) => x === t).length,
    );
    expect(perRound).toEqual([1, 2, 4, 8, 16]);
    expect([0, 2000, 4000, 6000].map((t) => cwndAt(s, t)?.cwnd)).toEqual([1, 2, 4, 8]);
    expect(traces(s, 'sender.congestionAvoidance')).toEqual([{ cwnd: 16, ssthresh: 16 }]);
    expect(cwndAt(s, 8000)).toMatchObject({ cwnd: 16, phase: 'congestionAvoidance', window: 16 });
  });

  it('congestion avoidance: +1/cwnd per ACK, circa +1 segmento per RTT', () => {
    const s = sim('tahoe', 4); // ssthresh = 4: dopo 4000 ms cwnd = 4
    s.offer(40);
    s.advanceTo(6000);
    // a 6000 arrivano i 4 ACK del giro: 4 + 1/4 + 1/4.25 + 1/4.4853 + 1/4.7082
    let w = 4;
    for (let i = 0; i < 4; i++) w += 1 / w;
    expect(cwndAt(s, 6000)?.cwnd).toBeCloseTo(w, 9);
    expect(w).toBeCloseTo(4.9206, 4);
  });

  // con ssthresh 16 il segmento 7 è il primo del giro con cwnd = 8 (partito a 6000)
  it('Tahoe: 3 ACK duplicati, ssthresh = cwnd/2 = 4, cwnd = 1, slow start', () => {
    const s = sim('tahoe');
    s.addFault(dropData(7));
    s.offer(40);
    s.advanceTo(10_000);
    expect(traces(s, 'sender.fastRetransmit')).toEqual([{ seq: 700, abs: 7 }]);
    expect(traces(s, 'sender.slowStart')).toEqual([{ cwnd: 1, ssthresh: 4 }]);
    // durante il recupero non parte niente di nuovo; all'ACK 1500 cwnd = 2
    expect(newDataAt(s).filter(([t]) => t === 8000)).toEqual([]);
    expect(cwndAt(s, 10_000)).toMatchObject({ cwnd: 2, ssthresh: 4, phase: 'slowStart' });
    expect(s.snapshot().stats.fastRetransmits).toBe(1);
  });

  it('Reno: ssthresh = 4, cwnd = 7, +1 per duplicato, poi cwnd = ssthresh', () => {
    const s = sim('reno');
    s.addFault(dropData(7));
    s.offer(40);
    s.advanceTo(10_000);
    expect(traces(s, 'sender.fastRecovery')).toEqual([{ cwnd: 7, ssthresh: 4 }]);
    // i duplicati 4…7 gonfiano cwnd a 11: con 8 segmenti in volo ne partono 3 nuovi
    expect(newDataAt(s).filter(([t]) => t === 8000)).toEqual([
      [8000, 15],
      [8000, 16],
      [8000, 17],
    ]);
    expect(cwndAt(s, 9999)).toMatchObject({ cwnd: 11, phase: 'fastRecovery' });
    expect(traces(s, 'sender.fastRecoveryEnd')).toEqual([{ cwnd: 4, ssthresh: 4 }]);
    s.runUntilIdle();
    expect(delivered(s)).toEqual(range(40));
    expect(s.snapshot().stats.timeouts).toBe(0);
  });

  it('timeout: ssthresh = cwnd/2, cwnd = 1, sia per Tahoe sia per Reno', () => {
    for (const cc of ['tahoe', 'reno'] as const) {
      const s = sim(cc);
      // 4 messaggi: a 4000 cwnd = 4; il segmento 3 si perde e non ci sono duplicati
      s.addFault(dropData(3));
      s.offer(4);
      s.runUntilIdle();
      expect(traces(s, 'sender.slowStart')).toEqual([{ cwnd: 1, ssthresh: 2 }]);
      expect(s.snapshot().stats).toMatchObject({ timeouts: 1, fastRetransmits: 0 });
    }
  });

  it('ssthresh non scende sotto 2 segmenti', () => {
    const s = sim('tahoe');
    s.addFault(dropData(0));
    s.offer(1);
    s.runUntilIdle();
    expect(traces(s, 'sender.slowStart')).toEqual([{ cwnd: 1, ssthresh: 2 }]);
  });
});

// F7: con ssthresh 16 i segmenti 7…14 partono insieme a 6000 (cwnd = 8); se ne perdono 7 e 9
describe('TCP F7: NewReno', () => {
  const twoLosses = (congestion: 'reno' | 'newreno', lost = [7, 9]) => {
    const s = makeSim({ protocol: 'tcp', window: 16, congestion });
    for (const x of lost) s.addFault(dropData(x));
    s.offer(40);
    return s;
  };
  const retransmitTimes = (s: ReturnType<typeof makeSim>) =>
    events(s, 'frame-sent')
      .filter((e) => e.flight.frame.retransmission)
      .map((e) => [e.t, e.flight.column]);

  it('Reno: due perdite nella stessa finestra, la seconda costa un timeout', () => {
    const s = twoLosses('reno');
    s.runUntilIdle();
    // l'ACK 900 chiude la fast recovery; i soli 2 duplicati di 900 non bastano
    expect(traces(s, 'sender.fastRecoveryEnd')).toEqual([{ cwnd: 4, ssthresh: 4 }]);
    expect(s.snapshot().stats).toMatchObject({ timeouts: 1, fastRetransmits: 1 });
    expect(delivered(s)).toEqual(range(40));
  });

  it('NewReno: l’ACK parziale ritrasmette subito il secondo buco, nessun timeout', () => {
    const s = twoLosses('newreno');
    s.runUntilIdle();
    expect(retransmitTimes(s)).toEqual([
      [8000, 7],
      [10_000, 9],
    ]);
    expect(traces(s, 'sender.partialAck')).toEqual([{ seq: 900, abs: 9, cwnd: 9 }]);
    // si esce solo con l'ACK che copre tutto ciò che era in volo alla perdita (recover = 15)
    expect(traces(s, 'sender.fastRecoveryEnd')).toEqual([{ cwnd: 4, ssthresh: 4 }]);
    expect(events(s, 'trace').find((e) => e.code === 'sender.fastRecoveryEnd')?.t).toBe(12_000);
    expect(s.snapshot().stats).toMatchObject({ timeouts: 0, fastRetransmits: 1 });
    expect(delivered(s)).toEqual(range(40));
  });

  it('NewReno: cwnd scende di quanto riscontrato, sale di 1 e resta in fast recovery', () => {
    const s = twoLosses('newreno');
    s.advanceTo(10_000);
    // a 8000: ssthresh 4, cwnd 4 + 3, poi i duplicati 4…6 la gonfiano a 10
    expect(cwndAt(s, 9999)).toMatchObject({ cwnd: 10, phase: 'fastRecovery' });
    // l'ACK 900 riscontra 7 e 8: 10 − 2 + 1 = 9; i due duplicati che seguono la portano a 11
    expect(cwndAt(s, 10_000)).toMatchObject({ cwnd: 11, ssthresh: 4, phase: 'fastRecovery' });
  });

  it('NewReno: tre buchi, un ACK parziale per ciascuno dopo il primo', () => {
    const s = twoLosses('newreno', [7, 9, 11]);
    s.runUntilIdle();
    expect(retransmitTimes(s)).toEqual([
      [8000, 7],
      [10_000, 9],
      [12_000, 11],
    ]);
    expect(traces(s, 'sender.partialAck').map((p) => p.abs)).toEqual([9, 11]);
    expect(s.snapshot().stats.timeouts).toBe(0);
    expect(delivered(s)).toEqual(range(40));
  });

  it('NewReno con una sola perdita si comporta come Reno', () => {
    const log = (cc: 'reno' | 'newreno') => {
      const s = twoLosses(cc, [7]);
      s.runUntilIdle();
      return events(s, 'frame-sent').map((e) => [e.t, e.flight.column, e.flight.frame.kind]);
    };
    expect(log('newreno')).toEqual(log('reno'));
  });
});

describe('TCP F5b: controllo di flusso', () => {
  // buffer di 4 segmenti, l'applicazione legge un segmento al secondo
  const slow = (extra: Partial<SimConfig> = {}) =>
    makeSim({ protocol: 'tcp', window: 4, readRate: 1, ...extra });
  const ackWindows = (s: ReturnType<typeof makeSim>) =>
    events(s, 'frame-sent')
      .filter((e) => e.flight.frame.kind === 'ack')
      .map((e) => [e.t, e.flight.frame.seq, e.flight.frame.window, !!e.flight.frame.windowUpdate]);

  it('con la lettura "subito" rwnd resta il buffer intero', () => {
    const s = makeSim({ protocol: 'tcp', window: 4 });
    s.offer(8);
    s.runUntilIdle();
    expect(ackWindows(s).every(([, , w]) => w === 400)).toBe(true);
  });

  it('rwnd = buffer − non letti; a rwnd 0 il sender si ferma e riparte con l’aggiornamento', () => {
    const s = slow();
    s.offer(8);
    s.advanceTo(3000);
    expect(ackWindows(s)).toEqual([
      [1000, 100, 300, false],
      [1000, 200, 200, false],
      [1000, 300, 100, false],
      [1000, 400, 0, false],
      // a 2000 l'applicazione ha letto il segmento 0: la finestra si riapre di un segmento
      [2000, 400, 100, true],
    ]);
    expect(traces(s, 'receiver.windowUpdate')).toEqual([{ ack: 400, rwnd: 1 }]);
    expect(traces(s, 'sender.zeroWindow')).toHaveLength(1);
    expect(traces(s, 'sender.windowOpen')).toEqual([{ rwnd: 1 }]);
    // a 3000 arriva l'aggiornamento e parte il segmento 4
    expect(newDataAt(s).filter(([t]) => t > 0)).toEqual([[3000, 4]]);
    // nessun ACK con lo stesso numero è stato marcato duplicato
    expect(events(s, 'frame-sent').some((e) => e.flight.frame.duplicate)).toBe(false);
    s.runUntilIdle();
    expect(delivered(s)).toEqual(range(8));
    // consegna al ritmo dell'applicazione: un segmento al secondo, il primo a 2000
    expect(
      events(s, 'delivered')
        .slice(0, 4)
        .map((e) => e.t),
    ).toEqual([2000, 3000, 4000, 5000]);
    expect(s.snapshot().stats.timeouts).toBe(0);
  });

  it('persist timer: l’aggiornamento si perde, la sonda riapre la finestra', () => {
    const s = slow();
    s.addFault({ match: (f) => !!f.frame.windowUpdate, action: 'drop', once: true });
    s.offer(8);
    s.runUntilIdle();
    // RTT sempre 2000: RTO 6000, 5000, 4250, 3687,5 dopo i 4 ACK di t = 2000
    const persist = events(s, 'timer-started').find((e) => e.timer.kind === 'persist');
    expect(persist?.timer).toMatchObject({ start: 2000, deadline: 5687.5 });
    expect(traces(s, 'sender.persistProbe')).toEqual([{ seq: 400, abs: 4 }]);
    const probe = events(s, 'frame-sent').find((e) => e.flight.frame.probe);
    expect(probe?.t).toBe(5687.5);
    // la sonda trova posto (l'applicazione ha letto 0…3) ed è accettata
    expect(traces(s, 'receiver.full')).toEqual([]);
    expect(delivered(s)).toEqual(range(8));
    expect(s.snapshot().stats).toMatchObject({ timeouts: 0, fastRetransmits: 0 });
    expect(s.snapshot().timers).toEqual([]);
  });

  it('nei link l’aggiornamento della finestra è l’ACK della colonna 3, seconda trasmissione', () => {
    const s = slow();
    // l'azione di uno scenario salvato: elimina a metà strada l'ACK 3 alla seconda trasmissione
    s.setScript(decodeActions('xa3.2.500'));
    s.offer(8);
    s.runUntilIdle();
    const update = events(s, 'frame-dropped').map((e) => e.flight);
    expect(update.map((f) => [f.column, f.attempt, !!f.frame.windowUpdate])).toEqual([
      [3, 2, true],
    ]);
    expect(traces(s, 'sender.persistProbe')).toHaveLength(1);
    expect(delivered(s)).toEqual(range(8));
  });

  it('sonda rifiutata: risposta con rwnd 0 non duplicata, intervallo che raddoppia', () => {
    // buffer 2, l'applicazione legge un segmento ogni 10 s
    const s = makeSim({ protocol: 'tcp', window: 2, readRate: 0.1 });
    s.offer(4);
    s.advanceTo(12_500);
    // a 2000 rwnd = 0; RTO dopo 2 misure = 5000: sonda a 7000, rifiutata a 8000
    expect(events(s, 'frame-sent').find((e) => e.flight.frame.probe)?.t).toBe(7000);
    expect(traces(s, 'receiver.full')).toEqual([{ seq: 200, abs: 2 }]);
    expect(traces(s, 'sender.probeAck')).toEqual([{ seq: 200, rwnd: 0 }]);
    // a 11 000 l'applicazione legge; l'aggiornamento arriva a 12 000 e la sonda è ritrasmessa
    const retx = events(s, 'frame-sent').filter((e) => e.flight.frame.retransmission);
    expect(retx.map((e) => [e.t, e.flight.column])).toEqual([[12_000, 2]]);
    s.runUntilIdle();
    expect(delivered(s)).toEqual(range(4));
  });

  it('sonde rifiutate più volte: nessun ACK duplicato, nessuna fast retransmit, cwnd invariata', () => {
    const s = makeSim({ protocol: 'tcp', window: 2, readRate: 0.001, congestion: 'reno' });
    s.offer(6);
    // cwnd 1: segmento 0 a 0; a 2000 cwnd = 2 = ssthresh (congestion avoidance), segmento 1
    // (rwnd 1); a 4000 cwnd = 2 + 1/2 e rwnd = 0
    s.advanceTo(4000);
    const before = cwndAt(s, 4000)?.cwnd;
    expect(before).toBe(2.5);
    s.advanceTo(200_000);
    const probes = events(s, 'frame-sent').filter((e) => e.flight.frame.probe);
    // RTO 5000, poi 10 000, 20 000, 40 000, 60 000 (tetto): sonde a 9000, 19 000…
    expect(probes.map((e) => e.t)).toEqual([9000, 19_000, 39_000, 79_000, 139_000, 199_000]);
    expect(traces(s, 'receiver.full')).toHaveLength(6);
    expect(traces(s, 'sender.dupAck')).toEqual([]);
    expect(s.snapshot().stats).toMatchObject({ fastRetransmits: 0, timeouts: 0 });
    expect(cwndAt(s, 200_000)?.cwnd).toBe(before);
  });

  it('passare a "subito" legge tutto il buffer e riapre la finestra', () => {
    const s = slow();
    s.offer(8);
    s.advanceTo(1500);
    expect(s.snapshot().receiver).toMatchObject({ read: 0, base: 4, rwnd: 0 });
    s.setReadRate(undefined);
    expect(s.snapshot().receiver).toMatchObject({ read: 4, base: 4, rwnd: 4 });
    s.runUntilIdle();
    expect(delivered(s)).toEqual(range(8));
  });
});
