import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { sunDirection, SUN } from '../../src/render/light';
import { Pace, SHARES } from '../../src/render/pace';
import { ShadowMap, Stage } from '../../src/render/stage';

const run = (p: Pace, ms: number, seconds: number): void => { for (let t = 0; t < seconds * 1000; t += ms) p.feed(ms); };

describe('pace', () => {
  it('draws everything while frames are on time', () => {
    const p = new Pace();
    run(p, 16.7, 30);
    expect(p.step).toBe(0);
  });
  it('gives pixels up while that helps, and takes them back when there is room', () => {
    const p = new Pace();
    // A picture whose cost goes with its pixels: too much at the full size.
    for (let i = 0; i < 600; i += 1) p.feed(6 + 20 * p.share ** 2);
    expect(p.step).toBeGreaterThan(0);
    const low = p.step;
    run(p, 9, 60);
    expect(p.step).toBeLessThan(low);
  });
  it('keeps its pixels when the time goes elsewhere', () => {
    const p = new Pace();
    for (let i = 0; i < 200; i += 1) p.feed(30);
    expect(p.step).toBe(0);
  });
  it('does not swing to and fro', () => {
    const p = new Pace();
    let turns = 0;
    let way = 0;
    let was = 0;
    for (let i = 0; i < 60 * 120; i += 1) {
      p.feed(Math.max(16.7, 6 + 16 * p.share ** 2));
      const now = Math.sign(p.step - was);
      if (now !== 0 && now !== way) { turns += 1; way = now; }
      was = p.step;
    }
    expect(turns).toBeLessThan(8);
  });
  it('is not misled by a tab that slept or a level that loaded', () => {
    const p = new Pace();
    for (let i = 0; i < 500; i += 1) p.feed(i % 40 < 3 ? 100 : 16.7);
    expect(p.step).toBe(0);
    expect(p.beaten).toBe(false);
    expect(SHARES[0]).toBe(1);
  });
  it('believes frames of a tenth of a second when they do not stop', () => {
    const p = new Pace();
    let spent = 0;
    while (!p.beaten && spent < 60000) { const ms = Math.min(100, 30 + 90 * p.share ** 2); p.feed(ms); spent += ms; }
    expect(p.step).toBeGreaterThan(0);
    expect(spent).toBeLessThan(10000);
  });
  it('says so when the fewest pixels are still too slow, and not when they are enough', () => {
    const [slow, fair] = [new Pace(), new Pace()];
    for (let i = 0; i < 400; i += 1) { slow.feed(25 + 25 * slow.share ** 2); fair.feed(6 + 25 * fair.share ** 2); }
    expect(slow.beaten).toBe(true);
    expect(fair.beaten).toBe(false);
    slow.reset();
    expect([slow.step, slow.beaten]).toEqual([0, false]);
  });
});

describe('a shadow map', () => {
  const sun = sunDirection(SUN.heading, SUN.height);
  it('stays as it is while what is asked for lies within it', () => {
    const map = new ShadowMap(1024);
    const from = new Matrix4();
    map.fit(100, 200, 80, sun, from);
    expect(map.stale).toBe(true);
    map.stale = false;
    map.fit(106, 204, 80, sun, from);
    expect(map.stale).toBe(false);
    map.fit(180, 204, 80, sun, from);
    expect(map.stale).toBe(true);
  });
  it('covers the whole disc that was asked for', () => {
    const map = new ShadowMap(1024);
    const from = new Matrix4();
    map.fit(-3000, 900, 300, sun, from);
    for (let a = 0; a < 6.28; a += 0.3) {
      const p = new Vector3(-3000 + Math.cos(a) * 300, 0, 900 + Math.sin(a) * 300).applyMatrix4(from);
      for (const v of [p.x, p.y]) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1); }
    }
  });
});

describe('the queue to the GPU', () => {
  it('is full at three pictures and has room again when the oldest is done', () => {
    const done = new Set<object>();
    const gl = { TIMEOUT_EXPIRED: 1, clientWaitSync: (s: object) => (done.has(s) ? 2 : 1), deleteSync: () => undefined };
    const [a, b, c] = [{}, {}, {}];
    const under: object[] = [a, b];
    const stage = Object.assign(Object.create(Stage.prototype) as object, { ahead: 3, under, renderer: { getContext: () => gl } }) as unknown as Stage;
    expect(stage.behind).toBe(false);
    under.push(c);
    expect(stage.behind).toBe(true);
    done.add(a);
    expect(stage.behind).toBe(false);
  });
});
