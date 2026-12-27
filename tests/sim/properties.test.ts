import { describe, expect, it } from 'vitest';
import type { Act, Command } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import type { SeatId } from '../../src/shared/ids';
import type { Scenario } from '../../src/shared/scenario';
import type { Sim } from '../../src/shared/sim';
import type { WorldState } from '../../src/shared/state';
import { corridor } from '../../src/shared/scenarios/corridor';
import { createSim } from '../../src/sim/clock';
import { encode, hashBytes } from '../../src/sim/codec';
import { ready } from './helpers';
import { checkWorld } from './invariants';
import { upland } from './upland';

/** A small seeded generator, so a failure can be run again. */
function dice(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const upTo = (n: number) => Math.floor(next() * n);
  return { upTo, chance: (p: number) => next() < p, pick: <T>(list: readonly T[]): T => list[upTo(list.length)]! };
}
type Dice = ReturnType<typeof dice>;

/** An act of the right shape about things that exist. The sim says whether it can be done. */
function anAct(s: Scenario, w: WorldState, d: Dice): Act {
  const year = (most: number) => Array.from({ length: s.length.roundsPerYear }, () => d.upTo(most * 1000));
  const site = d.pick(s.sites);
  const good = d.pick(s.goods);
  const order = d.pick(w.orders);
  const draft = d.pick(w.congress?.drafts ?? []);
  const group = d.pick(s.groups);
  const kit = w.orders.find((o) => o.terms.kind === 'kit' && o.status === 'unsettled') ?? order;
  // Kits and techniques go where there is room for one; classes to a site that trains.
  const roomy = d.pick(s.sites.filter((x) => x.kitSlots > 0));
  const schools = s.sites.flatMap((x) => x.capacity.flatMap((c) => s.processes[c.process]!.trains.map((t) => ({ site: x, skill: t.skill }))));
  const school = d.pick(schools.length > 0 ? schools : [{ site, skill: s.skills[0]!.id }]);
  const pupils = d.pick(s.groups.filter((g) => g.region === school.site.region));
  const skilled = d.pick(s.sites.filter((x) => x.techniques.length > 0));
  const acts: (() => unknown)[] = [
    () => ({ type: 'setFinalUse', region: d.pick(s.regions).id, good: good.id, perRound: d.upTo(30000) }),
    () => ({ type: 'setFloor', region: d.pick(s.regions).id, good: good.id, perRound: d.upTo(30000) }),
    () => ({ type: 'setReserve', site: site.id, good: good.id, amount: d.upTo(5000), purpose: d.pick(['seed', 'emergency', 'working']) }),
    () => ({ type: 'setRuns', site: site.id, process: d.pick(site.capacity.length > 0 ? site.capacity.map((x) => x.process) : [s.processes[0]!.id]), byRound: year(6) }),
    () => ({ type: 'setRota', group: group.id, week: at(w, group.id).map((l) => ({ ...l, shifts: d.chance(0.3) ? d.upTo(l.shifts + 1000) : l.shifts })) }),
    () => ({ type: 'train', group: pupils.id, skill: school.skill, crews: d.upTo(500), site: school.site.id }),
    () => ({ type: 'setOrder', order: order.id, terms: 'byRound' in order.terms ? { ...order.terms, byRound: year(5) } : order.terms }),
    () => ({ type: 'offerOrder', title: 'More', recipient: d.pick(s.seats).id, firstRound: w.clock.round, lastRound: null, terms: { ...d.pick(w.orders).terms } }),
    () => ({ type: 'signOrder', order: order.id }),
    () => ({ type: 'setService', service: d.pick(s.services).id, runs: d.chance(0.8), window: d.upTo(4), priority: d.chance(0.5) }),
    () => ({ type: 'setKit', order: kit.id, site: roomy.id, technique: d.pick(roomy.techniques), way: d.pick(['fitter', 'drawings']), custody: d.pick(['localCouncil', 'commonPlan']), service: d.chance(0.3) ? null : d.pick(s.services).id }),
    () => ({ type: 'setTechnique', site: skilled.id, technique: d.pick(skilled.techniques) }),
    () => ({ type: 'freeGood', region: d.pick(s.regions).id, good: good.id, free: d.chance(0.5) }),
    () => ({ type: 'setLimit', remove: d.chance(0.3), limit: { kind: 'ecology', region: d.pick(s.regions).id, stock: d.pick(s.stocks).id, perYear: d.upTo(50000) } }),
    () => ({ type: 'appeal', about: { kind: 'order', order: order.id } }),
    () => ({ type: 'tableDraft', role: d.pick(['repair', 'alternative']), draft: { title: 'A draft', burdens: [], pledges: [], changes: [{ order: order.id, terms: order.terms, giver: order.giver, recipient: order.recipient, firstRound: w.clock.round, lastRound: null }] } }),
    () => ({ type: 'signBurden', draft: draft?.id ?? 0, version: draft?.version ?? 1 }),
    () => ({ type: 'endorseDraft', draft: draft?.id ?? 0 }),
    () => ({ type: 'vote', ballot: d.pick(['draftVote', 'finalVote']), choice: d.chance(0.4) ? null : draft?.id ?? null }),
    () => ({ type: 'pledge', terms: { giver: d.pick(s.seats).id, recipient: d.pick(s.seats).id, thing: { kind: 'kit', kitType: s.kitTypes[0]!.id, site: site.id }, dueRound: w.clock.round + d.upTo(6), fallback: { kind: 'firstAppeal' } } }),
  ];
  return d.pick(acts)() as Act;
}

