// What towns are made of. A town is laid in pieces of 250 m, each a list of blocks by their place, size and roof. One list
// makes both the houses that stand up near by and the picture of them from above that the ground carries far off, so that
// nothing changes when one comes nearer: the picture grows out of the ground. The lists are pure; the picture needs a page.
import { chance } from '../chance';

/** Metres of a piece. Its streets along the edge are this wide, with the half on each side. */
export const PIECE = 250;
export const STREET = 17;
/** Blocks in a piece at most, and how many of the largest are drawn far off. */
export const MOST = 96;
export const FAR = 40;

/** Kinds of town, by how close people live. Each has two lists. */
export const TOWNS = ['village', 'sector', 'lanes', 'courts', 'slabs', 'towers', 'sheds', 'centre'] as const;

/** x, z, across, deep, height, turn in radians, roof (0 flat, 1 ridged, 2 patched), paint. */
export type Box = readonly [x: number, z: number, w: number, d: number, h: number, turn: number, roof: number, paint: number];

/** Paints of roofs and of the walls under them, as CSS. Few, and the same ones everywhere. */
export const ROOFS = ['#a4513a', '#b5654a', '#94452f', '#c07a58', '#dccfb2', '#cfc0a0', '#e6dcc4', '#aea393', '#9a9084', '#bdb3a2', '#6d625a', '#5f7f7a', '#4f7390', '#8a5a44', '#c9a25c', '#877a6c'] as const;
export const WALLS = ['#e0cfae', '#d8b98e', '#d9c4a0', '#c98f68', '#d3bd95', '#c9a97c', '#efe3c8', '#c8bba6', '#b9a68c', '#d6c9b2', '#b98a66', '#cbbfa6', '#d9cbb0', '#b58e6a', '#e2c98f', '#a98f78'] as const;
const BRICK = [0, 1, 2, 3, 13] as const, PALE = [4, 5, 6, 9, 7] as const, GREY = [7, 8, 9, 10, 15] as const, TIN = [8, 11, 12, 13, 7, 3, 15] as const;

type Dice = ReturnType<typeof chance>;
const between = (r: Dice, a: number, b: number): number => a + r.next() * (b - a);
const oneOf = <T>(r: Dice, list: readonly T[]): T => list[Math.floor(r.next() * list.length)]!;
const EDGE = STREET / 2 + 1.5, IN = PIECE - 2 * EDGE;

