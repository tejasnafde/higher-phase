// The pairs of ENGINE.md section 9.1: two evidence tables that differ in one thing. The first passes, the second does not.
import { describe, expect, it } from 'vitest';
import { type Evidence, GOALS, type GroupRow, judge, overLimit, type PastRow, type PlaceRow, type Standing } from '../../src/engine/goals';

const group = (): GroupRow => ({ minutes: 21_600_000, adultDays: 90_000, overLongest: 0, unserved: [0, 0, 0, 0, 0, 0, 0, 0], adults: 1000, people: 1500, hadTurn: 100, decided: 1, recallShut: 0 });
const place = (): PlaceRow => ({
  charged: 0, endangered: 0, poor: 10, living: 1000, waitingOverYear: 0, longWay: 0, noWork: 0, forced: 0, held: 0, arms: 0, force: 0, ground: 0, officeTasks: 0, compelled: 0, powersOpen: 0, endedWrongly: 0,
});
/** 300 places that opened damaged, of which 200 have risen. */
const past = (): PastRow[] => Array.from({ length: 300 }, (_, i) => ({ opening: 500_000, ends: i < 200 ? [600_000, 0, 0, 0, 0, 600_000] : [500_000, 0, 0, 0, 0, 500_000], damaged: true }));
/** The last quarter of a year in which everything is true, each thing at its very edge. */
const good = (): Evidence => ({
  marks: { day: 240, gap: 60, missed: 0 }, quarter: 3, year: 20, groups: [group(), { ...group(), minutes: 16_200_001 }], places: [place()], past: past(),
  world: { heat: 1_663_000, heatBefore: 1_691_000, veil: 0, free: 63, founding: 10, takingPart: 10, captured: 0, offer: true, net: -1, living: 1000, openingPeople: 1000, captive: 0 },
});
const threePassed = (): Standing => ({ passed: [7, 7, 7, 7, 7, 7, 7], hungry: 0, restored: 0, apart: 0 });
const run = (change: (e: Evidence, s: Standing) => void) => {
  const e = good(), s = threePassed();
  change(e, s);
  return judge(e, s);
};

/** Goal, what is told, what passes, what fails by one. */
const pairs: [goal: number, name: string, passes: (e: Evidence) => void, fails: (e: Evidence) => void][] = [
  [0, 'the short day: the longest trade is at its four hours, or a minute over', () => {}, (e) => { e.groups[0]!.overLongest = 1; }],
  [3, 'good places: everybody who wants work reaches it, or one person does not, however short the day of the others', (e) => { e.groups[0]!.minutes = 16_200_000; }, (e) => { e.groups[0]!.minutes = 16_200_000; e.places[0]!.noWork = 1; }],
  [1, 'needs are free, P4: 90 rations on day 1, or on day 89 after two months without', () => {}, (e) => { e.groups[0]!.unserved = [1, 1, 0, 0, 0, 0, 0, 0]; }],
  [2, 'the planet: soil as five years ago, or one millionth less', () => {}, (e) => { e.past[299]!.ends[0] = 499_999; }],
  [2, 'the planet: 200 of 300 risen, or 199', () => {}, (e) => { e.past[0]!.ends = e.past[0]!.ends.map(() => 500_000); }],
  [2, 'the planet: one kilogram taken in, or none', () => {}, (e) => { e.world.net = 0; }],
  [3, 'good places: the seventh found a home in the fourth round, or still waits in the fifth', () => {}, (e) => { e.places[0]!.waitingOverYear = 1; }],
  [3, 'good places: everybody is at work within the mark, or one person travels longer', () => {}, (e) => { e.places[0]!.longWay = 1; }],
  [4, 'the old powers, P1: one that compels nobody ends on December\'s last tick, or is open at that closing', () => {}, (e) => { e.places[0]!.powersOpen = 1; }],
  [4, 'the old powers, P2: people do its task themselves, or it ended with the task undone', () => {}, (e) => { e.places[0]!.endedWrongly = 1; }],
  [5, 'peace: no band is armed, or one rifle is left', () => {}, (e) => { e.places[0]!.arms = 1; }],
  [5, 'peace: a militia the district can recall, or one person in a force apart', () => {}, (e) => { e.places[0]!.force = 1; }],
  [6, 'people govern, P3: 100 different people had a turn, or the same 25 four times', () => {}, (e) => { e.groups[0]!.hadTurn = 25; }],
  [6, 'people govern: 100 had a turn, or 99', () => {}, (e) => { e.groups[0]!.hadTurn = 99; }],
  [6, 'people govern: one proposal refused with a reason, or none decided', () => {}, (e) => { e.groups[0]!.decided = 0; }],
  [1, 'P5: dear relief in the second month, or after its end', () => {}, (e) => { e.groups[0]!.unserved[1] = 40; }],
];

