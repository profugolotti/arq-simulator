import { describe, expect, it } from 'vitest';
import type { SimConfig, SimEvent } from '../../src/core';
import { MSS } from '../../src/core/protocols/tcp';
import { CwndModel } from '../../src/ui/cwnd-chart';
import { DiagramModel } from '../../src/ui/diagram-model';
import { formatEvent } from '../../src/ui/format';
import { dictionaries } from '../../src/ui/i18n';
import {
  dropData,
  dropWhen,
  isClientFin,
  isLastAck,
  isOpeningAck,
  isServerFin,
  isSyn,
  isSynAck,
  makeSim,
} from '../helpers';

/**
 * I testi del registro e del diagramma si cercano per codice di traccia: una chiave mancante
 * fa fallire la traduzione solo quando l'evento capita. Qui si fanno capitare tutti quelli di TCP.
 */
function runs(): SimEvent[][] {
  const tcp = (cfg: Partial<SimConfig>, setup: (s: ReturnType<typeof makeSim>) => void) => {
    const sim = makeSim({ protocol: 'tcp', ...cfg });
    setup(sim);
    sim.runUntilIdle();
    return sim.log;
  };
  return [
    // F5a: fast retransmit, timeout, ACK duplicati, riordino e copie
    tcp({ window: 8 }, (s) => {
      s.addFault(dropData(2));
      s.addFault(dropData(7));
      s.offer(8);
    }),
    tcp({ window: 8, seed: 3, channel: { reorder: 0.4, duplicate: 0.4 } as never }, (s) =>
      s.offer(20),
    ),
    // F5b: Tahoe e Reno con il collo di bottiglia, timeout con cwnd
    ...(['tahoe', 'reno'] as const).map((congestion) =>
      tcp(
        {
          window: 16,
          congestion,
          channel: { transmissionTime: 300, bottleneckBuffer: 2 } as never,
        },
        (s) => s.offer(60),
      ),
    ),
    // F7: NewReno, due perdite nella stessa finestra (ACK parziale)
    tcp({ window: 16, congestion: 'newreno' }, (s) => {
      s.addFault(dropData(7));
      s.addFault(dropData(9));
      s.offer(40);
    }),
    // F8: lo stesso guasto con SACK (buco ritrasmesso col duplicato, ACK parziale già coperto)
    tcp({ window: 16, congestion: 'newreno', sack: true }, (s) => {
      s.addFault(dropData(7));
      s.addFault(dropData(9));
      s.offer(40);
    }),
    // lettura lenta: aggiornamento perso, sonda rifiutata, sonda accettata
    tcp({ window: 4, readRate: 1 }, (s) => {
      s.addFault({ match: (f) => !!f.frame.windowUpdate, action: 'drop', once: true });
      s.offer(8);
    }),
    tcp({ window: 2, readRate: 0.1, congestion: 'reno' }, (s) => s.offer(4)),
    // F9: connessione senza perdite, con SYN, SYN-ACK, ACK dell'apertura e FIN persi (e un FIN
    // fuori ordine), e con gli ultimi ACK sempre persi (TIME_WAIT ripetuto, poi RST)
    ...[
      [],
      [isSynAck],
      [isSyn, isOpeningAck, isClientFin, isServerFin],
      // ACK del FIN e due FIN del server persi: il client ritrasmette il FIN, già ricevuto
      [
        (f: Parameters<typeof isSyn>[0]) =>
          f.from === 'receiver' && f.column === 3 && !f.frame.fin && !f.frame.syn,
        isServerFin,
        isServerFin,
      ],
      [(f: Parameters<typeof isSyn>[0]) => f.frame.kind === 'data' && f.column === 2],
      [isOpeningAck, (f: Parameters<typeof isSyn>[0]) => f.frame.kind === 'data' && f.column === 0],
    ].map((picks) =>
      tcp({ window: 4, connection: true, totalMessages: 3, congestion: 'reno' }, (s) => {
        for (const p of picks) s.addFault(dropWhen(p));
        s.offer(3);
      }),
    ),
    tcp({ window: 4, connection: true, totalMessages: 3 }, (s) => {
      s.addFault(dropWhen(isLastAck, false));
      s.offer(3);
    }),
  ];
}

describe('testi per ogni evento di TCP', () => {
  const logs = runs();
  const codes = new Set(
    logs.flat().flatMap((e) => (e.type === 'trace' ? [`${e.side}|${e.code}`] : [])),
  );

  it('gli scenari toccano i percorsi nuovi di F5b', () => {
    for (const c of [
      'sender|sender.fastRecovery',
      'sender|sender.partialAck',
      'sender|sender.partialAckResent',
      'sender|sender.sackRetransmit',
      'sender|sender.slowStart',
      'sender|sender.persistProbe',
      'sender|sender.probeAck',
      'receiver|receiver.full',
      'receiver|receiver.windowUpdate',
    ])
      expect(codes).toContain(c);
  });

  it('gli scenari toccano tutti i percorsi della connessione (F9)', () => {
    for (const c of [
      'syn',
      'synRetransmit',
      'established',
      'synAckDuplicate',
      'fin',
      'finRetransmit',
      'finAcked',
      'peerFin',
      'peerFinDuplicate',
      'closed',
      'reset',
    ])
      expect(codes).toContain(`sender|sender.${c}`);
    for (const c of [
      'syn',
      'synDuplicate',
      'synAckRetransmit',
      'established',
      'fin',
      'finOutOfOrder',
      'finDuplicate',
      'close',
      'finRetransmit',
      'closed',
      'reset',
    ])
      expect(codes).toContain(`receiver|receiver.${c}`);
  });

  it.each(['it', 'en'] as const)(
    '%s: ogni codice ha il suo testo nel registro e nel diagramma',
    (lang) => {
      const d = dictionaries[lang] as Record<string, string>;
      for (const c of codes) {
        const code = c.split('|')[1]!;
        expect(d[`trace.${code}`], code).toBeTypeOf('string');
        if (code.startsWith('receiver.') && code !== 'receiver.sendAck')
          expect(d[`dg.note.${code}`], code).toBeTypeOf('string');
      }
    },
  );

  it.each(['it', 'en'] as const)(
    '%s: registro, diagramma e grafico accettano ogni evento',
    (lang) => {
      for (const log of logs) {
        const diagram = new DiagramModel(1000);
        const cwnd = new CwndModel();
        // F9: le corse con la connessione hanno 3 segmenti (il FIN nella colonna 3)
        const conn = log.some((e) => e.type === 'frame-sent' && e.flight.frame.syn)
          ? { segments: 3 }
          : undefined;
        for (const e of log) {
          const entry = formatEvent(e, lang, MSS, conn);
          if (entry) expect(entry.text).not.toMatch(/\{\w+\}|undefined|NaN|#-1/);
          diagram.push(e);
          cwnd.push(e);
        }
      }
    },
  );
});
