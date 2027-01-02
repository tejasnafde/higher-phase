// Offices that are needed and work that only profit needed (ENGINE.md section 9.1): what suffers when the first is short, and what ending the second takes.
import { describe, expect, it } from 'vitest';
import type { Part } from '../../src/engine/index';
import { alone, kitchens, play, type Plan } from './plans';

const KITCHENS = 2, CLINICS = 4, OFFICES = 34, NEEDLESS = [35, 36, 37, 38], GUARDS = 38, WORKSHOPS = 32, HOMES = 40;
const first = (...parts: Part[]): Plan => (_, round) => [[], [], round === 0 ? parts : [], []];
const end = (lines: number, kinds = NEEDLESS): Part[] => kinds.map((kind) => ({ type: 'end', at: 'Mumbai', kind, lines }));
const short = (hours: number): Part => ({ type: 'run', at: 'Mumbai', kind: OFFICES, run: 'short', hours, order: true });
const works = (sim: ReturnType<typeof play>['sim'], kind: number) => sim.state.works('Mumbai').find((w) => w.kind === kind);

describe('offices that are needed', () => {
  it('keep clinics supplied, and when their work is left undone clinics serve fewer, a round later', () => {
    const at = (plan: Plan, rounds: number) => play(plan, 9, rounds).sim, two = at(first(short(2)), 2), plain = at(alone, 2);
    expect(at(first(short(2)), 1).state.place('Mumbai').offices.done).toBeLessThan(400);
    expect(two.state.place('Mumbai').without.care).toBeGreaterThan(plain.state.place('Mumbai').without.care + 5_000_000);
    expect(works(two, CLINICS)!.missing!.what).toBe('goods that come late: office work is left undone');
    expect(works(plain, CLINICS)!.missing?.what).not.toBe('goods that come late: office work is left undone');
  }, 60_000);
  it('hold kitchens back in the same way', () => {
    const meals = (plan: Plan) => works(play(plan, 9, 8).sim, KITCHENS)!, late: Plan = (sim, round) => kitchens(sim, round).map((list, i) => (i === 2 && round === 5 ? [...list, short(2)] : list));
    expect(meals(late).ran / meals(late).lines).toBeLessThan(0.8 * meals(kitchens).ran / meals(kitchens).lines);
  }, 90_000);
});

describe('work that only profit needed', () => {
  it('ends trade by trade, and nobody misses what it made', () => {
    const before = play(alone, 9, 1).sim, { sim } = play(first(...end(1000, [GUARDS])), 9, 2);
    expect(NEEDLESS.map((k) => works(before, k)!.needless && works(before, k)!.lines > 50)).toEqual([true, true, true, true]);
    expect(works(sim, GUARDS)).toBeUndefined();
    expect(works(sim, 35)!.lines).toBe(works(before, 35)!.lines);
    expect(sim.state.place('Mumbai').offices.done).toBeGreaterThanOrEqual(900);
    // Guards stand at other people's doors and leave no rooms.
    expect(sim.state.quarters('Mumbai').every((q) => q.rooms === 0)).toBe(true);
  }, 60_000);
  it('throws nobody out of the count: who has no new place is blocked until he has one', () => {
    const at = (plan: Plan) => play(plan, 9, 2).sim.state.place('Mumbai'), before = at(alone), after = at(first(...end(1000)));
    const gone = before.looking.working + before.looking.blocked.way - after.looking.working - after.looking.blocked.way;
    expect(after.offices.putOut).toBeGreaterThan(900_000);
    expect(after.noWork).toBeGreaterThan(before.noWork + 800_000);
    expect(gone).toBeGreaterThan(800_000);
    expect(after.looking.notLooking).toEqual(before.looking.notLooking);
  }, 60_000);
  it('costs trust when it ends faster than new posts open, and little when the needed work is shared out for it', () => {
    const at = (...parts: Part[]) => play(first(...parts), 9, 5).sim.state.place('Mumbai'), slow = at(...end(4)), fast = at(...end(1000));
    expect(fast.trust).toBeLessThan(slow.trust - 50);
    expect(at(...end(1000), short(7)).offices.putOut).toBeLessThan(fast.offices.putOut - 300_000);
  }, 90_000);
  it('leaves rooms in the middle of town for homes and workshops, which take no ground and a quarter of the goods', () => {
    const fort = 0, build = (kind: number, lines: number): Part => ({ type: 'build', at: 'Mumbai', kind, lines, quarter: fort, rooms: true });
    const plan: Plan = (_, round) => [[], [], round === 0 ? end(1000) : round === 1 ? [build(HOMES, 2), build(WORKSHOPS, 1)] : [], []];
    const now = play(plan, 9, 1).sim.state.quarters('Mumbai')[fort]!, { sim, skipped } = play(plan, 9, 2), quarter = sim.state.quarters('Mumbai')[fort]!, sites = sim.state.sites('Mumbai');
    expect(skipped).toEqual([]);
    expect(now.rooms).toBeGreaterThan(18);
    expect(quarter.rooms).toBe(now.rooms - 18);
    expect(sites.filter((s) => s.seat >= 0).map((s) => [s.kind, s.lines]).sort()).toEqual([[WORKSHOPS, 1], [HOMES, 2]]);
    expect(sim.state.plots('Mumbai').filter((p) => p.quarter === fort && !p.standing)).toEqual([]);
    const { sim: later } = play(plan, 9, 12);
    expect(later.state.quarters('Mumbai')[fort]!.sound).toBeGreaterThan(quarter.sound);
  }, 120_000);
  it('says no to what cannot be', () => {
    const said = (part: Part) => play(first(part), 9, 1).skipped.map((x) => x.why);
    expect(said({ type: 'end', at: 'Mumbai', kind: OFFICES, lines: 1 })).toEqual(['this work is needed']);
    expect(said({ type: 'end', at: 'Mumbai', kind: GUARDS, lines: -1 })).toEqual(['there are no such works']);
    expect(said({ type: 'build', at: 'Mumbai', kind: GUARDS, lines: 1, quarter: 0 })).toEqual(['nobody needs more of this work']);
    expect(said({ type: 'run', at: 'Mumbai', kind: GUARDS, run: 'more' })).toEqual(['this work can only be ended']);
    expect(said({ type: 'build', at: 'Mumbai', kind: HOMES, lines: 1, quarter: 0, rooms: true })).toEqual(['there are not so many empty rooms']);
    expect(said({ type: 'build', at: 'Mumbai', kind: KITCHENS, lines: 1, quarter: 0, rooms: true })).toEqual(['only homes and workshops fit in such rooms']);
  }, 60_000);
});
