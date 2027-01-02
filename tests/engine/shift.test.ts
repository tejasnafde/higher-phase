// The work shared out: works run as long as before, on shorter shifts and more people (ENGINE.md section 9.1).
import { describe, expect, it } from 'vitest';
import { paidIn } from '../../src/engine/asks';
import { DAY } from '../../src/engine/data';
import type { Part } from '../../src/engine/index';
import { alone, play, type Plan } from './plans';

const MACHINES = 19, FARMS = 0, BUILDERS = 33, OFFICES = 34;
const first = (seat: number, ...parts: Part[]): Plan => (_, round) => [0, 1, 2, 3].map((s) => (s === seat && round === 0 ? parts : []));
const short = (at: string, kind: number, hours: number, order = true): Part => ({ type: 'run', at, kind, run: 'short', hours, order });

describe('a shorter shift', () => {
  it('opens as many posts as it takes hours from each, and the time to hand over', () => {
    const works = (plan: Plan) => play(plan, 9, 1).sim.state.works('Mumbai').find((w) => w.kind === OFFICES)!, plain = works(alone), six = works(first(2, short('Mumbai', OFFICES, 6)));
    expect([plain.hours, six.hours]).toEqual([8, 6]);
    expect(six.lines).toBe(plain.lines);
    expect(six.posts * (6 * 60 - DAY.handOver)).toBeGreaterThanOrEqual(plain.posts * (8 * 60 - DAY.handOver));
    expect(six.posts / plain.posts).toBeCloseTo(470 / 350, 1);
    expect([paidIn(8), paidIn(4)]).toEqual([DAY.paid, 205]);
  });
  it('brings in people who could find no post, and shortens the day of all who work', () => {
    const before = play(alone, 9, 6).sim.state.place('Mumbai'), after = play(first(2, short('Mumbai', OFFICES, 6)), 9, 6).sim.state.place('Mumbai');
    expect(after.looking.working).toBeGreaterThan(before.looking.working + 200_000);
    expect(after.noWork).toBeLessThan(before.noWork - 200_000);
    expect(after.dayAtWork).toBeLessThan(before.dayAtWork);
  }, 60_000);
  it('makes less until there are people who know the trade', () => {
    const at = (rounds: number, plan: Plan) => play(plan, 9, rounds).sim.state.works('Faridabad').find((w) => w.kind === MACHINES)!, plan = first(0, short('Faridabad', MACHINES, 6));
    const now = at(1, plan);
    expect(now.ran).toBeLessThan(at(1, alone).ran * 0.9);
    expect(now.missing!.what).toBe('people in this trade');
    // Empty posts are what people are trained for.
    expect(at(6, plan).hands).toBeGreaterThan(at(6, alone).hands + 3000);
  }, 60_000);
  it('is asked of people like every other shift, and not of who is called by the day', () => {
    const said = (part: Part) => play(first(0, part), 9, 1).skipped.map((x) => x.why);
    expect(said(short('Faridabad', MACHINES, 6, false))).toEqual(['people do not agree to other shifts']);
    for (const kind of [FARMS, BUILDERS]) expect(said(short('Faridabad', kind, 6))).toEqual(['fields and sites call their hands by the day']);
    for (const hours of [1, 8, 6.5]) expect(said(short('Faridabad', MACHINES, hours))).toEqual(['there is no such shift']);
    const ordered = play(first(0, short('Faridabad', MACHINES, 6)), 9, 1).sim.state.works('Faridabad').find((w) => w.kind === MACHINES)!;
    expect([ordered.run, ordered.ordered]).toEqual([4, true]);
  });
});
