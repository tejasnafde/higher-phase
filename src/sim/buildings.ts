// What stands on the ground and what follows from it: stages, what a site can
// run, whose housework it takes over. Questions only; nothing here changes the
// world, and every answer is nothing at all in a scenario without a map.
import { loadingOf } from '../shared/ground';
import { roundOfYear } from '../shared/calendar';
import type { GoodId, GroundId, GroupId, ProcessId, ProjectId, RegionId, SiteId, TechniqueId } from '../shared/ids';
import type { ShiftNeed } from '../shared/scenario';
import type { RotaLine } from '../shared/terms';
import type { BuildingEffect, BuildingState, BuildingTypeDef, MapDef, PlotDef, ProjectState, StageDef, WorkWhat } from '../shared/works';
import { at, F, indexOf, inputsOf, ONE, rateOf, recipesAt, zeros, type Ctx, type Recipe, type WorksSnap } from './base';

/** The map of a scenario that has one. */
export function mapOf(c: Pick<Ctx, 's'>): MapDef {
  if (!c.s.map) throw new RangeError('this scenario has no map');
  return c.s.map;
}
export const typeOf = (c: Pick<Ctx, 's'>, b: Pick<BuildingState, 'type'>): BuildingTypeDef => at(mapOf(c).buildingTypes, b.type);
/** The plot something stands in, by its first cell. */
/** Whether a group is of the delegation that keeps the timetable and a project is track to be laid: its gangs may work on it anywhere. */
export const railGangs = (c: Ctx, group: GroupId, p: ProjectState): boolean => p.what.kind === 'line' && c.s.timetable !== undefined && at(c.w.regions, at(c.s.groups, group).region).seat === c.s.timetable;

export function plotOf(c: Pick<Ctx, 's'> & { ix?: ReturnType<typeof indexOf> }, spot: { ground: GroundId; x: number; y: number }): PlotDef {
  const ix = c.ix ?? indexOf(c.s);
  const g = ix.plotGrid[spot.ground];
  const plot = g && spot.x >= 0 && spot.x < g.width && spot.y >= 0 && spot.y < g.height ? g.grid[spot.y * g.width + spot.x] : null;
  if (!plot) throw new RangeError('it stands in no plot');
  return plot;
}
export const projectOf = (c: Ctx, id: ProjectId | undefined): ProjectState | undefined => c.w.works?.projects.find((p) => p.id === id);
export const regionOf = (c: Pick<Ctx, 's'>, site: SiteId): RegionId => at(c.s.sites, site).region;
/** Whether work on a project has begun. From then on it takes the ground it stands on. */
export const begun = (p: ProjectState): boolean => p.status !== 'surveyed';
/** The kind of building a project puts up, or null. */
export const goesUp = (c: Pick<Ctx, 's'>, p: ProjectState): BuildingTypeDef | null => (p.what.kind === 'building' ? at(mapOf(c).buildingTypes, p.what.type) : null);

/** Where a piece of work belongs: its site, and the plot it lies in when it lies on one. */
export function placeOf(c: Ctx, what: WorkWhat): { site: SiteId; plot: PlotDef | null } {
  const { s, w } = c;
  const on = (plot: PlotDef) => ({ site: plot.site, plot });
  switch (what.kind) {
    case 'building': return on(plotOf(c, what.spot));
    case 'line': return what.place.kind === 'ground' ? on(plotOf(c, what.place.spot)) : { site: at(mapOf({ s }).stretches, what.place.stretch).site, plot: null };
    case 'demolish': return on(plotOf(c, (w.works?.buildings.find((b) => b.id === what.building) as BuildingState).spot));
    case 'lift': return on(plotOf(c, at((w.works?.tracks ?? []).filter((t) => t.id === what.track), 0).spot));
  }
}