describe('the seven goals', () => {
  it.each(pairs)('%i, %s', (goal, _name, passes, fails) => {
    const yes = run(passes), no = run(fails);
    expect(yes.won).toBe(true);
    expect(yes.breaches).toEqual([]);
    expect(no.won).toBe(false);
    expect(no.breaches.map((b) => b.goal)).toEqual([goal]);
    // A breach marks its own goal and no other.
    GOALS.forEach((_, g) => expect(no.standing.passed[g]).toBe(g === goal ? 7 : 15));
  });
});

describe('the four ways to lose', () => {
  const lose = (change: (e: Evidence, s: Standing) => void) => run((e, s) => { s.passed = s.passed.map(() => 0); change(e, s); }).lost;
  it('heat: 2,500,000 millionths, or one more', () => {
    expect(lose((e) => { e.world.heat = 2_500_000; })).toBeNull();
    expect(lose((e) => { e.world.heat = 2_500_001; })).toBe('heat');
  });
  it('hunger: half the people in eight closings in a row, or seven and then a fed quarter', () => {
    const hungry = (e: Evidence) => { e.groups[0]!.unserved = [500, 0, 0, 0, 0, 0, 0, 0]; };
    expect(lose((e, s) => { s.hungry = 7; hungry(e); })).toBe('hunger');
    expect(lose((e, s) => { s.hungry = 7; hungry(e); e.groups[0]!.unserved[0] = 499; })).toBeNull();
    expect(run((_e, s) => { s.hungry = 7; }).standing.hungry).toBe(0);
  });
  it('restoration: more than half the seats and people for forty closings, or exactly half the seats', () => {
    const taken = (e: Evidence, s: Standing, seats: number) => { s.restored = 39; e.world.captured = seats; e.world.captive = 501; };
    expect(lose((e, s) => taken(e, s, 6))).toBe('restoration');
    expect(lose((e, s) => taken(e, s, 5))).toBeNull();
  });
  it('no common plan: fewer than half take part for twenty closings, or exactly half', () => {
    const few = (e: Evidence, s: Standing, seats: number) => { s.apart = 19; e.world.takingPart = seats; };
    expect(lose((e, s) => few(e, s, 4))).toBe('no common plan');
    expect(lose((e, s) => few(e, s, 5))).toBeNull();
    expect(lose((e, s) => { few(e, s, 4); e.world.offer = false; })).toBeNull();
  });
  it('is judged before winning', () => {
    const v = run((e) => { e.world.heat = 2_500_001; e.world.heatBefore = 2_600_000; });
    expect(v.lost).toBe('heat');
    expect(v.won).toBe(false);
  });
});

describe('the edges of a year', () => {
  it('judges what runs through the year in its fourth quarter only', () => {
    const v = run((e, s) => { e.quarter = 2; s.passed = s.passed.map(() => 3); e.groups[0]!.hadTurn = 0; e.places[0]!.powersOpen = 1; e.world.net = 5; });
    expect(v.breaches).toEqual([]);
    expect(v.won).toBe(false);
  });
  it('sees a veil, a compelled act and a shut recall in any quarter', () => {
    const v = run((e, s) => { e.quarter = 1; s.passed = s.passed.map(() => 1); e.world.veil = 1; e.places[0]!.compelled = 1; e.groups[0]!.recallShut = 1; });
    expect(v.breaches.map((b) => b.goal)).toEqual([2, 4, 6]);
  });
  it('wants 28 passes of one calendar year, and a new year begins with none', () => {
    expect(run((_e, s) => { s.passed[5] = 5; }).won).toBe(false);
    expect(run((e, s) => { e.quarter = 0; s.passed = s.passed.map(() => 15); }).standing.passed).toEqual(GOALS.map(() => 1));
  });
  it('cannot show five years of healing before five years have passed', () => {
    expect(run((e) => { e.year = 3; }).breaches.map((b) => b.goal)).toEqual([2]);
    expect(run((e) => { e.year = 4; }).won).toBe(true);
  });
  it('passes an empty group, and compares days without rounding', () => {
    expect(run((e) => { e.groups.push({ ...group(), minutes: 0, adultDays: 0, adults: 0, hadTurn: 0, decided: 0 }); }).won).toBe(true);
    // 240 and 180 minutes: exactly an hour apart. One minute less for the whole group, and they are further.
    expect(run((e) => { e.groups[1]!.minutes = 16_200_000; }).won).toBe(true);
    expect(run((e) => { e.groups[1]!.minutes = 16_199_999; }).breaches.map((b) => b.goal)).toEqual([3]);
  });
  it('finds the longest trade to the minute', () => {
    // 10 fitters, 90 days: 120 paid minutes beside 120 unpaid ones for each of 1,000 adults.
    expect(overLimit(900 * 120, 900, 90_000 * 120, 90_000, 240)).toBe(0);
    expect(overLimit(900 * 120 + 1, 900, 90_000 * 120, 90_000, 240)).toBe(1);
    expect(overLimit(900 * 120, 900, 90_000 * 120 + 1, 90_000, 240)).toBe(1);
    expect(overLimit(2.6e13, 9e10, 2.6e13, 1.8e10, 240)).toBeGreaterThan(0);
  });
});
