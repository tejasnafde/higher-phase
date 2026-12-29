// Building by chance on the grain line. Whatever is asked for, goods are
// neither made nor lost by it, no cell holds two things, and no crew is in two
// places at once.
import { describe, expect, it } from 'vitest';
import type { BuildAct, Command } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import { buildingCells, trackCells, validSpots } from '../../src/shared/ground';
import type { SeatId } from '../../src/shared/ids';
import type { WorldState } from '../../src/shared/state';
import type { ProjectState } from '../../src/shared/works';
import { createSim } from '../../src/sim/clock';
import { encode, hashBytes } from '../../src/sim/codec';
import { GOOD, grainLine as s, LINE_WORK } from './ground';
import { ready } from './helpers';
import { checkWorld } from './invariants';
import { dice, type Dice } from './dice';

const map = s.map!;
const WATCHED = [GOOD.steelwork, GOOD.masonry];

function aBuildAct(w: WorldState, d: Dice): { seat: SeatId; act: BuildAct } {
  const works = w.works!;
  const resting = works.projects.find((p) => p.status === 'surveyed' || p.status === 'paused');
  if (resting && d.chance(0.2)) return { seat: w.regions[s.sites[resting.site]!.region]!.seat!, act: { type: 'startProject', project: resting.id } };
  const seat = d.pick(s.seats).id;
  const mine = works.projects.filter((p) => w.regions[s.sites[p.site]!.region]!.seat === seat);
  const project = (d.chance(0.9) ? d.pick(mine.length > 0 ? mine : works.projects) : undefined)?.id ?? (d.upTo(40) as ProjectState['id']);
  const at = works.projects.find((p) => p.id === project)?.what;
  const takes = (at?.kind === 'building' ? map.buildingTypes[at.type]! : at?.kind === 'line' ? map.lineWorks[at.work]! : null)?.stages.flatMap((x) => x.goods.map((q) => q.good)) ?? [];
  const ground = d.pick(map.grounds.filter((g) => w.regions[g.region]!.seat === seat));
  const people = d.pick(s.groups.filter((g) => g.region === ground.region));
  const crew = { group: people.id, sex: d.pick(['women', 'men'] as const), shifts: fx(d.upTo(12)) };
  const anywhere = { ground: ground.id, x: d.upTo(34) - 1, y: d.upTo(22) - 1, turn: d.upTo(4) as 0 };
  const acts: (() => BuildAct)[] = [
    () => {
      const building = d.pick(map.buildingTypes).id;
      const spots = validSpots(s, w, seat, building, ground.id);
      return { type: 'placeBuilding', building, spot: spots.length > 0 && d.chance(0.9) ? d.pick(spots) : anywhere, start: d.chance(0.8), crews: d.chance(0.7) ? [crew] : [] };
    },
    () => ({ type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ...anywhere, x: 10 + d.upTo(3), y: 10 + d.upTo(3), turn: 0, length: 7 + d.upTo(4) } }, start: true, crews: [crew] }),
    () => ({ type: 'placeLineWork', work: d.pick(map.lineWorks).id, place: { kind: 'stretch', stretch: d.pick(map.stretches).id }, start: d.chance(0.8), crews: [crew] }),
    () => ({ type: 'startProject', project }), () => ({ type: 'pauseProject', project }), () => ({ type: 'cancelProject', project }),
    () => ({ type: 'rankProject', project, rank: d.upTo(5) }), () => ({ type: 'assignCrews', project, ...crew }), () => ({ type: 'assignCrews', project, ...crew }),
    () => ({ type: 'demolish', what: d.chance(0.7) ? { kind: 'building', building: d.pick(works.buildings).id } : { kind: 'track', track: d.pick(works.tracks).id } }),
    () => ({ type: 'setBuildingUse', building: d.pick(works.buildings).id, use: d.chance(0.5) ? null : 0 }),
    () => ({ type: 'setRoute', service: d.pick(s.services).id, route: d.pick(s.services).route }),
    // A wrong ask is refused, and most random ones are wrong: this one is put to somebody else, for something the work takes.
    () => ({ type: 'askForGoods', project, from: d.pick(s.seats.filter((x) => x.id !== seat)).id, good: d.pick(takes.length > 0 ? takes : WATCHED), amount: fx(1) }),
  ];
  return { seat, act: d.pick(acts)() };
}

const amount = (list: readonly { good: number; amount: number }[], good: number) => list.reduce((n, q) => n + (q.good === good ? q.amount : 0), 0);
/** A good wherever it is: in store, on a train, lying at a site or built into something unfinished. */
const everywhere = (w: WorldState, good: number): number => w.actual.stock.reduce((n, x) => n + amount(x, good), 0)
  + w.actual.transit.reduce((n, t) => n + (w.receipts.find((r) => r.id === t.receipt)!.good === good ? t.amount : 0), 0)
  + w.works!.projects.reduce((n, p) => n + amount(p.delivered, good) + amount(p.used, good), 0);

function noCellTwice(w: WorldState): void {
  const works = w.works!;
  const begun = works.projects.filter((p) => p.status !== 'surveyed');
  const cells = [
    ...[...works.buildings, ...begun.flatMap((p) => (p.what.kind === 'building' ? [p.what] : []))].flatMap((b) => buildingCells(map.buildingTypes[b.type]!, b.spot).map((c) => `${b.spot.ground}:${c.x},${c.y}`)),
    ...[...works.tracks, ...begun.flatMap((p) => (p.what.kind === 'line' && p.what.place.kind === 'ground' ? [p.what.place] : []))].flatMap((t) => trackCells(t.spot).map((c) => `${t.spot.ground}:${c.x},${c.y}`)),
  ];
  expect(new Set(cells).size).toBe(cells.length);
}