/** The stages of a piece of work, in the amounts it takes here. */
export function stagesOf(c: Ctx, what: WorkWhat): StageDef[] {
  const map = mapOf(c);
  const down = (shifts: ShiftNeed[]): StageDef[] => [{ key: 'demolition', name: 'Taking down', goods: [], shifts, rounds: 1, season: [] }];
  switch (what.kind) {
    case 'building': return at(map.buildingTypes, what.type).stages;
    case 'line': {
      const { stages } = at(map.lineWorks, what.work);
      if (what.place.kind !== 'ground') return stages;
      const { length } = what.place.spot;
      return stages.map((x) => ({ ...x, goods: x.goods.map((q) => ({ good: q.good, amount: F(q.amount * length) })) }));
    }
    case 'demolish': {
      const b = c.w.works?.buildings.find((x) => x.id === what.building);
      return down(b ? typeOf(c, b).demolition : []);
    }
    case 'lift': {
      const t = c.w.works?.tracks.find((x) => x.id === what.track);
      return down(t ? at(at(map.lineWorks, t.work).stages, 0).shifts : []);
    }
  }
}

/** Shifts of a stage: all of them, and the part each trade must do. */
export function crewOf(c: Ctx, shifts: readonly ShiftNeed[]): { any: number; trained: number[] } {
  const trained = zeros(c.s.skills.length);
  let any = 0;
  for (const n of shifts) {
    any += n.shifts;
    if (n.skill !== null) trained[n.skill] = at(trained, n.skill) + n.shifts;
  }
  return { any, trained };
}

/** Whether a building does its work: it is not shut and not coming down. */
export const isOpenBuilding = (b: BuildingState): boolean => b.use !== null && b.idle !== 'comingDown';
/** What a building does in its present use. */
export const effectsOf = (c: Pick<Ctx, 's'>, b: BuildingState): BuildingEffect[] => (isOpenBuilding(b) ? at(typeOf(c, b).uses, b.use as number).effects : []);

