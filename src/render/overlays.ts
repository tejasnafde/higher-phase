// What the map says over the land when the player asks it one question: load
// against slots, hours, who goes without. It is worked out from the state and
// from nothing else. Two things carry each answer, so that none hangs on
// colour: the pattern a place is printed in, and a pile of blocks that can be
// counted. Pure; print.ts and piles.ts draw what comes out of here.
import { roundOfYear } from '../shared/calendar';
import { FIXED_ZERO, sum, toNumber, type Fixed } from '../shared/fixed';
import { buildingCells, loadingOf, stretchSlots, terrainAt } from '../shared/ground';
import type { GroundId, GroupId, PathId, RegionId, SiteId } from '../shared/ids';
import type { Frame } from '../shared/net';
import type { MapOverlay } from '../shared/view';
import type { Cell, GroundDef, Holder, ProjectState, Terrain } from '../shared/works';
import { blocks, colour, Ink, outline, type Colour, type Pattern } from './ink';
import { cellsRect, flatOf, groundRect, middle, plotRect, type Flat, type Rect } from './place';
import { cellsOf, placeOf } from './places';

/** Blocks on one another: `count` full ones, the last of them cut, and empty frames up to `of`. */
export interface Pile extends Flat {
  count: number;
  of: number;
  colour: Colour;
  pattern: Extract<Pattern, 'flat' | 'hatch' | 'crossHatch' | 'dots' | 'crosses' | 'waves'>;
  /** Its place in the row of piles that share a spot, in widths of a pile. */
  shift: number;
  /** Shown over a district, over the whole line, or at both. */
  at: 'near' | 'far' | 'both';
}
export interface Overlay { ink: Ink; piles: Pile[] }

const RED = colour('#b8281c');
const BLUE = colour('#2f6187');
const OCHRE = colour('#d39a2c');
const GREEN = colour('#499768');
const PAPER = colour('#ece0c4');
const DARK = colour('#2b2a28');

/** The most blocks a pile is given; what goes beyond is said by the legend. */
export const MOST = 12;
/** Shifts to one block in the overlay of hours. A crew that works six days of one shift has three. */
export const SHIFTS = 2;
/** Shifts a week from which hours are long, and from which they are two weeks in one. */
export const LONG = [7, 11] as const;

type Bare = Omit<Pile, 'x' | 'z' | 'shift'>;

