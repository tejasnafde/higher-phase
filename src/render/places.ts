// Where the things of the world are on the map. Step seven of the job brings
// the rest; a thing without a place answers null.
import { buildingCells, trackCells } from '../shared/ground';
import type { Frame } from '../shared/net';
import type { GroundId, SiteId } from '../shared/ids';
import type { Target } from '../shared/view';
import type { Cell } from '../shared/works';
import { cellsRect, flatOf, groundRect, middle, plotRect, type Flat } from './place';

/** A place, how high above the land a label should hang, and from how far it is best seen. */
export interface Place extends Flat { y?: number; distance?: number }

const between = (a: Flat, b: Flat): Flat => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

export function placeOf(target: Target, frame: Frame): Place | null {
  const { scenario, state } = frame;
  const { map } = scenario;
  const site = (id: SiteId): Place | null => {
    const plot = map?.plots.find((p) => p.site === id);
    const ground = plot && map?.grounds[plot.ground];
    if (plot && ground) return { ...middle(plotRect(ground, plot)), y: 12, distance: 900 };
    const def = scenario.sites[id];
    if (!def) return null;
    const g = map?.grounds.find((k) => k.region === def.region);
    return g ? { ...middle(groundRect(g)), distance: 1500 } : null;
  };
  const cells = (ground: GroundId, list: readonly Cell[]): Place | null => {
    const g = map?.grounds[ground];
    const first = list[0];
    const last = list[list.length - 1];
    if (!g || !first || !last) return null;
    return { ...between(middle(cellsRect(g, first.x, first.y)), middle(cellsRect(g, last.x, last.y))), y: 8, distance: 620 };
  };
  switch (target.kind) {
    case 'region': {
      const g = map?.grounds.find((k) => k.region === target.region);
      if (g) return { ...middle(groundRect(g)), distance: 1500 };
      const def = scenario.regions[target.region];
      return def ? flatOf(def.at) : null;
    }
    case 'site': return site(target.site);
    case 'plot': {
      const plot = map?.plots[target.plot];
      const ground = plot && map?.grounds[plot.ground];
      return plot && ground ? { ...middle(plotRect(ground, plot)), y: 6, distance: 900 } : null;
    }
    case 'building': {
      const b = state.works?.buildings.find((k) => k.id === target.building);
      const type = b && map?.buildingTypes[b.type];
      return b && type ? cells(b.spot.ground, buildingCells(type, b.spot)) : null;
    }
    case 'track': {
      const t = state.works?.tracks.find((k) => k.id === target.track);
      return t ? cells(t.spot.ground, trackCells(t.spot)) : null;
    }
    case 'stretch': {
      const s = map?.stretches[target.stretch];
      return s ? { ...between(flatOf(s.at[0]), flatOf(s.at[1])), distance: 9000 } : null;
    }
    default: return null;
  }
}
