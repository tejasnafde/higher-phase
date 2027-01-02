import { describe, expect, it } from 'vitest';
import { BUS, RAIL, ROAD, WAYS } from '../../src/engine/data';
import { journeys, metresBetween, minutesTo, mostOnLine, placesOn, roomOnLine, rootOf, secondsFor, type Town } from '../../src/engine/journey';
import { STANDARD } from '../../src/engine/settings';
import { Q } from '../../src/engine/tables';

/** Quarters in a row, so many cells apart, with the lines between them. */
const town = (cells: readonly number[], lines: readonly (readonly [kind: number, a: number, b: number, places?: number])[] = [], people = 1000): Town => ({
  quarters: cells.map((east, q) => ({ q, kind: 1, east, north: 0, people: q === 0 ? 1000 : people })),
  lines: lines.map(([kind, a, b, places = placesOn(kind)], row) => ({ row, kind, a, b, metres: metresBetween(cells[a]!, 0, cells[b]!, 0), room: roomOnLine(kind, places) })),
  mark: STANDARD.mark, cap: STANDARD.cap,
});
const by = (...n: number[]): Float64Array => Float64Array.from({ length: Q }, (_, i) => n[i] ?? 0);
const total = (a: Float64Array): number => a.reduce((x, y) => x + y, 0);

describe('the way to work', () => {
  it('the root is the largest whole number whose square fits', () => {
    for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 1e6, 999_999, 2 ** 40 + 1]) { const x = rootOf(n); expect(x * x).toBeLessThanOrEqual(n); expect((x + 1) * (x + 1)).toBeGreaterThan(n); }
  });
  it('takes the times of the data file', () => {
    expect([ROAD, BUS, RAIL].map((kind) => secondsFor(10_000, kind === ROAD ? WAYS.road : kind === BUS ? WAYS.bus : WAYS.rail) / 60)).toEqual([62, 41, 26]);
  });
  it('a bus line carries buses an hour times places in a bus, and no more', () => {
    expect(placesOn(BUS)).toBe(WAYS.buses * WAYS.busPlaces);
    // Sixteen kilometres: an hour and more by bus, and far too far to walk.
    const ways = journeys(town([0, 50], [[BUS, 0, 1, 100]]), by(5000), by(0, 5000));
    expect([ways.riders[0], ways.filled[1], ways.idle[0]]).toEqual([100 * WAYS.peak, 100 * WAYS.peak, 5000 - 100 * WAYS.peak]);
  });
  it('people still get on when the places are taken, up to a limit, and those of a full line share its crush', () => {
    const line = (room: number, most: number) => { const t = town([0, 50], [[RAIL, 0, 1]]); return { ...t, lines: [{ ...t.lines[0]!, room, most }] }; };
    const ways = journeys(line(1000, 2500), by(5000), by(0, 5000)), easy = journeys(line(1000, 2500), by(900), by(0, 900));
    expect([ways.riders[0], ways.pressed[0], ways.crushed[0], ways.idle[0]]).toEqual([2500, 1500, 1500, 2500]);
    expect([easy.riders[0], easy.pressed[0], easy.crushed[0]]).toEqual([900, 0, 0]);
    expect(mostOnLine(RAIL, 800) / roomOnLine(RAIL, 800)).toBe(2.5);
    expect(mostOnLine(ROAD, 800)).toBe(0);
  });
  it('who stays on the train waits once, and fills every line he rides', () => {
    const cells = [0, 20, 40, 60], rails = ([0, 1, 2] as const).map((a) => [RAIL, a, a + 1] as const), heard: { seconds: number; steps: { to: number; line: number }[] }[] = [];
    const ways = journeys(town(cells, rails), by(1000), by(0, 0, 0, 1000), (x) => heard.push(x));
    expect(heard[0]!.seconds).toBe(3 * (metresBetween(0, 0, 20, 0) * WAYS.rail[0]! / 1000) + WAYS.rail[1]! * 60);
    expect(heard[0]!.steps).toEqual([{ to: 1, line: 0 }, { to: 2, line: 1 }, { to: 3, line: 2 }]);
    expect([...ways.riders].slice(0, 3)).toEqual([1000, 1000, 1000]);
    // Who goes from one railway to another walks and waits again. A stretch that both use joins them, and there nobody changes.
    const over = (...bits: number[]) => { const all: number[] = [], own = town(cells.slice(0, 3), rails.slice(0, 2)); journeys({ ...own, lines: own.lines.map((l, i) => ({ ...l, railways: bits[i]! })) }, by(1000), by(0, 0, 1000), (x) => all.push(x.seconds)); return all[0]!; };
    expect(over(1, 2)).toBe(over(1, 1) + WAYS.rail[1]! * 60);
    expect(over(3, 2)).toBe(over(1, 1));
    // Two buses in a row are two waits.
    const buses = journeys(town(cells.slice(0, 3), [[BUS, 0, 1], [BUS, 1, 2]]), by(1000), by(0, 0, 1000));
    expect(buses.minutes[2]! / 1000).toBeGreaterThan(2 * WAYS.bus[1]!);
  });
  it('nobody takes a job over ninety minutes away', () => {
    // Nobody lives where the work is.
    const near = Math.floor(STANDARD.cap * 1000 / 15 / 325), walk = (cells: number) => journeys(town([0, cells], [], 0), by(100), by(0, 100));
    expect(total(walk(near).filled)).toBe(100);
    const far = walk(near + 1);
    expect([total(far.filled), far.beyond[1], far.idle[0]]).toEqual([0, 100, 100]);
  });
  it('counts who is over the mark, and not who is on it', () => {
    const walk = (cells: number) => journeys(town([0, cells]), by(100), by(0, 100));
    // Two kilometres are thirty minutes on foot: six cells of 325 m are 29 and a bit, seven are 34.
    expect([walk(6).over[1], walk(7).over[1]]).toEqual([0, 100]);
  });
  it('homes beside the work, or a line, shorten the journey', () => {
    const before = journeys(town([0, 40]), by(1000), by(0, 1000)), line = journeys(town([0, 40], [[RAIL, 0, 1]]), by(1000), by(0, 1000)), homes = journeys(town([0, 40]), by(0, 1000), by(0, 1000));
    expect(before.filled[1]).toBe(0);
    expect(line.filled[1]).toBe(1000);
    expect(line.minutes[1]! / 1000).toBeLessThan(33);
    expect(homes.minutes[1]! / 1000).toBe(WAYS.within);
  });
  it('people and posts are each counted once', () => {
    const ways = journeys(town([0, 12, 30, 60], [[BUS, 0, 1], [RAIL, 1, 3], [ROAD, 2, 3]]), by(4000, 9000, 100, 700), by(6000, 500, 3000, 8000));
    expect(total(ways.filled) + total(ways.idle)).toBe(13_800);
    for (let q = 0; q < 4; q++) expect(ways.filled[q]).toBeLessThanOrEqual([6000, 500, 3000, 8000][q]!);
  });
  it('gives the minutes from each quarter to a spot where nothing stands yet', () => {
    const here = minutesTo(town([0, 40], [[RAIL, 0, 1]]), 40, 0);
    expect(here.map((x) => x.quarter)).toEqual([0, 1]);
    expect(here[1]!.minutes).toBe(0);
    expect(here[0]!.minutes).toBeLessThan(33);
  });
});