/** Builds an O(sites + buildings + tracks + projects) lookup snapshot for one round phase. When `dirty` is set, only indexes dirty regions. */
export function buildWorksSnap(c: Ctx, withPlanned = false, dirty: Uint8Array | null = null): WorksSnap {
  const { s, w } = c;
  const { works } = w;
  const siteCount = s.sites.length;
  const buildingsBySite: BuildingState[][] = new Array(siteCount);
  const lostBySite: (Map<ProcessId, number> | null)[] = new Array<Map<ProcessId, number> | null>(siteCount).fill(null);
  const loadingByGround: number[] = [];
  if (dirty) {
    for (let r = 0; r < dirty.length; r += 1) {
      if (!dirty[r]) continue;
      const sites = c.ix.sitesOf[r]!;
      for (let i = 0; i < sites.length; i += 1) buildingsBySite[sites[i]!] = [];
    }
  } else {
    for (let i = 0; i < siteCount; i += 1) buildingsBySite[i] = [];
  }
  if (works && s.map) {
    const map = s.map;
    for (let i = 0; i < map.grounds.length; i += 1) {
      const g = map.grounds[i]!;
      if (!dirty || dirty[g.region]) loadingByGround[i] = g.loading;
    }
    const addLost = (spot: { ground: GroundId; x: number; y: number }, cells: number) => {
      const yields = plotOf(c, spot).yields;
      for (let i = 0; i < yields.length; i += 1) {
        const y = yields[i]!;
        if (dirty && !dirty[at(s.sites, y.site).region]) continue;
        let m = lostBySite[y.site];
        if (!m) { m = new Map(); lostBySite[y.site] = m; }
        m.set(y.process, (m.get(y.process) ?? 0) + y.runs * cells);
      }
    };
    for (let i = 0; i < works.buildings.length; i += 1) {
      const b = works.buildings[i]!;
      const bRegion = at(s.sites, b.site).region;
      if (dirty && !dirty[bRegion]) continue;
      buildingsBySite[b.site]!.push(b);
      const t = at(map.buildingTypes, b.type);
      addLost(b.spot, t.size.w * t.size.d);
      if (isOpenBuilding(b)) {
        const effects = at(t.uses, b.use as number).effects;
        for (let k = 0; k < effects.length; k += 1) {
          const e = effects[k]!;
          if (e.kind === 'loading') loadingByGround[b.spot.ground] = loadingByGround[b.spot.ground]! + e.slots;
        }
      }
    }
    for (let i = 0; i < works.tracks.length; i += 1) {
      const t = works.tracks[i]!;
      if (dirty && !dirty[at(map.grounds, t.spot.ground).region]) continue;
      addLost(t.spot, t.spot.length);
      const lw = map.lineWorks[t.work];
      if (lw && lw.loading > 0) loadingByGround[t.spot.ground] = loadingByGround[t.spot.ground]! + lw.loading;
    }
    for (let i = 0; i < works.projects.length; i += 1) {
      const p = works.projects[i]!;
      if (!begun(p)) continue;
      if (dirty && !dirty[at(s.sites, p.site).region]) continue;
      if (p.what.kind === 'building') {
        const t = at(map.buildingTypes, p.what.type);
        addLost(p.what.spot, t.size.w * t.size.d);
      } else if (p.what.kind === 'line' && p.what.place.kind === 'ground') {
        addLost(p.what.place.spot, p.what.place.spot.length);
      }
    }
  }
  let plannedBySite: { process: ProcessId; byRound: (typeof w.planned.runs)[number]['byRound'] }[][] | null = null;
  if (withPlanned) {
    plannedBySite = new Array(siteCount);
    if (dirty) {
      for (let r = 0; r < dirty.length; r += 1) {
        if (!dirty[r]) continue;
        const sites = c.ix.sitesOf[r]!;
        for (let i = 0; i < sites.length; i += 1) plannedBySite[sites[i]!] = [];
      }
      for (let i = 0; i < w.planned.runs.length; i += 1) {
        const r = w.planned.runs[i]!;
        const bucket = plannedBySite[r.site];
        if (bucket) bucket.push(r);
      }
    } else {
      for (let i = 0; i < siteCount; i += 1) plannedBySite[i] = [];
      for (let i = 0; i < w.planned.runs.length; i += 1) {
        const r = w.planned.runs[i]!;
        plannedBySite[r.site]!.push(r);
      }
    }
  }
  return {
    loadingByGround,
    lostBySite,
    buildingsBySite,
    recipesBySite: new Array<Recipe[] | undefined>(siteCount),
    plannedBySite,
  };
}

/** Runs a round that a site loses to what stands on its plots. */
function lostAt(c: Ctx, site: SiteId): Map<ProcessId, number> {
  if (c.snap) return c.snap.lostBySite[site] ?? new Map();
  const lost = new Map<ProcessId, number>();
  const { works } = c.w;
  const grounds = c.ix.yieldsOn[site];
  if (!works || !grounds?.length) return lost;
  const covers = (spot: { ground: GroundId; x: number; y: number }, cells: number) => {
    if (grounds.includes(spot.ground)) for (const y of plotOf(c, spot).yields) if (y.site === site) lost.set(y.process, (lost.get(y.process) ?? 0) + y.runs * cells);
  };
  const size = (t: BuildingTypeDef) => t.size.w * t.size.d;
  for (const b of works.buildings) covers(b.spot, size(typeOf(c, b)));
  for (const t of works.tracks) covers(t.spot, t.spot.length);
  for (const p of works.projects) {
    if (!begun(p)) continue;
    if (p.what.kind === 'building') covers(p.what.spot, size(at(mapOf(c).buildingTypes, p.what.type)));
    else if (p.what.kind === 'line' && p.what.place.kind === 'ground') covers(p.what.place.spot, p.what.place.spot.length);
  }
  return lost;
}

/** The ground of a region, or null. */
export const groundIn = (c: Pick<Ctx, 's'> & { ix?: ReturnType<typeof indexOf> }, region: RegionId): GroundId | null => (c.ix ?? indexOf(c.s)).groundOf[region] ?? null;