/** Rows of houses on both sides of lanes. */
function rows(r: Dice, o: { lanes: number; lane: number; front: readonly [number, number]; h: readonly [number, number]; roofs: readonly number[]; ridged: number; gaps: number }): Box[] {
  const out: Box[] = [], pitch = IN / o.lanes, deep = (pitch - o.lane) / 2;
  const break_ = between(r, 0.35, 0.65) * IN;
  for (let k = 0; k < o.lanes; k += 1) for (const side of [0, 1]) {
    const z = EDGE + k * pitch + deep * (side + 0.5);
    for (let x = EDGE; x < PIECE - EDGE - 8;) {
      const w = Math.min(between(r, ...o.front), PIECE - EDGE - x);
      const mid = x + w / 2;
      if (r.next() > o.gaps && Math.abs(mid - EDGE - break_) > w / 2 + 3) out.push([mid, z, w - 0.8, deep - between(r, 0.5, 3.5), between(r, ...o.h), 0, r.next() < o.ridged ? 1 : 0, oneOf(r, o.roofs)]);
      x += w;
    }
  }
  return out;
}
/** Houses round courts. */
function courts(r: Dice, n: number, h: readonly [number, number], roofs: readonly number[], ridged: number): Box[] {
  const out: Box[] = [], side = IN / n;
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
    const x = EDGE + (i + 0.5) * side, z = EDGE + (j + 0.5) * side, a = side - between(r, 7, 10), t = between(r, 11, 15), high = between(r, ...h), paint = oneOf(r, roofs), roof = r.next() < ridged ? 1 : 0;
    const leave = r.next() < 0.45 ? Math.floor(r.next() * 4) : -1;
    const four: Box[] = [[x, z - a / 2 + t / 2, a, t, high, 0, roof, paint], [x, z + a / 2 - t / 2, a, t, high + between(r, -3, 3), 0, roof, paint], [x - a / 2 + t / 2, z, t, a - 2 * t, high, 0, roof, paint], [x + a / 2 - t / 2, z, t, a - 2 * t, high + between(r, -3, 2), 0, roof, oneOf(r, roofs)]];
    four.forEach((b, k) => { if (k !== leave) out.push(b); });
    if (r.next() < 0.5) out.push([x + between(r, -6, 6), z + between(r, -6, 6), between(r, 7, 12), between(r, 7, 12), between(r, 4, 7), 0, 0, oneOf(r, TIN)]);
  }
  return out;
}
/** Small things strewn over a field of places, none on another. */
function strewn(r: Dice, n: number, size: readonly [number, number], h: readonly [number, number], roofs: readonly number[], ridged: number, patched: number, within = IN / 2): Box[] {
  const out: Box[] = [];
  for (let k = 0; k < n * 14 && out.length < n; k += 1) {
    const w = between(r, ...size), d = between(r, size[0], size[1] * 0.8), x = PIECE / 2 + between(r, -1, 1) * (within - w / 2), z = PIECE / 2 + between(r, -1, 1) * (within - d / 2);
    if (within < IN / 2 && Math.hypot(x - PIECE / 2, z - PIECE / 2) > within) continue;
    if (out.some((b) => Math.abs(b[0] - x) < (b[2] + w) / 2 + 1.6 && Math.abs(b[1] - z) < (b[3] + d) / 2 + 1.6)) continue;
    const u = r.next();
    out.push([x, z, w, d, between(r, ...h), between(r, -0.09, 0.09), u < ridged ? 1 : u < ridged + patched ? 2 : 0, oneOf(r, roofs)]);
  }
  return out;
}
const clear = (list: Box[], x0: number, z0: number, x1: number, z1: number): Box[] => list.filter((b) => b[0] + b[2] / 2 < x0 || b[0] - b[2] / 2 > x1 || b[1] + b[3] / 2 < z0 || b[1] - b[3] / 2 > z1);

