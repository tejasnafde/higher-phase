// Made-up worlds for measuring how the sim grows. Never part of the game: no
// file under src/ may import this. A world is the grain line laid side by side
// as many times as asked, with its own seats, trains, orders and ground each
// time, joined by a trunk between the junctions, and with chains of extra goods
// up to the ceiling of the design. The same size gives the same world.
import { FIXED_ONE, fx, type Fixed } from '../../src/shared/fixed';
import {
  id, type GoodId, type GroupId, type GroundId, type OrderId, type PathId, type PlotId, type ProcessId, type RegionId, type SeatId, type ServiceId,
  type SiteId, type StretchId, type ClaimId,
} from '../../src/shared/ids';
import type { ConditionEffect, GroupDef, ProcessDef, Scenario, SiteDef } from '../../src/shared/scenario';
import { grainLine as base } from '../../src/shared/scenarios/grain-line';
import { GOOD, GROUP, PROCESS, REGION, SEAT } from '../../src/shared/scenarios/grain-line-ids';
import type { OrderTerms, RotaLine } from '../../src/shared/terms';

export interface WorldSize {
  /** Copies of the four regions of the grain line. */
  tiles: number;
  /** Delegations, a multiple of four: each leads regions of one sort. */
  seats: number;
  /** Goods in all: 9 as today, or 9 and a multiple of three more. */
  goods: number;
  years: number;
  /** How the junctions are joined: one after another in a ring, or a ring with cross lines, as real railways are. */
  links: 'ring' | 'mesh';
}

/** The sizes of docs/research/12-simulation-scale.md, by the number of regions. */
export const SIZES: Record<string, WorldSize> = {
  4: { tiles: 1, seats: 4, goods: 9, years: 4, links: 'ring' },
  16: { tiles: 4, seats: 8, goods: 15, years: 40, links: 'ring' },
  64: { tiles: 16, seats: 12, goods: 27, years: 40, links: 'ring' },
  152: { tiles: 38, seats: 16, goods: 39, years: 40, links: 'ring' },
  300: { tiles: 75, seats: 16, goods: 39, years: 40, links: 'ring' },
};

/** What each region of the extra goods' economy adds: a mine, a works, a kitchen and the people who run them. */
const EXTRA_SITES = 3;

