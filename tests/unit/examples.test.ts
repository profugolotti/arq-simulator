import { describe, expect, it } from 'vitest';
import { isWrapRisk, Simulation } from '../../src/core';
import { EXAMPLES, PATH, TRY_EXAMPLES, exampleById, exampleTitle } from '../../src/ui/examples';
import { en } from '../../src/ui/i18n/en';
import { it as itText } from '../../src/ui/i18n/it';
import { decodeState } from '../../src/ui/url-state';
import { delivered, events, retransmitted } from '../helpers';

/** Esegue un esempio come fa l'interfaccia, fino alla sua pausa automatica. */
function run(id: string): Simulation {
  const ex = exampleById(id)!;
  const ui = decodeState('#' + ex.hash);
  const sim = new Simulation(structuredClone(ui.config));
  sim.setScript(ui.actions);
  sim.setAutoEmission(true);
  sim.advanceTo(ex.stopAt ?? 60_000);
  return sim;
}

const traces = (sim: Simulation, code: string) =>
  events(sim, 'trace').filter((e) => e.code === code);

describe('esempi pronti', () => {
  it('ogni "Prova tu" rimanda a un esempio esistente; gli id sono unici', () => {
    const ids = EXAMPLES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.values(TRY_EXAMPLES).flat()) expect(ids).toContain(id);
  });

  it('i "Prova tu" delle tre schede TCP seguono tutto il percorso, dalla tappa 1 alla 14', () => {
    const tcp = EXAMPLES.filter((e) => e.protocol === 'tcp').map((e) => e.id);
    expect([...TRY_EXAMPLES.tcp, ...TRY_EXAMPLES.tcpcc, ...TRY_EXAMPLES.tcpconn]).toEqual(tcp);
    expect(tcp).toHaveLength(14);
  });

  it('gli esempi con un guasto si fermano da soli a fenomeno concluso', () => {
    const withFault = EXAMPLES.filter((e) => e.hash.includes('x=') || e.hash.includes('ld=0.2'));
    expect(withFault.length).toBe(16);
    for (const e of withFault) expect(e.stopAt).toBeGreaterThan(0);
  });

  it('Stop-and-Wait, frame perso: timeout e ritrasmissione del solo frame 1', () => {
    const sim = run('saw-frame-perso');
    expect(events(sim, 'frame-dropped').map((e) => e.flight.column)).toEqual([1]);
    expect(retransmitted(sim)).toEqual([1]);
    expect(sim.snapshot().stats.deliveryErrors).toBe(0);
  });

  it('Stop-and-Wait, ACK perso: il receiver scarta il duplicato e ripete l’ACK', () => {
    const sim = run('saw-ack-perso');
    expect(retransmitted(sim)).toEqual([1]);
    expect(traces(sim, 'receiver.duplicate')).toHaveLength(1);
  });

  it('Go-Back-N, frame perso: si ritrasmettono il 2 e i successivi', () => {
    const sim = run('gbn-perdita');
    expect(retransmitted(sim).slice(0, 4)).toEqual([2, 3, 4, 5]);
    // alla pausa i ritrasmessi sono già consegnati
    expect(delivered(sim)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(traces(sim, 'receiver.outOfOrder').length).toBeGreaterThanOrEqual(3);
  });

  it('Selective Repeat, stesso guasto: si ritrasmette solo il 2, gli altri nel buffer', () => {
    const sim = run('sr-perdita');
    expect(retransmitted(sim)).toEqual([2]);
    expect(traces(sim, 'receiver.buffer').length).toBeGreaterThanOrEqual(3);
    expect(delivered(sim)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('Selective Repeat, finestra del receiver 1: fuori finestra ACK ≤1, quattro timeout', () => {
    const sim = run('sr-finestra-receiver');
    expect(sim.config.receiverWindow).toBe(1);
    expect(traces(sim, 'receiver.cumulativeAck').map((e) => e.params.ack)).toEqual([1, 1, 1]);
    expect(traces(sim, 'sender.ackIgnored')).toHaveLength(3);
    expect(sim.snapshot().stats.timeouts).toBe(4);
    expect(retransmitted(sim)).toEqual([2, 3, 4, 5]);
    // alla pausa è arrivato anche l'ACK del 5 ritrasmesso
    expect(sim.snapshot().sender.base).toBeGreaterThanOrEqual(6);
    expect(sim.snapshot().stats.deliveryErrors).toBe(0);
  });

  it('Selective Repeat, stesso esempio con Wr = N: si ritrasmette solo il 2', () => {
    const ex = exampleById('sr-finestra-receiver')!;
    const ui = decodeState('#' + ex.hash.replace('&wr=1', ''));
    expect(ui.config.receiverWindow ?? ui.config.window).toBe(ui.config.window);
    const sim = new Simulation(structuredClone(ui.config));
    sim.setScript(ui.actions);
    sim.setAutoEmission(true);
    sim.advanceTo(ex.stopAt!);
    expect(sim.snapshot().stats.timeouts).toBe(1);
    expect(retransmitted(sim)).toEqual([2]);
    expect(traces(sim, 'receiver.cumulativeAck')).toHaveLength(0);
    expect(delivered(sim).slice(0, 6)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it.each(['gbn-finestra-errata', 'sr-finestra-errata'])(
    '%s: finestra troppo grande, la consegna errata avviene sempre',
    (id) => {
      const sim = run(id);
      expect(sim.snapshot().stats.deliveryErrors).toBeGreaterThan(0);
    },
  );

  it('confronto Go-Back-N / Selective Repeat: stesse perdite dei frame dati', () => {
    const ex = exampleById('sr-confronto')!;
    const runAs = (protocol: 'gbn' | 'sr') => {
      const ui = decodeState('#' + ex.hash.replace('p=gbn', `p=${protocol}`));
      const sim = new Simulation(structuredClone(ui.config));
      sim.setAutoEmission(true);
      sim.advanceTo(120_000);
      return sim;
    };
    const gbn = runAs('gbn');
    const sr = runAs('sr');
    // confronto sui frame che entrambi hanno trasmesso almeno una volta
    const firstSent = (sim: Simulation) =>
      Math.max(...events(sim, 'frame-sent').map((e) => e.flight.column));
    const upTo = Math.min(firstSent(gbn), firstSent(sr));
    const lost = (sim: Simulation) =>
      events(sim, 'frame-lost')
        .filter((e) => e.flight.frame.kind === 'data' && e.flight.attempt === 1)
        .map((e) => e.flight.column)
        .filter((c) => c <= upTo)
        .sort((x, y) => x - y);
    expect(lost(gbn).length).toBeGreaterThan(3);
    expect(lost(sr)).toEqual(lost(gbn));
  });
});

describe('esempi del canale avanzato', () => {
  const stats = (sim: Simulation) => sim.snapshot().stats;

  it('hanno tutti una pausa automatica e stanno nel loro gruppo', () => {
    const adv = EXAMPLES.filter((e) => e.advanced);
    expect(adv.map((e) => e.id)).toEqual(['saw-jitter', 'adv-riordino', 'adv-copie', 'sr-giro']);
    for (const e of adv) expect(e.stopAt).toBeGreaterThan(0);
  });

  it('Stop-and-Wait con jitter: timeout prematuro, duplicato scartato, ACK ignorato', () => {
    const sim = run('saw-jitter');
    const s = stats(sim);
    expect(s.lost).toBe(0);
    expect(s.timeouts).toBeGreaterThan(0);
    expect(s.retransmittedArrived).toBeGreaterThan(0);
    expect(s.multipleArrivals).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.duplicate').length).toBeGreaterThan(0);
    expect(traces(sim, 'sender.ackIgnored').length).toBeGreaterThan(0);
    expect(s.deliveryErrors).toBe(0);
  });

  it('riordino: Selective Repeat ritrasmette meno e consegna di più, nessuno sbaglia', () => {
    const ex = exampleById('adv-riordino')!;
    const runAs = (protocol: 'gbn' | 'sr') => {
      const ui = decodeState('#' + ex.hash.replace('p=gbn', `p=${protocol}`));
      expect(isWrapRisk(ui.config)).toBe(false);
      const sim = new Simulation(structuredClone(ui.config));
      sim.setAutoEmission(true);
      sim.advanceTo(ex.stopAt!);
      return stats(sim);
    };
    const gbn = runAs('gbn');
    const sr = runAs('sr');
    expect(gbn.lost + sr.lost).toBe(0);
    expect(sr.retransmissions).toBeLessThan(gbn.retransmissions);
    expect(sr.delivered).toBeGreaterThan(gbn.delivered);
    expect(gbn.deliveryErrors + sr.deliveryErrors).toBe(0);
  });

  it('copie: il receiver scarta la copia, il sender ignora l’ACK copiato', () => {
    const sim = run('adv-copie');
    expect(isWrapRisk(sim.config)).toBe(false);
    expect(stats(sim).copies).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.duplicate').length).toBeGreaterThan(0);
    expect(traces(sim, 'sender.ackIgnored').length).toBeGreaterThan(0);
    expect(stats(sim).deliveryErrors).toBe(0);
  });

  it('giro dei numeri: senza perdite un frame vecchio è consegnato come nuovo', () => {
    const sim = run('sr-giro');
    expect(isWrapRisk(sim.config)).toBe(true);
    expect(stats(sim).lost).toBe(0);
    expect(stats(sim).deliveryErrors).toBeGreaterThan(0);
    expect(traces(sim, 'receiver.buffer').some((e) => e.params.abs === 8)).toBe(true);
  });
});

describe('esempi TCP', () => {
  const stats = (sim: Simulation) => sim.snapshot().stats;
  const at = (sim: Simulation, code: string) => traces(sim, code).map((e) => e.t);

  it('stanno nel gruppo TCP, con una pausa automatica', () => {
    const tcp = EXAMPLES.filter((e) => e.protocol === 'tcp');
    expect(tcp.map((e) => e.id)).toEqual([
      'tcp-ack-cumulativo',
      'tcp-rto',
      'tcp-jitter',
      'tcp-fast-retransmit',
      'tcp-riordino',
      'tcp-finestra-zero',
      'tcp-slow-start',
      'tcp-dente-di-sega',
      'tcp-tahoe-reno',
      'tcp-newreno',
      'tcp-sack',
      'tcp-connessione',
      'tcp-time-wait',
      'tcp-ack-ritardato',
    ]);
    for (const e of tcp) {
      expect(e.advanced).toBeUndefined();
      expect(e.stopAt).toBeGreaterThan(0);
    }
  });

  it('formano un percorso numerato: "TCP 1 · …" … "TCP 10 · …" nell’ordine del menu', () => {
    const tcp = EXAMPLES.filter((e) => e.protocol === 'tcp');
    tcp.forEach((e, i) => {
      for (const dict of [itText, en] as Record<string, string>[])
        expect(dict[exampleTitle(e.id)]).toMatch(new RegExp(`^TCP ${i + 1} · `));
    });
  });

  it('i riquadri si aprono con "Novità" e citano solo tappe precedenti', () => {
    const tcp = EXAMPLES.filter((e) => e.protocol === 'tcp');
    tcp.forEach((e, i) => {
      const text = (itText as Record<string, string>)[`ex.${e.id}.text`]!;
      expect(text.startsWith('Novità: ')).toBe(true);
      const seen = /Già visto: ([^\n]*)/.exec(text)?.[1] ?? '';
      for (const m of seen.matchAll(/TCP (\d+)/g)) expect(Number(m[1])).toBeLessThan(i + 1);
      const en_ = (en as Record<string, string>)[`ex.${e.id}.text`]!;
      expect(en_.startsWith('New: ')).toBe(true);
    });
  });

  it('da Selective Repeat a TCP: l’ACK 300 copre l’ACK 200 perso, niente timeout', () => {
    const sim = run('tcp-ack-cumulativo');
    expect(events(sim, 'frame-dropped').map((e) => e.flight.frame.kind)).toEqual(['ack']);
    expect(traces(sim, 'sender.ackCumulative')[0]?.params).toMatchObject({ seq: 300, from: 1 });
    expect(stats(sim).timeouts).toBe(0);
    expect(stats(sim).retransmissions).toBe(0);
    expect(traces(sim, 'sender.dupAck')).toHaveLength(0);
  });

  it('stesso guasto con Selective Repeat: timeout e ritrasmissione del frame 1', () => {
    const ex = exampleById('tcp-ack-cumulativo')!;
    const ui = decodeState('#' + ex.hash.replace('p=tcp', 'p=sr'));
    const sim = new Simulation(structuredClone(ui.config));
    sim.setScript(ui.actions);
    sim.setAutoEmission(true);
    sim.advanceTo(ex.stopAt!);
    expect(stats(sim).timeouts).toBe(1);
    expect(retransmitted(sim)).toEqual([1]);
    expect(traces(sim, 'receiver.duplicate')).toHaveLength(1);
    // alla pausa è arrivato l'ACK della ritrasmissione: la finestra è avanzata
    expect(sim.snapshot().sender.base).toBeGreaterThan(1);
  });

  it('fast retransmit: tre duplicati, una ritrasmissione, nessun timeout, ACK 800', () => {
    const sim = run('tcp-fast-retransmit');
    expect(retransmitted(sim)).toEqual([2]);
    expect(at(sim, 'sender.fastRetransmit')).toHaveLength(1);
    expect(stats(sim).timeouts).toBe(0);
    expect(traces(sim, 'sender.ackCumulative').map((e) => e.params.seq)).toContain(800);
  });

  it('pochi duplicati: solo 2, nessuna fast retransmit, si aspetta l’RTO', () => {
    const sim = run('tcp-rto');
    expect(traces(sim, 'sender.dupAck').map((e) => e.params.count)).toEqual([1, 2]);
    expect(at(sim, 'sender.fastRetransmit')).toEqual([]);
    expect(stats(sim).timeouts).toBe(1);
    expect(retransmitted(sim)).toEqual([2]);
    expect(traces(sim, 'sender.rtoBackoff')).toHaveLength(1);
    expect(traces(sim, 'sender.rttKarn')).toHaveLength(1);
    // alla pausa l'ACK del segmento ritrasmesso è arrivato
    expect(sim.snapshot().sender.base).toBeGreaterThan(2);
  });

  it('jitter: un solo timeout, prematuro, all’inizio; poi l’RTO resta sopra gli RTT', () => {
    const sim = run('tcp-jitter');
    expect(stats(sim).lost).toBe(0);
    const timeouts = events(sim, 'timeout').map((e) => e.t);
    expect(timeouts).toHaveLength(1);
    expect(timeouts[0]).toBeLessThan(5_000);
    expect(stats(sim).retransmittedArrived).toBe(1);
    expect(traces(sim, 'sender.rttSample').length).toBeGreaterThan(30);
  });

  it('riordino: fast retransmit inutile, il receiver scarta la ritrasmissione', () => {
    const sim = run('tcp-riordino');
    expect(isWrapRisk(sim.config)).toBe(false);
    expect(stats(sim).lost).toBe(0);
    expect(stats(sim).timeouts).toBe(0);
    const [fr] = traces(sim, 'sender.fastRetransmit');
    expect(fr?.params.seq).toBe(300);
    expect(traces(sim, 'receiver.tcpDuplicate').map((e) => e.params.seq)).toEqual([300]);
    expect(stats(sim).retransmittedArrived).toBe(1);
  });

  // ---- F5b ---------------------------------------------------------------------------
  const PHASES = ['sender.slowStart', 'sender.congestionAvoidance', 'sender.fastRecovery'];
  const phases = (sim: Simulation) =>
    events(sim, 'trace')
      .filter((e) => PHASES.includes(e.code))
      .map((e) => e.code.replace('sender.', ''));

  it('slow start e congestion avoidance (Tahoe): due perdite dal buffer, nessun timeout', () => {
    const sim = run('tcp-slow-start');
    expect(stats(sim).timeouts).toBe(0);
    expect(stats(sim).overflow).toBe(2);
    expect(stats(sim).fastRetransmits).toBe(2);
    // dopo la prima perdita: slow start da 1, poi congestion avoidance, poi la seconda perdita
    expect(phases(sim)).toEqual([
      'congestionAvoidance',
      'slowStart',
      'congestionAvoidance',
      'slowStart',
    ]);
    const [, ss] = traces(sim, 'sender.slowStart');
    expect(ss?.params.cwnd).toBe(1);
  });

  it('dente di sega (Reno): tre fast recovery, cwnd mai a 1, nessun timeout', () => {
    const sim = run('tcp-dente-di-sega');
    expect(stats(sim).timeouts).toBe(0);
    expect(traces(sim, 'sender.fastRecovery')).toHaveLength(3);
    expect(traces(sim, 'sender.slowStart')).toHaveLength(0);
    for (const e of traces(sim, 'sender.fastRecoveryEnd')) expect(e.params.cwnd).toBeGreaterThan(5);
  });

  it('Tahoe contro Reno: stessa perdita, Reno consegna di più alla pausa', () => {
    const reno = run('tcp-tahoe-reno');
    const ex = exampleById('tcp-tahoe-reno')!;
    const ui = decodeState('#' + ex.hash.replace('cc=r', 'cc=t'));
    const tahoe = new Simulation(structuredClone(ui.config));
    tahoe.setScript(ui.actions);
    tahoe.setAutoEmission(true);
    tahoe.advanceTo(ex.stopAt!);
    for (const sim of [reno, tahoe]) {
      expect(retransmitted(sim)).toEqual([12]);
      expect(stats(sim).timeouts).toBe(0);
    }
    expect(traces(reno, 'sender.fastRecovery')[0]?.params).toMatchObject({
      cwnd: 9.5,
      ssthresh: 6.5,
    });
    expect(traces(tahoe, 'sender.slowStart')[0]?.params).toMatchObject({ cwnd: 1, ssthresh: 6.5 });
    expect(stats(reno).delivered).toBeGreaterThan(stats(tahoe).delivered + 5);
  });

  it('due perdite: Reno va in timeout sulla seconda, NewReno la ripara con l’ACK parziale', () => {
    const reno = run('tcp-newreno');
    const ex = exampleById('tcp-newreno')!;
    const ui = decodeState('#' + ex.hash.replace('cc=r', 'cc=n'));
    const newReno = new Simulation(structuredClone(ui.config));
    newReno.setScript(ui.actions);
    newReno.setAutoEmission(true);
    newReno.advanceTo(ex.stopAt!);
    for (const sim of [reno, newReno]) {
      expect(retransmitted(sim)).toEqual([13, 16]);
      expect(stats(sim).fastRetransmits).toBe(1);
    }
    // Reno: l'ACK 1600 chiude la fast recovery, poi il timeout di 16 (prima della pausa)
    expect(at(reno, 'sender.fastRecoveryEnd')).toEqual([24_000]);
    expect(traces(reno, 'sender.timeout').map((e) => e.params.abs)).toEqual([16]);
    expect(traces(reno, 'sender.partialAck')).toEqual([]);
    // NewReno: lo stesso ACK è parziale, 16 parte subito; fine della fast recovery prima del
    // timeout di Reno
    expect(traces(newReno, 'sender.partialAck').map((e) => [e.t, e.params.abs])).toEqual([
      [24_000, 16],
    ]);
    expect(at(newReno, 'sender.fastRecoveryEnd')[0]).toBeLessThan(at(reno, 'sender.timeout')[0]!);
    expect(stats(newReno).timeouts).toBe(0);
    expect(stats(newReno).delivered).toBeGreaterThan(stats(reno).delivered + 10);
  });

  it('TCP 11: con SACK il 1600 riparte al quarto duplicato, la fast recovery finisce un RTT prima', () => {
    const sack = run('tcp-sack');
    const ex = exampleById('tcp-sack')!;
    const ui = decodeState('#' + ex.hash.replace('&sack=1', ''));
    expect(ui.config.sack).toBeUndefined();
    const plain = new Simulation(structuredClone(ui.config));
    plain.setScript(ui.actions);
    plain.setAutoEmission(true);
    plain.advanceTo(ex.stopAt!);
    const rtx = (sim: Simulation) =>
      events(sim, 'frame-sent')
        .filter((e) => e.flight.frame.retransmission)
        .map((e) => [e.t, e.flight.column]);
    expect(rtx(sack)).toEqual([
      [19_000, 13],
      [19_500, 16],
    ]);
    expect(rtx(plain)).toEqual([
      [19_000, 13],
      [24_000, 16],
    ]);
    expect(at(sack, 'sender.fastRecoveryEnd')).toEqual([24_500]);
    expect(at(plain, 'sender.fastRecoveryEnd')).toEqual([27_500]);
    expect(stats(sack)).toMatchObject({ timeouts: 0, delivered: 46 });
    expect(stats(plain)).toMatchObject({ timeouts: 0, delivered: 42 });
    // senza SACK è proprio la corsa di TCP 10 con NewReno
    const tcp10 = decodeState('#' + exampleById('tcp-newreno')!.hash.replace('cc=r', 'cc=n'));
    expect({ ...tcp10.config, seed: 0 }).toEqual({ ...ui.config, seed: 0 });
    expect(tcp10.actions).toEqual(ui.actions);
  });

  it('TCP 12: apertura in 3, dati da 1, chiusura in 4, TIME_WAIT di 2·MSL, nessun timeout', () => {
    const sim = run('tcp-connessione');
    const s = sim.snapshot();
    expect([s.sender.conn?.state, s.receiver.conn?.state]).toEqual(['CLOSED', 'CLOSED']);
    expect(delivered(sim)).toEqual([0, 1, 2, 3]);
    expect(stats(sim)).toMatchObject({ timeouts: 0, retransmissions: 0, framesSent: 6 });
    // i dati partono con l'ACK dell'apertura, il client chiude 16 s dopo l'ultimo ACK
    expect(at(sim, 'sender.established')).toEqual([3000]);
    expect(at(sim, 'sender.closed')[0]! - at(sim, 'sender.peerFin')[0]!).toBe(16_000);
    expect(at(sim, 'sender.closed')[0]).toBeLessThan(exampleById('tcp-connessione')!.stopAt!);
  });

  it('TCP 13: SYN ritrasmesso con backoff, FIN del server ritrasmesso, TIME_WAIT riavviato', () => {
    const sim = run('tcp-time-wait');
    const s = sim.snapshot();
    expect([s.sender.conn?.state, s.receiver.conn?.state]).toEqual(['CLOSED', 'CLOSED']);
    expect(delivered(sim)).toEqual([0, 1, 2, 3]);
    expect(traces(sim, 'sender.synRetransmit')).toHaveLength(1);
    expect(traces(sim, 'sender.rttKarn')[0]?.params).toEqual({ abs: -1 });
    expect(traces(sim, 'receiver.finRetransmit')).toHaveLength(1);
    expect(traces(sim, 'sender.peerFinDuplicate')).toHaveLength(1);
    // un timeout per stazione: il SYN del client e il FIN del server; nessun RST
    expect(stats(sim)).toMatchObject({ timeouts: 2, retransmissions: 1, dropped: 2 });
    expect(traces(sim, 'sender.reset')).toEqual([]);
    expect(at(sim, 'sender.closed')[0]! - at(sim, 'sender.peerFinDuplicate')[0]!).toBe(16_000);
  });

  it('TCP 14: metà degli ACK di TCP 7, perdita più tardi, fast retransmit invariata', () => {
    const dack = run('tcp-ack-ritardato');
    const plain = run('tcp-slow-start');
    const [d, p] = [stats(dack), stats(plain)];
    expect(d.acksSent / p.acksSent).toBeGreaterThan(0.4);
    expect(d.acksSent / p.acksSent).toBeLessThan(0.65);
    expect(d.timeouts).toBe(0);
    expect(traces(dack, 'sender.fastRetransmit')).toHaveLength(1);
    const lost = (sim: Simulation) => events(sim, 'frame-lost')[0]!.t;
    expect(lost(dack)).toBeGreaterThan(lost(plain) + 5000);
    // il primo ACK è quello ritardato del segmento 0
    expect(traces(dack, 'receiver.delayedAckTimeout')[0]?.params).toEqual({ ack: 100 });
  });

  it('finestra zero: l’aggiornamento si perde, la sonda del persist timer la riapre', () => {
    const sim = run('tcp-finestra-zero');
    expect(events(sim, 'frame-dropped').map((e) => e.flight.frame.windowUpdate)).toEqual([true]);
    expect(traces(sim, 'sender.zeroWindow')).toHaveLength(1);
    const [probe] = traces(sim, 'sender.persistProbe');
    const [open] = traces(sim, 'sender.windowOpen');
    expect(probe).toBeDefined();
    expect(open!.t).toBeGreaterThan(probe!.t);
    expect(stats(sim).timeouts).toBe(0);
  });
});

describe('percorso guidato', () => {
  it('passa per ogni esempio una volta: i tre protocolli, il canale avanzato, le tappe di TCP', () => {
    expect([...PATH].sort()).toEqual(EXAMPLES.map((e) => e.id).sort());
    const kind = (id: string) => {
      const e = exampleById(id)!;
      return e.advanced ? 'adv' : e.protocol === 'tcp' ? 'tcp' : 'arq';
    };
    // a blocchi, in quest'ordine
    const blocks = PATH.map(kind).filter((k, i, a) => k !== a[i - 1]);
    expect(blocks).toEqual(['arq', 'adv', 'tcp']);
    // dentro ogni blocco l'ordine del menu (per TCP, quello delle tappe)
    const menuOrder = (ids: string[]) =>
      [...ids].sort(
        (x, y) => EXAMPLES.findIndex((e) => e.id === x) - EXAMPLES.findIndex((e) => e.id === y),
      );
    for (const k of ['arq', 'adv', 'tcp']) {
      const ids = PATH.filter((id) => kind(id) === k);
      expect(ids).toEqual(menuOrder(ids));
    }
  });
});