/** The seat that could do an act: whoever holds the region, site, group or order it names. */
function ownerOf(s: Scenario, w: WorldState, act: Act, d: Dice): SeatId {
  const a = act as unknown as Record<string, number | undefined>;
  const region = a['region'] ?? (a['site'] === undefined || a['order'] !== undefined ? undefined : s.sites[a['site']]?.region) ?? (a['group'] === undefined ? undefined : s.groups[a['group']]?.region);
  const giver = act.type === 'pledge' ? act.terms.giver : act.type === 'offerOrder' && 'from' in act.terms ? w.regions[act.terms.from]?.seat : w.orders.find((o) => o.id === a['order'])?.giver;
  const path = act.type === 'setService' ? s.seats.find((x) => x.regions.includes(s.services[act.service]!.from))?.id : undefined;
  return (region === undefined ? undefined : w.regions[region]?.seat) ?? giver ?? path ?? d.pick(s.seats).id;
}
const at = (w: WorldState, group: number) => w.groups[group]!.week;

/** The same act with one of its fields spoiled. */
function spoil(act: Act, d: Dice): Act {
  const bad: unknown[] = [-1, 0.5, 1e18, NaN, Infinity, null, undefined, 'x', {}, [], [null], 9999, true, '__proto__'];
  const row = structuredClone(act) as unknown as Record<string, unknown>;
  const keys = Object.keys(row).filter((k) => k !== 'type');
  const key = d.pick(keys);
  const inner = row[key];
  if (inner !== null && typeof inner === 'object' && d.chance(0.6)) {
    const box = inner as Record<string, unknown>;
    const names = Object.keys(box);
    if (names.length > 0) box[d.pick(names)] = d.pick(bad);
  } else row[key] = d.pick(bad);
  return row as unknown as Act;
}

/** Stored goods anywhere: in stores or on the way. */
function goodsIn(s: Scenario, w: WorldState): number[] {
  const sums = s.goods.map(() => 0);
  for (const site of w.actual.stock) for (const q of site) sums[q.good]! += q.amount;
  for (const t of w.actual.transit) sums[w.receipts.find((r) => r.id === t.receipt)!.good]! += t.amount;
  return sums;
}

function wander(s: Scenario, seed: number, look: (sim: Sim, events: SimEvent[], commands: Command[]) => void): Sim {
  const d = dice(seed);
  const sim = createSim(s, seed);
  // In every other game bots hold all seats but two.
  if (seed % 2 === 0) sim.step(s.seats.slice(2).map((x) => ({ seat: s.seats[0]!.id, round: 0, type: 'setControl', target: x.id, control: 'bot' })));
  for (let i = 0; i < 120 && sim.state.clock.phase !== 'ended'; i += 1) {
    const { round } = sim.state.clock;
    const commands: Command[] = Array.from({ length: d.upTo(6) }, () => {
      const act = anAct(s, sim.state, d);
      return { seat: d.chance(0.85) ? ownerOf(s, sim.state, act, d) : d.pick(s.seats).id, round, ...(d.chance(0.1) ? spoil(act, d) : act) };
    });
    look(sim, sim.step(commands), commands);
    look(sim, sim.step(ready(sim)), []);
  }
  return sim;
}

