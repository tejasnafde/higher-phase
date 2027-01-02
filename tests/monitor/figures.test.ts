import { expect, test } from 'vitest';
import { Ring, Timers } from '../../src/monitor/figures';
import { type Watched, watchThread } from '../../src/monitor/worker';

test('a ring keeps the last values, and the worst there ever was', () => {
  const ring = new Ring(100);
  expect(ring.summary()).toBeNull();
  ring.add(500);
  for (let i = 1; i <= 100; i++) ring.add(i);
  expect(ring.summary()).toEqual({ mean: 50.5, p95: 96, worst: 100, ever: 500, count: 101 });
  ring.clear();
  expect(ring.summary()).toBeNull();
});

test('timers nest, and what has begun and not ended can be named', () => {
  let now = 0;
  const t = new Timers(8, () => now);
  t.begin('round');
  now = 2;
  t.begin('grant');
  now = 5;
  t.end('grant');
  t.end('never begun');
  expect(t.open()).toEqual(['round']);
  now = 9;
  t.end('round');
  expect(t.lines().map((l) => [l.name, l.mean])).toEqual([['round', 9], ['grant', 3]]);
  expect(t.largest(['grant', 'round'])).toEqual({ name: 'round', ms: 9 });
  t.begin('grant');
  t.drop();
  t.end('grant');
  expect(t.lines()[1]!.count).toBe(1);
});

test('a worker tells of an error at once, with what it was at', () => {
  const said: Watched[] = [];
  const self = new EventTarget();
  const watch = watchThread((m) => said.push(m), self);
  watch.probe.begin('play');
  watch.probe.begin('grant');
  watch.tell();
  expect(said).toEqual([]);
  watch.caught(new RangeError('stock below zero'));
  expect(said[0]!.broken).toMatchObject({ kind: 'error', message: 'RangeError: stock below zero', inside: ['play', 'grant'] });
  self.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'no memory' }));
  expect(said[1]!.broken).toEqual({ kind: 'rejection', message: 'no memory', stack: '', inside: [] });
});
