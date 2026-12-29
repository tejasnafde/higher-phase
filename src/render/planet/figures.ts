// Where the figures of the people layer stand: one for every ten million, in
// rows inside their region, as on a printed table of statistics. Pure.
import { regionAt, type Region } from './planet';

export const MILLIONS = 10;
/** Degrees between two figures where there is room, and the least there may be. */
const APART = 2.3;
const LEAST = 0.7;

export interface Figure { lat: number; lon: number; tall: number }

export function figuresOf(regions: readonly Region[]): Figure[] {
  const out: Figure[] = [];
  regions.forEach((r, own) => {
    const n = Math.round(r.people / MILLIONS);
    if (n === 0) return;
    const [lon0, lat0] = r.centre;
    let best: Figure[] = [];
    for (let apart = APART; apart >= LEAST; apart *= 0.88) {
      const lean = Math.max(0.2, Math.cos((lat0 * Math.PI) / 180));
      const found: (Figure & { far: number })[] = [];
      const reach = Math.ceil(14 / apart);
      for (let j = -reach; j <= reach; j += 1) {
        for (let i = -reach; i <= reach; i += 1) {
          const x = (i + (j % 2 === 0 ? 0 : 0.5)) * apart * 0.72;
          const y = j * apart;
          const [lat, lon] = [lat0 + y, lon0 + x / lean];
          if (Math.abs(lat) > 85 || regionAt(lat, lon) !== own) continue;
          found.push({ lat, lon, tall: apart * 0.86, far: x * x + y * y * 1.1 });
        }
      }
      found.sort((a, b) => a.far - b.far);
      best = found.slice(0, n);
      if (best.length === n) break;
    }
    // A region too small for its rows holds what it can, and the last stand close about the middle.
    for (let k = best.length; k < n; k += 1) { const a = k * 2.4; best.push({ lat: lat0 + Math.sin(a) * 0.5, lon: lon0 + Math.cos(a) * 0.5, tall: LEAST * 0.86 }); }
    for (const { lat, lon, tall } of best) out.push({ lat, lon, tall });
  });
  // The nearer to the south, the later: a figure in front covers the feet of none behind it.
  return out.sort((a, b) => b.lat - a.lat);
}

/** How crowded a region is, 0 to 5, for the five tints of the people layer and bare paper. */
export const CROWDS = [2, 20, 75, 200, 500] as const;
export function crowdOf(r: Pick<Region, 'people' | 'km2'>): number {
  const each = (r.people * 1e6) / Math.max(1, r.km2);
  let k = 0;
  while (k < CROWDS.length && each >= (CROWDS[k] as number)) k += 1;
  return k;
}
