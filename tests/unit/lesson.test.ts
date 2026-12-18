import { describe, expect, it } from 'vitest';
import { Simulation, type SimEvent } from '../../src/core';
import { EXAMPLES, exampleById, type Example, type Question } from '../../src/ui/examples';
import { en } from '../../src/ui/i18n/en';
import { it as itText } from '../../src/ui/i18n/it';
import { Lesson, questionKey, questionsFor, signature, variantState } from '../../src/ui/lesson';
import { decodeState, encodeState } from '../../src/ui/url-state';

/**
 * Fine della verifica: la pausa finale, o negli esempi senza pausa (quelli in cui si cambiano i
 * parametri) un tempo che basta a vedere il fenomeno.
 */
const horizon = (ex: Example) => ex.stopAt ?? 20_000;

/** Esegue la corsa di una domanda (l'esempio o la sua variante) fino alla fine della verifica. */
function runVariant(ex: Example, q: Question): Simulation {
  const ui = variantState(ex, q.when);
  const sim = new Simulation(structuredClone(ui.config));
  sim.setScript(ui.actions);
  sim.setAutoEmission(true);
  sim.advanceTo(horizon(ex));
  return sim;
}

type Ev = SimEvent;
const trace = (log: Ev[], code: string) =>
  log.filter((e): e is Extract<Ev, { type: 'trace' }> => e.type === 'trace' && e.code === code);
const sent = (log: Ev[]) =>
  log.filter((e): e is Extract<Ev, { type: 'frame-sent' }> => e.type === 'frame-sent');
const first = <T extends { t: number }>(xs: T[], from: number) => xs.find((e) => e.t > from);

/**
 * Per ogni domanda: l'istante in cui accade ciò che dice la risposta giusta, o undefined se non
 * accade (o accade in un altro modo). Il test controlla che venga dopo la domanda e entro la
 * pausa finale. `stop` è la pausa finale, per i fenomeni che consistono nel non accadere.
 */
type Check = (log: Ev[], at: number, stop: number) => number | undefined;
const retx = (log: Ev[]) => sent(log).filter((e) => e.flight.frame.retransmission);
const acks = (log: Ev[]) => sent(log).filter((e) => e.flight.frame.kind === 'ack');
/** Ritrasmissioni dopo `at` che partono tutte nell'istante della prima: le colonne. */
const burst = (log: Ev[], at: number) => {
  const r = retx(log).filter((e) => e.t > at);
  return r.filter((e) => e.t === r[0]?.t);
};

/** L'ultimo ACK duplicato arrivato al sender prima di `at`: le premesse "sono arrivati 2 duplicati". */
const lastDup = (log: Ev[], at: number) =>
  trace(log, 'sender.dupAck')
    .filter((e) => e.t < at)
    .at(-1)?.params;

/**
 * Un solo frame dati in viaggio: il secondo invio di dati parte quando arriva il primo ACK, e non
 * prima (nessun altro frame, nessuna ritrasmissione).
 */