/** Buildings through which a site runs a process: those that brought its card, or that carry it themselves. */
function bringers(c: Ctx, r: Pick<Recipe, 'site' | 'process' | 'technique'>): BuildingState[] {
  const technique = at(c.w.sites, r.site).technique;
  const list = c.snap ? c.snap.buildingsBySite[r.site]! : (c.w.works?.buildings ?? []);
  const out: BuildingState[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const b = list[i]!;
    if (b.site === r.site && isOpenBuilding(b)
      && (r.technique ? technique !== null && typeOf(c, b).technique === technique : effectsOf(c, b).some((e) => e.kind === 'process' && e.process === r.process))) {
      out.push(b);
    }
  }
  return out;
}
/** Groups that live near enough to some buildings. */
const servedBy = (c: Ctx, list: readonly BuildingState[]): GroupId[] => {
  if (list.length === 1) return plotOf(c, list[0]!.spot).serves;
  const plots = list.map((b) => plotOf(c, b.spot));
  const seen = new Set<GroupId>();
  for (const p of plots) for (const g of p.serves) seen.add(g);
  return [...seen].sort((a, b) => a - b);
};

/** What a site can run, once what stands there is counted. */
export function built(c: Ctx, site: SiteId, base: readonly Recipe[]): Recipe[] {
  const { works } = c.w;
  if (!works) return [...base];
  const own = c.snap ? c.snap.buildingsBySite[site]! : works.buildings.filter((b) => b.site === site);
  const snapLost = c.snap ? c.snap.lostBySite[site] : undefined;
  const ground = groundIn(c, regionOf(c, site));
  // Fast path: no buildings at this site, no yield loss, no loading process.
  if (c.snap && own.length === 0 && !snapLost && !base.some((r) => r.def.loads)) return [...base];
  const list = base.map((r) => ({ ...r }));
  const off = snapLost ? new Map(snapLost) : lostAt(c, site);
  for (const b of own) {
    for (const e of effectsOf(c, b)) {
      if (e.kind === 'takesOver') off.set(e.process, (off.get(e.process) ?? 0) + e.runs);
      if (e.kind !== 'process') continue;
      const same = list.find((r) => r.process === e.process);
      if (same) { same.cap += e.runs; continue; }
      const def = at(c.s.processes, e.process);
      list.push({ site, region: regionOf(c, site), process: e.process, def, cap: e.runs, technique: false, ...inputsOf(def) });
    }
  }
  const loading = ground === null ? 0 : c.snap ? c.snap.loadingByGround[ground]! : loadingOf(c.s, works, ground);
  for (const r of list) {
    if (r.def.loads && r.cap > 0 && ground !== null) r.cap = Math.max(r.cap, Math.ceil((loading * ONE) / r.def.loads));
    r.cap = Math.max(0, r.cap - (off.get(r.process) ?? 0));
    // A kitchen feeds those who live near it.
    const plate = r.def.kind === 'work' ? r.def.outputs.find((o) => c.ix.servedInRound[o.good] && o.amount > 0) : undefined;
    if (!plate) continue;
    const from = bringers(c, r);
    if (from.length === 0) continue;
    const near = servedBy(c, from).reduce((n, g) => n + needOf(c, g, plate.good), 0);
    r.cap = Math.min(r.cap, Math.ceil((near * ONE) / plate.amount));
  }
  return list.sort((a, b) => a.process - b.process);
}
const needOf = (c: Ctx, g: GroupId, good: GoodId): number => at(c.s.groups, g).needs.reduce((n, x) => n + (x.good === good ? x.perRound : 0), 0);

