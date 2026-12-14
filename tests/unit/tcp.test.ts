import { describe, expect, it } from 'vitest';
import { isWrapRisk, normalizeConfig, type SimConfig } from '../../src/core';
import { CLOCK_G, RTO_MAX } from '../../src/core/protocols/tcp';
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