const waitsForAck = (log: Ev[], at: number) => {
  const data = sent(log).filter((e) => e.flight.frame.kind === 'data');
  const ack = first(
    log.filter((e) => e.type === 'frame-arrived' && e.flight.frame.kind === 'ack'),
    at,
  );
  const second = data[1];
  return second && ack && second.t === ack.t && !second.flight.frame.retransmission
    ? second.t
    : undefined;
};
/** Timeout del frame `col` e sua ritrasmissione nello stesso istante, senza altri invii prima. */
const timeoutRetx = (log: Ev[], at: number, col: number) => {
  const tmo = first(trace(log, 'sender.timeout'), at);
  const rtx = first(retx(log), at);
  const before = sent(log).filter((e) => e.t > at && e.t < (rtx?.t ?? Infinity));
  return tmo && rtx?.t === tmo.t && rtx.flight.column === col && !before.length ? rtx.t : undefined;
};
/** Il receiver scarta il duplicato `seq` e ripete l'ACK; niente consegnato due volte. */
const duplicateAcked = (log: Ev[], at: number, seq: number) => {
  const dup = first(trace(log, 'receiver.duplicate'), at);
  const ack = first(acks(log), at);
  const payloads = log.flatMap((e) => (e.type === 'delivered' ? [e.payload] : []));
  return dup?.params.seq === seq &&
    ack?.t === dup.t &&
    ack.flight.frame.seq === seq &&
    new Set(payloads).size === payloads.length
    ? dup.t
    : undefined;
};
/** Il sender ignora l'ACK `seq` che arriva dopo `at`, senza ritrasmettere niente. */
const ackIgnored = (log: Ev[], at: number, seq: number) => {
  const ign = first(trace(log, 'sender.ackIgnored'), at);
  const firstAck = first(
    log.filter((e) => e.type === 'frame-arrived' && e.flight.frame.kind === 'ack'),
    at,
  );
  return ign?.params.seq === seq && firstAck?.t === ign.t && !first(retx(log), at)
    ? ign.t
    : undefined;
};
/** Il vecchio frame `seq` entra nel buffer come frame `abs` e poi è consegnato al posto suo. */
const oldTakenAsNew = (log: Ev[], at: number, seq: number, abs: number) => {
  const buf = first(trace(log, 'receiver.buffer'), at);
  const wrong = log.find((e) => e.type === 'delivered' && !e.correct);
  return buf?.params.seq === seq && buf.params.abs === abs && wrong && wrong.t >= buf.t
    ? buf.t
    : undefined;
};
/** Prima risposta del receiver dopo `at` (tracce del receiver). */
const receiverTrace = (log: Ev[], at: number) =>
  first(
    log.filter(
      (e): e is Extract<Ev, { type: 'trace' }> => e.type === 'trace' && e.side === 'receiver',
    ),
    at,
  );

