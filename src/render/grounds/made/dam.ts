// The valley the great dam stands in: a gorge cut by its river, the lake that
// has filled it behind the wall, and the hills it winds away between. The wall
// stands at nought, looks south, and holds the water to its north. In metres
// of the scene.
import { chance } from '../../chance';
import { GroundMap } from '../../groundmap';
import type { Hilly, Sheet } from '../../lay';
import { ease, graded, noise, Relief, ridges, type Cutting } from '../../relief';
import { pack, type Solid } from '../../solid';
import type { P2 } from './wide';

const CELL = 100;
const OUT = 48;
/** Where the lake stands and where the river does. */
export const LEVEL = { lake: 47.2, river: 0.6 } as const;
/** The gap the dam closes, from bank to bank. */
const GAP = { west: -190, east: 128 } as const;

/** The middle of the valley, and how far from it the hills begin. */
const middle = (z: number): number => (GAP.west + GAP.east) / 2 + ease(90, 700, Math.abs(z)) * (z > 0 ? 210 * Math.sin((z - 90) / 620) : 260 * Math.sin((z + 90) / 900));
const halfOf = (z: number): number => { const at = (GAP.east - GAP.west) / 2; return z > 0 ? at - 25 * ease(80, 420, z) + 26 * noise(z / 210, 3, 5) * ease(100, 300, z) : (at + 190 * ease(120, 900, -z) + 60 * noise(z / 330, 9, 5) * ease(120, 500, -z)) * (1 - ease(2300, 3500, -z)); };

function base(x: number, z: number): number {
  const d = Math.abs(x - middle(z)) - halfOf(z);
  const east = x > middle(z);
  // By the dam the rock was cut back to stand upright, and the top of each bank was levelled for the work.
  const cut = 1 - ease(60, 210, Math.abs(z + 25));
  const rough = (ridges(x / 520, z / 520, 21) - 0.5) * 1.3 + (ridges(x / 150, z / 150, 22) - 0.5) * 0.36;
  const wild = d <= 0 ? 0 : 78 * (1 - Math.exp(-d / 62)) + d * 0.24 + Math.min(150, d * 0.45) * rough;
  const top = east ? 60 : 48.8;
  const made = top * ease(0, 11, d) + Math.max(0, d - 95) * 0.42 * (1 + rough * 0.5);
  let h = Math.max(0, wild + (made - wild) * cut);
  h = h > 330 ? 330 + (h - 330) * 0.35 : h;
  // The floor: gravel by the river, meadow under the hills.
  const river = halfOf(z) * (1 - 0.52 * ease(90, 520, z));
  const bed = z > 0 ? ease(river - 6, river + 16, Math.abs(x - middle(z) - 30 * Math.sin(z / 260) * ease(120, 500, z))) : 0;
  h += -2.2 + bed * 6;
  const past = Math.max(Math.abs(x), Math.abs(z)) / CELL;
  return h * (1 - ease(OUT - 14, OUT - 2, past));
}

export interface DamValley { hills: Hilly; map: GroundMap; sheets: Sheet[]; trees: { x: number; y: number; z: number; size: number; own: number; bush: boolean }[]; /** Draws the road that comes down from the crown. */ road(g: Solid): void; at(x: number, z: number): number }

/** A sheet of water between two lines, darker in the middle; the land hides what is too much of it. */
function water(kind: Sheet['kind'], y: number, from: number, to: number, steps: number, edge: (z: number) => readonly [mid: number, half: number], front?: (x: number) => number): Sheet {
  const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
  const across = 48;
  for (let i = 0; i <= steps; i += 1) for (let k = 0; k <= across; k += 1) {
    const z = from + ((to - from) * i) / steps;
    const [mid, half] = edge(z);
    const u = (k / across) * 2 - 1;
    const x = mid + u * half;
    pos.push(x, y, i === 0 && front ? front(x) : z);
    uv.push(z, u);
    if (i > 0 && k > 0) { const a = i * (across + 1) + k; const b = a - across - 1; if (to > from) index.push(b - 1, a - 1, b, b, a - 1, a); else index.push(b - 1, b, a - 1, b, a, a - 1); }
  }
  return { pos, uv, index, kind };
}

