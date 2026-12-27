// Where the things of the world are on the map: one place for every Target the
// scenario can have, so that a label, an alert or a cursor always finds it.
// Pure; where the trains are drawn is handed in.
import { buildingCells, trackCells } from '../shared/ground';
import type { BuildingId, GroundId, GroupId, PathId, PlotId, RegionId, ServiceId, SiteId, StretchId, TrackId } from '../shared/ids';
import type { Frame } from '../shared/net';
import type { Target } from '../shared/view';
import type { Cell, WorkWhat } from '../shared/works';
import { cellsRect, flatOf, groundRect, middle, plotRect, type Flat } from './place';

/** A place, how high above the land a label should hang, and from how far it is best seen. */
export interface Place extends Flat { y?: number; distance?: number }

/** What the railway says of itself: each stretch as it is drawn, and a point of a train so many metres behind its head. */
export interface Rails {
  readonly lines: readonly (readonly Flat[])[];
  train(service: number, behind?: number): Flat | null;
}

/** Metres from one wagon to the next. */
const WAGON = 15;
/** Above the ground, so that a cursor on a place lies on the thing and not at its feet. */
const LOW = 2;

const between = (a: Flat, b: Flat): Flat => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

/** The point half way along a line, by length. */
export function halfWay(line: readonly Flat[]): Flat | null {
  let whole = 0;
  for (let i = 1; i < line.length; i += 1) whole += Math.hypot((line[i] as Flat).x - (line[i - 1] as Flat).x, (line[i] as Flat).z - (line[i - 1] as Flat).z);
  let left = whole / 2;
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1] as Flat, line[i] as Flat];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l >= left && l > 0) return { x: a.x + ((b.x - a.x) * left) / l, z: a.z + ((b.z - a.z) * left) / l };
    left -= l;
  }
  return line[0] ?? null;
}

/** The cells a work changes and their ground, or null when it lies on the line between districts. */
export function cellsOf(what: WorkWhat, frame: Frame): { ground: GroundId; cells: Cell[] } | null {
  const { map } = frame.scenario;
  const works = frame.state.works;
  const built = (id: BuildingId): { ground: GroundId; cells: Cell[] } | null => {
    const b = works?.buildings.find((k) => k.id === id);
    const type = b && map?.buildingTypes[b.type];
    return b && type ? { ground: b.spot.ground, cells: buildingCells(type, b.spot) } : null;
  };
  switch (what.kind) {
    case 'building': { const type = map?.buildingTypes[what.type]; return type ? { ground: what.spot.ground, cells: buildingCells(type, what.spot) } : null; }
    case 'line': return what.place.kind === 'ground' ? { ground: what.place.spot.ground, cells: trackCells(what.place.spot) } : null;
    case 'demolish': return built(what.building);
    case 'lift': { const t = works?.tracks.find((k) => k.id === (what.track as TrackId)); return t ? { ground: t.spot.ground, cells: trackCells(t.spot) } : null; }
  }
}