const PHENOMENA: Record<string, Check[]> = {
  'saw-distanza': [
    // il frame 1 parte all'arrivo dell'ACK 0, dopo 1 + 2a = 3 tempi di frame
    (log, at) => {
      const t = waitsForAck(log, at);
      const firstArrival = log.find((e) => e.type === 'frame-arrived');
      return t !== undefined && firstArrival && t === firstArrival.t * 1.5 ? t : undefined;
    },
  ],
  'saw-ack-perso': [(log, at) => timeoutRetx(log, at, 1), (log, at) => duplicateAcked(log, at, 1)],
  'gbn-finestra': [
    // con Ws = 1 il frame 1 aspetta l'ACK 0
    (log, at) => waitsForAck(log, at),
  ],
  'gbn-finestra-errata': [
    // il vecchio frame 0 consegnato al posto del #4
    (log, at) => {
      const d = log.find((e) => e.type === 'delivered' && e.t > at);
      return d?.type === 'delivered' && !d.correct && d.payload === 0 && d.expected === 4
        ? d.t
        : undefined;
    },
  ],
  'sr-confronto': [
    // Go-Back-N: al timeout del frame 0 ripartono 0, 1, 2 e 3
    (log, at) => {
      const tmo = first(trace(log, 'sender.timeout'), at);
      const b = burst(log, at);
      return tmo && b[0]?.t === tmo.t && b.map((e) => e.flight.column).join() === '0,1,2,3'
        ? tmo.t
        : undefined;
    },
    // Selective Repeat: riparte solo il frame 0
    (log, at) => {
      const tmo = first(trace(log, 'sender.timeout'), at);
      const b = burst(log, at);
      return tmo && b[0]?.t === tmo.t && b.map((e) => e.flight.column).join() === '0'
        ? tmo.t
        : undefined;
    },
  ],
  'sr-finestra-errata': [(log, at) => oldTakenAsNew(log, at, 0, 8)],
  'sr-finestra-receiver': [
    // il 3 fuori finestra: scartato con ACK ≤1, mai niente nel buffer
    (log, at) => {
      const r = receiverTrace(log, at);
      return r?.code === 'receiver.cumulativeAck' &&
        r.params.seq === 3 &&
        r.params.ack === 1 &&
        trace(log, 'receiver.buffer').length === 0
        ? r.t
        : undefined;
    },
    // quattro timeout in istanti diversi, per 2, 3, 4 e 5, ognuno con la sua ritrasmissione
    (log, at) => {
      const tmo = trace(log, 'sender.timeout').filter((e) => e.t > at);
      const r = retx(log).filter((e) => e.t > at);
      const ok =
        tmo.map((e) => e.params.abs).join() === '2,3,4,5' &&
        new Set(tmo.map((e) => e.t)).size === 4 &&
        r.map((e) => `${e.flight.column}@${e.t}`).join() ===
          tmo.map((e) => `${e.params.abs}@${e.t}`).join();
      return ok ? tmo[0]!.t : undefined;
    },
  ],
  'saw-jitter': [
    // timeout prematuro: il frame 0 riparte prima che arrivi il suo ACK
    (log, at) => {
      const t = timeoutRetx(log, at, 0);
      const ack = first(
        log.filter((e) => e.type === 'frame-arrived' && e.flight.frame.kind === 'ack'),
        at,
      );
      const arrived = log.some((e) => e.type === 'delivered' && e.payload === 0 && e.t < at);
      return t !== undefined && ack && ack.t > t && arrived ? t : undefined;
    },
    (log, at) => ackIgnored(log, at, 0),
  ],
  'adv-riordino': [
    // Go-Back-N: il 5 arriva prima del 4 ed è scartato con l'ACK 3
    (log, at) => {
      const r = receiverTrace(log, at);
      return r?.code === 'receiver.outOfOrder' && r.params.seq === 5 && r.params.ack === 3
        ? r.t
        : undefined;
    },
    // Selective Repeat: il 5 nel buffer, poi 4…6 consegnati insieme, nessuna ritrasmissione
    (log, at) => {
      const r = receiverTrace(log, at);
      const d = first(trace(log, 'receiver.deliver'), at);
      const ok =
        r?.code === 'receiver.buffer' &&
        r.params.seq === 5 &&
        d?.params.from === 4 &&
        d.params.to === 7 &&
        !retx(log).some((e) => e.t <= d.t);
      return ok ? r.t : undefined;
    },
  ],
  'adv-copie': [(log, at) => duplicateAcked(log, at, 0), (log, at) => ackIgnored(log, at, 0)],
  'sr-giro': [(log, at) => oldTakenAsNew(log, at, 0, 8)],
  'saw-frame-perso': [
    // il sender aspetta il timer e ritrasmette il frame 1, senza passare al 2 e senza richieste
    (log, at) => {
      const tmo = first(trace(log, 'sender.timeout'), at);
      const rtx = first(retx(log), at);
      const between = sent(log).filter((e) => e.t > at && e.t < (rtx?.t ?? Infinity));
      if (!tmo || rtx?.t !== tmo.t || rtx.flight.column !== 1 || between.length) return undefined;
      return rtx.t;
    },
  ],
  'gbn-perdita': [
    // 3, 4 e 5 scartati con l'ACK 1 ripetuto, niente nel buffer
    (log, at) => {
      const out = trace(log, 'receiver.outOfOrder').filter((e) => e.t > at);
      const ok =
        out
          .slice(0, 3)
          .map((e) => [e.params.seq, e.params.ack])
          .join() === '3,1,4,1,5,1' && trace(log, 'receiver.buffer').length === 0;
      return ok ? out[0]!.t : undefined;
    },
    // al timeout ripartono 2, 3, 4 e 5
    (log, at) => {
      const b = burst(log, at);
      const tmo = first(trace(log, 'sender.timeout'), at);
      return tmo && b[0]?.t === tmo.t && b.map((e) => e.flight.column).join() === '2,3,4,5'
        ? tmo.t
        : undefined;
    },
  ],
  'sr-perdita': [
    // 3 nel buffer, niente scarti
    (log, at) => {
      const buf = first(trace(log, 'receiver.buffer'), at);
      return buf?.params.abs === 3 && trace(log, 'receiver.outOfOrder').length === 0
        ? buf.t
        : undefined;
    },
    // riparte solo il 2, al suo timeout
    (log, at) => {
      const r = retx(log).filter((e) => e.t > at);
      const tmo = first(trace(log, 'sender.timeout'), at);
      return tmo && r.length === 1 && r[0]!.flight.column === 2 && r[0]!.t === tmo.t
        ? tmo.t
        : undefined;
    },
    // consegna di 2…5 in un colpo
    (log, at) => {
      const d = first(trace(log, 'receiver.deliver'), at);
      return d?.params.from === 2 && d.params.to === 6 ? d.t : undefined;
    },
  ],
  'tcp-ack-cumulativo': [
    // l'ACK 300 riscontra anche il segmento 100; nessuna ritrasmissione
    (log, at) => {
      const c = first(trace(log, 'sender.ackCumulative'), at);
      return c?.params.seq === 300 && c.params.from === 1 && retx(log).length === 0
        ? c.t
        : undefined;
    },
  ],
  'tcp-rto': [
    // premessa: 2 duplicati arrivati. Timeout, poi riparte solo il 200; nessuna fast retransmit
    (log, at) => {
      if (lastDup(log, at)?.count !== 2) return undefined;
      const tmo = first(trace(log, 'sender.timeout'), at);
      const b = burst(log, at);
      const ok =
        tmo &&
        b[0]?.t === tmo.t &&
        b.map((e) => e.flight.column).join() === '2' &&
        trace(log, 'sender.fastRetransmit').length === 0;
      return ok ? tmo.t : undefined;
    },
    // premessa: il 200 ritrasmesso. Poi un solo ACK 500 riscontra tutto
    (log, at) => {
      if (!retx(log).some((e) => e.t < at)) return undefined;
      const c = first(trace(log, 'sender.ackCumulative'), at);
      return c?.params.seq === 500 && c.params.from === 2 ? c.t : undefined;
    },
  ],
  'tcp-jitter': [
    // il segmento 0, già arrivato ma senza ACK al sender, riparte al timeout
    (log, at) => {
      const ackBefore = log.some(
        (e) =>
          e.type === 'trace' &&
          e.t < at &&
          (e.code === 'sender.ackAccepted' || e.code === 'sender.ackCumulative'),
      );
      if (ackBefore) return undefined;
      const tmo = first(trace(log, 'sender.timeout'), at);
      const arrived = log.some((e) => e.type === 'delivered' && e.payload === 0 && e.t < at);
      const b = burst(log, at);
      return tmo?.params.abs === 0 && arrived && b[0]?.t === tmo.t && b[0].flight.column === 0
        ? tmo.t
        : undefined;
    },
    // nessun altro timeout fino alla fine
    (log, at, stop) => (first(trace(log, 'sender.timeout'), at) ? undefined : stop),
  ],
  'tcp-fast-retransmit': [
    // premessa: 2 duplicati arrivati. Fast retransmit del solo 200, prima di ogni timeout
    (log, at) => {
      if (lastDup(log, at)?.count !== 2) return undefined;
      const fr = first(trace(log, 'sender.fastRetransmit'), at);
      const r = retx(log);
      if (!fr || trace(log, 'sender.timeout').length) return undefined;
      return r.length === 1 && r[0]!.flight.column === 2 && r[0]!.t === fr.t ? fr.t : undefined;
    },
    // il primo ACK che il receiver manda dopo la domanda è 800
    (log, at) => {
      const ack = first(acks(log), at);
      return ack?.flight.frame.seq === 800 ? ack.t : undefined;
    },
  ],
  'tcp-riordino': [
    // fast retransmit del 300 senza che nulla sia andato perso
    (log, at) => {
      const fr = first(trace(log, 'sender.fastRetransmit'), at);
      const lost = log.some((e) => e.type === 'frame-lost' || e.type === 'frame-dropped');
      return fr?.params.abs === 3 && !lost ? fr.t : undefined;
    },
    // la copia del 300 è scartata e niente è consegnato due volte
    (log, at) => {
      const dup = first(trace(log, 'receiver.tcpDuplicate'), at);
      const payloads = log.flatMap((e) => (e.type === 'delivered' ? [e.payload] : []));
      return dup?.params.abs === 3 && new Set(payloads).size === payloads.length
        ? dup.t
        : undefined;
    },
  ],
  'tcp-finestra-zero': [
    // la sonda del persist timer riapre la finestra; il receiver non ripete l'annuncio
    (log, at) => {
      const probe = first(trace(log, 'sender.persistProbe'), at);
      const open = probe && first(trace(log, 'sender.windowOpen'), probe.t - 1);
      return probe && open && !first(trace(log, 'receiver.windowUpdate'), at) ? probe.t : undefined;
    },
  ],
  'tcp-slow-start': [
    // congestion avoidance a ssthresh = 10
    (log, at) => {
      const ca = first(trace(log, 'sender.congestionAvoidance'), at);
      return ca?.params.ssthresh === 10 ? ca.t : undefined;
    },
    // premessa: uno scarto e i primi duplicati prima della domanda; al terzo cwnd = 1
    (log, at) => {
      if ((lastDup(log, at)?.count ?? 0) < 1) return undefined;
      const ss = first(trace(log, 'sender.slowStart'), at);
      const fr = first(trace(log, 'sender.fastRetransmit'), at);
      const lost = log.some((e) => e.type === 'frame-lost' && e.t < at);
      return ss?.params.cwnd === 1 && fr?.t === ss.t && lost && ss.t - at < 1000 ? ss.t : undefined;
    },
  ],
  'tcp-dente-di-sega': [
    // premessa: 2 duplicati arrivati. Fast recovery, mai slow start
    (log, at) => {
      if (lastDup(log, at)?.count !== 2) return undefined;
      const fr = first(trace(log, 'sender.fastRecovery'), at);
      return fr && trace(log, 'sender.slowStart').length === 0 ? fr.t : undefined;
    },
    // premessa: in fast recovery. Alla sua fine cwnd = ssthresh
    (log, at) => {
      const lastFr = trace(log, 'sender.fastRecovery')
        .filter((e) => e.t < at)
        .at(-1);
      const lastEnd = trace(log, 'sender.fastRecoveryEnd')
        .filter((e) => e.t < at)
        .at(-1);
      if (!lastFr || (lastEnd && lastEnd.t > lastFr.t)) return undefined;
      const end = first(trace(log, 'sender.fastRecoveryEnd'), at);
      return end && end.params.cwnd === end.params.ssthresh ? end.t : undefined;
    },
  ],
  'tcp-tahoe-reno': [
    // premessa: il 1200 eliminato. Reno: dopo la fast recovery cwnd = 6,5
    (log, at) => {
      if (!log.some((e) => e.type === 'frame-dropped' && e.t < at)) return undefined;
      const end = first(trace(log, 'sender.fastRecoveryEnd'), at);
      return end?.params.cwnd === 6.5 ? end.t : undefined;
    },
    // Tahoe: cwnd = 1, ssthresh = 6,5
    (log, at) => {
      const ss = first(trace(log, 'sender.slowStart'), at);
      return ss?.params.cwnd === 1 && ss.params.ssthresh === 6.5 ? ss.t : undefined;
    },
  ],
  'tcp-newreno': [
    // Reno: l'ACK 1600 chiude la fast recovery e non fa ripartire niente
    (log, at) => {
      const end = first(trace(log, 'sender.fastRecoveryEnd'), at);
      const rtx = first(retx(log), at);
      return end && (!rtx || rtx.t > end.t) && !first(trace(log, 'sender.partialAck'), at)
        ? end.t
        : undefined;
    },
    // premessa: 2 duplicati di 1600. Reno: il 1600 riparte per timeout, niente fast retransmit
    (log, at) => {
      const d = lastDup(log, at);
      if (d?.seq !== 1600 || d.count !== 2) return undefined;
      const tmo = first(trace(log, 'sender.timeout'), at);
      if (!tmo || tmo.params.abs !== 16 || first(trace(log, 'sender.fastRetransmit'), at))
        return undefined;
      return tmo.t;
    },
    // NewReno: ACK parziale, il 1600 riparte subito, nessun timeout
    (log, at) => {
      const p = first(trace(log, 'sender.partialAck'), at);
      if (!p || p.params.abs !== 16 || trace(log, 'sender.timeout').length) return undefined;
      return p.t;
    },
  ],
  'tcp-sack': [
    // premessa: il 1300 appena ritrasmesso. Il duplicato successivo fa ripartire il 1600, solo lui
    (log, at) => {
      const fr = trace(log, 'sender.fastRetransmit').filter((e) => e.t < at);
      if (fr.length !== 1 || fr[0]!.params.abs !== 13) return undefined;
      const r = first(retx(log), at);
      const h = first(trace(log, 'sender.sackRetransmit'), at);
      if (!r || !h || r.t !== h.t || r.flight.column !== 16 || h.params.abs !== 16)
        return undefined;
      return burst(log, at).length === 1 ? h.t : undefined;
    },
    // l'ACK 1600 parziale: nessuna ritrasmissione, si resta in fast recovery
    (log, at) => {
      const p = first(trace(log, 'sender.partialAckResent'), at);
      if (!p || p.params.abs !== 16) return undefined;
      const r = first(retx(log), at);
      const end = first(trace(log, 'sender.fastRecoveryEnd'), at);
      if ((r && r.t <= p.t) || !end || end.t <= p.t) return undefined;
      return p.t;
    },
  ],
  'tcp-connessione': [
    // i dati partono nell'istante in cui il SYN-ACK arriva al client, prima che il server sappia
    (log, at) => {
      const est = first(trace(log, 'sender.established'), at);
      const data = first(
        sent(log).filter((e) => e.flight.frame.kind === 'data' && !e.flight.frame.syn),
        at,
      );
      const server = first(trace(log, 'receiver.established'), at);
      if (!est || data?.t !== est.t || !server || server.t <= est.t) return undefined;
      return data.t;
    },
    // il client chiude 2·MSL dopo l'ultimo ACK, senza che arrivi altro
    (log, at) => {
      const tw = trace(log, 'sender.peerFin').filter((e) => e.t < at)[0];
      const closed = first(trace(log, 'sender.closed'), at);
      const arrivals = log.filter(
        (e) => e.type === 'frame-arrived' && e.flight.from === 'receiver' && e.t > at,
      );
      if (!tw || !closed || arrivals.length) return undefined;
      return closed.t === tw.t + tw.params.duration! ? closed.t : undefined;
    },
  ],
  'tcp-time-wait': [
    // il SYN riparte allo scadere dell'RTO iniziale, con il backoff; nessun dato prima
    (log, at) => {
      const tmo = first(trace(log, 'sender.timeout'), at);
      const syn = first(trace(log, 'sender.synRetransmit'), at);
      const back = first(trace(log, 'sender.rtoBackoff'), at);
      const data = first(
        sent(log).filter((e) => e.flight.frame.kind === 'data' && !e.flight.frame.syn),
        at,
      );
      if (!tmo || tmo.params.abs !== -1 || syn?.t !== tmo.t || back?.t !== tmo.t) return undefined;
      return data && data.t <= syn.t ? undefined : syn.t;
    },
    // FIN del server ritrasmesso, il client in TIME_WAIT ripete l'ACK e riavvia il timer
    (log, at) => {
      const fin = first(trace(log, 'receiver.finRetransmit'), at);
      const dup = first(trace(log, 'sender.peerFinDuplicate'), at);
      if (!fin || !dup || dup.t <= fin.t) return undefined;
      return dup.t;
    },
  ],
  'tcp-ack-ritardato': [
    // l'ACK 100 parte allo scadere dell'attesa, senza che il sender mandi altro prima
    (log, at) => {
      const tmo = first(trace(log, 'receiver.delayedAckTimeout'), at);
      const ack = first(acks(log), at);
      const data = first(
        sent(log).filter((e) => e.flight.frame.kind === 'data'),
        at,
      );
      if (tmo?.params.ack !== 100 || ack?.t !== tmo.t || ack.flight.frame.seq !== 100)
        return undefined;
      return data && data.t < tmo.t ? undefined : tmo.t;
    },
    // da cwnd = 6 (inizio della congestion avoidance) a cwnd = 7 servono più di 8 s
    (log, at) => {
      const ca = [...trace(log, 'sender.congestionAvoidance')].reverse().find((e) => e.t < at);
      const seven = log.find((e) => e.type === 'flow' && e.t > at && (e.flow.cwnd ?? 0) >= 7);
      if (ca?.params.cwnd !== 6 || !seven) return undefined;
      return seven.t - ca.t > 8000 ? seven.t : undefined;
    },
  ],
};

