/**
 * Connessione TCP (F9) nella vista Finestre e nei testi: colonne del SYN e del FIN, numeri
 * relativi e stati delle caselle. Funzioni pure (le scritte delle pastiglie sono in geometry.ts).
 *
 * Le colonne vanno dalla −1 (SYN, SYN-ACK e ACK dell'apertura) all'indice `segments` (il FIN,
 * dopo l'ultimo segmento di dati). I numeri relativi li dà il protocollo (`ClientConnView`,
 * `ServerConnView`); qui si decide solo come mostrarli.
 */
import type { ReceiverView, SenderView } from '../core';
import { MSS, SYN_COLUMN } from '../core/protocols/tcp';
import {
  receiverSlotState,
  senderSlotState,
  type ReceiverSlotState,
  type SenderSlotState,
} from './geometry';

export { SYN_COLUMN };

/** Colonne disegnate con la connessione: dal SYN al FIN compresi. */
export interface ConnColumns {
  first: number;
  last: number;
}

export const connColumns = (segments: number): ConnColumns => ({
  first: SYN_COLUMN,
  last: segments,
});

/** Numero relativo della colonna: SYN = 0, dati da 1 (1, 101, 201…), FIN dopo l'ultimo byte. */
export const connByte = (abs: number, mss: number = MSS): number => (abs < 0 ? 0 : 1 + abs * mss);

/** Testo della casella: "SYN", "FIN" o il primo byte del segmento. */
export function connSlotText(abs: number, segments: number): string {
  if (abs === SYN_COLUMN) return 'SYN';
  if (abs === segments) return 'FIN';
  return String(connByte(abs, MSS));
}

/** Stato di una casella del client: SYN e FIN seguono snd_una e snd_nxt relativi. */
export function connSenderSlot(abs: number, v: SenderView, segments: number): SenderSlotState {
  const c = v.conn;
  if (!c || (abs !== SYN_COLUMN && abs !== segments)) return senderSlotState(abs, v);
  const byte = connByte(abs, MSS);
  if (c.una > byte) return 'acked';
  if (c.nxt > byte) return 'sent';
  if (abs === SYN_COLUMN) return 'usable';
  return abs < v.base + v.window ? 'usable' : 'blocked';
}

/** Stato di una casella del server: SYN e FIN ricevuti seguono rcv_nxt relativo. */
export function connReceiverSlot(
  abs: number,
  v: ReceiverView,
  segments: number,
  wrong: ReadonlySet<number>,
): ReceiverSlotState {
  const c = v.conn;
  if (!c || (abs !== SYN_COLUMN && abs !== segments)) return receiverSlotState(abs, v, wrong);
  if (abs === SYN_COLUMN) return c.rcvNxt === undefined ? 'expected' : 'delivered';
  if ((c.rcvNxt ?? 0) > connByte(segments, MSS)) return 'delivered';
  return abs < (v.read ?? v.base) + v.window ? 'expected' : 'outside';
}