export function overlayOf(kind: MapOverlay, frame: Frame, lines: readonly (readonly Flat[])[]): Overlay {
  const ink = new Ink();
  const piles: Pile[] = [];
  const { scenario, state } = frame;
  const { map } = scenario;
  const { works } = state;
  if (kind === 'none') return { ink, piles };
  const inYear = roundOfYear(scenario.length, state.clock.round) - 1;

  /** Piles that share a spot, laid in a row when all are known. */
  const spots = new Map<string, { at: Flat; row: Bare[] }>();
  const pile = (at: Flat | null, p: Bare): void => {
    if (!at || (p.count <= 0 && p.of <= 0)) return;
    const key = `${Math.round(at.x)},${Math.round(at.z)}`;
    const spot = spots.get(key);
    if (spot) spot.row.push(p); else spots.set(key, { at, row: [p] });
  };
  const near = (at: Flat | null, count: number, of: number, c: Colour, pattern: Pile['pattern']): void => pile(at, { count, of, colour: c, pattern, at: 'near' });
  const far = (region: RegionId, count: number, of: number, c: Colour, pattern: Pile['pattern'], both = false): void => pile(regionAt(region), { count, of, colour: c, pattern, at: both ? 'both' : 'far' });

  const regionAt = (id: RegionId): Flat | null => placeOf({ kind: 'region', region: id }, frame);
  const siteAt = (id: SiteId): Flat | null => placeOf({ kind: 'site', site: id }, frame);
  const groundOf = (id: GroundId): GroundDef | undefined => map?.grounds[id];
  const plotsOf = (own: (p: { site: SiteId; holder: Holder; serves: readonly GroupId[] }) => boolean): Rect[] =>
    (map?.plots ?? []).filter(own).flatMap((p) => { const g = groundOf(p.ground); return g ? [plotRect(g, p)] : []; });
  /** Where a group lives: what it holds, else what serves it, else its region. */
  const homesOf = (id: GroupId): Rect[] => { const own = plotsOf((p) => p.holder.group === id); return own.length > 0 ? own : plotsOf((p) => p.serves.includes(id)).slice(0, 1); };
  const groupAt = (id: GroupId): Flat | null => { const own = homesOf(id)[0]; return own ? middle(own) : placeOf({ kind: 'group', group: id }, frame); };
  const land = (r: Rect, c: Colour, pattern: Pattern, strength = 0.62): void => { ink.fill(r, c, pattern, strength); ink.edge(r, 3, 1.6, c, 'solid', 0.9); };
  /** Where nothing is drawn of a place, a disc stands for it. */
  const spotLit = (at: Flat | null, c: Colour, pattern: Pattern): void => { if (at) { ink.disc(at, 210, c, pattern, 0.6); ink.ring(at, 210, 5, 2, c, 'solid', 0.9); } };
  const cellsLit = (ground: GroundDef, cells: readonly Cell[], c: Colour, pattern: Pattern, edge: Pattern = 'solid', strength = 0.7): void => {
    for (const b of blocks(cells)) ink.fill(cellsRect(ground, b.x, b.y, b.w, b.d), c, pattern, strength, 0.45);
    for (const [x0, y0, x1, y1] of outline(cells)) { const [a, b] = [cellsRect(ground, x0, y0), cellsRect(ground, x1, y1)]; ink.line([{ x: a.x0, z: a.z0 }, { x: b.x0, z: b.z0 }], 4, 2.2, c, edge); }
  };
  const terrainOf = (ground: GroundDef, kinds: readonly Terrain[]): Cell[] => ground.rows.flatMap((row, y) => Array.from(row, (_, x) => ({ x, y })).filter((c) => { const t = terrainAt(ground, c.x, c.y); return t !== null && kinds.includes(t); }));
  const lineOf = (path: PathId): readonly (readonly Flat[])[] => {
    const own = (map?.stretches ?? []).filter((s) => s.path === path).flatMap((s) => { const l = lines[s.id]; return l ? [l] : []; });
    if (own.length > 0) return own;
    const ends = scenario.paths[path]?.ends.map(regionAt);
    return ends?.[0] && ends[1] ? [[ends[0], ends[1]]] : [];
  };
  const total = (list: readonly { amount: Fixed }[]): number => toNumber(sum(list.map((l) => l.amount)));

  switch (kind) {
    case 'freight': freight(); break;
    case 'weeks': weeks(); break;
    case 'needs': needs(); break;
    case 'meals': meals(); break;
    case 'water': water(); break;
    case 'land': holders(); break;
    case 'works': projects(); break;
    case 'ecology': ecology(); break;
    case 'authority': authority(); break;
    case 'causes': causes(); break;
    case 'technique': technique(); break;
  }
  for (const { at, row } of spots.values()) {
    // What is seen from near and what is seen from far never stand in one row.
    for (const level of ['near', 'far'] as const) {
      const own = row.filter((p) => p.at === level || p.at === 'both');
      own.forEach((p, i) => { if (p.at !== 'both' || level === 'near') piles.push({ ...p, x: at.x, z: at.z, shift: (i - (own.length - 1) / 2) * 1.3 }); });
    }
  }
  return { ink, piles };

  /** What each service carries in this round by the orders that run: slots by path, and what is loaded or unloaded in each region. */
  function booked(): { path: Map<PathId, number>; region: Map<RegionId, number> } {
    const path = new Map<PathId, number>();
    const region = new Map<RegionId, number>();
    for (const o of state.orders) {
      const t = o.terms;
      if (o.status === 'ended' || o.status === 'suspended' || state.clock.round < o.firstRound || (o.lastRound !== null && state.clock.round > o.lastRound)) continue;
      const slots = t.kind === 'delivery' ? t.byRound[inYear] ?? FIXED_ZERO : t.kind === 'kit' ? scenario.kitTypes[t.kitType]?.freightSlots ?? FIXED_ZERO : FIXED_ZERO;
      const service = t.kind === 'delivery' || t.kind === 'kit' ? t.service : null;
      const def = service === null ? undefined : scenario.services[service];
      if (service === null || !def || slots <= 0 || !state.services[service]?.runs) continue;
      for (const p of state.services[service]?.route ?? def.route) path.set(p, (path.get(p) ?? 0) + toNumber(slots));
      for (const r of [def.from, def.to]) region.set(r, (region.get(r) ?? 0) + toNumber(slots));
    }
    return { path, region };
  }

  /** The bed of a line as wide as what can pass, and on it a line as wide as what does. */
  function freight(): void {
    const load = booked();
    const lay = (line: readonly Flat[], can: number, has: number, closed: boolean): void => {
      const wide = (n: number): number => Math.min(30, 3 + n * 3.2);
      ink.line(line, 12, wide(can) + 4, DARK, 'solid', 0.75, 1.2);
      ink.line(line, 8, wide(can), PAPER, 'solid', 0.95, 1.3);
      if (closed) { ink.line(line, 10, wide(can), RED, 'ticks', 1, 1.6); return; }
      if (has <= 0) return;
      const share = can > 0 ? has / can : 2;
      if (share > 1.001) ink.line(line, 10, wide(has) + 3, RED, 'ticks', 1, 1.6);
      else ink.line(line, 6, wide(has), share >= 0.8 ? OCHRE : BLUE, share >= 0.8 ? 'dashed' : 'solid', 1, 1.5);
    };
    for (const p of scenario.paths) {
      const now = state.paths[p.id];
      const own = (map?.stretches ?? []).filter((s) => s.path === p.id);
      const has = load.path.get(p.id) ?? 0;
      const closed = (now?.closedBy ?? null) !== null;
      if (own.length === 0) for (const l of lineOf(p.id)) lay(l, toNumber(now?.freightSlots ?? p.freightSlots), has, closed);
      for (const s of own) lay(lines[s.id] ?? s.at.map(flatOf), toNumber(stretchSlots(s, works?.stretches.find((k) => k.id === s.id) ?? { tracks: s.tracks, loops: s.loops })), has, closed);
    }
    for (const g of map?.grounds ?? []) {
      const can = works ? toNumber(loadingOf(scenario, works, g.id)) : 0;
      const has = load.region.get(g.region) ?? 0;
      const look: [Colour, Pile['pattern']] = has > can + 0.001 ? [RED, 'crosses'] : has >= can * 0.8 ? [OCHRE, 'hatch'] : [BLUE, 'flat'];
      cellsLit(g, terrainOf(g, ['line']), ...look, 'solid', 0.7);
      far(g.region, has, can, ...look, true);
    }
  }

  /** Women and men apart, for each group where it lives. */
  function weeks(): void {
    const longest = new Map<RegionId, { women: number; men: number }>();
    for (const g of scenario.groups) {
      const week = state.groups[g.id]?.weekPerCrew;
      if (!week) continue;
      const [women, men] = [g.crews.women > 0 ? toNumber(week.women) : 0, g.crews.men > 0 ? toNumber(week.men) : 0];
      const most = Math.max(women, men);
      const at = groupAt(g.id);
      const look: [Colour, Pattern] = most >= LONG[1] ? [RED, 'crossHatch'] : most >= LONG[0] ? [OCHRE, 'hatch'] : [GREEN, 'dots'];
      const homes = homesOf(g.id);
      for (const r of homes) land(r, ...look);
      if (homes.length === 0) spotLit(at, ...look);
      near(at, women / SHIFTS, 0, RED, 'flat');
      near(at, men / SHIFTS, 0, BLUE, 'hatch');
      const l = longest.get(g.region) ?? { women: 0, men: 0 };
      longest.set(g.region, { women: Math.max(l.women, women), men: Math.max(l.men, men) });
    }
    for (const [region, l] of longest) { far(region, l.women / SHIFTS, 0, RED, 'flat'); far(region, l.men / SHIFTS, 0, BLUE, 'hatch'); }
  }

  /** What was missed stands as blocks; what the preview sees coming stands as empty frames. */
  function needs(): void {
    const all = new Map<RegionId, [now: number, next: number]>();
    for (const g of scenario.groups) {
      const now = total(state.groups[g.id]?.missed ?? []);
      const next = toNumber(sum([...state.shortages, ...(works?.stalls ?? [])].flatMap((c) => c.goesWithout.filter((w) => w.group === g.id).map((w) => w.short))));
      const at = groupAt(g.id);
      const homes = homesOf(g.id);
      const look: [Colour, Pattern] = now > 0 ? [RED, 'crosses'] : next > 0 ? [OCHRE, 'hatch'] : [GREEN, 'dots'];
      for (const r of homes) land(r, ...look, now > 0 ? 0.75 : next > 0 ? 0.6 : 0.3);
      if (homes.length === 0) spotLit(at, ...look);
      // One block for a quarter of a district's need, and never less than a visible one for people who go without.
      const cut = (n: number): number => (n > 0 ? Math.max(0.5, n * 4) : 0);
      near(at, cut(now), cut(now) + cut(next), now > 0 ? RED : OCHRE, 'crosses');
      const a = all.get(g.region) ?? [0, 0];
      all.set(g.region, [a[0] + cut(now), a[1] + cut(next)]);
    }
    for (const [region, [now, next]] of all) far(region, now, now + next, now > 0 ? RED : OCHRE, 'crosses');
  }

  /** Cooked at home beside cooked in common, where the pots stand. */
  function meals(): void {
    const all = new Map<RegionId, [home: number, common: number]>();
    const good = scenario.goods.find((g) => g.key === 'meals');
    for (const r of state.planned.runs) {
      const def = scenario.processes[r.process];
      const made = def && good ? (toNumber(r.byRound[inYear] ?? FIXED_ZERO) * total(def.outputs.filter((o) => o.good === good.id))) : 0;
      const site = scenario.sites[r.site];
      if (!def || !site || made <= 0 || def.kind === 'household') continue;
      const own = plotsOf((p) => p.site === r.site);
      for (const rect of own) land(rect, BLUE, 'flat', 0.5);
      if (own.length === 0) spotLit(siteAt(r.site), BLUE, 'flat');
      near(siteAt(r.site), made, 0, BLUE, 'flat');
      const a = all.get(site.region) ?? [0, 0];
      a[1] += made;
      all.set(site.region, a);
    }
    // Cooking at home stands on no plan of work, only in the hours of those who do it.
    for (const g of scenario.groups) {
      let made = 0;
      for (const line of state.groups[g.id]?.week ?? []) {
        const def = line.process === null ? undefined : scenario.processes[line.process];
        const out = def?.kind === 'household' && good ? total(def.outputs.filter((o) => o.good === good.id)) : 0;
        const shifts = def ? def.shifts.reduce((a, s) => a + toNumber(s.shifts), 0) : 0;
        if (out > 0 && shifts > 0) made += (toNumber(line.shifts) / shifts) * out;
      }
      if (made <= 0) continue;
      const homes = homesOf(g.id);
      for (const rect of homes) land(rect, OCHRE, 'hatch', 0.5);
      if (homes.length === 0) spotLit(groupAt(g.id), OCHRE, 'hatch');
      near(groupAt(g.id), made, 0, OCHRE, 'hatch');
      const a = all.get(g.region) ?? [0, 0];
      a[0] += made;
      all.set(g.region, a);
    }
    for (const b of works?.buildings ?? []) {
      const type = map?.buildingTypes[b.type];
      const g = groundOf(b.spot.ground);
      if (type?.menu === 'kitchens' && g) cellsLit(g, buildingCells(type, b.spot), BLUE, b.idle ? 'dots' : 'flat', b.idle ? 'dashed' : 'double', 0.85);
    }
    for (const g of scenario.groups) {
      const missed = good ? total((state.groups[g.id]?.missed ?? []).filter((m) => m.good === good.id)) : 0;
      if (missed > 0) near(groupAt(g.id), Math.max(0.5, missed), 0, RED, 'crosses');
    }
    for (const [region, [home, common]] of all) { far(region, home, 0, OCHRE, 'hatch'); far(region, common, 0, BLUE, 'flat'); }
  }

  /** How near a stock is to its limit, as ten blocks of which so many are used up. */
  function used(id: number, region: RegionId, both: boolean): void {
    const def = scenario.stocks[id];
    const now = state.stocks[id];
    if (!def || !now) return;
    const limit = toNumber(def.limit);
    const level = toNumber(now.level);
    const share = def.dangerIs === 'above' ? (limit > 0 ? level / limit : 1) : level > 0 ? limit / level : 1;
    const bad = !now.insideLimit || share > 1;
    far(region, Math.max(0, share) * 10, 10, bad ? RED : share > 0.75 ? OCHRE : BLUE, bad ? 'crosses' : def.counts === 'level' ? 'waves' : 'hatch', both);
  }
  function water(): void {
    const level = scenario.stocks.filter((s) => s.counts === 'level');
    for (const s of level) for (const r of s.regions) used(s.id, r, true);
    // Pumped for, this year: which regions, and how much of it.
    const pumps = new Set(state.planned.runs.filter((r) => r.byRound.some((n) => n > 0) && scenario.processes[r.process]?.ecology.some((e) => e.amount > 0 && level.some((s) => s.id === e.stock))).map((r) => scenario.sites[r.site]?.region));
    for (const g of map?.grounds ?? []) {
      cellsLit(g, terrainOf(g, ['canal', 'water']), BLUE, 'waves', 'solid', 0.8);
      if (pumps.has(g.region)) for (const b of blocks(terrainOf(g, ['field']))) ink.fill(cellsRect(g, b.x, b.y, b.w, b.d), OCHRE, 'hatch', 0.34);
    }
    for (const b of works?.buildings ?? []) {
      const type = map?.buildingTypes[b.type];
      const g = groundOf(b.spot.ground);
      if (!type || !g) continue;
      const gives = type.uses.flatMap((u) => u.effects).filter((e) => e.kind === 'ecology' && level.some((s) => s.id === e.stock)).reduce((a, e) => a + (e.kind === 'ecology' ? e.amount : 0), 0);
      if (gives === 0) continue;
      const cells = buildingCells(type, b.spot);
      cellsLit(g, cells, gives < 0 ? GREEN : RED, gives < 0 ? 'dots' : 'crossHatch', b.use === null ? 'dashed' : 'double', 0.85);
      const first = cells[0];
      if (first && b.use !== null) ink.ring(middle(cellsRect(g, first.x, first.y)), 130, 6, 3, gives < 0 ? GREEN : RED, gives < 0 ? 'dashed' : 'ticks');
    }
  }

  function holders(): void {
    const LOOK: Record<Holder['kind'], [Colour, Pattern]> = { public: [BLUE, 'flat'], commons: [GREEN, 'dots'], cooperative: [OCHRE, 'hatch'], households: [RED, 'crossHatch'] };
    for (const p of map?.plots ?? []) { const g = groundOf(p.ground); if (g) land(plotRect(g, p), ...LOOK[p.holder.kind], 0.58); }
    // What was built, and what is marked out, takes its cells out of that land.
    const taken = (g: GroundDef | undefined, cells: readonly Cell[], stands: boolean): void => { if (g) cellsLit(g, cells, DARK, stands ? 'crosses' : 'dots', stands ? 'solid' : 'dashed', 0.6); };
    for (const b of works?.buildings ?? []) { const type = map?.buildingTypes[b.type]; if (type) taken(groundOf(b.spot.ground), buildingCells(type, b.spot), true); }
    for (const p of works?.projects ?? []) { const c = cellsOf(p.what, frame); if (c) taken(groundOf(c.ground), c.cells, false); }
    const FORM = { public: 'public', cooperative: 'cooperative', smallholder: 'households', unsettled: 'commons' } as const;
    for (const r of state.regions) for (const t of r.tenure) {
      const [c, pattern] = LOOK[FORM[t.form]];
      far(r.id, toNumber(t.share) * 10, 0, t.form === 'unsettled' ? PAPER : c, t.form === 'unsettled' ? 'flat' : pattern as Pile['pattern'], !map);
    }
  }

  /** The stages of a project as blocks, and what holds it up by the pattern. */
  function projects(): void {
    const LOOK: Record<ProjectState['status'], [Colour, Pile['pattern'], Pattern]> = { surveyed: [PAPER, 'dots', 'dashed'], building: [BLUE, 'hatch', 'solid'], stalled: [RED, 'crosses', 'ticks'], paused: [OCHRE, 'dots', 'dashDot'] };
    const all = new Map<RegionId, [on: number, stalled: number]>();
    for (const p of works?.projects ?? []) {
      const [c, pattern, edge] = LOOK[p.status];
      const own = cellsOf(p.what, frame);
      const g = own && groundOf(own.ground);
      if (own && g) cellsLit(g, own.cells, c, pattern, edge, 0.8);
      else if (p.what.kind === 'line' && p.what.place.kind === 'stretch') ink.line(lines[p.what.place.stretch] ?? [], 14, 7, c, edge === 'solid' ? 'dashed' : edge, 1, 1.4);
      const stages = p.what.kind === 'building' ? map?.buildingTypes[p.what.type]?.stages : p.what.kind === 'line' ? map?.lineWorks[p.what.work]?.stages : undefined;
      const now = stages?.[p.stage];
      const work = now ? now.shifts.reduce((a, s) => a + toNumber(s.shifts), 0) : 0;
      const in_ = work > 0 ? Math.min(1, toNumber(p.done) / work) : 0;
      near(placeOf({ kind: 'project', project: p.id }, frame, { lines, train: () => null }), p.stage + in_, stages?.length ?? 1, c, pattern);
      const region = scenario.sites[p.site]?.region;
      if (region === undefined) continue;
      const a = all.get(region) ?? [0, 0];
      a[p.status === 'stalled' ? 1 : 0] += 1;
      all.set(region, a);
    }
    for (const [region, [on, stalled]] of all) { far(region, on, 0, BLUE, 'hatch'); far(region, stalled, 0, RED, 'crosses'); }
  }

  function ecology(): void {
    for (const s of scenario.stocks) for (const r of s.regions.length > 0 ? s.regions : scenario.regions.slice(0, 1).map((k) => k.id)) used(s.id, r, true);
    for (const g of map?.grounds ?? []) {
      const own = scenario.stocks.filter((s) => s.regions.includes(g.region));
      if (own.length > 0) { const bad = own.some((s) => state.stocks[s.id]?.insideLimit === false); land(groundRect(g), bad ? RED : GREEN, bad ? 'crosses' : 'dots', 0.4); }
    }
  }

  /** Bodies the people there can recall, beside the reach of force. */
  function authority(): void {
    for (const r of state.regions) {
      const own = scenario.sites.filter((s) => s.region === r.id);
      const recall = own.filter((s) => state.sites[s.id]?.governance.recallable).length + state.offices.filter((o) => o.open && o.region === r.id && o.recallable).length;
      const whole = own.length + state.offices.filter((o) => o.open && o.region === r.id).length;
      far(r.id, recall, whole, BLUE, 'flat', true);
      far(r.id, toNumber(r.coerciveReach), 0, RED, 'crossHatch', true);
      for (const s of own) {
        const free = state.sites[s.id]?.governance.recallable === true;
        const plots = plotsOf((p) => p.site === s.id);
        for (const rect of plots) land(rect, free ? BLUE : RED, free ? 'dots' : 'crossHatch', 0.5);
        if (plots.length === 0 && !map) spotLit(siteAt(s.id), free ? BLUE : RED, free ? 'dots' : 'crossHatch');
      }
    }
  }

  /** Causes that are open, and in frames those that were settled. */
  function causes(): void {
    for (const r of scenario.regions) {
      const own = state.causes.filter((c) => c.region === r.id);
      const open = own.filter((c) => c.settledRound === null).length;
      far(r.id, open, own.length, RED, 'crosses', true);
      const g = map?.grounds.find((k) => k.region === r.id);
      if (g && open > 0) land(groundRect(g), RED, 'crosses', 0.34);
    }
    for (const b of state.bands) if (b.status === 'active') { if (b.holds !== null) for (const l of lineOf(b.holds)) ink.line(l, 14, 9, RED, 'ticks', 1, 1.6); else spotLit(regionAt(b.region), RED, 'crossHatch'); }
  }

  /** Places for kits: filled where one is in use, cut where one is being fitted. */
  function technique(): void {
    const all = new Map<RegionId, [now: number, room: number]>();
    for (const s of scenario.sites) {
      const own = state.kits.filter((k) => k.site === s.id);
      const now = own.reduce((a, k) => a + (k.status === 'inUse' ? 1 : k.status === 'fitting' || k.status === 'waitingForCrew' ? 0.5 : 0), 0);
      if (s.kitSlots <= 0 && now <= 0) continue;
      const is = state.sites[s.id]?.technique;
      const new_ = is !== null && is !== undefined && is !== s.openingTechnique;
      const look: [Colour, Pattern] = new_ ? [BLUE, 'crossHatch'] : is === null || is === undefined ? [PAPER, 'dots'] : [OCHRE, 'hatch'];
      const plots = plotsOf((p) => p.site === s.id);
      for (const rect of plots) land(rect, ...look, 0.5);
      if (plots.length === 0) spotLit(siteAt(s.id), ...look);
      near(siteAt(s.id), now, Math.max(s.kitSlots, Math.ceil(now)), BLUE, 'crossHatch');
      const a = all.get(s.region) ?? [0, 0];
      all.set(s.region, [a[0] + now, a[1] + Math.max(s.kitSlots, Math.ceil(now))]);
    }
    for (const [region, [now, room]] of all) far(region, now, room, BLUE, 'crossHatch');
  }
}