const withQuestions = EXAMPLES.filter((e) => e.questions?.length);
const all = withQuestions.flatMap((ex) => ex.questions!.map((q, i) => ({ ex, q, n: i + 1 })));

describe('modalità lezione: le domande', () => {
  it('ogni domanda ha la sua verifica', () => {
    for (const ex of withQuestions)
      expect(PHENOMENA[ex.id]?.length, ex.id).toBe(ex.questions!.length);
  });

  it.each(all.map((x) => [`${x.ex.id} ${x.n}`, x] as const))(
    '%s: cade prima del fenomeno, che poi accade come dice la risposta giusta',
    (_, { ex, q, n }) => {
      expect(q.at).toBeGreaterThan(0);
      expect(q.at).toBeLessThan(horizon(ex));
      expect(q.correct).toBeLessThanOrEqual(q.answers);
      const log = runVariant(ex, q).log;
      const sig = signature(variantState(ex, q.when));
      // mai sull'istante di un evento: si vede lo stato prima, non a metà
      expect(log.some((e) => e.t === q.at)).toBe(false);
      const t = PHENOMENA[ex.id]![n - 1]!(log, q.at, horizon(ex));
      expect(t, 'il fenomeno non accade come previsto').toBeDefined();
      expect(t!).toBeGreaterThan(q.at);
      expect(t!).toBeLessThanOrEqual(horizon(ex));
      // e prima della domanda successiva della stessa corsa
      const next = ex
        .questions!.filter((o) => o.at > q.at && signature(variantState(ex, o.when)) === sig)
        .map((o) => o.at);
      if (next.length) expect(t!).toBeLessThan(Math.min(...next));
      // la domanda vale per la sua corsa
      expect(questionsFor(ex, variantState(ex, q.when))).toContain(n);
    },
  );

  it('le varianti col solo protocollo cambiato valgono dopo la scelta nel menu', () => {
    // il menu del protocollo cambia solo config.protocol (app.ts): la corsa deve avere la
    // stessa firma della variante, altrimenti le sue domande non comparirebbero mai
    const variants = all.filter(({ q }) => q.when && Object.keys(q.when).join() === 'p');
    expect(variants.length).toBeGreaterThan(0);
    for (const { ex, q, n } of variants) {
      const ui = decodeState('#' + ex.hash);
      ui.config.protocol = q.when!.p as typeof ui.config.protocol;
      expect(questionsFor(ex, ui), `${ex.id} ${n}`).toEqual([n]);
    }
  });

  it.each([
    ['it', itText],
    ['en', en],
  ] as const)('%s: domanda, risposte e spiegazione per ogni domanda, niente di più', (_, d) => {
    const dict = d as Record<string, string>;
    const expected = new Set<string>();
    for (const { ex, q, n } of all) {
      const keys = [
        questionKey(ex.id, n),
        questionKey(ex.id, n, 'why'),
        ...Array.from({ length: q.answers }, (_, i) => questionKey(ex.id, n, `a${i + 1}`)),
      ];
      for (const k of keys) {
        expect(dict[k], k).toBeTypeOf('string');
        expected.add(k);
      }
    }
    expect(Object.keys(dict).filter((k) => k.startsWith('q.') && !expected.has(k))).toEqual([]);
  });
});

