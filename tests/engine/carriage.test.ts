import { describe, expect, it } from 'vitest';
import { graph, timely, trips, type Way } from '../../src/engine/carriage';

describe('T16: four days left', () => {
  it('sends A to Y and B to X, so that both are in time', () => {
    const g = graph(4, [[0, 2, 1], [0, 3, 4], [1, 2, 4], [1, 3, 5]]), out: Way[] = [];
    timely(g, Float64Array.of(1, 1, 0, 0), Float64Array.of(0, 0, 1, 1), new Float64Array(8).fill(9), Int32Array.of(0, 1, 2, 3), 4, out);
    expect(out.map((w) => [w.from, w.to, w.days]).sort()).toEqual([[0, 3, 4], [1, 2, 4]]);
  });
});

describe('T17: trips', () => {
  it('ten paths on a single track are five trips, out and back counted once', () => expect(trips(true, 10, 99 * 90, 2, 99)).toBe(5));
  it('one set on a two-day stretch makes eighteen in ninety days', () => expect(trips(false, 99, 1 * 90, 2, 99)).toBe(18));
});