export function madeWorld(size: WorldSize): Scenario {
  const { tiles, seats, goods, years, links } = size;
  const map = base.map!;
  if (seats % 4 !== 0 || seats > tiles * 4) throw new RangeError('seats go by four, one set for a tile at most');
  if ((goods - base.goods.length) % 3 !== 0) throw new RangeError('goods come in chains of three');
  const chains = (goods - base.goods.length) / 3;
  const n = {
    region: base.regions.length, site: base.sites.length, group: base.groups.length, path: base.paths.length, service: base.services.length,
    order: base.orders.length, ground: map.grounds.length, plot: map.plots.length, stretch: map.stretches.length,
  };
  const all = <T>(make: (t: number) => T[]): T[] => Array.from({ length: tiles }, (_, t) => make(t)).flat();
  const R = (t: number, x: RegionId) => id<RegionId>(t * n.region + x);
  const S = (t: number, x: SiteId) => id<SiteId>(t * n.site + x);
  const G = (t: number, x: GroupId) => id<GroupId>(t * n.group + x);
  const P = (t: number, x: PathId) => id<PathId>(t * n.path + x);
  const V = (t: number, x: ServiceId) => id<ServiceId>(t * n.service + x);
  const O = (t: number, x: OrderId) => id<OrderId>(t * n.order + x);
  const D = (t: number, x: GroundId) => id<GroundId>(t * n.ground + x);
  const L = (t: number, x: PlotId) => id<PlotId>(t * n.plot + x);
  const X = (t: number, x: StretchId) => id<StretchId>(t * n.stretch + x);
  const C = (t: number, x: SeatId) => id<SeatId>((t % (seats / 4)) * 4 + x);
  const move = (t: number, p: { x: number; y: number }) => ({ x: p.x + t * 40000, y: p.y });
  const name = (t: number, text: string) => (t === 0 ? text : `${text} ${t + 1}`);

  // The extra goods: from the ground, worked up, and used by people.
  const G0 = base.goods.length;
  const P0 = base.processes.length;
  const raw = (k: number) => id<GoodId>(G0 + k * 3);
  const half = (k: number) => id<GoodId>(G0 + k * 3 + 1);
  const ware = (k: number) => id<GoodId>(G0 + k * 3 + 2);
  const extraProcess = (k: number, step: number): ProcessDef => ({
    id: id<ProcessId>(P0 + k * 3 + step), key: `made${k}${step}`, name: `Made process ${k}.${step}`, kind: 'work',
    inputs: step === 0 ? [] : [{ good: step === 1 ? raw(k) : half(k), amount: FIXED_ONE }], outputs: [{ good: id<GoodId>(G0 + k * 3 + step), amount: FIXED_ONE }],
    shifts: [{ kind: 'assigned', skill: null, shifts: fx(2) }], ecology: [], season: [], takes: 1, trains: [], note: '',
  });
  const regions = tiles * n.region;
  const chainOf = (region: number) => (region + Math.floor(region / 4)) % Math.max(1, chains);
  const S0 = tiles * n.site;
  const N0 = tiles * n.group;
  const own = (region: number, k: number) => id<SiteId>(S0 + region * EXTRA_SITES + k);
  const farm = base.sites[0]!;
  const junction = (t: number) => R(t, REGION.junction);
  const extraSites = (region: number): SiteDef[] => {
    const k = chainOf(region);
    const at = { x: Math.floor(region / 4) * 40000 + (region % 4) * 900, y: 14000 };
    const one = (i: number, kind: SiteDef['kind'], capacity: SiteDef['capacity'], stock: SiteDef['stock']): SiteDef => ({
      ...farm, id: own(region, i), key: `made${region}.${i}`, name: `Made site ${region}.${i}`, region: id<RegionId>(region), kind, capacity, stock, reserves: [], at,
    });
    return [
      one(0, 'mine', [{ process: id<ProcessId>(P0 + k * 3), runs: FIXED_ONE }], [{ good: raw(k), amount: FIXED_ONE }]),
      one(1, 'works', [1, 2].map((x) => ({ process: id<ProcessId>(P0 + k * 3 + x), runs: FIXED_ONE })), [{ good: half(k), amount: FIXED_ONE }, { good: ware(k), amount: FIXED_ONE }]),
      one(2, 'kitchen', [{ process: PROCESS.localKitchen, runs: fx(2) }], []),
    ];
  };
  const line = (sex: 'women' | 'men', kind: RotaLine['kind'], site: SiteId | null, shifts: number): RotaLine => ({ sex, kind, site, process: null, shifts: fx(shifts) });
  /** A junction is also sent the ware of the junction before it. */
  const sent = (t: number) => chainOf(junction((t + tiles - 1) % tiles));
  const extraGroup = (region: number): GroupDef => {
    const k = chainOf(region);
    const t = Math.floor(region / 4);
    const needs = [{ good: GOOD.meals, perRound: fx(2), floor: fx(2) }, { good: ware(k), perRound: fx(0.4), floor: fx(0.2) }];
    if (region % 4 === REGION.junction && tiles > 1 && sent(t) !== k) needs.push({ good: ware(sent(t)), perRound: fx(0.2), floor: fx(0.1) });
    return {
      ...base.groups[GROUP.owners]!, id: id<GroupId>(N0 + region), key: `made${region}`, name: `Made group ${region}`, region: id<RegionId>(region),
      crews: { women: fx(2), men: fx(2) }, dependants: fx(3), needs: needs.sort((a, b) => a.good - b.good),
      week: [
        line('women', 'assigned', own(region, 2), 6), line('women', 'household', null, 5), line('women', 'care', null, 4),
        line('men', 'assigned', own(region, 0), 2), line('men', 'assigned', own(region, 1), 4), line('men', 'household', null, 2), line('men', 'care', null, 2),
      ],
    };
  };

  // The trunk between tiles.
  const pairs: [number, number][] = [];
  const join = (a: number, b: number) => { if (a !== b && !pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) pairs.push([a, b]); };
  for (let t = 0; t < tiles; t += 1) join(t, (t + 1) % tiles);
  if (links === 'mesh') for (let t = 0; t < tiles; t += 1) join(t, (t + Math.max(2, Math.floor(Math.sqrt(tiles)))) % tiles);
  const trunk = (i: number) => id<PathId>(tiles * n.path + i);
  const trunkBetween = (a: number, b: number) => trunk(pairs.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a)));
  const nextTile = tiles > 1 ? Array.from({ length: tiles }, (_, t) => ({ from: t, to: (t + 1) % tiles })) : [];

  const terms = (t: number, x: OrderTerms): OrderTerms => (x.kind === 'delivery' || x.kind === 'travel'
    ? { ...x, from: R(t, x.from), to: R(t, x.to), service: V(t, x.service) } : x);
  const effect = (t: number, e: ConditionEffect): ConditionEffect[] => {
    if (e.kind === 'closes' || e.kind === 'damages') return [{ ...e, stretch: X(t, e.stretch) }];
    return t === 0 ? [e] : [];
  };

  return {
    ...base,
    key: `made${regions}`, title: `Made world of ${regions} regions`, premise: base.premise,
    length: { ...base.length, years, planPeriodYears: years > 4 ? 5 : base.length.planPeriodYears },
    seats: Array.from({ length: seats }, (_, i) => {
      const like = base.seats[i % 4]!;
      const mine = Array.from({ length: tiles }, (_x, t) => t).filter((t) => t % (seats / 4) === Math.floor(i / 4));
      return { ...like, id: id<SeatId>(i), key: name(Math.floor(i / 4), like.key), name: name(Math.floor(i / 4), like.name), regions: mine.map((t) => R(t, like.regions[0]!)), firstSite: S(mine[0]!, like.firstSite) };
    }),
    regions: all((t) => base.regions.map((r) => ({ ...r, id: R(t, r.id), key: name(t, r.key), name: name(t, r.name), seat: C(t, r.seat), at: move(t, r.at) }))),
    sites: [
      ...all((t) => base.sites.map((x) => ({ ...x, id: S(t, x.id), key: name(t, x.key), name: name(t, x.name), region: R(t, x.region), at: move(t, x.at) }))),
      ...(chains > 0 ? Array.from({ length: regions }, (_, r) => extraSites(r)).flat() : []),
    ],
    goods: [
      ...base.goods,
      ...Array.from({ length: chains }, (_, k) => [raw(k), half(k), ware(k)].map((g, step) => ({
        ...base.goods[GOOD.masonry]!, id: g, key: `made${k}${step}`, name: `Made good ${k}.${step}`, sector: step === 2 ? 'consumption' as const : 'basicIndustry' as const,
      }))).flat(),
    ],
    processes: [
      ...base.processes,
      ...Array.from({ length: chains }, (_, k) => [0, 1, 2].map((step) => extraProcess(k, step))).flat(),
    ],
    groups: [
      ...all((t) => base.groups.map((g): GroupDef => ({
        ...g, id: G(t, g.id), key: name(t, g.key), name: name(t, g.name), region: R(t, g.region), week: g.week.map((l) => ({ ...l, site: l.site === null ? null : S(t, l.site) })),
        ...(g.comes ? { comes: { ...g.comes, service: V(t, g.comes.service) } } : {}),
      }))),
      ...(chains > 0 ? Array.from({ length: regions }, (_, r) => extraGroup(r)) : []),
    ],
    paths: [
      ...all((t) => base.paths.map((p) => ({ ...p, id: P(t, p.id), key: name(t, p.key), name: name(t, p.name), ends: [R(t, p.ends[0]), R(t, p.ends[1])] as [RegionId, RegionId] }))),
      ...pairs.map(([a, b], i) => ({ id: trunk(i), key: `trunk${i}`, name: `Made trunk ${i}`, kind: 'rail' as const, ends: [junction(a), junction(b)] as [RegionId, RegionId], freightSlots: fx(10), passengerSeats: fx(2), ecologyPerSlot: [] })),
    ],
    services: [
      ...all((t) => base.services.map((v) => ({ ...v, id: V(t, v.id), key: name(t, v.key), name: name(t, v.name), route: v.route.map((p) => P(t, p)), from: R(t, v.from), to: R(t, v.to) }))),
      ...nextTile.map(({ from, to }, i) => ({
        id: id<ServiceId>(tiles * n.service + i), key: `through${i}`, name: `Through train ${i}`, route: [trunkBetween(from, to)], from: junction(from), to: junction(to), window: 0,
        freightSlots: fx(2), passengerSeats: 0 as Fixed, priority: false,
      })),
    ],
    orders: [
      ...all((t) => base.orders.map((o) => ({
        ...o, id: O(t, o.id), title: name(t, o.title), giver: C(t, o.giver), recipient: o.recipient === null ? null : C(t, o.recipient), terms: terms(t, o.terms), claim: o.claim === null ? null : id<ClaimId>(t),
      }))),
      ...(chains > 0 ? nextTile.map(({ from, to }, i) => ({
        id: id<OrderId>(tiles * n.order + i), title: `Wares ${i}`, giver: C(from, SEAT.junction), recipient: C(to, SEAT.junction),
        terms: { kind: 'delivery' as const, good: ware(chainOf(junction(from))), from: junction(from), to: junction(to), service: id<ServiceId>(tiles * n.service + i), byRound: [0.2, 0.2, 0.2, 0.2].map(fx) },
        basis: 'voluntary' as const, firstRound: 0, lastRound: null, claim: null,
      })) : []),
    ],
    // One freight budget and one water table for all, with limits as many times as large. A process and a building
    // type name the stock they draw on, so a table for each district would need its own copy of every crop and well.
    stocks: base.stocks.map((x) => ({ ...x, limit: (x.limit * tiles) as Fixed, regions: x.regions.length === 0 ? [] : all((t) => x.regions.map((r) => R(t, r))) })),
    claims: all((t) => base.claims.map((c) => ({ ...c, id: id<ClaimId>(t), from: R(t, c.from), to: R(t, c.to) }))),
    proposals: all((t) => base.proposals.map((p) => ({
      ...p, key: name(t, p.key), site: S(t, p.site),
      when: p.when.kind === 'wagonWaits' ? { ...p.when, service: V(t, p.when.service) } : p.when, effect: p.effect.kind === 'clearsWaitingWagon' ? { ...p.effect, service: V(t, p.effect.service) } : p.effect,
    }))),
    congress: { ...base.congress, everyYears: years > 4 ? 5 : base.congress.everyYears, sessions: years > 4 ? null : base.congress.sessions },
    win: {
      through: { kind: 'years', years: [years - 1, years] },
      conditions: base.win.conditions.map((k) => (k.kind === 'groupWeekCut' ? { ...k, groups: all((t) => k.groups.map((g) => ({ ...g, group: G(t, g.group) }))) } : k)),
    },
    conditions: base.conditions!.map((d) => ({ ...d, steps: d.steps.map((x) => ({ ...x, effects: x.effects.flatMap((e) => all((t) => effect(t, e))) })) })),
    map: {
      ...map,
      grounds: all((t) => map.grounds.map((g) => ({ ...g, id: D(t, g.id), key: name(t, g.key), name: name(t, g.name), region: R(t, g.region), at: move(t, g.at) }))),
      plots: all((t) => map.plots.map((p) => ({
        ...p, id: L(t, p.id), key: name(t, p.key), name: name(t, p.name), ground: D(t, p.ground), site: S(t, p.site), holder: { ...p.holder, group: p.holder.group === null ? null : G(t, p.holder.group) },
        serves: p.serves.map((g) => G(t, g)), yields: p.yields.map((y) => ({ ...y, site: S(t, y.site) })),
      }))),
      stretches: all((t) => map.stretches.map((x) => ({ ...x, id: X(t, x.id), name: name(t, x.name), path: P(t, x.path), site: S(t, x.site), at: [move(t, x.at[0]), move(t, x.at[1])] as typeof x.at }))),
      buildings: all((t) => map.buildings.map((b) => ({ ...b, spot: { ...b.spot, ground: D(t, b.spot.ground) } }))),
      tracks: all((t) => map.tracks.map((x) => ({ ...x, spot: { ...x.spot, ground: D(t, x.spot.ground) } }))),
    },
  };
}