describe('modalità lezione: quali domande per quale corsa', () => {
  const ex = exampleById('tcp-newreno')!;

  it('TCP 10: Reno ha le domande 1 e 2, NewReno la 3, Tahoe nessuna', () => {
    expect(questionsFor(ex, variantState(ex))).toEqual([1, 2]);
    expect(questionsFor(ex, variantState(ex, { cc: 'n' }))).toEqual([3]);
    // F8: con SACK la corsa è un'altra, nessuna domanda di TCP 10 vale
    expect(questionsFor(ex, variantState(ex, { sack: '1' }))).toEqual([]);
    expect(questionsFor(ex, variantState(ex, { cc: 'n', sack: '1' }))).toEqual([]);
    expect(questionsFor(ex, variantState(ex, { cc: 't' }))).toEqual([]);
  });

  it('una corsa cambiata (un parametro o un frame eliminato in più) non ha domande', () => {
    const ui = variantState(ex);
    expect(questionsFor(ex, { ...ui, config: { ...ui.config, window: 8 } })).toEqual([]);
    expect(questionsFor(ex, { ...ui, actions: [...ui.actions, ui.actions[0]!] })).toEqual([]);
  });

  it('lingua, palette, vista e velocità non contano', () => {
    const ui = decodeState(`#${ex.hash}&lang=en&pal=notte&v=4&vista=d`);
    expect(questionsFor(ex, ui)).toEqual([1, 2]);
  });
});

