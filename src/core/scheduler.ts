import type { Time } from './types';

/** Riferimento a un evento pianificato, usabile per annullarlo. */
export interface EventHandle {
  readonly time: Time;
  readonly cancelled: boolean;
}

interface Entry extends EventHandle {
  time: Time;
  order: number;
  cancelled: boolean;
  action: () => void;
}

/**
 * Scheduler a eventi discreti con orologio virtuale.
 * Gli eventi con lo stesso istante vengono eseguiti nell'ordine in cui sono stati pianificati.
 */
export class Scheduler {
  private heap: Entry[] = [];
  private counter = 0;
  private _now: Time = 0;

  get now(): Time {
    return this._now;
  }

  schedule(at: Time, action: () => void): EventHandle {
    if (at < this._now) at = this._now;
    const entry: Entry = { time: at, order: this.counter++, cancelled: false, action };
    this.push(entry);
    return entry;
  }

  after(delay: Time, action: () => void): EventHandle {
    return this.schedule(this._now + Math.max(0, delay), action);
  }

  cancel(handle: EventHandle | null | undefined): void {
    if (handle) (handle as Entry).cancelled = true;
  }

  /** Istante del prossimo evento valido, o undefined se la coda è vuota. */
  peekTime(): Time | undefined {
    this.discardCancelled();
    return this.heap[0]?.time;
  }

  /** Esegue il prossimo evento. Restituisce false se non ce ne sono. */
  runNext(): boolean {
    this.discardCancelled();
    const entry = this.pop();
    if (!entry) return false;
    this._now = entry.time;
    entry.cancelled = true; // eseguito: non più annullabile
    entry.action();
    return true;
  }

  /** Esegue tutti gli eventi con istante ≤ t, poi porta l'orologio a t. */
  runUntil(t: Time): void {
    for (;;) {
      const next = this.peekTime();
      if (next === undefined || next > t) break;
      this.runNext();
    }
    if (t > this._now) this._now = t;
  }

  get pending(): number {
    return this.heap.filter((e) => !e.cancelled).length;
  }

  private discardCancelled(): void {
    while (this.heap.length > 0 && this.heap[0]!.cancelled) this.pop();
  }

  private less(a: Entry, b: Entry): boolean {
    return a.time < b.time || (a.time === b.time && a.order < b.order);
  }

  private push(e: Entry): void {
    const h = this.heap;
    h.push(e);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(h[i]!, h[p]!)) break;
      [h[i], h[p]] = [h[p]!, h[i]!];
      i = p;
    }
  }

  private pop(): Entry | undefined {
    const h = this.heap;
    if (h.length === 0) return undefined;
    const top = h[0]!;
    const last = h.pop()!;
    if (h.length > 0) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < h.length && this.less(h[l]!, h[m]!)) m = l;
        if (r < h.length && this.less(h[r]!, h[m]!)) m = r;
        if (m === i) break;
        [h[i], h[m]] = [h[m]!, h[i]!];
        i = m;
      }
    }
    return top;
  }
}
