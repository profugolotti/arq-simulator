import { describe, expect, it } from 'vitest';
import { isWrapRisk, normalizeConfig, type SimConfig } from '../../src/core';
import { CLOCK_G, RTO_MAX, TcpReceiver, TcpSender } from '../../src/core/protocols/tcp';
import type { EndpointContext, Frame } from '../../src/core/types';
import {
  actionOf,
  decodeActions,
  encodeActions,
  type ScenarioAction,
} from '../../src/core/scenario';
import type { Flight } from '../../src/channel/channel';
import {
  delivered,
  dropAck,
  dropData,
  dropWhen,
  events,
  isClientFin,
  isLastAck,
  isOpeningAck,
  isServerFin,
  isSyn,
  isSynAck,
  makeSim,
  range,
  retransmitted,
} from '../helpers';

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

describe('TCP F8: SACK', () => {
  /** ACK inviati dal receiver: [istante, numero, blocchi SACK] (undefined = nessuna opzione). */
  const acks = (s: ReturnType<typeof makeSim>) =>
    events(s, 'frame-sent')
      .filter((e) => e.flight.frame.kind === 'ack')
      .map((e) => [e.t, e.flight.frame.seq, e.flight.frame.sack] as const);
  const rtx = (s: ReturnType<typeof makeSim>) =>
    events(s, 'frame-sent')
      .filter((e) => e.flight.frame.retransmission)
      .map((e) => [e.t, e.flight.column]);
  const lossy = (cfg: Partial<SimConfig>, lost: number[], n: number) => {
    const s = makeSim({ protocol: 'tcp', sack: true, ...cfg });
    for (const x of lost) s.addFault(dropData(x));
    s.offer(n);
    return s;
  };

  it('receiver: blocchi dei segmenti fuori ordine, il più recente per primo', () => {
    const s = lossy({ window: 8 }, [3, 5], 8);
    s.advanceTo(1000);
    expect(acks(s)).toEqual([
      [1000, 100, undefined],
      [1000, 200, undefined],
      [1000, 300, undefined],
      [1000, 300, [[400, 500]]],
      [
        1000,
        300,
        [
          [600, 700],
          [400, 500],
        ],
      ],
      // il 7 allunga il blocco del 6, che resta il più recente
      [
        1000,
        300,
        [
          [600, 800],
          [400, 500],
        ],
      ],
    ]);
  });

  it('receiver: al più 3 blocchi, i più recenti', () => {
    const s = lossy({ window: 16 }, [1, 3, 5, 7], 10);
    s.advanceTo(1000);
    // dopo l'8: il blocco del 2 non ci sta più
    expect(acks(s).at(-2)![2]).toEqual([
      [800, 900],
      [600, 700],
      [400, 500],
    ]);
    expect(acks(s).at(-1)![2]).toEqual([
      [800, 1000],
      [600, 700],
      [400, 500],
    ]);
    s.runUntilIdle();
    expect(delivered(s)).toEqual(range(10));
  });

  it('senza SACK gli ACK non portano l’opzione', () => {
    const s = makeSim({ protocol: 'tcp', window: 8 });
    for (const x of [3, 5]) s.addFault(dropData(x));
    s.offer(8);
    s.runUntilIdle();
    expect(events(s, 'frame-sent').every((e) => !('sack' in e.flight.frame))).toBe(true);
  });

  it('NewReno + SACK: i due buchi di TCP 10 ritrasmessi nello stesso RTT, una volta ciascuno', () => {
    const s = lossy({ window: 16, congestion: 'newreno' }, [7, 9], 40);
    s.runUntilIdle();
    expect(rtx(s)).toEqual([
      [8000, 7],
      [8000, 9],
    ]);
    expect(traces(s, 'sender.sackRetransmit')).toEqual([{ seq: 900, abs: 9 }]);
    // l'ACK parziale trova il 9 già ritrasmesso; la fast recovery finisce un RTT prima (12 s senza)
    expect(traces(s, 'sender.partialAck')).toEqual([]);
    expect(traces(s, 'sender.partialAckResent')).toEqual([{ seq: 900, abs: 9, cwnd: 9 }]);
    expect(events(s, 'trace').find((e) => e.code === 'sender.fastRecoveryEnd')?.t).toBe(10_000);
    expect(s.snapshot().stats).toMatchObject({ timeouts: 0, fastRetransmits: 1 });
    expect(delivered(s)).toEqual(range(40));
  });

  it('tre buchi: uno per ACK duplicato dopo il terzo, tutti nello stesso RTT', () => {
    const s = lossy({ window: 16, congestion: 'newreno' }, [7, 9, 11], 40);
    s.runUntilIdle();
    expect(rtx(s)).toEqual([
      [8000, 7],
      [8000, 9],
      [8000, 11],
    ]);
    expect(s.snapshot().stats.timeouts).toBe(0);
    expect(delivered(s)).toEqual(range(40));
  });

  it('il buco si ritrasmette solo sotto il segmento più alto riscontrato con SACK', () => {
    // perso il 6, ultimo della finestra: nessun blocco oltre, nessuna ritrasmissione anticipata
    const s = lossy({ window: 7 }, [2, 6], 7);
    s.runUntilIdle();
    expect(traces(s, 'sender.sackRetransmit')).toEqual([]);
    expect(rtx(s).map(([, c]) => c)).toEqual([2, 6]);
    expect(delivered(s)).toEqual(range(7));
  });

  it('con qualunque controllo di congestione, anche Nessuno e Reno', () => {
    for (const congestion of ['none', 'tahoe', 'reno'] as const) {
      const s = lossy({ window: 16, ...(congestion === 'none' ? {} : { congestion }) }, [7, 9], 40);
      s.runUntilIdle();
      // tutti e due insieme, al terzo e al quarto duplicato (Nessuno: finestra piena già a 0 s)
      const t = congestion === 'none' ? 2000 : 8000;
      expect(rtx(s), congestion).toEqual([
        [t, 7],
        [t, 9],
      ]);
      expect(s.snapshot().stats.timeouts, congestion).toBe(0);
      expect(delivered(s), congestion).toEqual(range(40));
    }
    // Reno senza SACK: lo stesso guasto costa un timeout
    const reno = makeSim({ protocol: 'tcp', window: 16, congestion: 'reno' });
    for (const x of [7, 9]) reno.addFault(dropData(x));
    reno.offer(40);
    reno.runUntilIdle();
    expect(reno.snapshot().stats.timeouts).toBe(1);
  });

  /** Endpoint TCP con SACK su un contesto finto: i frame si consegnano a mano. */
  const direct = () => {
    const sent: Frame[] = [];
    const ctx: EndpointContext = {
      now: () => 0,
      send: (f) => sent.push(f),
      startTimer: () => {},
      stopTimer: () => {},
      deliver: () => {},
      trace: () => {},
    };
    const cfg = { seqBits: 32, window: 8, timeout: 3000, sack: true };
    return { sent, sender: new TcpSender(ctx, cfg), receiver: new TcpReceiver(ctx, cfg) };
  };

  it('sender: blocchi non allineati, sotto snd_una o oltre snd_nxt non contano', () => {
    const { sender } = direct();
    for (let i = 0; i < 6; i++) sender.accept(i);
    const ack = (sack: [number, number][]) =>
      sender.onFrame({ kind: 'ack', seq: 100, window: 800, sack });
    ack([]);
    ack([
      [0, 200],
      [250, 300],
      [500, 900],
      [300, 400],
    ]);
    expect([...sender.view().acked]).toEqual([3]);
  });

  it('sender: un buco fra i segmenti nuovi inviati durante il recupero non si ritrasmette', () => {
    const { sent, sender } = direct();
    for (let i = 0; i < 6; i++) sender.accept(i);
    const ack = (sack?: [number, number][]) =>
      sender.onFrame({ kind: 'ack', seq: 100, window: 800, ...(sack ? { sack } : {}) });
    ack();
    for (const end of [300, 400, 500]) ack([[200, end]]);
    // fast retransmit dell'1, recover = 6; poi segmenti nuovi 6, 7, 8 e il 6 non arriva
    for (let i = 6; i < 9; i++) sender.accept(i);
    ack([
      [800, 900],
      [200, 600],
    ]);
    expect(sent.filter((f) => f.retransmission).map((f) => f.seq)).toEqual([100]);
  });

  it('receiver: anche un duplicato fuori ordine rende recente il suo blocco', () => {
    const { sent, receiver } = direct();
    const data = (abs: number) => receiver.onFrame({ kind: 'data', seq: abs * 100, payload: abs });
    for (const abs of [0, 2, 4, 2]) data(abs);
    expect(sent.map((f) => f.sack)).toEqual([
      undefined,
      [[200, 300]],
      [
        [400, 500],
        [200, 300],
      ],
      [
        [200, 300],
        [400, 500],
      ],
    ]);
  });

  it('receiver: il segmento che colma un buco fra due blocchi li unisce', () => {
    const { sent, receiver } = direct();
    for (const abs of [0, 2, 4, 3])
      receiver.onFrame({ kind: 'data', seq: abs * 100, payload: abs });
    expect(sent.at(-1)?.sack).toEqual([[200, 500]]);
  });

  it('ACK perso: i blocchi tornano nell’ACK successivo', () => {
    // perso l'ACK del 4, il primo con il blocco [400, 500)
    const s = lossy({ window: 10 }, [3, 5], 10);
    s.addFault(dropAck(4));
    s.advanceTo(2000);
    expect([...s.snapshot().sender.acked].sort((a, b) => a - b)).toEqual([4, 6, 7, 8, 9]);
    s.runUntilIdle();
    expect(rtx(s).map(([, c]) => c)).toEqual([3, 5]);
    expect(s.snapshot().stats.timeouts).toBe(0);
    expect(delivered(s)).toEqual(range(10));
  });

  it('timeout: la tabella SACK si azzera (il receiver potrebbe aver scartato i segmenti)', () => {
    // due soli duplicati: niente fast retransmit; l'RTO (6000 ms dopo la misura) scade a 8000
    const s = lossy({ window: 4 }, [1], 4);
    s.advanceTo(7999);
    expect([...s.snapshot().sender.acked]).toEqual([2, 3]);
    s.advanceTo(8000);
    expect(s.snapshot().stats.timeouts).toBe(1);
    expect([...s.snapshot().sender.acked]).toEqual([]);
    s.runUntilIdle();
    expect(retransmitted(s)).toEqual([1]);
    expect(delivered(s)).toEqual(range(4));
  });

  it('una sola perdita: con e senza SACK si trasmettono gli stessi segmenti', () => {
    const log = (sack: boolean) => {
      const s = makeSim({ protocol: 'tcp', window: 16, congestion: 'newreno', sack });
      s.addFault(dropData(7));
      s.offer(40);
      s.runUntilIdle();
      return events(s, 'frame-sent')
        .filter((e) => e.flight.frame.kind === 'data')
        .map((e) => [e.t, e.flight.column]);
    };
    expect(log(true)).toEqual(log(false));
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

describe('TCP F9: connessione', () => {
  // makeSim: ritardo 1000 ms, L/R = 0, RTO iniziale 3000 ms; TIME_WAIT = 2·MSL = 4 · 3000 ms
  const conn = (cfg: Partial<SimConfig> = {}) => {
    const sim = makeSim({ protocol: 'tcp', window: 4, connection: true, totalMessages: 3, ...cfg });
    return sim;
  };
  const run = (sim: ReturnType<typeof makeSim>, n = 3) => {
    sim.offer(n);
    sim.runUntilIdle();
    return sim;
  };
  /** Segmenti inviati: "c" client, "s" server, tipo, flag, numero (seq, o riscontro per gli ACK). */
  const segments = (sim: ReturnType<typeof makeSim>) =>
    events(sim, 'frame-sent').map((e) => {
      const f = e.flight.frame;
      const flags = [f.syn && 'SYN', f.fin && 'FIN', f.rst && 'RST'].filter(Boolean).join('+');
      const kind = f.kind === 'data' ? 'DATA' : 'ACK';
      return `${e.t} ${e.flight.from === 'sender' ? 'c' : 's'} ${flags || kind} ${f.seq}`;
    });
  const states = (sim: ReturnType<typeof makeSim>) => {
    const s = sim.snapshot();
    return [s.sender.conn?.state, s.receiver.conn?.state];
  };
  /** Stati raggiunti da una stazione, nell'ordine, dalle tracce. */
  const path = (sim: ReturnType<typeof makeSim>, side: 'sender' | 'receiver') =>
    events(sim, 'trace')
      .filter((e) => e.side === side && e.params.state)
      .map((e) => e.params.state);
  const closedCleanly = (sim: ReturnType<typeof makeSim>, n = 3) => {
    expect(states(sim)).toEqual(['CLOSED', 'CLOSED']);
    expect(delivered(sim)).toEqual(range(n));
    expect(sim.snapshot().timers).toEqual([]);
    expect(sim.isIdle()).toBe(true);
  };

  it('apertura in 3, dati da 1, chiusura in 4, TIME_WAIT di 2·MSL', () => {
    const sim = run(conn());
    expect(segments(sim)).toEqual([
      '0 c SYN 0',
      '1000 s SYN 1',
      // l'ACK che completa l'apertura, poi subito i dati e il FIN dopo l'ultimo byte
      '2000 c ACK 1',
      '2000 c DATA 1',
      '2000 c DATA 101',
      '2000 c DATA 201',
      '2000 c FIN 301',
      '3000 s ACK 101',
      '3000 s ACK 201',
      '3000 s ACK 301',
      // il FIN consuma un numero: ACK 302; poi, letti i dati, il FIN del server
      '3000 s ACK 302',
      '3000 s FIN 302',
      '4000 c ACK 2',
    ]);
    expect(path(sim, 'sender')).toEqual([
      'SYN_SENT',
      'ESTABLISHED',
      'FIN_WAIT_1',
      'FIN_WAIT_2',
      'TIME_WAIT',
      'CLOSED',
    ]);
    expect(path(sim, 'receiver')).toEqual([
      'SYN_RCVD',
      'ESTABLISHED',
      'CLOSE_WAIT',
      'LAST_ACK',
      'CLOSED',
    ]);
    // il server chiude con l'ultimo ACK, il client dopo 2·MSL = 12 s di TIME_WAIT
    expect(traces(sim, 'receiver.closed')).toHaveLength(1);
    expect(events(sim, 'trace').find((e) => e.code === 'receiver.closed')?.t).toBe(5000);
    expect(sim.now).toBe(16_000);
    const tw = events(sim, 'timer-started').find((e) => e.timer.kind === 'timeWait');
    expect(tw?.timer).toMatchObject({ start: 4000, deadline: 16_000, column: 3 });
    // il TIME_WAIT non è un timeout di ritrasmissione
    expect(sim.snapshot().stats.timeouts).toBe(0);
    closedCleanly(sim);
  });

  it('SYN-ACK e FIN del server: numeri del server (0 e 1), riscontri del client', () => {
    const sim = run(conn());
    const server = events(sim, 'frame-sent')
      .filter((e) => e.flight.frame.syn || e.flight.frame.fin)
      .map((e) => e.flight.frame);
    expect(server[0]).toMatchObject({ kind: 'data', syn: true, seq: 0 });
    expect(server[1]).toMatchObject({ kind: 'ack', syn: true, seq: 1, ownSeq: 0 });
    expect(server[2]).toMatchObject({ kind: 'data', fin: true, seq: 301, ack: 1 });
    expect(server[3]).toMatchObject({ kind: 'ack', fin: true, seq: 302, ownSeq: 1 });
    // ogni segmento di dati riscontra il SYN del server
    const data = events(sim, 'frame-sent').filter(
      (e) => e.flight.frame.kind === 'data' && !e.flight.frame.syn,
    );
    expect(data.every((e) => e.flight.frame.ack === 1)).toBe(true);
    // SYN e SYN-ACK nella colonna −1, FIN nella colonna dopo l'ultimo segmento
    expect(events(sim, 'frame-sent').filter((e) => e.flight.column === -1)).toHaveLength(3);
  });

  it('numeri iniziali veri a caso, ripetibili con lo stesso seme, nel SYN e nel SYN-ACK', () => {
    const isn = (seed: number) => {
      const sim = run(conn({ seed }));
      const syn = events(sim, 'frame-sent').filter((e) => e.flight.frame.syn);
      const s = sim.snapshot();
      expect(syn.map((e) => e.flight.frame.isn)).toEqual([
        s.sender.conn?.isn,
        s.receiver.conn?.isn,
      ]);
      return [s.sender.conn!.isn, s.receiver.conn!.isn];
    };
    const a = isn(7);
    expect(isn(7)).toEqual(a);
    expect(isn(8)).not.toEqual(a);
    for (const n of [...a, ...isn(8)]) {
      expect(Number.isInteger(n) && n >= 0 && n < 2 ** 32).toBe(true);
    }
  });

  it('snd_una, snd_nxt e rcv_nxt relativi: SYN e FIN consumano un numero ciascuno', () => {
    const sim = conn();
    sim.offer(3);
    const at = (t: number) => {
      sim.advanceTo(t);
      const s = sim.snapshot();
      const { una, nxt } = s.sender.conn!;
      return [una, nxt, s.receiver.conn!.rcvNxt];
    };
    expect(at(0)).toEqual([0, 1, undefined]); // SYN inviato, server in LISTEN
    expect(at(1500)).toEqual([0, 1, 1]); // SYN ricevuto
    expect(at(2500)).toEqual([1, 302, 1]); // SYN riscontrato, dati e FIN in volo
    expect(at(3500)).toEqual([1, 302, 302]); // dati e FIN ricevuti
    expect(at(4500)).toEqual([302, 302, 302]); // FIN riscontrato
    sim.runUntilIdle();
    expect(at(sim.now)).toEqual([302, 302, 302]);
    // prima dell'apertura tutto a zero
    const idle = conn().snapshot();
    expect([idle.sender.conn!.una, idle.sender.conn!.nxt]).toEqual([0, 0]);
  });

  it('la prima misura dell’RTT viene dall’apertura', () => {
    const sim = run(conn());
    expect(traces(sim, 'sender.rttSample')[0]).toMatchObject({ abs: -1, rtt: 2000, rto: 6000 });
  });

  it('SYN perso: ritrasmesso allo scadere dell’RTO iniziale, con backoff; Karn: nessuna misura', () => {
    const sim = conn();
    sim.addFault(dropWhen(isSyn));
    run(sim);
    expect(segments(sim).slice(0, 3)).toEqual(['0 c SYN 0', '3000 c SYN 0', '4000 s SYN 1']);
    expect(traces(sim, 'sender.rtoBackoff')).toEqual([{ rto: 6000 }]);
    expect(traces(sim, 'sender.rttKarn')[0]).toEqual({ abs: -1 });
    expect(traces(sim, 'sender.rttSample')[0]?.abs).toBe(0);
    // un SYN perso non è una perdita di dati: cwnd e ssthresh non cambiano
    expect(traces(sim, 'sender.slowStart')).toEqual([]);
    expect(sim.snapshot().stats.timeouts).toBe(1);
    closedCleanly(sim);
  });

  it('SYN-ACK perso: lo ritrasmette il timer del server; il SYN ripetuto non ha risposta', () => {
    const sim = conn();
    sim.addFault(dropWhen(isSynAck));
    run(sim);
    expect(segments(sim).slice(0, 4)).toEqual([
      '0 c SYN 0',
      '1000 s SYN 1',
      '3000 c SYN 0',
      '4000 s SYN 1',
    ]);
    expect(traces(sim, 'receiver.synAckRetransmit')).toHaveLength(1);
    expect(traces(sim, 'receiver.synDuplicate')).toHaveLength(1);
    // un timeout per stazione: il SYN del client e il SYN-ACK del server
    expect(sim.snapshot().stats.timeouts).toBe(2);
    expect(traces(sim, 'sender.rttKarn')[0]).toEqual({ abs: -1 });
    closedCleanly(sim);
  });

  it('ACK dell’apertura perso: il primo segmento di dati porta l’ACK e completa l’apertura', () => {
    const sim = conn();
    sim.addFault(dropWhen(isOpeningAck));
    run(sim);
    const est = events(sim, 'trace').find((e) => e.code === 'receiver.established');
    expect(est?.t).toBe(3000);
    // il server non ritrasmette il SYN-ACK: il timer si ferma all'arrivo dei dati
    expect(traces(sim, 'receiver.synAckRetransmit')).toEqual([]);
    expect(retransmitted(sim)).toEqual([]);
    closedCleanly(sim);
  });

  it('ACK dell’apertura e primo segmento persi: il SYN-ACK torna, il client ripete l’ACK', () => {
    const sim = conn({ window: 1 });
    sim.addFault(dropWhen(isOpeningAck));
    sim.addFault(dropData(0));
    run(sim);
    // il timer del server (partito a 1000) scade a 4000: SYN-ACK di nuovo, ACK 1 ripetuto a 5000
    const synAcks = events(sim, 'frame-sent').filter((e) => isSynAck(e.flight));
    expect(synAcks.map((e) => e.t)).toEqual([1000, 4000]);
    const opening = events(sim, 'frame-sent').filter((e) => isOpeningAck(e.flight));
    expect(opening.map((e) => [e.t, !!e.flight.frame.duplicate])).toEqual([
      [2000, false],
      [5000, true],
    ]);
    expect(traces(sim, 'sender.synAckDuplicate')).toEqual([{ ack: 1 }]);
    closedCleanly(sim);
  });

  it('FIN perso: lo ritrasmette il timer dei dati, quando tutti i dati sono riscontrati', () => {
    const sim = conn();
    sim.addFault(dropWhen(isClientFin));
    run(sim);
    const fins = events(sim, 'frame-sent').filter((e) => isClientFin(e.flight));
    expect(fins.map((e) => e.flight.frame.retransmission)).toEqual([false, true]);
    // il timer passa al FIN con l'ultimo ACK dei dati (t = 4000) e scade dopo l'RTO calcolato
    expect(fins[1]?.t).toBe(4000 + traces(sim, 'sender.rttSample').at(-1)!.rto!);
    expect(traces(sim, 'sender.timeout')).toEqual([{ abs: 3 }]);
    closedCleanly(sim);
  });

  it('FIN perso con un controllo di congestione: il suo timeout riporta in slow start', () => {
    const sim = conn({ congestion: 'reno' });
    sim.addFault(dropWhen(isClientFin));
    run(sim);
    expect(traces(sim, 'sender.slowStart')).toHaveLength(1);
    closedCleanly(sim);
  });

  it('FIN arrivato prima dell’ultimo segmento: il server lo ricorda e lo riscontra con i dati', () => {
    const sim = conn();
    sim.addFault(dropData(2));
    run(sim);
    expect(traces(sim, 'receiver.finOutOfOrder')).toEqual([{ seq: 301, ack: 201 }]);
    // la ritrasmissione del segmento 2 riceve l'ACK 302, che riscontra anche il FIN
    const acks = events(sim, 'frame-sent')
      .filter((e) => e.flight.from === 'receiver' && !e.flight.frame.syn && !e.flight.frame.fin)
      .map((e) => e.flight.frame.seq);
    expect(acks).toEqual([101, 201, 201, 302]);
    expect(retransmitted(sim)).toEqual([2]);
    expect(events(sim, 'frame-sent').filter((e) => isClientFin(e.flight))).toHaveLength(1);
    closedCleanly(sim);
  });

  it('ACK del FIN perso: il FIN del server riscontra anche quello del client', () => {
    const sim = conn();
    sim.addFault(
      dropWhen(
        (f) =>
          f.from === 'receiver' && f.frame.kind === 'ack' && f.frame.seq === 302 && !f.frame.fin,
      ),
    );
    run(sim);
    expect(path(sim, 'sender')).toEqual([
      'SYN_SENT',
      'ESTABLISHED',
      'FIN_WAIT_1',
      'FIN_WAIT_2',
      'TIME_WAIT',
      'CLOSED',
    ]);
    expect(retransmitted(sim)).toEqual([]);
    closedCleanly(sim);
  });

  it('ACK dei dati e del FIN tutti persi: il FIN del server li riscontra, nessuna ritrasmissione', () => {
    const sim = conn();
    sim.addFault(dropWhen((f) => f.from === 'receiver' && !f.frame.syn && !f.frame.fin, false));
    run(sim);
    expect(retransmitted(sim)).toEqual([]);
    expect(traces(sim, 'sender.ackCumulative')).toEqual([{ seq: 301, abs: 2, from: 0 }]);
    expect(path(sim, 'sender')).toContain('FIN_WAIT_2');
    closedCleanly(sim);
  });

  it('ultimo ACK perso: il server ritrasmette il FIN, il client risponde e riavvia il TIME_WAIT', () => {
    const sim = conn();
    sim.addFault(dropWhen(isLastAck));
    run(sim);
    // FIN del server a 3000, timer di 3000 ms; il FIN ritrasmesso arriva a 7000
    const fins = events(sim, 'frame-sent').filter((e) => isServerFin(e.flight));
    expect(fins.map((e) => e.t)).toEqual([3000, 6000]);
    expect(traces(sim, 'sender.peerFinDuplicate')).toEqual([{ ack: 2, duration: 12_000 }]);
    const tw = events(sim, 'timer-started').filter((e) => e.timer.kind === 'timeWait');
    expect(tw.map((e) => e.timer.deadline)).toEqual([16_000, 19_000]);
    // il secondo ultimo ACK è marcato come duplicato
    const last = events(sim, 'frame-sent').filter((e) => isLastAck(e.flight));
    expect(last.map((e) => !!e.flight.frame.duplicate)).toEqual([false, true]);
    expect(sim.snapshot().stats.timeouts).toBe(1);
    expect(sim.now).toBe(19_000);
    closedCleanly(sim);
  });

  it('ultimi ACK sempre persi: finito il TIME_WAIT, il FIN tardivo riceve un RST', () => {
    const sim = conn();
    sim.addFault(dropWhen(isLastAck, false));
    run(sim);
    // FIN del server ritrasmessi con backoff (intervalli di 3, 6, 12 s). Quando l'intervallo
    // arriva a 12 s = 2·MSL, il FIN giunge proprio allo scadere del TIME_WAIT (13 + 12 = 25 s),
    // che scade per primo: il client è già in CLOSED e risponde con un RST
    const fins = events(sim, 'frame-sent').filter((e) => isServerFin(e.flight));
    expect(fins.map((e) => e.t)).toEqual([3000, 6000, 12_000, 24_000]);
    const tw = events(sim, 'timer-started').filter((e) => e.timer.kind === 'timeWait');
    expect(tw.at(-1)?.timer.deadline).toBe(25_000);
    const rst = events(sim, 'frame-sent').filter((e) => e.flight.frame.rst);
    expect(rst.map((e) => e.t)).toEqual([25_000]);
    expect(traces(sim, 'receiver.reset')).toEqual([{ state: 'CLOSED' }]);
    closedCleanly(sim);
  });

  it('il TIME_WAIT segue l’RTO iniziale in vigore quando comincia', () => {
    const sim = conn();
    sim.setTimeout(1000);
    run(sim);
    const tw = events(sim, 'timer-started').find((e) => e.timer.kind === 'timeWait');
    expect(tw!.timer.deadline - tw!.timer.start).toBe(4000);
  });

  it('senza `totalMessages` la connessione resta aperta dopo i dati', () => {
    const sim = conn({ totalMessages: undefined });
    run(sim);
    expect(states(sim)).toEqual(['ESTABLISHED', 'ESTABLISHED']);
    expect(delivered(sim)).toEqual(range(3));
    expect(sim.snapshot().timers).toEqual([]);
  });

  it('con la lettura lenta il server manda il FIN quando l’applicazione ha letto tutto', () => {
    const sim = conn({ readRate: 0.5 });
    run(sim);
    const fin = events(sim, 'trace').find((e) => e.code === 'receiver.close');
    const lastRead = events(sim, 'delivered').at(-1);
    expect(fin?.t).toBe(lastRead?.t);
    // i dati arrivano a 3000, la lettura ne prende uno ogni 2 s
    expect(lastRead?.t).toBe(9000);
    closedCleanly(sim);
  });

  it('senza la casella nulla cambia: niente SYN, primo segmento al byte 0', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4, totalMessages: 3 });
    run(sim);
    expect(sentSeqs(sim, 'data')).toEqual([0, 100, 200]);
    expect(sim.snapshot().sender.conn).toBeUndefined();
    expect(normalizeConfig({ protocol: 'gbn', connection: true } as SimConfig).connection).toBe(
      undefined,
    );
  });

  it('nei link si può agire anche sui segmenti della colonna −1 (SYN)', () => {
    expect(decodeActions('xd-1.1.500')).toEqual([
      { op: 'drop', kind: 'data', column: -1, attempt: 1, progress: 0.5 },
    ]);
  });

  it('azioni registrate: l’ACK del client non si confonde con quello del server', () => {
    // l'ultimo ACK del client e l'ACK del FIN del server: stesso tipo, colonna e trasmissione
    const first = conn();
    let action: ScenarioAction | undefined;
    first.bus.subscribe((e) => {
      if (e.type === 'frame-sent' && isLastAck(e.flight) && !action) {
        action = actionOf(e.flight, e.t, 'drop');
        first.dropFlight(e.flight.id);
      }
    });
    run(first);
    expect(action).toMatchObject({ kind: 'ack', column: 3, attempt: 1, from: 'sender' });
    expect(encodeActions([action!])).toBe('xa3.1.0r');
    expect(decodeActions(encodeActions([action!]))).toEqual([action]);
    const replay = conn();
    replay.setScript(decodeActions(encodeActions([action!])));
    run(replay);
    // nella ripetizione si perde solo l'ACK del client: l'ACK 302 del server arriva
    const lost = events(replay, 'frame-dropped').map((e) => e.flight);
    expect(lost).toHaveLength(1);
    expect(isLastAck(lost[0]!)).toBe(true);
    expect(segments(replay)).toEqual(segments(first));
    closedCleanly(replay);
    // senza la "r" l'azione riguarda l'ACK del server, come nei link di prima
    expect(decodeActions('xa3.1.0')[0]?.from).toBeUndefined();
  });
});

/** F9: ACK ritardato. L/R = 100 ms, quindi l'attesa vale 200 ms; ACK "puntiformi". */
describe('TCP F9: ACK ritardato', () => {
  const dackSim = (cfg: Partial<SimConfig> = {}) =>
    makeSim({
      protocol: 'tcp',
      window: 8,
      delayedAck: true,
      ...cfg,
      channel: { propagationDelay: 1000, transmissionTime: 100, ackTransmissionTime: 0 } as never,
    });
  const ackSeqs = (sim: ReturnType<typeof makeSim>) =>
    events(sim, 'frame-sent')
      .filter((e) => e.flight.frame.kind === 'ack')
      .map((e) => e.flight.frame.seq);

  it('un ACK ogni due segmenti in ordine; il secondo ferma l’attesa del primo', () => {
    const sim = dackSim();
    sim.offer(4);
    sim.runUntilIdle();
    expect(ackSeqs(sim)).toEqual([200, 400]);
    expect(traces(sim, 'receiver.delayAck')).toEqual([
      { seq: 0, abs: 0 },
      { seq: 200, abs: 2 },
    ]);
    const started = events(sim, 'timer-started').filter((e) => e.timer.kind === 'delayedAck');
    expect(started.map((e) => [e.timer.side, e.timer.deadline - e.timer.start])).toEqual([
      ['receiver', 200],
      ['receiver', 200],
    ]);
    expect(events(sim, 'timeout')).toEqual([]);
    expect(delivered(sim)).toEqual(range(4));
  });

  it('segmento isolato: scade l’attesa di 2·L/R e parte l’ACK, che non conta fra i Timeout', () => {
    const sim = dackSim();
    sim.offer(3);
    sim.runUntilIdle();
    expect(ackSeqs(sim)).toEqual([200, 300]);
    const wait = events(sim, 'timeout');
    expect(wait.map((e) => [e.kind, e.side])).toEqual([['delayedAck', 'receiver']]);
    // il segmento 2 arriva a 3·L/R + T_p = 1300 ms; l'ACK parte 200 ms dopo
    const last = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack')[1]!;
    expect(last.t).toBe(1500);
    expect(traces(sim, 'receiver.delayedAckTimeout')).toEqual([{ ack: 300 }]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
  });

  it('fuori ordine e buco riempito hanno l’ACK subito: la fast retransmit non cambia', () => {
    const sim = dackSim();
    sim.addFault(dropData(2));
    sim.offer(8);
    sim.runUntilIdle();
    // 0 e 1: un ACK; 3…7: cinque duplicati subito; la ritrasmissione del 2 riempie il buco
    expect(ackSeqs(sim)).toEqual([200, 200, 200, 200, 200, 200, 800]);
    expect(traces(sim, 'sender.fastRetransmit')).toEqual([{ seq: 200, abs: 2 }]);
    expect(traces(sim, 'receiver.delayAck')).toEqual([{ seq: 0, abs: 0 }]);
    expect(sim.snapshot().stats.timeouts).toBe(0);
  });

  it('un segmento duplicato ha l’ACK subito', () => {
    const sim = dackSim({ window: 2 });
    sim.addFault(dropAck(1));
    sim.offer(2);
    sim.runUntilIdle();
    // l'unico ACK (200) si perde: torna lo 0 per timeout, duplicato, riscontrato subito
    expect(retransmitted(sim)).toEqual([0]);
    expect(traces(sim, 'receiver.tcpDuplicate')).toHaveLength(1);
    expect(ackSeqs(sim)).toEqual([200, 200]);
    expect(traces(sim, 'receiver.delayAck')).toHaveLength(1);
  });

  it('slow start: cwnd cresce di 1 per ACK, non per segmento riscontrato', () => {
    const run = (delayedAck: boolean) => {
      const sim = dackSim({ congestion: 'tahoe', window: 64, delayedAck });
      sim.offer(20);
      sim.runUntilIdle();
      const acks = events(sim, 'frame-sent').filter((e) => e.flight.frame.kind === 'ack').length;
      return { acks, cwnd: sim.snapshot().sender.flow!.cwnd! };
    };
    const plain = run(false);
    const dack = run(true);
    expect(plain).toEqual({ acks: 20, cwnd: 21 });
    expect(dack.cwnd).toBe(1 + dack.acks);
    expect(dack.acks).toBeLessThan(15);
  });

  it('con la connessione: il FIN ha l’ACK subito e tutto si chiude senza timer residui', () => {
    const sim = dackSim({ connection: true, totalMessages: 3 });
    sim.offer(3);
    sim.runUntilIdle();
    const s = sim.snapshot();
    expect([s.sender.conn?.state, s.receiver.conn?.state]).toEqual(['CLOSED', 'CLOSED']);
    expect(s.timers).toEqual([]);
    expect(delivered(sim)).toEqual(range(3));
  });

  it('la sonda del persist timer ha l’ACK subito, anche se trova la finestra riaperta', () => {
    const s = makeSim({
      protocol: 'tcp',
      window: 4,
      readRate: 1,
      delayedAck: true,
      channel: { propagationDelay: 1000, transmissionTime: 100, ackTransmissionTime: 0 } as never,
    });
    s.addFault({ match: (f) => !!f.frame.windowUpdate, action: 'drop', once: true });
    s.offer(8);
    s.runUntilIdle();
    const probe = events(s, 'frame-arrived').find((e) => e.flight.frame.probe);
    expect(probe).toBeDefined();
    expect(traces(s, 'receiver.full')).toEqual([]);
    const reply = events(s, 'frame-sent').find(
      (e) => e.flight.frame.kind === 'ack' && e.t >= probe!.t,
    );
    expect(reply?.t).toBe(probe!.t);
    expect(delivered(s)).toEqual(range(8));
  });

  it('con L/R = 0 non c’è attesa: un ACK per segmento', () => {
    const sim = makeSim({ protocol: 'tcp', window: 4, delayedAck: true });
    sim.offer(4);
    sim.runUntilIdle();
    expect(sentSeqs(sim, 'ack')).toEqual([100, 200, 300, 400]);
  });
});