export function placeOf(target: Target, frame: Frame, rails?: Rails): Place | null {
  const { scenario, state } = frame;
  const { map } = scenario;
  const { works } = state;

  const plot = (id: PlotId): Place | null => {
    const def = map?.plots[id];
    const ground = def && map?.grounds[def.ground];
    return def && ground ? { ...middle(plotRect(ground, def)), y: LOW, distance: 900 } : null;
  };
  const region = (id: RegionId): Place | null => {
    const g = map?.grounds.find((k) => k.region === id);
    if (g) return { ...middle(groundRect(g)), distance: 1500 };
    const def = scenario.regions[id];
    return def ? { ...flatOf(def.at), distance: 9000 } : null;
  };
  const site = (id: SiteId): Place | null => {
    const own = map?.plots.find((p) => p.site === id);
    const def = scenario.sites[id];
    return own ? plot(own.id) : !def ? null : map ? region(def.region) : { ...flatOf(def.at), distance: 3000 };
  };
  const cells = (ground: GroundId, list: readonly Cell[]): Place | null => {
    const g = map?.grounds[ground];
    const first = list[0];
    const last = list[list.length - 1];
    return g && first && last ? { ...between(middle(cellsRect(g, first.x, first.y)), middle(cellsRect(g, last.x, last.y))), y: LOW, distance: 620 } : null;
  };
  const stretch = (id: StretchId): Place | null => {
    const def = map?.stretches[id];
    const at = halfWay(rails?.lines[id] ?? (def ? def.at.map(flatOf) : []));
    return at ? { ...at, y: LOW, distance: 9000 } : null;
  };
  const path = (id: PathId): Place | null => {
    const own = map?.stretches.filter((s) => s.path === id) ?? [];
    const mid = own[Math.floor(own.length / 2)];
    if (mid) return stretch(mid.id);
    const ends = scenario.paths[id]?.ends.map((r) => region(r));
    return ends?.[0] && ends[1] ? { ...between(ends[0], ends[1]), y: LOW, distance: 9000 } : null;
  };
  const service = (id: ServiceId, behind = 0): Place | null => {
    const at = rails?.train(id, behind);
    if (at) return { ...at, y: 3, distance: 420 };
    const t = works?.trains.find((k) => k.service === id);
    const def = scenario.services[id];
    const on = t && t.stretch !== null ? map?.stretches[t.stretch] : undefined;
    if (t && on) { const [a, b] = on.at.map(flatOf) as [Flat, Flat]; const k = t.along / 1000; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: 3, distance: 900 }; }
    return def ? region(t?.status === 'unloading' || t?.status === 'arrived' ? def.to : def.from) : null;
  };
  const group = (id: GroupId): Place | null => {
    const own = map?.plots.find((p) => p.holder.group === id) ?? map?.plots.find((p) => p.serves.includes(id));
    const def = scenario.groups[id];
    return own ? plot(own.id) : def ? region(def.region) : null;
  };
  const work = (what: WorkWhat): Place | null => {
    if (what.kind === 'line' && what.place.kind === 'stretch') return stretch(what.place.stretch);
    const own = cellsOf(what, frame);
    return own ? cells(own.ground, own.cells) : null;
  };

  switch (target.kind) {
    case 'region': return region(target.region);
    case 'site': return site(target.site);
    case 'plot': return plot(target.plot);
    case 'group': return group(target.group);
    case 'path': return path(target.path);
    case 'stretch': return stretch(target.stretch);
    case 'service': return service(target.service);
    case 'wagon': {
      const r = state.receipts.find((k) => k.id === target.receipt);
      if (!r) return null;
      // Two engines go before the wagons.
      return works?.trains.some((t) => t.service === r.service) ? service(r.service, 40 + target.index * WAGON) : region(r.to);
    }
    case 'order': {
      const terms = state.orders.find((o) => o.id === target.order)?.terms;
      if (!terms) return null;
      if (terms.kind === 'kit') {
        const p = terms.project === undefined ? undefined : works?.projects.find((k) => k.id === terms.project);
        return p ? work(p.what) : terms.site !== null ? site(terms.site) : null;
      }
      if (terms.kind === 'delivery' || terms.kind === 'travel') return region(terms.from);
      if (terms.kind === 'crewLoan') return group(terms.group);
      if (terms.kind === 'exchange') return region(terms.between[0]);
      return terms.kind === 'freeGood' && terms.regions[0] !== undefined ? region(terms.regions[0]) : null;
    }
    case 'kit': { const k = state.kits.find((o) => o.id === target.kit); return k ? site(k.site) : null; }
    case 'band': { const b = state.bands.find((k) => k.id === target.band); return b ? (b.holds === null ? region(b.region) : path(b.holds)) : null; }
    case 'column': { const c = state.columns.find((k) => k.id === target.column); return c ? (c.onPath === null ? region(c.region) : path(c.onPath)) : null; }
    case 'building': { const b = works?.buildings.find((k) => k.id === target.building); return b ? work({ kind: 'demolish', building: b.id }) : null; }
    case 'track': { const t = works?.tracks.find((k) => k.id === target.track); return t ? cells(t.spot.ground, trackCells(t.spot)) : null; }
    case 'project': { const p = works?.projects.find((k) => k.id === target.project); return p ? work(p.what) : null; }
  }
}
