// What the desk foretells of building: cards for projects that stand still,
// remedies that can be put on the ground, and that a preview is the round.
import { averageOpeningWeek } from '../../src/shared/opening';
import { describe, expect, it } from 'vitest';
import type { PlanningAct } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import { STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { textOf } from '../../src/sim/codec';
import { outlook, previewWorks, replay } from '../../src/sim/planner';
import { BUILDING, CANTEEN, GOOD, Ground, grainLine, GROUND, GROUP, LINE_WORK, SEAT, SITE } from './ground';
import { desk } from './helpers';

const H = SEAT.harbour;
const canteen = (shifts: number): PlanningAct => ({
  type: 'placeBuilding', building: BUILDING.canteen, spot: { ground: GROUND.harbour, x: 2, y: 11, turn: 0 }, start: true,
  crews: shifts > 0 ? [{ group: GROUP.settlement, sex: 'men', shifts: fx(shifts) }] : [],
});
const look = (g: Ground) => outlook(g.w, grainLine, () => {});

describe('a project that stands still', () => {
  it('asks for crews when nobody is on it', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 3);
    g.act(H, canteen(0));
    const { stalls, ready } = look(g);
    const need = grainLine.map!.buildingTypes[BUILDING.canteen]!.stages[0]!.shifts[0]!.shifts;
    expect(ready).toEqual([]);
    expect(stalls).toMatchObject([{ project: CANTEEN, round: 0, short: need, chain: [{ kind: 'project', project: CANTEEN, reason: { kind: 'crew', skill: null } }], goesWithout: [], remedies: [{ kind: 'staffProject', project: CANTEEN, shifts: need }] }]);
  });
  it('goes on from the project to why the good is not there', () => {
    const g = new Ground();
    g.empty(SITE.yard, GOOD.steelwork);
    g.act(SEAT.junction, { type: 'placeLineWork', work: LINE_WORK.loop, place: { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur }, start: true, crews: [] });
    const card = look(g).stalls[0]!;
    expect(card.chain.map((l) => l.kind)).toEqual(['project', 'good']);
    expect(card).toMatchObject({ good: GOOD.steelwork, project: CANTEEN });
    // The Works makes steel, and can only be asked.
    expect(card.remedies).toContainEqual(expect.objectContaining({ kind: 'askSeat', seat: SEAT.works, good: GOOD.steelwork }));
    expect(card.remedies.some((r) => r.kind === 'cutUse')).toBe(false);
  });
  it('waits for a kit that nobody has posted, and says how one could come', () => {
    const g = new Ground();
    g.give(SITE.millLand, GOOD.masonry, 5);
    g.give(SITE.millLand, GOOD.steelwork, 5);
    g.act(H, { type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true, crews: [{ group: GROUP.settlement, sex: 'men', shifts: fx(6) }] });
    const card = look(g).stalls[0]!;
    expect(card.chain[0]).toMatchObject({ kind: 'project', reason: { kind: 'kit', order: null } });
    expect(card.remedies).toMatchObject([{ kind: 'fitKit', site: SITE.millLand }]);
  });
});

describe('remedies on the ground', () => {
  it('leads the Harbour\'s hunger to the hands at the mandi, and offers what would load more', () => {
    const g = new Ground();
    const card = look(g).cards.find((x) => x.region === 1)!;
    expect(card.chain.at(-1)).toMatchObject({ kind: 'loading', region: 0 });
    const built = card.remedies.flatMap((r) => (r.kind === 'build' ? [`${r.building}@${r.region}`] : []));
    expect(built).toEqual(expect.arrayContaining([`${BUILDING.railhead}@0`, `${BUILDING.commonKitchen}@1`]));
    expect(card.oneMore.worth).toBeGreaterThan(0);
  });
  it('names the stretch when the line itself is full, and offers a loop there', () => {
    const g = new Ground();
    g.w.paths[0]!.freightSlots = fx(1);
    g.works.stretches.forEach((x) => { if (x.id === STRETCH.ambalaSaharanpur) x.loops = 0; });
    // With one round's grain at the docks and none at Borivali, the second round goes short, for want of what the first could load.
    g.w.actual.stock[SITE.borivali] = [];
    g.empty(SITE.docks, GOOD.grain);
    g.give(SITE.docks, GOOD.grain, 2.5);
    const card = look(g).cards.find((x) => x.region === 1)!;
    // The first round is worked on the slots there are; the stretch is what sets them.
    expect(card.chain.slice(-2)).toMatchObject([{ kind: 'path', path: 0 }, { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur }]);
    expect(card.remedies).toContainEqual(expect.objectContaining({ kind: 'lineWork', work: LINE_WORK.loop, stretch: STRETCH.ambalaSaharanpur }));
  });
});

describe('previewWorks', () => {
  it('answers for a project that is only on the desk, and changes nothing', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 3);
    const before = textOf(g.w);
    const seen = previewWorks(g.w, grainLine, desk(H, canteen(5)));
    expect(textOf(g.w)).toBe(before);
    expect(seen.projects).toMatchObject([{ project: CANTEEN, readyRound: 1, card: null }]);
    // The dockers' long week is relieved by shorter ones, which may grow up to the average.
    expect(seen.withDraft.losesShift.every((x) => (g.w.groups[x.group]!.weekPerCrew[x.sex] + x.shifts) <= averageOpeningWeek(grainLine))).toBe(true);
    expect(previewWorks(g.w, grainLine, desk(H, canteen(0))).projects[0]).toMatchObject({ readyRound: null, card: { project: CANTEEN } });
  });
  it('foretells the rounds that then come', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 3);
    g.act(H, canteen(3));
    const { rounds } = replay(g.w, grainLine);
    const ready = look(g).ready[0]!.round;
    for (let i = 0; i < rounds && g.works.projects.length > 0; i += 1) g.round();
    expect(g.works.buildings.at(-1)?.builtRound).toBe(ready);
  });
});