describe('modalità lezione: lo stato di una corsa', () => {
  const ex: Example = {
    id: 'x',
    protocol: 'saw',
    hash: '',
    stopAt: 10_000,
    questions: [
      { at: 3000, answers: 3, correct: 2 },
      { at: 1000, answers: 4, correct: 4 },
      { at: 5000, answers: 3, correct: 1 },
    ],
  };

  it('in ordine di tempo; ferma il tempo finché non si risponde; una risposta sola', () => {
    const l = new Lesson(ex, [1, 2, 3]);
    expect(l.total).toBe(3);
    expect(l.nextAt()).toBe(1000);
    expect(l.open()).toBe(2);
    expect(l.blocking).toBe(true);
    expect(l.position).toBe(1);
    expect(l.nextAt()).toBeUndefined();
    l.close(); // senza risposta non si chiude
    expect(l.current?.n).toBe(2);
    expect(l.answer(4)).toBe(true);
    expect(l.answer(1)).toBe(false); // la seconda scelta non conta
    expect(l.blocking).toBe(false);
    expect(l.position).toBe(1);
    l.close();
    expect(l.nextAt()).toBe(3000);
    l.open();
    expect(l.position).toBe(2);
    l.answer(1);
    l.close();
    expect([l.right, l.asked]).toEqual([1, 2]);
  });

  it('sospesa, non pone più domande ma tiene il conto', () => {
    const l = new Lesson(ex, [1, 3]);
    l.open();
    l.answer(2);
    l.close();
    l.suspend();
    expect(l.nextAt()).toBeUndefined();
    expect([l.right, l.asked]).toEqual([1, 1]);
  });
});

