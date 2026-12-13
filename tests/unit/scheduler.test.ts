import { describe, expect, it } from 'vitest';
import { Scheduler } from '../../src/core/scheduler';

describe('Scheduler', () => {
  it('esegue gli eventi in ordine di tempo, e a parità di tempo in ordine di inserimento', () => {
    const s = new Scheduler();
    const out: string[] = [];
    s.schedule(20, () => out.push('c'));
    s.schedule(10, () => out.push('a'));
    s.schedule(10, () => out.push('b'));
    s.runUntil(100);
    expect(out).toEqual(['a', 'b', 'c']);
    expect(s.now).toBe(100);
  });

  it('non esegue eventi annullati', () => {
    const s = new Scheduler();
    const out: number[] = [];
    const h = s.schedule(5, () => out.push(1));
    s.schedule(6, () => out.push(2));
    s.cancel(h);
    s.runUntil(10);
    expect(out).toEqual([2]);
  });

  it('runUntil si ferma al limite e lascia gli eventi successivi in coda', () => {
    const s = new Scheduler();
    const out: number[] = [];
    s.schedule(5, () => out.push(5));
    s.schedule(15, () => out.push(15));
    s.runUntil(10);
    expect(out).toEqual([5]);
    expect(s.peekTime()).toBe(15);
  });

  it('un evento può pianificarne altri, anche allo stesso istante', () => {
    const s = new Scheduler();
    const out: string[] = [];
    s.schedule(1, () => {
      out.push('x');
      s.after(0, () => out.push('y'));
    });
    s.runUntil(1);
    expect(out).toEqual(['x', 'y']);
  });

  it('runNext fa avanzare il tempo all’istante dell’evento', () => {
    const s = new Scheduler();
    s.schedule(42, () => {});
    expect(s.runNext()).toBe(true);
    expect(s.now).toBe(42);
    expect(s.runNext()).toBe(false);
  });
});