const SEEDS = Array.from({ length: 8 }, (_, i) => i + 1);

describe.each([['the corridor', corridor], ['the upland', upland]] as const)('random commands on %s', (_, s) => {
  it('make no good from nothing, land each shipment once, and leave whole numbers and no stock below zero', () => {
    const worked = new Map<string, number>();
    const count = (type: string, n: number) => worked.set(type, (worked.get(type) ?? 0) + n);
    for (const seed of SEEDS) {
      const start = goodsIn(s, createSim(s, seed).state);
      const made = s.goods.map(() => 0);
      const landed = new Set<number>();
      wander(s, seed, (sim, events, commands) => {
        checkWorld(sim.state);
        for (const c of commands) count(c.type, 1);
        for (const e of events) {
          if (e.type === 'commandRefused') count(e.command, -1);
          if (e.type === 'techniqueInUse' || e.type === 'voteResult') count(e.type, 1);
          if (e.type === 'deliveryMade') {
            expect(landed.has(e.receipt)).toBe(false);
            landed.add(e.receipt);
          }
          if (e.type !== 'worked') continue;
          const p = s.processes[e.process]!;
          for (const q of p.outputs) made[q.good]! += (q.amount * e.runs) / 1000;
          for (const q of p.inputs) made[q.good]! -= (q.amount * e.runs) / 1000;
        }
        goodsIn(s, sim.state).forEach((now, good) => {
          if (s.goods[good]!.lasts !== 'stored') return;
          // A line carries less than a thousandth over from round to round at each site.
          if (now > start[good]! + made[good]! + s.sites.length) throw new Error(`seed ${seed}, round ${sim.state.clock.round}: ${s.goods[good]!.name} is ${now}, at most ${start[good]! + made[good]!} can be there`);
        });
      });
    }
    // The games were not all refusals: plans changed, kits came into use and the Congress voted.
    expect([...worked].filter(([, n]) => n > 0).length).toBeGreaterThan(9);
    expect(worked.get('techniqueInUse')).toBeGreaterThan(0);
    expect(worked.get('voteResult')).toBeGreaterThan(0);
  }, 60_000);

  it('when refused, leave the hash as it was apart from the turn', () => {
    let refused = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const d = dice(seed + 1000);
      const sim = createSim(s, seed);
      sim.step([{ seat: s.seats[0]!.id, round: 0, type: 'setSpeed', speed: 0 }]);
      for (let i = 0; i < 150 && sim.state.clock.phase !== 'ended'; i += 1) {
        const before = structuredClone(sim.state);
        const act = anAct(s, before, d);
        const events = sim.step([{ seat: d.pick(s.seats).id, round: before.clock.round, ...(d.chance(0.5) ? spoil(act, d) : act) }]);
        if (events.some((e) => e.type === 'commandRefused')) {
          refused += 1;
          expect(events).toHaveLength(1);
          expect(hashBytes(encode({ ...sim.state, clock: { ...sim.state.clock, turn: before.clock.turn } }))).toBe(hashBytes(encode(before)));
          expect(sim.state.clock.turn).toBe(before.clock.turn + 1);
        }
        checkWorld(sim.state);
        if (d.chance(0.15)) sim.step(ready(sim));
      }
    }
    expect(refused).toBeGreaterThan(200);
  }, 60_000);

  it('that are not commands at all never throw', () => {
    const sim = createSim(s, 1);
    const odd = [{}, { seat: 0 }, { seat: 99, round: 0, type: 'ready', stage: 0 }, { seat: 0, round: 0, type: 'toString' }, { seat: 0, round: 0, type: 'constructor' },
      { seat: 0, round: 0, type: 'setOrder' }, { seat: 0, round: 0, type: 'tableDraft', role: 'repair', draft: null }, { seat: 0.5, round: 0, type: 'ready', stage: 0 },
      { seat: 0, round: 0, type: 'setControl', target: 77, control: 'bot' }, { seat: 0, round: 0, type: 'setSpeed', speed: -1 }];
    for (const command of odd) {
      const events = sim.step([command as unknown as Command]);
      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe('commandRefused');
    }
    checkWorld(sim.state);
  });
});