/** What makes one site's list of work differ from another moment's, as a key. */
export function builtKey(c: Ctx, site: SiteId): string {
  const { works } = c.w;
  if (!works) return '';
  const ground = groundIn(c, regionOf(c, site));
  const own = works.buildings.filter((b) => b.site === site && isOpenBuilding(b)).map((b) => `${b.type}.${b.use}.${plotOf(c, b.spot).id}`);
  return `:${own.join()}:${[...lostAt(c, site)].join()}:${ground === null ? '' : loadingOf(c.s, works, ground)}`;
}

/** Unpaid work that no longer has to be done at home, shared by the groups who live near. */
interface Relief { groups: GroupId[]; work: 'household' | 'care'; process: ProcessId | null; shifts: number }

/** Everything that takes work off homes now, optionally limited to buildings serving one relief component. */
function reliefs(c: Ctx, comp: number | null = null): Relief[] {
  const { works } = c.w;
  const out: Relief[] = [];
  if (!works || works.buildings.length === 0) return out;
  const sites = new Set<SiteId>();
  const compOfPlot = c.ix.reliefCompOfPlot;
  for (let i = 0; i < works.buildings.length; i += 1) {
    const b = works.buildings[i]!;
    const plot = plotOf(c, b.spot);
    if (comp !== null && compOfPlot[plot.id] !== comp) continue;
    sites.add(b.site);
    if (b.idle !== null) continue;
    for (const e of effectsOf(c, b)) if (e.kind === 'relieves') out.push({ groups: plot.serves, work: e.work, process: e.process, shifts: e.shifts });
  }
  // Meals cooked in common need no cooking at home.
  for (const site of sites) {
    for (const r of recipesAt(c, site)) {
      const plate = r.def.kind === 'work' ? r.def.outputs.find((o) => c.ix.servedInRound[o.good]) : undefined;
      const from = plate ? bringers(c, r) : [];
      if (!plate || from.length === 0) continue;
      const meals = Math.floor((Math.floor((r.cap * rateOf(c, r)) / ONE) * plate.amount) / ONE);
      const groups = servedBy(c, from);
      for (const p of c.s.processes) {
        const same = p.kind === 'household' ? p.outputs.find((o) => o.good === plate.good && o.amount > 0) : undefined;
        if (!same) continue;
        const each = p.shifts.reduce((n, x) => n + (x.kind === 'household' ? x.shifts : 0), 0);
        out.push({ groups, work: 'household', process: p.id, shifts: Math.ceil((meals * each) / same.amount) });
      }
    }
  }
  return out;
}

/** Shifts of one sort of unpaid work in a week. */
export const homeWork = (week: readonly RotaLine[], work: RotaLine['kind'], process: ProcessId | null): number =>
  week.reduce((n, l) => n + (l.kind === work && l.process === process ? l.shifts : 0), 0);

export interface Owed { group: GroupId; work: 'household' | 'care'; process: ProcessId | null; shifts: number }

/**
 * Unpaid work that a week leaves out though nobody has taken it over. Whoever is asked about last gets what the
 * others have left. `room` instead says how much of each group's work could still be handed over.
 */
