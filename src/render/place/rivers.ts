// Rivers. A river of two hundred metres is narrower than a cell and falls into pieces when cells are counted, so each has
// its line from a map of rivers; inside a place that line looks for the water the cells know, and joins it. Pure.
import { CELL_METRES, KIND, kindAt, type RealGround } from '../../ground/real';
import { flatOf, type Flat, type Site } from './frame';
import packed from './rivers.json';
import { routeOf, rounded } from './route';
import type { Way } from './ways';

export const RIVER = 39;

/** All of them on the country sheet. */
export const RIVERS: readonly (readonly Flat[])[] = packed.lines.map((line) => { const out: Flat[] = []; for (let i = 0, x = 0, y = 0; i < line.length; i += 2) { x += line[i]!; y += line[i + 1]!; out.push(flatOf({ lon: x / packed.perDegree, lat: y / packed.perDegree })); } return rounded(out, 2); });

/** The stretches of a line that lie within a place, and those that lie outside; both end on its edge. */
export function parted(line: readonly Flat[], site: Site): { inside: Flat[][]; outside: Flat[][] } {
  const { origin: o, wide, deep } = site, within = (p: Flat): boolean => p.x > o.x && p.z > o.z && p.x < o.x + wide && p.z < o.z + deep, out: { inside: Flat[][]; outside: Flat[][] } = { inside: [], outside: [] };
  let run: Flat[] = [line[0]!], was = within(line[0]!);
  const end = (): void => { if (run.length > 1) (was ? out.inside : out.outside).push(run); };
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1]!, b = line[i]!, now = within(b);
    if (now !== was) {
      // Where it crosses the edge, by halving.
      let s = 0, t = 1;
      for (let k = 0; k < 24; k += 1) { const m = (s + t) / 2; if (within({ x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m }) === was) s = m; else t = m; }
      const at = { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
      run.push(at); end(); run = [at]; was = now;
    }
    run.push(b);
  }
  end();
  return out;
}
/** The rivers of a place in its own metres, led through the water of its cells. */
export function riversIn(g: RealGround, site: Site): Flat[][] {
  const out: Flat[][] = [];
  for (const line of RIVERS) for (const part of parted(line, site).inside) {
    const own = part.map((p) => ({ x: p.x - site.origin.x, z: p.z - site.origin.z }));
    let long = 0;
    for (let i = 1; i < own.length; i += 1) long += Math.hypot(own[i]!.x - own[i - 1]!.x, own[i]!.z - own[i - 1]!.z);
    if (long < 4000) continue;
    const off = (x: number, z: number): number => { let d = Infinity; for (let i = 1; i < own.length; i += 1) { const a = own[i - 1]!, b = own[i]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a.x + dx * t - x, a.z + dz * t - z)); } return d; };
    const cell = (v: number, most: number): number => Math.max(0, Math.min(most - 1, Math.floor(v / CELL_METRES)));
    out.push(routeOf({ wide: site.wide, deep: site.deep, step: CELL_METRES, cost: (x, z) => { const k = kindAt(g, cell(x, g.cols), cell(z, g.rows)); return k === KIND.water ? 0.16 : (k === KIND.town ? 6 : k === KIND.marsh ? 0.6 : 1) + (off(x, z) / 1300) ** 2; } }, own[0]!, own.at(-1)!));
  }
  return out;
}
/** What is drawn of them outside the places: with the first miles inside, where the two sheets go over into each other. */
export function riversOutside(places: readonly { site: Site; rivers: readonly (readonly Flat[])[] }[]): Way[] {
  let all: Flat[][] = RIVERS.map((l) => [...l]);
  for (const { site } of places) all = all.flatMap((l) => parted(l, site).outside);
  const LAP = 3800, lap = (line: readonly Flat[], o: Flat): Flat[] => { const out = [line[0]!]; for (let i = 1, far = 0; i < line.length && far < LAP; i += 1) { far += Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z); out.push(line[i]!); } return out.map((p) => ({ x: p.x + o.x, z: p.z + o.z })); };
  const ends = places.flatMap(({ site, rivers }) => rivers.flatMap((r) => [lap(r, site.origin), lap([...r].reverse(), site.origin)]));
  return [...all, ...ends].map((line, i) => ({ key: `river ${i}`, kind: RIVER, line, stage: 1, full: 0 }));
}
