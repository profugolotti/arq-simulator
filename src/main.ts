import { Simulation, type ProtocolId, type SimEvent } from './core';

// Anteprima testuale del motore: verrà sostituita dalla UI SVG (fase F2).
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function describe(e: SimEvent): string | null {
  const t = `${(e.t / 1000).toFixed(2)} s`;
  switch (e.type) {
    case 'frame-sent': {
      const f = e.flight.frame;
      const what = f.kind === 'data' ? `DATA #${e.flight.column} (seq ${f.seq})` : `ACK ${f.seq}`;
      return `${t} — ${e.flight.from} invia ${what}${f.retransmission ? ' [ritrasmissione]' : ''}`;
    }
    case 'frame-lost':
      return `${t} — perso: ${e.flight.frame.kind.toUpperCase()} seq ${e.flight.frame.seq}`;
    case 'timeout':
      return `${t} — TIMEOUT (${e.id})`;
    case 'delivered':
      return `${t} — consegnato il messaggio ${e.payload}${e.correct ? '' : ' ⚠ ERRATO'}`;
    default:
      return null;
  }
}

$('run').addEventListener('click', () => {
  const protocol = $<HTMLSelectElement>('protocol').value as ProtocolId;
  const sim = new Simulation({ protocol, seqBits: 3, window: 4, timeout: 5000 });
  sim.addFault({
    match: (f) => f.frame.kind === 'data' && f.column === 2 && !f.frame.retransmission,
    action: 'drop',
    once: true,
  });
  sim.offer(6);
  sim.runUntilIdle();
  const log = $('log');
  log.replaceChildren(
    ...sim.log
      .map(describe)
      .filter((s): s is string => s !== null)
      .map((s) => Object.assign(document.createElement('li'), { textContent: s })),
  );
});
