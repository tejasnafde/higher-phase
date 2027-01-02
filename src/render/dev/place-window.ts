// A window of the engine on the real ground, for the bench and the tests of the map alone. The other chat puts the real
// ground into `src/engine/window.ts`; until that is merged this takes its people and works and spreads them over the real
// quarters by how many live there. The numbers mean nothing beyond that.
import { grainForMumbai, type Ground, setGround, type WorldData } from '../../engine/index';
import { FIELD, OPEN_LAND, COMMON, BUILT, SLOPE, WATER_CELL, OUTSIDE } from '../../engine/ground';
import type { QuarterData } from '../../engine/life';
import { KIND, kindAt, isInside, PARTS, type PlaceId, type RealGround, slopeAt } from '../../ground/real';

export const NAMES: Readonly<Record<PlaceId, string>> = { faridabad: 'Faridabad', malwa: 'Malwa', mumbai: 'Mumbai', rewari: 'Rewari' };

/** The cells as the engine has them: from the south-west, and only what can be built on is open. Mangrove counts as water. */
export function groundFor(g: RealGround): Ground {
  const land = new Uint8Array(g.cols * g.rows);
  for (let y = 0; y < g.rows; y += 1) for (let x = 0; x < g.cols; x += 1) {
    const k = kindAt(g, x, y), to = !isInside(g, x, y) ? OUTSIDE : k === KIND.water || k === KIND.marsh ? WATER_CELL : slopeAt(g, x, y) > 1 ? SLOPE : k === KIND.town ? BUILT : k === KIND.field ? FIELD : k === KIND.open ? OPEN_LAND : COMMON;
    land[(g.rows - 1 - y) * g.cols + x] = to;
  }
  return { wide: g.cols, deep: g.rows, land, invented: false };
}
type LocalLine = readonly ['road' | 'bus' | 'rail', number, number, number];
/** Which quarters the trains of Mumbai join, by parts of their names; elsewhere the two largest. */
const RAILS: readonly (readonly string[])[] = [['Colaba', 'Girgaon', 'Parel', 'Dharavi', 'Bandra', 'Andheri', 'Goregaon', 'Borivali', 'Mira'], ['Dharavi', 'Kurla', 'Bhandup', 'Thane'], ['Kurla', 'Govandi', 'Navi']];

function linesOf(g: RealGround): LocalLine[] {
  const q = g.quarters, out: LocalLine[] = [], at = (part: string): number => q.findIndex((x) => x.name.includes(part)), far = (a: number, b: number): number => Math.hypot(q[a]!.x - q[b]!.x, q[a]!.y - q[b]!.y);
  if (g.id === 'mumbai') for (const line of RAILS) for (let i = 0; i + 1 < line.length; i += 1) out.push(['rail', at(line[i]!), at(line[i + 1]!), 6]);
  // A tree of the shortest roads holds the place together.
  const joined = new Set([0]);
  while (joined.size < q.length && out.length < 24) {
    let best: [number, number] = [0, 0], least = Infinity;
    for (const a of joined) for (let b = 0; b < q.length; b += 1) if (!joined.has(b) && far(a, b) < least) { least = far(a, b); best = [a, b]; }
    joined.add(best[1]);
    if (!out.some(([, a, b]) => (a === best[0] && b === best[1]) || (a === best[1] && b === best[0]))) out.push(['road', ...best, 1]);
  }
  if (g.id === 'faridabad') for (const [a, b] of [['Sarai', 'Old'], ['Old', 'New'], ['New', 'Ballabgarh']] as const) out.push(['rail', at(a), at(b), 1]);
  for (const l of [...out]) if (l[0] === 'road' && out.length < 22 && q[l[1]]!.people + q[l[2]]!.people > 350_000) out.push(['bus', l[1], l[2], 2]);
  return out.filter(([, a, b]) => a >= 0 && b >= 0).slice(0, 24);
}

export function realWindow(grounds: readonly RealGround[]): WorldData {
  const data = grainForMumbai(), life = data.life!;
  const places = life.places.map((p) => {
    const g = grounds.find((x) => NAMES[x.id] === p.at);
    if (!g) return p;
    setGround(p.at, groundFor(g));
    const total = g.quarters.reduce((n, q) => n + q.people, 0), sum: Record<string, number> = {};
    for (const q of p.quarters) for (const [k, n] of Object.entries(q.works)) sum[k] = (sum[k] ?? 0) + n!;
    const works = g.quarters.map(() => ({}) as Record<string, number>), order = g.quarters.map((_, i) => i).sort((a, b) => g.quarters[b]!.people - g.quarters[a]!.people);
    // By the share of the people, and what is left over to the quarters that are short of most.
    for (const [k, n] of Object.entries(sum)) { const owed = order.map((i) => ({ i, want: (n * g.quarters[i]!.people) / total })); let left = n; for (const o of owed) { const m = Math.floor(o.want); if (m > 0) works[o.i]![k] = m; left -= m; } owed.sort((a, b) => (b.want % 1) - (a.want % 1)); for (let j = 0; left > 0; j += 1, left -= 1) { const i = owed[j % owed.length]!.i; works[i]![k] = (works[i]![k] ?? 0) + 1; } }
    const quarters = g.quarters.map((q, i): QuarterData => ({ name: q.name, kind: i >= order.length || q.people < total * 0.03 ? 'country' : 'town', east: Math.floor(q.x / PARTS), north: g.rows - 1 - Math.floor(q.y / PARTS), people: q.people, homes: [320, 20], works: works[i]! }));
    return { ...p, wide: g.cols, deep: g.rows, quarters, lines: linesOf(g) };
  });
  return { ...data, regions: data.regions.map((r) => { const p = places.find((x) => x.at === r.name); return p ? { ...r, people: p.quarters.reduce((n, q) => n + q.people, 0) } : r; }), life: { ...life, places } };
}