const MAKERS: Readonly<Record<(typeof TOWNS)[number], (r: Dice, k: number) => Box[]>> = {
  village: (r) => strewn(r, 54, [9, 19], [3.2, 6.5], [...PALE, 14, 15, 1, 3], 0.25, 0.1, 108),
  sector: (r, k) => clear(rows(r, { lanes: k ? 4 : 5, lane: 11, front: [17, 30], h: [7, 13], roofs: [...PALE, ...PALE, 1, 3, 14], ridged: 0, gaps: 0.07 }), k ? 150 : 40, k ? 60 : 130, k ? 215 : 105, k ? 112 : 178),
  lanes: (r) => strewn(r, 96, [13, 25], [3.4, 8], [...TIN, ...BRICK], 0.1, 0.62),
  courts: (r, k) => courts(r, k ? 4 : 5, [11, 19], [...BRICK, ...BRICK, 5, 7], 0.7),
  slabs: (r, k) => {
    const out: Box[] = [];
    for (let j = 0; j < 5; j += 1) for (let i = 0; i < 3; i += 1) {
      if ((i * 3 + j * 2 + k) % 7 === 0) { out.push([EDGE + 38 + i * 76, EDGE + 24 + j * 46, 34, 22, 7, 0, 0, 7]); continue; }
      const along = (i + j + k) % 4 === 0;
      out.push([EDGE + 38 + i * 76, EDGE + 23 + j * 46, along ? 13 : between(r, 52, 64), along ? 40 : 13, oneOf(r, [16, 16, 28, 28, 34]), 0, 0, oneOf(r, [...PALE, 9, 14])]);
    }
    return out;
  },
  towers: (r, k) => {
    const out: Box[] = [];
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 4; i += 1) {
      const x = EDGE + 29 + i * 58, z = EDGE + 38 + j * 77;
      if ((i + j * 2 + k) % 5 === 0) { out.push(...[0, 1, 2].map((n): Box => [x - 16 + n * 17, z, 15, 42, between(r, 9, 15), 0, 0, oneOf(r, PALE)])); continue; }
      const h = between(r, 42, 88), w = between(r, 19, 25);
      out.push([x, z + 8, w, w, h, 0, 0, oneOf(r, [6, 4, 9])], [x, z + 8, w + 8, 9, h - between(r, 5, 12), 0, 0, 7], [x, z - 16, 44, 15, between(r, 6, 10), 0, 0, oneOf(r, GREY)]);
    }
    return out;
  },
  sheds: (r, k) => {
    const out: Box[] = [];
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 2; i += 1) {
      const x = EDGE + 58 + i * 116, z = EDGE + 38 + j * 76, n = (i + j + k) % 3 === 0 ? 1 : 3, w = between(r, 78, 98), d = between(r, 44, 56), paint = oneOf(r, [8, 11, 13, 7, 2]);
      for (let b = 0; b < n; b += 1) out.push([x - 4, z - d / 2 + (b + 0.5) * (d / n), w, d / n, between(r, 8, 11), 0, 1, paint]);
      out.push([x + w / 2 + 3, z + d / 2 - 8, 11, 14, 8, 0, 0, 4]);
    }
    return out;
  },
  centre: (r, k) => [...courts(r, 3, [18, 27], [5, 4, 7, 0, 2, 9], 0.3).map((b): Box => (b[2] > 50 || b[3] > 30 ? [b[0], b[1], b[2], b[3], b[4], 0, b[6], b[7]] : b)), ...(k ? [[PIECE / 2, PIECE / 2, 24, 24, 62, 0, 0, 6] as Box] : [])],
};
export const LISTED: readonly (readonly Box[])[] = TOWNS.flatMap((name, t) => [0, 1].map((k) => MAKERS[name](chance(7100 + t * 31 + k * 7), k).sort((a, b) => b[2] * b[3] * (b[4] + 6) - a[2] * a[3] * (a[4] + 6)).slice(0, MOST)));

/** Small things on the roofs, for near by: tanks, stair heads and sheds. Their paint holds which block they stand on, 32 for each. */
export const SMALL = 192;
export const FITTINGS: readonly (readonly Box[])[] = LISTED.map((list, l) => {
  const r = chance(91 + l), out: Box[] = [];
  for (const [n, [x, z, w, d, , turn, roof]] of list.entries()) {
    if (out.length >= SMALL - 3) break;
    if (roof === 1 || w < 9 || d < 9) continue;
    const lift = (dx: number, dz: number, a: number, b: number, c: number, paint: number): void => { out.push([x + dx, z + dz, a, b, c, turn, 3, paint + 32 * n]); };
    if (roof === 2) { lift(between(r, -0.2, 0.2) * w, between(r, -0.2, 0.2) * d, 1.7, 1.7, 1.6, 10); continue; }
    lift(-w * 0.28, -d * 0.24, 4.4, 3.4, 2.7, 9);
    lift(w * 0.22, d * 0.2, 1.9, 1.9, 1.9, 10);
    if (w > 24) lift(w * 0.36, -d * 0.22, 2.2, 1.9, 1.7, 7);
  }
  return out;
});

/** Lists as numbers for the GPU: two points of four for each block. */
export function tableOf(lists: readonly (readonly Box[])[], most: number): Float32Array {
  const out = new Float32Array(lists.length * most * 8);
  lists.forEach((list, l) => list.slice(0, most).forEach((b, i) => out.set(b, (l * most + i) * 8)));
  return out;
}

