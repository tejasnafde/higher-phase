import { expect } from 'vitest';
import type { WorldState } from '../../src/shared/state';

/** What must be true of any world at any moment. */
export function checkWorld(w: WorldState): void {
  const walk = (value: unknown, path: string): void => {
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value) || Object.is(value, -0)) throw new Error(`${path} is ${value}`);
    } else if (value !== null && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
    else if (value === undefined) throw new Error(`${path} is undefined`);
  };
  walk(w, 'state');
  for (const site of w.actual.stock) for (const q of site) if (q.amount < 0) throw new Error('stock below zero');
  expect(new Set(w.receipts.map((r) => r.id)).size).toBe(w.receipts.length);
  expect(new Set(w.actual.transit.map((t) => t.receipt)).size).toBe(w.actual.transit.length);
  for (const r of w.receipts) {
    const waiting = w.actual.transit.find((t) => t.receipt === r.id)?.amount ?? 0;
    // Each load is received once, late, or still on its way.
    expect(r.received + r.receivedLate + waiting).toBe(r.sent);
  }
  for (const list of [w.orders, w.pledges, w.kits, w.theses, w.receipts, w.actual.runs]) expect(list.map((x) => x.id)).toEqual(list.map((x) => x.id).sort((a, b) => a - b));
}