let made: DamValley | null = null;
export function damValley(): DamValley {
  if (made) return made;
  const every = 10;
  // Off the crown to the east, round the shoulder, and down along the side of the gorge.
  const corners: P2[] = [[128, -24], [190, -30], [246, -4], [262, 60], [268, 150], [300, 280], [372, 420], [430, 600], [420, 820], [330, 1050], [230, 1300], [190, 1600]];
  const pts: P2[] = [];
  for (let i = 1; i < corners.length; i += 1) {
    const [p, a, b, q] = [corners[Math.max(0, i - 2)]!, corners[i - 1]!, corners[i]!, corners[Math.min(corners.length - 1, i + 1)]!];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every);
    for (let k = i === 1 ? 0 : 1; k <= n; k += 1) { const t = k / n; const c = (m: 0 | 1): number => 0.5 * (2 * a[m] + (b[m] - p[m]) * t + (2 * p[m] - 5 * a[m] + 4 * b[m] - q[m]) * t * t + (3 * a[m] - p[m] - 3 * b[m] + q[m]) * t ** 3); pts.push([c(0), c(1)]); }
  }
  const y = graded(pts.map(([x, z]) => base(x, z)), every, 7, 0.075, new Map([[0, 60], [1, 60], [2, 60], [3, 60]]), () => 4.2);
  const ways: Cutting[] = [{ pts: pts.slice(1), y: y.slice(1).map((v) => v - 0.45), half: 8 }];
  const drawn = pack('#ab9f84');
  const wood = pack('#4d5a35');
  const relief = new Relief({
    x0: -OUT, y0: -OUT, x1: OUT, y1: OUT, cell: CELL, base, wet: () => 0, bank: 1, pads: [], digs: [], ways,
    skin: (x, z, h) => {
      // The lake falls in summer and leaves a bare band all round it.
      if (z < -20 && h < LEVEL.lake + 2.6) return { colour: drawn, share: 0.9 * (1 - ease(LEVEL.lake + 1.2, LEVEL.lake + 2.6, h)), benches: 0 };
      if (z > 0 && h < 2.6 && Math.abs(z) < 4000) return { colour: drawn, share: 0.75 * (1 - ease(1.4, 2.6, h)), benches: 0 };
      const past = Math.hypot(x, z);
      return { colour: wood, share: 0.62 * ease(800, 1300, past) * ease(8, 40, h), benches: 0 };
    },
    finest: (cx, cy) => { const past = Math.max(Math.abs(cx + 0.5), Math.abs(cy + 0.5)); return past < 6 ? 16 : past < 18 ? 8 : past < 30 ? 4 : 2; },
  });
  const at = (x: number, z: number): number => relief.at(x, z);
  const map = new GroundMap({ x0: -1500, z0: -1500, x1: 1500, z1: 1500 }, 5);
  map.rect(map.area, 'green', 0.72, 1);
  map.path(pts.slice(2) as [number, number][], 13, 'trodden', 0.9);
  for (const r of [{ x0: 136, z0: -92, x1: 232, z1: -8 }, { x0: -282, z0: -92, x1: -202, z1: 22 }]) map.rect(r, 'trodden', 0.7, 22);
  const rnd = chance(77);
  const trees: DamValley['trees'] = [];
  for (let i = 0; i < 16000 && trees.length < 5200; i += 1) {
    const [x, z] = [rnd.span(-1250, 1250), rnd.span(-1250, 1450)];
    const h = at(x, z);
    if (h < (z < 0 ? LEVEL.lake + 4 : 4.4)) continue;
    const [a, b] = relief.lean(x, z);
    const steep = Math.hypot(a, b);
    // Woods stand in the hollows and along the foot; the crags are bare, and so is what the builders levelled.
    if (steep > 0.85 || (Math.abs(z + 35) < 75 && x > -300 && x < 250)) continue;
    if (noise(x / 170, z / 170, 31) + 0.5 * noise(x / 52, z / 52, 32) + (steep > 0.5 ? -0.25 : 0) + (h < (z < 0 ? 75 : 26) ? 0.3 : 0) < -0.12) continue;
    if (pts.some((p) => Math.abs(p[0] - x) < 12 && Math.abs(p[1] - z) < 12)) continue;
    trees.push({ x, y: h - 0.2, z, size: rnd.span(0.7, 1.35), own: rnd.next(), bush: rnd.odds(steep > 0.55 ? 0.7 : 0.3) });
  }
  // The wall is bent against the water; behind the powerhouse its back is straight.
  const front = (x: number): number => (x < -86 ? -17.5 : -31.5 + (1 - Math.cos((x - 20) / 460)) * 460);
  const sheets: Sheet[] = [
    water('sea', LEVEL.lake, -40, -3500, 70, (z) => { const near = ease(45, 170, -z); return [middle(z), halfOf(z) + 9 + near * 130]; }, front),
    water('river', LEVEL.river, 0, OUT * CELL - 900, 90, (z) => [middle(z), halfOf(z) + 4]),
  ];
  const road = (g: Solid): void => {
    const side = pts.map((p, i) => { const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as const; });
    const put = (from: number, to: number, up: number): void => { for (let i = 1; i < pts.length; i += 1) { const q = (k: number, o: number): [number, number, number] => [pts[k]![0] + side[k]![0] * o, y[k]! + up, pts[k]![1] + side[k]![1] * o]; g.quad(q(i - 1, from), q(i, from), q(i, to), q(i - 1, to)); } };
    g.paint('#6d675e', 'asphalt'); put(3.6, -3.6, 0.1);
    g.paint('#cfc5b2', 'concrete'); put(4.1, 3.6, 0.13); put(-3.6, -4.1, 0.13);
  };
  const hills: Hilly = { relief, ox: 0, oz: 0, way: at, over: { x0: -1500, z0: -1500, x1: 1500, z1: 1500 }, rock: '#8b7a66', bare: 0.95 };
  made = { hills, map, sheets, trees, road, at };
  return made;
}
