// Who works, who is blocked and who is not looking (docs/WORK.md). The engine itself stops when the three do not add up to all grown persons of a group.
import { describe, expect, it } from 'vitest';
import type { Campaign, Part } from '../../src/engine/index';
import { alone, careless, kitchens, play, PLACES, type Plan } from './plans';

const OFFICES = 34, SCHOOLS = 5, people = (sim: Campaign, at = 'Mumbai') => sim.state.place(at), blocked = (sim: Campaign) => people(sim).looking.blocked, away = (sim: Campaign) => { const n = people(sim).looking.notLooking; return n.old + n.studying + n.smallChild; };
/** One thing in Mumbai in the first round, and nothing else. */
const once = (...parts: Part[]): Plan => (_, round) => [[], [], round === 0 ? parts : [], []];

describe('who works', () => {
  it('everybody is counted once, whatever is played', () => {
    for (const plan of [alone, kitchens, careless]) {
      const { sim } = play(plan, 9, 5);
      for (const at of PLACES) {
        const by = sim.state.looking(at), { looking, noWork } = people(sim, at), total = (v: typeof looking) => v.working + v.waitingForSeason + v.blocked.way + v.blocked.childCare + v.blocked.training + v.blocked.post + v.notLooking.old + v.notLooking.studying + v.notLooking.ill + v.notLooking.smallChild;
        expect(by.reduce((n, g) => n + total(g), 0), at).toBe(total(looking));
        expect(noWork, at).toBe(looking.blocked.way + looking.blocked.childCare + looking.blocked.training + looking.blocked.post);
        expect(total(looking) / sim.state.place(at).people, at).toBeGreaterThan(0.6);
      }
    }
  }, 60_000);
  it('sending people away never helps the goal: they are blocked, and nobody turns into one who is not looking', () => {
    const before = play(alone, 9, 3).sim, after = play(once({ type: 'run', at: 'Mumbai', kind: OFFICES, run: 'stop' }), 9, 3).sim;
    expect(people(after).noWork).toBeGreaterThan(people(before).noWork + 2_000_000);
    expect(people(after).looking.working).toBeLessThan(people(before).looking.working - 2_000_000);
    expect(Math.abs(away(after) - away(before))).toBeLessThan(1000);
    // Without offices clinics give out less, and more people are ill: one in twenty of those who have no clinic, and not one more.
    const ill = people(after).looking.notLooking.ill - people(before).looking.notLooking.ill, lost = people(after).without.care - people(before).without.care;
    expect(ill).toBeGreaterThan(0);
    expect(Math.abs(ill * 20 - lost)).toBeLessThan(lost * 0.1);
    expect(after.state.goals.find((g) => g.name === 'Good places everywhere')!.passed).toBe(false);
  }, 60_000);
  it('a creche frees who was kept at home, and lowers the blocked only by those who then have a post', () => {
    const quarters = play(alone, 9, 1).sim.state.quarters('Mumbai').slice().sort((a, b) => b.people - a.people || a.q - b.q).slice(0, 6), build = quarters.flatMap(({ q }) => [1, 2, 3].map(() => ({ type: 'build' as const, at: 'Mumbai', kind: SCHOOLS, lines: 2, quarter: q })));
    const without = play(alone, 9, 6).sim, with_ = play(once(...build), 9, 6).sim;
    expect(people(with_).without.school).toBeLessThan(people(without).without.school);
    expect(blocked(with_).childCare).toBeLessThan(blocked(without).childCare);
    const fewer = people(without).noWork - people(with_).noWork, more = people(with_).looking.working - people(without).looking.working;
    expect(more).toBeGreaterThan(0);
    // Homes, births and moves differ a little between the two games.
    expect(Math.abs(fewer - more)).toBeLessThan(Math.max(2000, more * 0.1));
  }, 60_000);
  it('farm hands out of season are told apart, and come back to work with the harvest', () => {
    const wait: number[] = [], work: number[] = [];
    play(alone, 9, 4, { each: (sim) => { const l = people(sim, 'Malwa').looking; wait.push(l.waitingForSeason); work.push(l.working); } });
    expect(Math.max(...wait)).toBeGreaterThan(200_000);
    expect(Math.min(...wait)).toBeLessThan(Math.max(...wait) / 2);
    expect(people(play(alone, 9, 1).sim, 'Mumbai').looking.waitingForSeason).toBe(0);
  }, 60_000);
  it('women are kept at home more than men, and that is shown by group', () => {
    const by = play(alone, 9, 1).sim.state.looking('Mumbai'), care = (sex: string) => by.filter((g) => g.group.startsWith(sex)).reduce((n, g) => n + g.blocked.childCare, 0);
    expect(care('women')).toBeGreaterThan(4 * care('men'));
  });
});
