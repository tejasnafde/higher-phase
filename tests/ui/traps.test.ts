// What a person in Faridabad is told when something waits for him, and what the
// build bar offers him. The worlds are played in the simulation.
import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import type { Sim } from '../../src/shared/sim';
import { ORDER, REGION, SERVICE } from '../../src/shared/scenarios/grain-line-ids';
import { validSpots } from '../../src/shared/ground';
import { alertsOf } from '../../src/ui/alerts';
import { buildRows, homeGround, leadsSomewhere } from '../../src/ui/ground';
import { MENUS, type Game } from '../../src/ui/model';
import { BUILDING, GOOD, GROUND, GROUP, grainLine, SEAT, SITE, TECHNIQUE } from '../sim/ground';
import { gameUntil, inRound, type Person } from '../sim/people';
import { MapPlayer } from './map-player';

const mine = (act: Act) => ({ seat: SEAT.works, act });
/** What the alerts say to Faridabad when a round opens. */
const told = (round: number, ...people: Person[]): string[] => {
  const { sim } = gameUntil(round, 1, SEAT.works, ...people);
  return alertsOf({ ...new MapPlayer('opening', SEAT.works).env, state: sim.state } as Game).map((a) => a.words);
};
const kitToMumbai = () => [mine({ type: 'setKit', order: ORDER.kitYear1, site: SITE.millLand, technique: TECHNIQUE.commonKitchen, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksSouth })];
const steel = (good: number, title: string) => mine({
  type: 'offerOrder', title, recipient: SEAT.plain, firstRound: 0, lastRound: null,
  terms: { kind: 'delivery', good: good as never, from: REGION.works, to: REGION.plain, service: SERVICE.worksNorth, byRound: [1, 1, 1, 1].map(fx) },
});

describe('what a person is told', () => {
  it('who stays at home for the fitter, as soon as the kit is sent', () => {
    expect(told(1, inRound({ 0: kitToMumbai }))).toContain('The kit\'s fitter takes the seat of "An instructor for the school" in round IV.');
    expect(told(1).join(' ')).not.toMatch(/fitter/);
  });

  it('that a kit lies in the store, until it is sent', () => {
    expect(told(4).join(' ')).toMatch(/A kit lies at Kit shop, Faridabad\. (Choose where it goes|No building is waiting for it yet)\./);
    expect(told(1).join(' ')).not.toMatch(/A kit lies/);
    expect(told(4, inRound({ 0: kitToMumbai })).join(' ')).not.toMatch(/A kit lies/);
  });

  it('that a train is booked for more than it takes', () => {
    expect(told(1, inRound({ 0: () => [steel(GOOD.steelwork, 'Steel')] })).join(' ')).not.toMatch(/It takes/);
    expect(told(1, inRound({ 0: () => [steel(GOOD.steelwork, 'Steel'), steel(GOOD.masonry, 'Masonry')] })).join(' ')).toMatch(/Two loads are booked on .* now\. It takes one\./);
  });

  it('that a building of his has no crew, and where to give it one', () => {
    const byHand = (sim: Sim) => [GROUP.engineers, GROUP.worksCooks].map((group) => mine({ type: 'setRota', group, week: sim.state.groups[group]!.week }));
    const creche = (sim: Sim) => [mine({ type: 'placeBuilding', building: BUILDING.creche, spot: validSpots(grainLine, sim.state, SEAT.works, BUILDING.creche, GROUND.works)[0]!, start: true, crews: [{ group: GROUP.engineers, sex: 'men', shifts: fx(5) }] })];
    expect(told(3, inRound({ 0: (sim) => [...byHand(sim), ...creche(sim)] })).join(' ')).toMatch(/is idle: it has no crew\. Assign shifts to it under Tables, Weeks/);
  });

  it('why Rewari refuses', () => {
    const { sim } = gameUntil(1, 1, SEAT.works);
    const now = sim.state.services[SERVICE.grainTrain]!;
    sim.step([{ seat: SEAT.works, round: 1, type: 'askForTrain', service: SERVICE.grainTrain, wish: { runs: false, window: now.window, priority: now.priority, route: null } }]);
    sim.step([]);
    expect(sim.state.clock.round).toBe(1);
    const words = alertsOf({ ...new MapPlayer('opening', SEAT.works).env, state: sim.state } as Game).map((x) => x.words);
    expect(words.join(' ')).toMatch(/Rewari refuses to change the grain train: people would go short/i);
  });
});

describe('the build bar', () => {
  const entries = (seat: SeatId): string[] => { const p = new MapPlayer('opening', seat); return MENUS.filter((x) => leadsSomewhere(p.env as Game, p.model, x)); };
  it('shows a council only what it can ever build', () => {
    expect(entries(SEAT.works)).toEqual(['kitchens', 'care']);
    expect(entries(SEAT.plain)).toEqual(['rail', 'stores', 'kitchens', 'care', 'homes', 'water']);
    expect(entries(SEAT.junction)).toEqual(['rail', 'kitchens', 'care']);
  });
  it('offers a siding only where something can use one', () => {
    const rows = (seat: SeatId): string[] => { const p = new MapPlayer('opening', seat); const env = p.env as Game; return buildRows(env, p.model, 'rail', null, homeGround(env)).map((r) => r.name); };
    expect(rows(SEAT.works)).not.toContain('Siding');
    expect(rows(SEAT.plain)).toContain('Siding');
  });
});
