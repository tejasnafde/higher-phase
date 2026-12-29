// A made ground with the country round it, as far as the eye goes: what lies at
// the edge is carried on outward. Smooth outlines of the water and the shape of
// the hills are worked out here, in metres from the ground's north-west corner.
import type { MadeGround } from '..';
import { DEEP, WIDE } from '..';

export type P2 = readonly [x: number, z: number];
/** Cells of country drawn on every side. */
export const OUT = 26;
const CELL = 100;
/** Decimetres a cell rises beyond which nobody builds; the same as in land.ts. */
const STEEP = 100;

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
/** A number from 0 to 1 that belongs to a place. */
export function lot(x: number, y: number, salt: number): number {
  let h = Math.imul(x + 4096, 374761393) ^ Math.imul(y + 4096, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface WideGround {
  letter(x: number, y: number): string;
  mark(x: number, y: number): string;
  hill(x: number, y: number): boolean;
  /** Metres the drawn land stands above the flat, at a point. */
  rise(x: number, z: number): number;
  /** 0 on land to 1 far out in water; the bank is where it is a half. */
  wet(x: number, z: number): number;
}

export function widen(m: MadeGround): WideGround {
  const { rows } = m.ground;
  const { marks, height } = m.survey;
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < WIDE && y < DEEP;
  const near = (x: number, y: number): [number, number] => [clamp(x, 0, WIDE - 1), clamp(y, 0, DEEP - 1)];
  const high = (x: number, y: number): number => { const [a, b] = near(x, y); return height[b * WIDE + a] ?? 0; };
  const own = (x: number, y: number): string => rows[y]?.[x] ?? '.';
  // On rolling land what is steep is the side of a stream's valley, which lies lower than the fields and not higher.
  const hilly = m.profile.terrain === 'valley' || m.profile.terrain === 'hills';
  const steep = (x: number, y: number): boolean => {
    if (!hilly) return false;
    if (own(x, y) !== '.' || 'qtnbd'.includes(marks[y]?.[x] || '-')) return false;
    const h = high(x, y);
    return Math.max(...[[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => Math.abs(high(x + (a as number), y + (b as number)) - h))) >= STEEP;
  };
  // Single steep cells among fields are a bank, not a hill.
  const hills = Array.from({ length: DEEP }, (_, y) => Array.from({ length: WIDE }, (_, x) => steep(x, y)));
  const kept = hills.map((r, y) => r.map((v, x) => v && [-1, 0, 1].reduce((n, a) => n + [-1, 0, 1].filter((b) => hills[y + a]?.[x + b] ?? true).length, 0) >= 5));
  const hill = (x: number, y: number): boolean => { const [a, b] = near(x, y); return kept[b]?.[a] ?? false; };

  /** Where a river comes in or goes out, also when a road runs over it along the edge. */
  const rivers = new Set(m.survey.courses.filter((c) => ['river', 'channel', 'creek'].includes(c.kind)).flatMap((c) => c.cells.map((q) => `${q.x},${q.y}`)));
  const letter = (x: number, y: number): string => {
    if (inside(x, y)) return own(x, y);
    const [a, b] = near(x, y);
    const at = own(a, b);
    if (at === 'r' && rivers.has(`${a},${b}`)) return 'w';
    if (at === 'w' || at === 'k' || at === 'r' || at === 'l') return at;
    if (hill(x, y)) return '.';
    // Pieces of some cells each, sown or left as the region sows.
    const [px, py] = [Math.floor(x / 4), Math.floor(y / 3)];
    return lot(px, py, m.seed + 5) * 100 < m.profile.sown ? 'f' : '.';
  };
  const mark = (x: number, y: number): string => {
    if (inside(x, y)) return marks[y]?.[x] ?? ' ';
    const [a, b] = near(x, y);
    const at = marks[b]?.[a] ?? ' ';
    if (at === 'j') return 'j';
    return letter(x, y) === '.' && !hill(x, y) && m.profile.climate === 'cold' ? 'j' : ' ';
  };

  // How far each hill cell lies from the flat, and how high its foot is.
  const [gw, gd] = [WIDE + OUT * 2, DEEP + OUT * 2];
  const foot = new Float32Array(gw * gd).fill(-1);
  const off = new Float32Array(gw * gd);
  const queue: number[] = [];
  for (let y = 0; y < gd; y += 1) for (let x = 0; x < gw; x += 1) if (!hill(x - OUT, y - OUT)) { foot[y * gw + x] = high(x - OUT, y - OUT); queue.push(y * gw + x); }
  for (let q = 0; q < queue.length; q += 1) {
    const i = queue[q] as number;
    const x = i % gw;
    for (const n of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, i - gw, i + gw]) if (n >= 0 && n < gw * gd && (foot[n] as number) < 0) { foot[n] = foot[i] as number; off[n] = (off[i] as number) + 1; queue.push(n); }
  }
  const up = new Float32Array(gw * gd);
  for (let i = 0; i < gw * gd; i += 1) {
    const d = off[i] as number;
    if (d === 0) continue;
    const [x, y] = [(i % gw) - OUT, Math.floor(i / gw) - OUT];
    const [a, b] = near(x, y);
    // Out in the country the hills go on up for a while, and lie in ridges.
    const past = Math.max(Math.abs(x - a), Math.abs(y - b));
    const more = past === 0 ? 0 : 14 * Math.min(past, 14) * (0.55 + 0.9 * lot(Math.floor(x / 3), Math.floor(y / 3), 7));
    up[i] = Math.min(d * 46, Math.max(d * 9, (high(x, y) - (foot[i] as number)) / 10)) + more;
  }
  // Heights at the middles of cells, softened twice, and read with a curve that has no corners.
  let soft: Float32Array = up;
  for (let n = 0; n < 2; n += 1) soft = soft.map((_, i) => { let [s, k] = [0, 0]; for (const [o, w] of [[0, 4], [-1, 2], [1, 2], [-gw, 2], [gw, 2], [-gw - 1, 1], [gw + 1, 1], [-gw + 1, 1], [gw - 1, 1]] as const) { const v = soft[i + o]; if (v !== undefined) { s += v * w; k += w; } } return s / k; });
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const curve = (t: number): readonly [number, number, number] => [0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2];
  const rise = (x: number, z: number): number => {
    if (!hill(Math.floor(x / CELL), Math.floor(z / CELL))) return 0;
    const [fx, fy] = [clamp(x / CELL - 0.5 + OUT, 1, gw - 2), clamp(z / CELL - 0.5 + OUT, 1, gd - 2)];
    const [ix, iy] = [Math.round(fx), Math.round(fy)];
    const [cu, cv] = [curve(fx - ix), curve(fy - iy)];
    let h = 0;
    for (const b of [0, 1, 2] as const) for (const a of [0, 1, 2] as const) h += (soft[(iy + b - 1) * gw + ix + a - 1] as number) * cu[a] * cv[b];
    // The foot runs out flat on the side of the fields.
    let edge = 1;
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const [lx, lz] = [x / CELL - cx, z / CELL - cy];
    for (const [dx, dy, d] of [[-1, 0, lx], [1, 0, 1 - lx], [0, -1, lz], [0, 1, 1 - lz], [-1, -1, Math.hypot(lx, lz)], [1, -1, Math.hypot(1 - lx, lz)], [-1, 1, Math.hypot(lx, 1 - lz)], [1, 1, Math.hypot(1 - lx, 1 - lz)]] as const) if (!hill(cx + dx, cy + dy)) edge = Math.min(edge, d);
    // Spurs and gullies of many widths, larger the higher the hill.
    const rough = (0.16 * h + 3) * (Math.sin(x / 171 + 1.9 * Math.sin(z / 233)) * Math.sin(z / 139 + 1.4 * Math.sin(x / 197)) + 0.45 * Math.sin(x / 61 + 1.6 * Math.sin(z / 83)) + 0.2 * Math.sin(z / 29 + x / 47));
    return Math.max(0, (h + rough) * ease(clamp(edge, 0, 1)));
  };

  // The water, as a soft picture of its cells: corners are rounded off and widths are kept.
  const fine = 20;
  const per = CELL / fine;
  const [ww, wd] = [gw * per, gd * per];
  // Under a bridge the water goes on: a road or track cell with water on both sides of it is wet.
  const over = (x: number, y: number): boolean => 'rl'.includes(letter(x, y)) && ([[1, 0], [0, 1]] as const).some(([dx, dy]) => [-1, 1].every((way) => { for (let n = 1; n <= 4; n += 1) { const c = letter(x + dx * n * way, y + dy * n * way); if (c === 'w') return true; if (!'rl'.includes(c)) return false; } return false; }));
  const soaked = Array.from({ length: gw * gd }, (_, i) => { const [x, y] = [(i % gw) - OUT, Math.floor(i / gw) - OUT]; return letter(x, y) === 'w' || over(x, y); });
  let pic = new Float32Array(ww * wd);
  for (let y = 0; y < wd; y += 1) for (let x = 0; x < ww; x += 1) if (soaked[Math.floor(y / per) * gw + Math.floor(x / per)]) pic[y * ww + x] = 1;
  for (const way of [1, ww, 1, ww]) {
    const next = new Float32Array(ww * wd);
    const [run, lines, jump] = way === 1 ? [ww, wd, ww] : [wd, ww, 1];
    for (let l = 0; l < lines; l += 1) for (let k = 0; k < run; k += 1) { let s = 0; for (let o = -2; o <= 2; o += 1) s += pic[l * jump + clamp(k + o, 0, run - 1) * way] as number; next[l * jump + k * way] = s / 5; }
    pic = next;
  }
  // Where a road, a track or a house stands on a neck of land, the sea has not taken it.
  for (let y = 0; y < wd; y += 1) for (let x = 0; x < ww; x += 1) {
    const [cx, cy] = [Math.floor(x / per), Math.floor(y / per)];
    if (!soaked[cy * gw + cx] && 'rlh'.includes(letter(cx - OUT, cy - OUT)) && x % per > 0 && x % per < per - 1 && y % per > 0 && y % per < per - 1) pic[y * ww + x] = Math.min(pic[y * ww + x] as number, 0.36);
  }
  const wet = (x: number, z: number): number => {
    const [fx, fy] = [clamp(x / fine - 0.5 + OUT * per, 0, ww - 1.001), clamp(z / fine - 0.5 + OUT * per, 0, wd - 1.001)];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const at = (a: number, b: number): number => pic[(iy + b) * ww + ix + a] as number;
    const [tx, ty] = [fx - ix, fy - iy];
    // Banks wander a little.
    const wander = 0.05 * Math.sin(x / 37 + z / 53) + 0.035 * Math.sin(x / 19 - z / 23);
    const v = (at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty;
    return v <= 0.02 || v >= 0.98 ? v : v + wander;
  };
  return { letter, mark, hill, rise, wet };
}

/** Points `every` metres apart along a line of cells, with its corners rounded; the points in `fast` stay where they are. */
export function smooth(cells: readonly { x: number; y: number }[], fast: ReadonlySet<string>, times: number, every: number, beyond: number): P2[] {
  let pts: { x: number; z: number; held: boolean }[] = cells.map((c, i) => ({ x: c.x * CELL + 50, z: c.y * CELL + 50, held: i === 0 || i === cells.length - 1 || fast.has(`${c.x},${c.y}`) }));
  const end = (c: { x: number; y: number } | undefined, z: { x: number; z: number; held: boolean }): { x: number; z: number; held: boolean } | null => {
    if (!c || beyond === 0) return null;
    const [dx, dz] = c.x === 0 ? [-1, 0] : c.x === WIDE - 1 ? [1, 0] : c.y === 0 ? [0, -1] : c.y === DEEP - 1 ? [0, 1] : [0, 0];
    return dx === 0 && dz === 0 ? null : { x: z.x + dx * beyond, z: z.z + dz * beyond, held: true };
  };
  const [a, b] = [end(cells[0], pts[0]!), end(cells[cells.length - 1], pts[pts.length - 1]!)];
  if (a) pts.unshift(a);
  if (b) pts.push(b);
  for (let t = 0; t < times; t += 1) pts = pts.flatMap((p, i) => {
    const [q, r] = [pts[i - 1], pts[i + 1]];
    if (p.held || !q || !r) return [p];
    // Only a true corner is cut, so that straight runs stay few points.
    return [{ x: p.x * 0.7 + q.x * 0.3, z: p.z * 0.7 + q.z * 0.3, held: false }, { x: p.x * 0.7 + r.x * 0.3, z: p.z * 0.7 + r.z * 0.3, held: false }];
  });
  const out: P2[] = [];
  let left = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const [p, q] = [pts[i - 1]!, pts[i]!];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    for (; left < l; left += every) out.push([p.x + ((q.x - p.x) * left) / l, p.z + ((q.z - p.z) * left) / l]);
    left -= l;
  }
  const last = pts[pts.length - 1]!;
  const tail = out[out.length - 1];
  if (!tail || Math.hypot(tail[0] - last.x, tail[1] - last.z) > every * 0.3) out.push([last.x, last.z]); else out[out.length - 1] = [last.x, last.z];
  return out;
}

/** The same line without its corners: a train needs long bends. The points move less than half a cell. */
export const eased = (pts: readonly P2[], by: number): P2[] => pts.map((_, i) => {
  const n = Math.min(by, i, pts.length - 1 - i);
  let [x, z] = [0, 0];
  for (let k = -n; k <= n; k += 1) { x += pts[i + k]![0]; z += pts[i + k]![1]; }
  return [x / (n * 2 + 1), z / (n * 2 + 1)];
});