export function homeOwed(c: Ctx, weekOf: (g: GroupId) => readonly RotaLine[], last: GroupId | null, room = false, onlyRegion?: RegionId, onlyRegions?: readonly RegionId[]): Owed[] {
  const hook = (globalThis as { __owed?: (rows: unknown[], all: Relief[], room: boolean) => Owed[] | null }).__owed;
  if (hook && onlyRegion === undefined && onlyRegions === undefined) {
    const all = reliefs(c).map((r) => ({ ...r }));
    const order = [...c.s.groups].sort((a, b) => Number(a.id === last) - Number(b.id === last) || a.id - b.id);
    const rows = order.flatMap((g) => at(c.ix.homeRows, g.id).map((k) => ({ group: g.id, work: k.work, process: k.process, def: k.def, now: homeWork(weekOf(g.id), k.work, k.process) })));
    const other = hook(rows, all, room);
    if (other) return other;
  }
  let comps: number[];
  if (onlyRegion !== undefined) comps = at(c.ix.reliefCompsOfRegion, onlyRegion);
  else if (onlyRegions !== undefined) {
    const seen = new Set<number>();
    comps = [];
    for (let i = 0; i < onlyRegions.length; i += 1) {
      const list = at(c.ix.reliefCompsOfRegion, onlyRegions[i]!);
      for (let j = 0; j < list.length; j += 1) {
        const comp = list[j]!;
        if (!seen.has(comp)) { seen.add(comp); comps.push(comp); }
      }
    }
  } else comps = c.ix.reliefGroupsOfComp.map((_, i) => i);
  const out: Owed[] = [];
  for (let ci = 0; ci < comps.length; ci += 1) {
    const comp = comps[ci]!;
    const compGroups = c.ix.reliefGroupsOfComp[comp]!;
    // Build rows for this connected component in exact group order (with `last` at the end).
    const rows: { group: GroupId; work: 'household' | 'care'; process: ProcessId | null; def: number; now: number }[] = [];
    let anyDeficit = false;
    let anyNow = false;
    let hasLast = false;
    for (let gi = 0; gi < compGroups.length; gi += 1) {
      const g = compGroups[gi]!;
      if (g === last) { hasLast = true; continue; }
      const w = weekOf(g);
      const keys = at(c.ix.homeRows, g);
      for (let ki = 0; ki < keys.length; ki += 1) {
        const k = keys[ki]!;
        const now = homeWork(w, k.work, k.process);
        if (k.def > now) anyDeficit = true;
        if (now > 0) anyNow = true;
        rows.push({ group: g, work: k.work, process: k.process, def: k.def, now });
      }
    }
    if (hasLast && last !== null) {
      const w = weekOf(last);
      const keys = at(c.ix.homeRows, last);
      for (let ki = 0; ki < keys.length; ki += 1) {
        const k = keys[ki]!;
        const now = homeWork(w, k.work, k.process);
        if (k.def > now) anyDeficit = true;
        if (now > 0) anyNow = true;
        rows.push({ group: last, work: k.work, process: k.process, def: k.def, now });
      }
    }
    if (!room && !anyDeficit) continue;
    if (room && !anyNow) continue;
    const all = reliefs(c, comp);
    const R = rows.length;
    const M = all.length;
    if (M === 0) {
      if (!room) {
        for (let i = 0; i < R; i += 1) {
          const x = rows[i]!;
          if (x.def > x.now) out.push({ group: x.group, work: x.work, process: x.process, shifts: x.def - x.now });
        }
      }
      continue;
    }
    const rem = new Int32Array(M);
    for (let k = 0; k < M; k += 1) rem[k] = all[k]!.shifts;
    // Precompute matching reliefs for each row so DFS only touches valid edges.
    const adj: number[][] = new Array(R);
    for (let i = 0; i < R; i += 1) {
      const x = rows[i]!;
      const list: number[] = [];
      for (let k = 0; k < M; k += 1) {
        const r = all[k]!;
        if (r.work === x.work && r.process === x.process && r.groups.includes(x.group)) list.push(k);
      }
      adj[i] = list;
    }
    const given = new Int32Array(R * M);
    const seen = new Int32Array(M);
    let stamp = 0;
    const place = (i: number, want: number): number => {
      let left = want;
      const edges = adj[i]!;
      for (let ei = 0; ei < edges.length && left > 0; ei += 1) {
        const k = edges[ei]!;
        if (seen[k] === stamp) continue;
        seen[k] = stamp;
        const free = Math.min(left, rem[k]!);
        rem[k] = rem[k]! - free;
        let got = free;
        if (got < left) {
          for (let j = 0; j < R && got < left; j += 1) {
            if (j === i) continue;
            const gij = given[j * M + k]!;
            if (gij === 0) continue;
            const moved = place(j, Math.min(left - got, gij));
            given[j * M + k] = gij - moved;
            got += moved;
          }
        }
        given[i * M + k] = given[i * M + k]! + got;
        left -= got;
      }
      return want - left;
    };
    const take = (i: number, want: number): number => {
      let left = want;
      let got = left;
      while (left > 0 && got > 0) {
        stamp += 1;
        got = place(i, left);
        left -= got;
      }
      return left;
    };
    for (let i = 0; i < R; i += 1) {
      const x = rows[i]!;
      const left = take(i, Math.max(0, x.def - x.now));
      if (!room && left > 0) out.push({ group: x.group, work: x.work, process: x.process, shifts: left });
    }
    if (room) {
      for (let i = 0; i < R; i += 1) {
        const x = rows[i]!;
        const could = x.now - take(i, x.now);
        if (could > 0) out.push({ group: x.group, work: x.work, process: x.process, shifts: could });
      }
    }
  }
  return out;
}