/** Ground of each kind of town, and how green it is between the houses. */
export const GROUND: Readonly<Record<(typeof TOWNS)[number], readonly [base: string, lane: string, green: number]>> = {
  village: ['#b9a070', '#cdb88c', 0.55], sector: ['#b3a184', '#c9bb9d', 0.34], lanes: ['#8f7c66', '#a8967c', 0.04], courts: ['#9b8972', '#b7a78d', 0.1],
  slabs: ['#8f9a62', '#c0b394', 0.75], towers: ['#a59b7c', '#c6baa0', 0.5], sheds: ['#a3927a', '#b7a78d', 0.1], centre: ['#a59680', '#c0b298', 0.16],
};
/** Points of the picture of a piece, each way. */
export const POINTS = 256;

/** The pieces from above, one after another, four bytes a point, the shadows with them. `lean` is where shadows go for a metre of height. */
export function paintPieces(lists: readonly (readonly Box[])[], ground: readonly (readonly [base: string, lane: string, green: number])[], lean: readonly [x: number, z: number]): Uint8Array {
  const canvas = document.createElement('canvas'), out = new Uint8Array(lists.length * POINTS * POINTS * 4);
  canvas.width = POINTS; canvas.height = POINTS;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  lists.forEach((list, l) => {
    const [base, lane, green] = ground[l]!, r = chance(300 + l);
    c.setTransform(POINTS / PIECE, 0, 0, POINTS / PIECE, 0, 0);
    c.fillStyle = base; c.fillRect(0, 0, PIECE, PIECE);
    for (let i = 0; i < 260 * green; i += 1) { c.fillStyle = oneOf(r, ['#6f7f45', '#5d7040', '#7f8b50', '#8d9459']); const s = between(r, 5, 15); c.beginPath(); c.arc(r.next() * PIECE, r.next() * PIECE, s / 2, 0, 7); c.fill(); }
    c.fillStyle = lane;
    c.fillRect(0, 0, PIECE, STREET / 2); c.fillRect(0, PIECE - STREET / 2, PIECE, STREET / 2); c.fillRect(0, 0, STREET / 2, PIECE); c.fillRect(PIECE - STREET / 2, 0, STREET / 2, PIECE);
    const shape = (b: Box, off: number): void => { c.save(); c.translate(b[0] + lean[0] * off, b[1] + lean[1] * off); c.rotate(b[5]); c.fillRect(-b[2] / 2, -b[3] / 2, b[2], b[3]); c.restore(); };
    c.fillStyle = '#5c4f48';
    for (const b of list) for (let k = 1; k <= 6; k += 1) shape(b, (b[4] * k) / 6);
    for (const b of [...list].sort((a, b) => a[4] - b[4])) {
      c.fillStyle = ROOFS[b[7]]!; shape(b, 0);
      if (b[6] === 1) { c.fillStyle = 'rgba(40,20,10,.2)'; c.save(); c.translate(b[0], b[1]); if (b[2] >= b[3]) c.fillRect(-b[2] / 2, -b[3] / 2, b[2], b[3] / 2); else c.fillRect(0, -b[3] / 2, b[2] / 2, b[3]); c.restore(); }
      if (b[6] === 2) for (let k = 0; k < 7; k += 1) { c.fillStyle = ROOFS[oneOf(r, TIN)]!; const w = between(r, 4, 7), d = between(r, 4, 7); c.save(); c.translate(b[0], b[1]); c.rotate(b[5]); c.fillRect(between(r, -b[2] / 2, b[2] / 2 - w), between(r, -b[3] / 2, b[3] / 2 - d), w, d); c.restore(); }
    }
    out.set(c.getImageData(0, 0, POINTS, POINTS).data, l * POINTS * POINTS * 4);
  });
  return out;
}