/** Shifts that rotas give a project, or a site apart from its projects. */
const given = (w: WorldState, match: (l: WorldState['groups'][number]['week'][number]) => boolean) => w.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (match(l) ? l.shifts : 0), 0), 0);

describe('random building on the grain line', () => {
  it('adds up in goods, ground and shifts, and what is refused changes nothing', () => {
    const worked = new Map<string, number>();
    const count = (type: string, n = 1) => worked.set(type, (worked.get(type) ?? 0) + n);
    for (let seed = 1; seed <= 8; seed += 1) {
      const d = dice(seed);
      const sim = createSim(s, seed);
      // In half of the games bots build too, in two of the seats.
      if (seed % 2 === 0) sim.step(s.seats.slice(2).map((x): Command => ({ seat: s.seats[0]!.id, round: 0, type: 'setControl', target: x.id, control: 'bot' })));
      const sum = WATCHED.map((good) => everywhere(sim.state, good));
      const look = (before: WorldState, events: readonly SimEvent[]) => {
        const w = sim.state;
        checkWorld(w);
        noCellTwice(w);
        for (const e of events) {
          if (e.type === 'worked') for (const q of s.processes[e.process]!.outputs) if (WATCHED.includes(q.good as never)) sum[WATCHED.indexOf(q.good as never)]! += (q.amount * e.runs) / 1000;
          if (e.type !== 'constructionCompleted' && e.type !== 'projectCancelled') continue;
          count(e.type);
          // A bot may place something and see it finished within one step.
          const p = before.works!.projects.find((x) => x.id === e.project) ?? events.flatMap((x) => (x.type === 'projectPlaced' && x.project === e.project ? [{ what: x.what, used: [] }] : []))[0]!;
          // What a finished building is made of is in no store. What a project given up had built in is lost; the rest goes back.
          const type = p.what.kind === 'building' ? map.buildingTypes[p.what.type]! : null;
          const work = p.what.kind === 'line' ? map.lineWorks[p.what.work]! : null;
          const length = p.what.kind === 'line' && p.what.place.kind === 'ground' ? p.what.place.spot.length : 1;
          const salvage = p.what.kind === 'demolish' ? map.buildingTypes[before.works!.buildings.find((b) => p.what.kind === 'demolish' && b.id === p.what.building)!.type]!.salvage : [];
          WATCHED.forEach((good, i) => {
            if (e.type === 'constructionCompleted') sum[i]! -= (type ?? work)?.stages.reduce((n, x) => n + amount(x.goods, good) * length, 0) ?? 0;
            else sum[i]! -= amount(p.used, good);
            if (e.type === 'constructionCompleted') sum[i]! += amount(salvage, good);
          });
        }
        WATCHED.forEach((good, i) => {
          // A yard carries less than a thousandth over from round to round.
          expect(Math.abs(everywhere(w, good) - sum[i]!), `seed ${seed}, round ${w.clock.round}, ${s.goods[good]!.name}`).toBeLessThanOrEqual(s.sites.length);
        });
        // Bots change weeks within the step that works them, so shifts are counted where people alone play.
        if (seed % 2 === 0 || !events.some((e) => e.type === 'roundAdvanced')) return;
        for (const p of w.works!.projects) expect(p.shiftsLast).toBeLessThanOrEqual(given(before, (l) => l.project === p.id));
        for (const site of s.sites) {
          const used = events.reduce((n, e) => n + (e.type === 'worked' && e.site === site.id
            ? (s.processes[e.process]!.shifts.reduce((m, x) => m + (x.kind === 'assigned' ? x.shifts : 0), 0) * e.runs) / 1000 : 0), 0);
          expect(used, site.key).toBeLessThanOrEqual(given(before, (l) => l.kind === 'assigned' && l.site === site.id && l.project === undefined) + s.processes.length);
        }
      };
      for (let i = 0; i < 90 && sim.state.clock.phase !== 'ended'; i += 1) {
        for (let k = d.upTo(5); k > 0; k -= 1) {
          const before = structuredClone(sim.state);
          const { seat, act } = aBuildAct(before, d);
          const events = sim.step([{ seat, round: before.clock.round, ...act } as Command]);
          const no = events.some((e) => e.type === 'commandRefused' && e.seat === seat);
          if (!no) count(act.type);
          else if (seed % 2 === 1 && before.clock.phase !== 'dispatch') {
            expect(hashBytes(encode({ ...sim.state, clock: { ...sim.state.clock, turn: before.clock.turn } }))).toBe(hashBytes(encode(before)));
          }
          look(before, events);
        }
        const before = structuredClone(sim.state);
        look(before, sim.step(ready(sim)));
      }
    }
    // Every act was worked at least once, and things were finished and given up.
    for (const type of ['placeBuilding', 'placeLineWork', 'startProject', 'pauseProject', 'cancelProject', 'demolish', 'rankProject', 'assignCrews', 'setBuildingUse', 'askForGoods', 'constructionCompleted', 'projectCancelled']) {
      expect(worked.get(type) ?? 0, type).toBeGreaterThan(0);
    }
  }, 120_000);
});