/** Crews of a group that comes for the season who have a roof here. */
export function sheltered(c: Ctx, group: GroupId): number {
  const def = at(c.s.groups, group);
  let roofs = def.comes?.sheltered ?? def.crews.women + def.crews.men;
  const buildings = c.w.works?.buildings;
  if (buildings) {
    const hasHouses = c.ix.hasHousesEffect;
    for (let i = 0; i < buildings.length; i += 1) {
      const b = buildings[i]!;
      if (!hasHouses[b.type] || b.use === null || b.idle === 'comingDown') continue;
      for (const e of effectsOf(c, b)) if (e.kind === 'houses' && plotOf(c, b.spot).serves.includes(group)) roofs += e.crews;
    }
  }
  return Math.min(roofs, def.crews.women + def.crews.men);
}
/** Crews of a group that a round of the year would find here, if their train runs. */
export function expectedCrews(c: Ctx, group: GroupId, round: number): number {
  const { comes, crews } = at(c.s.groups, group);
  if (!comes || !c.w.works) return crews.women + crews.men;
  return comes.rounds.includes(roundOfYear(c.s.length, round)) ? sheltered(c, group) : 0;
}

/** Projects at a site that wait for the card a kit brings, in the order they are served. */
export function waitingFor(c: Ctx, site: SiteId, technique: TechniqueId): ProjectState[] {
  return (c.w.works?.projects ?? []).filter((p) => p.site === site && p.kit === null && goesUp(c, p)?.technique === technique && goesUp(c, p)?.kit)
    .sort((a, b) => a.rank - b.rank || a.id - b.id);
}
/** Whether a card is brought by a building, so that a kit alone does not put it into use. */
export const needsBuilding = (c: Pick<Ctx, 's'>, technique: TechniqueId): boolean => c.s.map?.buildingTypes.some((t) => t.technique === technique) ?? false;

/** Sites of a region that could take one more of a building, whether or not there is ground free for it just now. */
export function buildsFor(c: Ctx, type: BuildingTypeDef, region: RegionId): SiteId[] {
  const { works } = c.w;
  const leader = at(c.w.regions, region).seat;
  if (!works || !type.buildable || (type.seats.length > 0 && !type.seats.includes(leader))) return [];
  const sites = new Set(mapOf(c).plots.map((p) => p.site).filter((x) => regionOf(c, x) === region
    && (type.siteKinds.length === 0 || type.siteKinds.includes(at(c.s.sites, x).kind))));
  return [...sites].filter((x) => type.most === 0 || works.buildings.filter((b) => b.site === x && b.type === type.id).length
    + works.projects.filter((p) => p.site === x && p.what.kind === 'building' && p.what.type === type.id).length < type.most);
}

/** The round from which something begun now would be in use, if nothing it needs is ever short. */
export function readyBy(s: Ctx['s'], stages: readonly StageDef[], from: number): number {
  let round = from;
  for (const x of stages) {
    for (let done = 0; done < x.rounds; round += 1) if (x.season.length === 0 || x.season.includes(roundOfYear(s.length, round))) done += 1;
  }
  return round;
}