/** Metres of the picture of the fields, and its points. It repeats. */
export const FIELDS = 1600;
export const FIELD_POINTS = 1024;
/** What stands in the fields, by round of the year from April: the crops by share, as CSS. */
export const SEASONS: readonly (readonly string[])[] = [
  ['#d9b866', '#e0c47a', '#cfa957', '#c9b184', '#b99f6e', '#dcc890', '#a9a262', '#c6a465'], // the wheat is ripe or cut
  ['#8fa052', '#7f9648', '#a3ab60', '#98a457', '#b3a873', '#869a55', '#6f8b4a', '#a8a566'], // rice and millet stand green in the rain
  ['#c9a765', '#b89a63', '#a88d5f', '#d3b673', '#b7a06f', '#a39a5c', '#c2a877', '#9f8a63'], // the rice comes in, the earth is turned
  ['#93a556', '#a2ae5f', '#869c4e', '#c8b84f', '#97a65c', '#aab069', '#d0bd58', '#8b9d59'], // wheat is green, mustard is yellow
];
export function paintFields(): Uint8Array {
  const N = FIELD_POINTS, out = new Uint8Array(N * N * 4 * SEASONS.length), canvas = document.createElement('canvas'), r = chance(4711);
  canvas.width = N; canvas.height = N;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, plots: [number, number, number, number, number, boolean][] = [];
  const cut = (x: number, z: number, w: number, d: number): void => {
    const long = Math.max(w, d);
    if (long > 210 || (long > 95 && r.next() < 0.72) || (long > 62 && r.next() < 0.22)) {
      const t = between(r, 0.36, 0.64);
      if (w > d) { cut(x, z, w * t, d); cut(x + w * t, z, w * (1 - t), d); } else { cut(x, z, w, d * t); cut(x, z + d * t, w, d * (1 - t)); }
    } else plots.push([x, z, w, d, r.next(), r.next() < 0.5]);
  };
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) cut(i * 400, j * 400, 400, 400);
  const lines = plots.map(() => r.next());
  SEASONS.forEach((crops, s) => {
    c.setTransform(N / FIELDS, 0, 0, N / FIELDS, 0, 0);
    plots.forEach(([x, z, w, d, id, across], k) => {
      c.fillStyle = crops[Math.floor((id * 97 + s * 0.37) % 1 * crops.length)]!;
      c.fillRect(x, z, w + 1, d + 1);
      c.fillStyle = 'rgba(70,52,24,.1)';
      for (let u = 4; u < (across ? w : d); u += 8) if (across) c.fillRect(x + u, z, 2.4, d); else c.fillRect(x, z + u, w, 2.4);
      // The bund between two fields, and here and there a path or a row of trees on it.
      c.fillStyle = lines[k]! < 0.12 ? '#5f6b3a' : lines[k]! < 0.3 ? '#e2d3a8' : 'rgba(88,66,34,.5)';
      const t = lines[k]! < 0.3 ? 5 : 2.6;
      c.fillRect(x, z, w, t); c.fillRect(x, z, t, d);
    });
    out.set(c.getImageData(0, 0, N, N).data, s * N * N * 4);
  });
  return out;
}

/** Noise that repeats: three soft layers from coarse to fine, and one where every point has its own number. */
export const NOISE = 256;
export function paintNoise(): Uint8Array {
  const N = NOISE, out = new Uint8Array(N * N * 4), r = chance(1917);
  [4, 11, 29].forEach((first, c) => {
    const sum = new Float32Array(N * N);
    let gain = 1, all = 0;
    for (let f = first; f < N; f *= 2, gain *= 0.5) {
      const grid = Float32Array.from({ length: f * f }, () => r.next());
      for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
        const gx = (x * f) / N, gy = (y * f) / N, ix = Math.floor(gx), iy = Math.floor(gy), tx = gx - ix, ty = gy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), a = (ix + 1) % f, b = (iy + 1) % f;
        sum[y * N + x] = sum[y * N + x]! + gain * ((grid[iy * f + ix]! * (1 - sx) + grid[iy * f + a]! * sx) * (1 - sy) + (grid[b * f + ix]! * (1 - sx) + grid[b * f + a]! * sx) * sy);
      }
      all += gain;
    }
    for (let i = 0; i < sum.length; i += 1) out[i * 4 + c] = Math.round(Math.max(0, Math.min(1, (sum[i]! / all - 0.5) * 1.9 + 0.5)) * 255);
  });
  for (let i = 0; i < N * N; i += 1) out[i * 4 + 3] = Math.floor(r.next() * 256);
  return out;
}
