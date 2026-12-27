import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import { corridor, GOOD, GROUP, ORDER, PROCESS, REGION, SEAT, SERVICE, SITE, SKILL, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import type { RotaLine, Sex } from '../../src/shared/terms';
import { expected, steps } from '../fixtures/corridor-worked-example';
import { createSim } from '../../src/sim/clock';
import { grain, play, ready } from './helpers';

const paid = (sex: Sex, site: number, shifts: number): RotaLine => ({ sex, kind: 'assigned', site: site as RotaLine['site'], process: null, shifts: fx(shifts) });
const cook = (sex: Sex, shifts: number): RotaLine => ({ sex, kind: 'household', site: null, process: PROCESS.cookAtHome, shifts: fx(shifts) });
const home = (sex: Sex, shifts: number): RotaLine => ({ sex, kind: 'household', site: null, process: null, shifts: fx(shifts) });
const care = (sex: Sex, shifts: number): RotaLine => ({ sex, kind: 'care', site: null, process: null, shifts: fx(shifts) });
const travel = (...byRound: number[]): Act => ({
  type: 'setOrder', order: ORDER.instructor,
  terms: { kind: 'travel', who: 'instructor', from: REGION.works, to: REGION.harbour, service: SERVICE.morningTrain, byRound: byRound.map(fx) },
});
const openStore: Act = { type: 'setReserve', site: SITE.store, good: GOOD.grain, amount: fx(0), purpose: 'emergency' };

describe('two ways to end the draw', () => {
  it('wins by the shed: ten loads again, on the Plain\'s own word, and a trained crew on the quay', () => {
    const byStage: Record<number, { seat: SeatId; act: Act }[]> = {
      0: [
        { seat: SEAT.plain, act: { type: 'setOrder', order: ORDER.grain, terms: grain(3, 3, 2, 0) } },
        { seat: SEAT.harbour, act: { type: 'train', group: GROUP.dockers, skill: SKILL.trained, crews: fx(0.25), site: SITE.school } },
        {
          seat: SEAT.works, act: {
            type: 'setKit', order: ORDER.kitYear1, site: SITE.barn, technique: TECHNIQUE.repairedShed, way: 'fitter', custody: 'localCouncil',
            service: SERVICE.plainMixed,
          },
        },
        { seat: SEAT.works, act: travel(1, 1, 1, 0) },
      ],
      5: [
        { seat: SEAT.plain, act: { type: 'setOrder', order: ORDER.grain, terms: grain(4, 3, 3, 0) } },
        { seat: SEAT.harbour, act: openStore },
        { seat: SEAT.harbour, act: { type: 'setTechnique', site: SITE.quay, technique: TECHNIQUE.trainedUnloading } },
        // Three shifts fall away on the quay; the dockers' men take three of the fish crews' cooking.
        {
          seat: SEAT.harbour, act: {
            type: 'setRota', group: GROUP.dockers, week: [
              paid('women', SITE.quay, 5), cook('women', 2), home('women', 2), care('women', 2),
              paid('men', SITE.quay, 12), cook('men', 3), home('men', 6), care('men', 3),
            ],
          },
        },
        {
          seat: SEAT.harbour, act: {
            type: 'setRota', group: GROUP.fishCrews, week: [
              paid('women', SITE.fishSheds, 15), cook('women', 1), home('women', 8), care('women', 9),
              paid('men', SITE.fishSheds, 5), home('men', 2), care('men', 1),
            ],
          },
        },
      ],
    };
    const { sim, events } = play(corridor, 3, (s) => byStage[s.state.clock.stage] ?? []);
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(events.filter((e) => e.type === 'shortage')).toEqual([]);
    expect(sim.state.sites[SITE.barn]!.technique).toBe(TECHNIQUE.repairedShed);
    expect(sim.state.sites[SITE.kitchen]!.technique).toBeNull();
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
  });

  it('wins by the kitchen: the worked example, carried on to the end', () => {
    const sim = createSim(corridor, 1);
    const events: SimEvent[] = steps.flatMap((step) => sim.step(step.commands));
    expect(sim.state.clock.stage).toBe(expected.end.stage);
    for (let i = 0; i < 100 && sim.state.clock.phase !== 'ended'; i += 1) events.push(...sim.step(ready(sim)));
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(sim.state.sites[SITE.kitchen]!.technique).toBe(TECHNIQUE.commonKitchen);
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
  });

  it('fails the mandate when the old schedule simply runs on', () => {
    const { sim, events } = play(corridor, 1, () => []);
    expect(events.some((e) => e.type === 'shortage' && e.region === REGION.plain)).toBe(true);
    expect(sim.state.end).toMatchObject({ outcome: 'lost', round: 15, defeat: 0 });
  });

  it('leaves the fitter on the platform when the instructor has the seat', () => {
    const { events } = play(corridor, 1, (s) => (s.state.clock.stage === 0 ? [{
      seat: SEAT.works, act: {
        type: 'setKit', order: ORDER.kitYear1, site: SITE.kitchen, technique: TECHNIQUE.commonKitchen, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksFreight,
      },
    }] : []));
    expect(events.some((e) => e.type === 'kitMoved' && e.site === SITE.kitchen && e.status === 'waitingForCrew')).toBe(true);
    expect(events.some((e) => e.type === 'kitMoved' && e.site === SITE.kitchen && e.status === 'fitting')).toBe(false);
  });
});