describe('modalità lezione: il link', () => {
  it('dom=1 solo con un esempio che ha domande; i link senza restano come prima', () => {
    const tcp10 = decodeState(`#${exampleById('tcp-newreno')!.hash}&es=tcp-newreno&dom=1`);
    expect(tcp10.questions).toBe(true);
    expect(encodeState(tcp10)).toMatch(/(^|&)dom=1(&|$)/);
    expect(decodeState('#' + encodeState(tcp10))).toEqual(tcp10);
    // senza esempio (oggi tutti gli esempi hanno domande): la chiave si perde
    const noQ = decodeState('#p=saw&dom=1');
    expect(encodeState(noQ)).not.toMatch(/dom=/);
    // interruttore spento: nessuna chiave
    expect(encodeState({ ...tcp10, questions: undefined })).not.toMatch(/dom=/);
    // la vecchia lez=1 resta ignorata
    expect(decodeState('#es=tcp-newreno&lez=1').questions).toBeUndefined();
  });

  it('il riepilogo ha gli stessi segnaposto in italiano e in inglese', () => {
    for (const d of [itText, en]) {
      expect(d['lesson.summary']).toContain('{right}');
      expect(d['lesson.summary']).toContain('{total}');
      expect(d['lesson.summary.one']).toContain('{total}');
    }
  });
});
