// Two faults that the design of the metro found (docs/research/31-deeper-systems.md): people walked over water, and one neighbour ran a whole works.
import { describe, expect, it } from 'vitest';
import { groundOf, type Ground } from '../../src/engine/ground';
import { journeys, metresBetween, minutesTo, type Town } from '../../src/engine/journey';
import { STANDARD } from '../../src/engine/settings';
import { Q } from '../../src/engine/tables';
import { metresOnFoot, NO_WAY } from '../../src/engine/walk';
import { alone, play, PLACES, realWindow } from './plans';

/** A ground drawn from north to south: a full stop is a field, w water, m marsh, o outside. */
const drawn = (...rows: string[]): Ground => ({ wide: rows[0]!.length, deep: rows.length, invented: true, land: Uint8Array.from(rows.slice().reverse().join(''), (c) => ({ '.': 2, w: 1, m: 9, o: 0 })[c]!) });
const by = (...n: number[]): Float64Array => Float64Array.from({ length: Q }, (_, i) => n[i] ?? 0);

describe('on foot', () => {
  it('goes straight where it is dry, round the water where it can, and nowhere where it cannot', () => {
    const open = drawn('.....', '.....', '.....'), gap = drawn('.....', '..w..', '..w..'), shut = drawn('..w..', '..w..', '..w..'), marsh = drawn('..m..', '..m..', '..m..');
    const straight = metresBetween(0, 0, 4, 0);
    expect(metresOnFoot(open, 0, 0, 4, 0)).toBe(straight);
    expect(metresOnFoot(gap, 0, 0, 4, 0)).toBeGreaterThan(straight);
    expect(metresOnFoot(gap, 0, 0, 4, 0)).toBe(metresOnFoot(gap, 4, 0, 0, 0));
    for (const ground of [shut, marsh]) expect(metresOnFoot(ground, 0, 0, 4, 0)).toBe(NO_WAY);
  });
  it('does not slip between two cells of water that touch at a corner', () => {
    expect(metresOnFoot(drawn('.w', 'w.'), 0, 0, 1, 1)).toBe(NO_WAY);
  });
  it('the real creek lies between its banks: whoever looks across has to go round', () => {
    const place = realWindow().life!.places.find((p) => p.at === 'Mumbai')!, ground = groundOf(place as never), land = (x: number, y: number) => ground.land[y * ground.wide + x]!;
    let pairs = 0, round = 0;
    // From a dry cell eastwards over water to the next dry one,.
    for (let y = 95; y < 160; y++) for (let x = 75; x < 125; x++) {
      if (land(x, y) < 2 || land(x, y) === 9 || land(x + 1, y) !== 1) continue;
      let to = x + 1;
      while (to < ground.wide && (land(to, y) === 1 || land(to, y) === 9)) to++;
      if (to >= ground.wide || land(to, y) < 2 || to - x < 3) continue;
      pairs++;
      if (metresOnFoot(ground, x, y, to, y) > 3 * metresBetween(x, y, to, y)) round++;
    }
    expect(pairs).toBeGreaterThan(5);
    expect(round / pairs).toBeGreaterThan(0.8);
  });
  it('journeys and the rings of a screen both go round', () => {
    const shut = drawn(...Array.from({ length: 9 }, () => '....w....')), town = (walk?: Town['walk']): Town => ({ quarters: [0, 8].map((east, q) => ({ q, kind: 1, east, north: 4, people: 100 })), lines: [], mark: STANDARD.mark, cap: STANDARD.cap, ...(walk ? { walk } : {}) });
    const wet = town((...cells) => metresOnFoot(shut, ...cells));
    expect(journeys(town(), by(100), by(0, 100)).filled[1]).toBe(100);
    expect(journeys(wet, by(100), by(0, 100))).toMatchObject({ filled: by(), beyond: by(0, 100), idle: by(100) });
    expect(minutesTo(wet, 7, 4)[0]!.minutes).toBeGreaterThan(STANDARD.cap);
  });
});

describe('who fills the posts', () => {
  const town = (people: number): Town => ({ quarters: [0, 60].map((east, q) => ({ q, kind: 1, east, north: 0, people: q === 0 ? 1000 : people })), lines: [], mark: STANDARD.mark, cap: STANDARD.cap });
  it('one neighbour fills one post, and the others stay empty', () => {
    const ways = journeys(town(1), by(999, 1), by(0, 1000));
    expect([ways.filled[1], ways.beyond[1], ways.idle[0]]).toEqual([1, 999, 999]);
  });
  it('who loses his work is counted, and his day makes nobody look freer (9.1)', () => {
    const offices = 34, stop: typeof alone = (sim, round) => { void sim; return [[], [], round === 0 ? [{ type: 'run', at: 'Mumbai', kind: offices, run: 'stop' }] : [], []]; };
    const before = play(alone, 9, 1).sim.state.place('Mumbai'), after = play(stop, 9, 1).sim.state.place('Mumbai');
    expect(after.noWork).toBeGreaterThan(before.noWork + 2_000_000);
    // The old mean falls by it, the day of who still works does not fall by more than the crowd that no longer rides.
    expect(after.day).toBeLessThan(before.day - 60);
    expect(after.dayAtWork).toBeGreaterThan(before.dayAtWork - 30);
  });
  it('everybody with a trade has a post he gets to, or is counted as having none (9.2)', () => {
    const { sim } = play(alone, 9, 2);
    for (const at of PLACES) {
      const { residents } = sim.state.travel(at), quarters = sim.state.quarters(at), idle = quarters.reduce((n, q) => n + q.idle, 0);
      expect(residents.every((r) => r.travel + r.idle >= 0 && r.crushed <= r.travel), at).toBe(true);
      expect(sim.state.place(at).noWork, at).toBeGreaterThanOrEqual(idle);
      expect(quarters.reduce((n, q) => n + q.travel + q.beyond, 0), at).toBeLessThanOrEqual(quarters.reduce((n, q) => n + q.posts, 0));
    }
  });
  it('the works of a place make no more than the people who get there can staff', () => {
    const { sim } = play(alone, 9, 1);
    for (const at of PLACES) {
      const quarters = sim.state.quarters(at), works = sim.state.works(at), out = quarters.reduce((n, q) => n + q.beyond, 0), staffed = out + quarters.reduce((n, q) => n + q.travel, 0);
      // Offices stand in every quarter and are never short of anything but people, so they lose about the share of posts that stay empty.
      const offices = works.find((w) => w.kind === 34)!;
      expect(offices.ran / offices.wanted, at).toBeLessThan(1 - out / staffed * 0.7);
      expect(quarters.every((q) => q.travel + q.beyond <= q.posts), at).toBe(true);
    }
  });
});
