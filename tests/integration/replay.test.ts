import { describe, expect, it } from 'vitest';
import { Simulation, type ProtocolId } from '../../src/core';
import { decodeActions } from '../../src/core/scenario';

/**
 * Compatibilità dei link: con il canale avanzato spento (j = r = d = 0) una simulazione deve
 * ripetersi esattamente come prima di F4. Il riferimento è stato registrato con il canale di F3c.
 */
function digest(protocol: ProtocolId, seed: number, script = ''): string[] {
  const sim = new Simulation({
    protocol,
    seed,
    seqBits: 3,
    window: protocol === 'sr' ? 4 : 7,
    timeout: 5000,
    totalMessages: 25,
    ratePerMinute: Infinity,
    channel: {
      propagationDelay: 2000,
      transmissionTime: 500,
      ackTransmissionTime: 0,
      lossData: 0.2,
      lossAck: 0.15,
    },
  });
  sim.setScript(decodeActions(script));
  sim.setAutoEmission(true);
  sim.advanceTo(400_000);
  return sim.log
    .filter((e) => e.type.startsWith('frame-') || e.type === 'delivered')
    .map((e) =>
      'flight' in e
        ? `${e.t}|${e.type}|${e.flight.id}|${e.flight.frame.kind}${e.flight.column}.${e.flight.attempt}|${e.flight.arriveAt}|${e.flight.lossAt ?? '-'}`
        : `${e.t}|${e.type}`,
    );
}

describe('link creati prima del canale avanzato', () => {
  it.each<[ProtocolId, number, string]>([
    ['saw', 7, ''],
    ['gbn', 7, ''],
    ['sr', 7, ''],
    ['gbn', 4242, 'xd3.1.500_fa2.1.300'],
    ['sr', 4242, 'xd3.1.500_sd5.1.200'],
    // TCP di F5a (registrato prima di F5b): senza controllo di congestione resta identico
    ['tcp', 7, ''],
    ['tcp', 4242, 'xd3.1.500_fa2.1.300'],
  ])('%s, seme %i, azioni "%s": stessa simulazione', async (protocol, seed, script) => {
    await expect(digest(protocol, seed, script).join('\n')).toMatchFileSnapshot(
      `./__golden__/${protocol}-${seed}${script ? '-x' : ''}.txt`,
    );
  });
});
