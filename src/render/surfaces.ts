// What things are made of. Every surface is painted here in code as a tile of
// 512 by 512 that repeats without a seam: colour as a share of the paint under
// it (one half leaves the paint as it is), and relief with roughness. They go
// to the GPU as two arrays, so that a whole village of brick, plaster, sheet
// and jute is one material and one draw call. An outside texture can take a
// layer later without anything else changing.
import { chance } from './chance';

export const TILE = 512;
const N = TILE;
const MASK = N - 1;

/** Every surface: its layer, and the metres one tile covers. */
export const SURFACE = {
  plain: { layer: 0, size: 3 },
  brick: { layer: 1, size: 1.92 },
  plaster: { layer: 2, size: 5 },
  concrete: { layer: 3, size: 5 },
  sheet: { layer: 4, size: 1.6 },
  tarp: { layer: 5, size: 5 },
  jute: { layer: 6, size: 1 },
  wood: { layer: 7, size: 1.2 },
  bark: { layer: 8, size: 1.4 },
  paving: { layer: 9, size: 2.4 },
  asphalt: { layer: 10, size: 5 },
  soil: { layer: 11, size: 7 },
  ballast: { layer: 12, size: 1.8 },
  wheat: { layer: 13, size: 3.2 },
  grass: { layer: 14, size: 4 },
  stubble: { layer: 15, size: 3 },
  broadleaf: { layer: 16, size: 1 },
  droopleaf: { layer: 17, size: 1 },
  stalks: { layer: 18, size: 1 },
  terrace: { layer: 19, size: 2 },
  enamel: { layer: 20, size: 2.5 },
  fodder: { layer: 21, size: 2.6 },
  grain: { layer: 22, size: 1.2 },
  straw: { layer: 23, size: 2 },
  sackwall: { layer: 24, size: 2.7 },
  furrow: { layer: 25, size: 3 },
  windows: { layer: 26, size: 3.2 },
  panes: { layer: 27, size: 2.4 },
  lamp: { layer: 28, size: 1 },
} as const;
export type Surface = keyof typeof SURFACE;
export const LAYERS = Object.keys(SURFACE).length;

/** The two arrays, layer after layer, four bytes a pixel. */
export interface SurfaceData {
  /** Red, green and blue as a share of the paint, and how solid it is. */
  colour: Uint8Array;
  /** The lean of the surface across and up, roughness, and how open it is to the sky. */
  relief: Uint8Array;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Soft noise that repeats at the edge of the tile, from 0 to 1, with its middle near one half. */
function cloud(seed: number, first: number, octaves: number): Float32Array {
  const out = new Float32Array(N * N);
  const rnd = chance(seed);
  let gain = 1;
  let total = 0;
  for (let o = 0, freq = first; o < octaves && freq <= N / 2; o += 1, freq *= 2) {
    const grid = Float32Array.from({ length: freq * freq }, () => rnd.next());
    const step = freq / N;
    for (let y = 0; y < N; y += 1) {
      const gy = y * step;
      const iy = Math.floor(gy);
      const ty = gy - iy;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (iy % freq) * freq;
      const r1 = ((iy + 1) % freq) * freq;
      for (let x = 0; x < N; x += 1) {
        const gx = x * step;
        const ix = Math.floor(gx);
        const tx = gx - ix;
        const sx = tx * tx * (3 - 2 * tx);
        const c0 = ix % freq;
        const c1 = (ix + 1) % freq;
        const a = (grid[r0 + c0] as number) * (1 - sx) + (grid[r0 + c1] as number) * sx;
        const b = (grid[r1 + c0] as number) * (1 - sx) + (grid[r1 + c1] as number) * sx;
        out[y * N + x] = (out[y * N + x] as number) + gain * (a * (1 - sy) + b * sy);
      }
    }
    total += gain;
    gain *= 0.55;
  }
  for (let i = 0; i < out.length; i += 1) out[i] = clamp01(((out[i] as number) / total - 0.5) * 1.7 + 0.5);
  return out;
}

/** One tile while it is painted. */
class Tile {
  readonly r = new Float32Array(N * N).fill(0.5);
  readonly g = new Float32Array(N * N).fill(0.5);
  readonly b = new Float32Array(N * N).fill(0.5);
  readonly a = new Float32Array(N * N).fill(1);
  readonly h = new Float32Array(N * N);
  readonly rough = new Float32Array(N * N).fill(0.9);
  /** Paints every pixel. */
  each(fn: (i: number, x: number, y: number) => void): this {
    for (let y = 0, i = 0; y < N; y += 1) for (let x = 0; x < N; x += 1, i += 1) fn(i, x, y);
    return this;
  }
  /** One grey for all three. */
  grey(i: number, v: number): void { this.r[i] = v; this.g[i] = v; this.b[i] = v; }
  rgb(i: number, r: number, g: number, b: number): void { this.r[i] = r; this.g[i] = g; this.b[i] = b; }
  /** A leaf, an ear or a stone: a rounded sliver laid over what is there. */
  sliver(cx: number, cy: number, angle: number, length: number, width: number, height: number, paint: (along: number, across: number, i: number) => void): void {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const reach = Math.ceil(Math.max(length, width) / 2) + 1;
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const u = (dx * ca + dy * sa) / (length / 2);
        const v = (-dx * sa + dy * ca) / (width / 2);
        // Pointed at both ends.
        const edge = 1 - u * u;
        if (edge <= 0 || Math.abs(v) > edge) continue;
        const i = (((Math.floor(cy) + dy) & MASK) * N) + ((Math.floor(cx) + dx) & MASK);
        const top = height + (1 - Math.abs(v) / edge) * 0.25;
        if (top < (this.h[i] as number)) continue;
        this.h[i] = top;
        paint(u, v / edge, i);
      }
    }
  }
}

type Painter = (t: Tile) => { relief: number };

/** Paints every layer. About half a second on a laptop, once. */
export function paintSurfaces(): SurfaceData {
  const broad = cloud(11, 3, 7);
  const mid = cloud(23, 10, 5);
  const fine = cloud(37, 48, 3);
  const grit = cloud(41, 256, 1);
  const at = (f: Float32Array, x: number, y: number): number => f[((y & MASK) * N) + (x & MASK)] as number;

  const brickwork = (t: Tile, across: number, courses: number, joint: number, bond: number, stain: number): void => {
    const bw = N / across;
    const bh = N / courses;
    t.each((i, x, y) => {
      const wob = ((mid[i] as number) - 0.5) * 2.4;
      const row = Math.floor((y + wob) / bh);
      const sx = x + wob + ((row & 1) === 1 ? bw * bond : 0);
      const col = Math.floor(sx / bw);
      const ex = Math.min(sx - col * bw, (col + 1) * bw - sx);
      const ey = Math.min(y + wob - row * bh, (row + 1) * bh - y - wob);
      const face = smooth(joint * 0.5, joint * 1.5, Math.min(ex, ey) + (fine[i] as number) * 1.2 - 0.6);
      const k = Math.imul((col & 63) + (row & 63) * 71 + 7, 2654435761) >>> 0;
      const one = (k % 997) / 997;
      const burnt = one > 0.86 ? 0.78 : 1;
      const v = (0.4 + one * 0.16 + ((fine[i] as number) - 0.5) * 0.12) * burnt * (1 - stain * (broad[i] as number) * 0.35);
      const m = 0.62 + ((fine[i] as number) - 0.5) * 0.1 - stain * (broad[i] as number) * 0.2;
      t.rgb(i, m * 0.86 * (1 - face) + v * 1.06 * face, m * 1.02 * (1 - face) + v * (0.94 + one * 0.1) * face, m * 1.12 * (1 - face) + v * 0.94 * face);
      t.h[i] = face * (0.8 + (fine[i] as number) * 0.2);
      t.rough[i] = 0.92;
    });
  };
  const speckled = (t: Tile, stones: number, size: [number, number], seed: number): void => {
    const rnd = chance(seed);
    t.each((i) => t.grey(i, 0.26));
    for (let s = 0; s < stones; s += 1) {
      const v = rnd.span(0.36, 0.66);
      const warm = rnd.span(-0.03, 0.05);
      t.sliver(rnd.next() * N, rnd.next() * N, rnd.next() * Math.PI, rnd.span(size[0], size[1]) * 1.3, rnd.span(size[0], size[1]) * 1.5, rnd.next(), (_, across, i) => {
        const l = v * (1 - Math.abs(across) * 0.3);
        t.rgb(i, l + warm, l, l - warm);
      });
    }
  };
  const canopy = (t: Tile, seed: number, count: number, length: number, width: number, lean: number, rows: number): void => {
    const rnd = chance(seed);
    t.each((i) => t.rgb(i, 0.23, 0.21, 0.17));
    for (let s = 0; s < count; s += 1) {
      const row = rnd.next() * N;
      // Drilled in rows: the ears stand thicker over each one.
      const y = rows > 0 ? (Math.floor((row / N) * rows) + 0.5 + rnd.span(-0.36, 0.36)) * (N / rows) : row;
      const v = rnd.span(0.42, 0.66);
      const ripe = rnd.span(-0.03, 0.05);
      t.sliver(rnd.next() * N, y, rnd.span(-lean, lean), length * rnd.span(0.7, 1.25), width * rnd.span(0.8, 1.3), rnd.next(), (along, across, i) => {
        const l = v * (0.86 + 0.2 * along) * (1 - Math.abs(across) * 0.35);
        t.rgb(i, l + ripe, l, l - ripe);
      });
    }
  };
  const foliage = (t: Tile, seed: number, clusters: number, leaves: number, length: number, width: number, droop: boolean): void => {
    const rnd = chance(seed);
    t.a.fill(0);
    for (let c = 0; c < clusters; c += 1) {
      const a = rnd.next() * Math.PI * 2;
      const d = Math.sqrt(rnd.next()) * N * 0.4;
      const cx = N / 2 + Math.cos(a) * d;
      const cy = N / 2 + Math.sin(a) * d;
      for (let l = 0; l < leaves; l += 1) {
        const spread = N * 0.066;
        const x = cx + rnd.span(-spread, spread) * (droop ? 0.7 : 1);
        const y = cy + rnd.span(-spread, spread) * (droop ? 1.7 : 1);
        if (Math.hypot(x - N / 2, y - N / 2) > N * 0.47) continue;
        const v = rnd.span(0.36, 0.64);
        const yellow = rnd.span(-0.03, 0.06);
        const turn = droop ? Math.PI / 2 + rnd.span(-0.45, 0.45) : rnd.next() * Math.PI;
        t.sliver(x, y, turn, length * rnd.span(0.7, 1.3), width * rnd.span(0.8, 1.2), rnd.next(), (_, across, i) => {
          const l2 = v * (Math.abs(across) < 0.12 ? 1.18 : 1 - Math.abs(across) * 0.14);
          t.rgb(i, l2 + yellow, l2, l2 - yellow);
          t.a[i] = 1;
        });
      }
    }
    // Clear glass takes the colour of leaves, so that no dark edge shows when it is drawn small.
    t.each((i) => { if (t.a[i] === 0) t.rgb(i, 0.47, 0.46, 0.44); });
  };

  const painters: Record<Surface, Painter> = {
    plain: (t) => {
      t.each((i) => { t.grey(i, 0.485 + ((mid[i] as number) - 0.5) * 0.05); t.h[i] = (fine[i] as number) * 0.1; });
      return { relief: 0.5 };
    },
    brick: (t) => { brickwork(t, 8, 24, 2.6, 0.5, 0.5); return { relief: 2.2 }; },
    plaster: (t) => {
      t.each((i, x, y) => {
        const run = at(mid, x, y >> 4);
        const patch = smooth(0.7, 0.76, broad[i] as number);
        const v = 0.51 + ((mid[i] as number) - 0.5) * 0.07 - smooth(0.6, 0.95, run) * 0.09 - patch * 0.1;
        t.rgb(i, v, v - patch * 0.012, v - patch * 0.035);
        t.h[i] = (fine[i] as number) * 0.35 - patch * 0.6;
        t.rough[i] = 0.94;
      });
      return { relief: 1.1 };
    },
    concrete: (t) => {
      t.each((i, x, y) => {
        const board = y % 64;
        const seam = board < 2 ? 1 : 0;
        const drip = smooth(0.58, 0.95, at(mid, x, y >> 5)) * 0.13;
        const v = 0.51 + ((broad[i] as number) - 0.5) * 0.13 + ((fine[i] as number) - 0.5) * 0.06 - drip - seam * 0.1;
        t.rgb(i, v, v - 0.003, v - drip * 0.1);
        t.h[i] = (fine[i] as number) * 0.3 - seam * 0.9;
        t.rough[i] = 0.88;
      });
      return { relief: 1.2 };
    },
    sheet: (t) => {
      t.each((i, x, y) => {
        const wave = 0.5 + 0.5 * Math.cos((x / N) * Math.PI * 2 * 18);
        const rust = smooth(0.66, 0.86, (broad[i] as number) * 0.7 + at(mid, x, y >> 3) * 0.3);
        const v = 0.36 + wave * 0.18 + ((mid[i] as number) - 0.5) * 0.07;
        t.rgb(i, v * (1 + rust * 0.12), v * (1 - rust * 0.3), v * (1 - rust * 0.52));
        t.h[i] = wave * 4;
        t.rough[i] = 0.45 + rust * 0.45;
      });
      return { relief: 1.3 };
    },
    tarp: (t) => {
      t.each((i, x, y) => {
        // Folds: ridges where two soft fields cross one half.
        const f = 1 - Math.abs((at(broad, x + ((mid[i] as number) * 40), y) - 0.5) * 5);
        const f2 = 1 - Math.abs((at(mid, x, y) - 0.5) * 4);
        const fold = Math.max(0, f) * 0.7 + Math.max(0, f2) * 0.3;
        const dust = smooth(0.45, 0.9, broad[i] as number);
        const v = 0.42 + fold * 0.13;
        t.rgb(i, v + dust * 0.09, v + dust * 0.07, v + dust * 0.03);
        t.h[i] = fold * 3.4;
        t.rough[i] = 0.42 + dust * 0.4;
      });
      return { relief: 1.4 };
    },
    jute: (t) => {
      t.each((i, x, y) => {
        const warp = 0.5 + 0.5 * Math.sin((x / N) * Math.PI * 2 * 64);
        const weft = 0.5 + 0.5 * Math.sin((y / N) * Math.PI * 2 * 64);
        const over = ((x >> 3) + (y >> 3)) & 1 ? warp : weft;
        const v = 0.42 + over * 0.12 + ((mid[i] as number) - 0.5) * 0.14;
        t.rgb(i, v, v * 0.99, v * 0.96);
        t.h[i] = over;
      });
      return { relief: 1.1 };
    },
    wood: (t) => {
      t.each((i, x, y) => {
        const plank = y % 128;
        const gap = plank < 4 ? 1 : 0;
        const vein = at(fine, x >> 4, y + (at(mid, x >> 2, y) * 14) | 0);
        const v = 0.42 + vein * 0.16 + (((y >> 7) * 37) % 5) * 0.018 - gap * 0.24;
        t.rgb(i, v, v, v);
        t.h[i] = vein * 0.6 - gap * 2;
        t.rough[i] = 0.8;
      });
      return { relief: 1.2 };
    },
    bark: (t) => {
      t.each((i, x, y) => {
        const crack = at(fine, x, y >> 3);
        const v = 0.36 + crack * 0.26 + ((broad[i] as number) - 0.5) * 0.18;
        t.grey(i, v);
        t.h[i] = crack * 2;
      });
      return { relief: 1.6 };
    },
    paving: (t) => {
      // Bricks on edge, laid in herringbone and trodden for years.
      const u = N / 16;
      t.each((i, x, y) => {
        const gx = Math.floor(x / u);
        const gy = Math.floor(y / u);
        const k = (((gx - gy) % 4) + 4) % 4;
        const fx = x - gx * u;
        const fy = y - gy * u;
        const flat = k < 2;
        const ex = flat ? (k === 0 ? fx : u - fx) : Math.min(fx, u - fx);
        const ey = flat ? Math.min(fy, u - fy) : (k === 2 ? u - fy : fy);
        const id = flat ? gx - k + gy * 31 : gx * 17 + (gy - (k === 2 ? 0 : 1)) * 13 + 99;
        const one = ((Math.imul((id & 1023) + 11, 2654435761) >>> 0) % 997) / 997;
        const face = smooth(0.4, 3.2, Math.min(ex, ey) + (fine[i] as number) * 1.4 - 0.7);
        const chaff = smooth(0.52, 0.86, broad[i] as number);
        const v = (0.4 + one * 0.15) * (0.72 + face * 0.28);
        t.rgb(i, v + chaff * 0.09, v + chaff * 0.1, v + chaff * 0.07);
        t.h[i] = face * (0.7 + one * 0.3) * (1 - chaff * 0.6);
      });
      return { relief: 1.5 };
    },
    asphalt: (t) => {
      t.each((i) => {
        const patch = smooth(0.62, 0.66, broad[i] as number);
        const v = 0.46 + ((grit[i] as number) - 0.5) * 0.12 + ((mid[i] as number) - 0.5) * 0.12 - patch * 0.09;
        t.rgb(i, v + 0.01, v, v - 0.008);
        t.h[i] = (grit[i] as number) * 0.6 + patch * 0.4;
        t.rough[i] = 0.85 - patch * 0.1;
      });
      return { relief: 0.8 };
    },
    soil: (t) => {
      const rnd = chance(5);
      t.each((i) => {
        const clod = (mid[i] as number) * 0.6 + (fine[i] as number) * 0.4;
        const v = 0.4 + clod * 0.17 + ((broad[i] as number) - 0.5) * 0.1;
        t.rgb(i, v + 0.012, v, v - 0.012);
        t.h[i] = clod * 1.6;
      });
      for (let s = 0; s < 900; s += 1) {
        const v = rnd.span(0.5, 0.68);
        t.sliver(rnd.next() * N, rnd.next() * N, rnd.next() * 3, rnd.span(3, 9), 2.2, 4, (_, __, i) => { t.rgb(i, v, v * 0.98, v * 0.88); });
      }
      return { relief: 1.4 };
    },
    ballast: (t) => { speckled(t, 5200, [9, 20], 7); return { relief: 3.4 }; },
    wheat: (t) => { canopy(t, 9, 9000, 34, 7, 0.5, 16); return { relief: 2.6 }; },
    grass: (t) => {
      canopy(t, 15, 10500, 22, 3.6, 1.6, 0);
      t.each((i) => {
        const dry = smooth(0.42, 0.78, broad[i] as number);
        t.r[i] = (t.r[i] as number) * (1 + dry * 0.34);
        t.b[i] = (t.b[i] as number) * (1 - dry * 0.1);
      });
      return { relief: 1.8 };
    },
    stubble: (t) => {
      const rnd = chance(19);
      t.each((i) => { const v = 0.36 + (mid[i] as number) * 0.12; t.rgb(i, v, v * 0.96, v * 0.9); });
      for (let s = 0; s < 6200; s += 1) {
        const y = (Math.floor(rnd.next() * 14) + 0.5 + rnd.span(-0.2, 0.2)) * (N / 14);
        const loose = rnd.odds(0.3);
        const v = rnd.span(0.5, 0.72);
        t.sliver(rnd.next() * N, loose ? rnd.next() * N : y, loose ? rnd.next() * 3 : rnd.span(1.1, 2), loose ? 24 : 15, 3, rnd.next(), (_, __, i) => t.rgb(i, v, v, v * 0.98));
      }
      return { relief: 2 };
    },
    broadleaf: (t) => { foliage(t, 29, 34, 14, 36, 17, false); return { relief: 2 }; },
    droopleaf: (t) => { foliage(t, 31, 34, 17, 62, 9, true); return { relief: 2 }; },
    stalks: (t) => {
      // A tuft of wheat from the side: stems, a few blades, bearded ears that hang a little. Row 0 is the foot.
      const rnd = chance(43);
      t.a.fill(0);
      t.each((i) => t.rgb(i, 0.52, 0.49, 0.42));
      for (let s = 0; s < 34; s += 1) {
        const foot = rnd.span(0.06, 0.94) * N;
        const lean = rnd.span(-0.11, 0.11);
        const tall = rnd.span(0.68, 0.84) * N;
        const v = rnd.span(0.42, 0.56);
        const depth = rnd.next();
        for (let k = 0; k < tall; k += 3) {
          const x = foot + lean * k;
          if (x < 6 || x > N - 6) break;
          t.sliver(x, k, Math.PI / 2 - lean, 9, 5.5, depth, (_, __, i) => { t.rgb(i, v, v * 1.02, v * 0.92); t.a[i] = 1; });
        }
        const hx = foot + lean * tall;
        const bow = rnd.span(-0.5, 0.5);
        if (hx < 40 || hx > N - 40) continue;
        for (let e = 0; e < 13; e += 1) {
          const px = hx + Math.sin(bow) * e * 5.4;
          const py = tall + Math.cos(bow) * e * 5.4;
          const side = e % 2 === 0 ? 1 : -1;
          const l = rnd.span(0.52, 0.7);
          t.sliver(px + side * 3, py, Math.PI / 2 - bow - side * 0.5, 17, 9, depth + 0.3, (_, across, i) => { const w = l * (1 - Math.abs(across) * 0.3); t.rgb(i, w, w * 0.98, w * 0.9); t.a[i] = 1; });
          for (let q = 0; q < 34; q += 4) {
            const a = Math.PI / 2 - bow - side * 0.42;
            t.sliver(px + side * 4 + Math.cos(a) * q, py + Math.sin(a) * q, a, 8, 2.6, depth + 0.1, (_, __, i) => { t.rgb(i, 0.66, 0.64, 0.56); t.a[i] = 1; });
          }
        }
        if (rnd.odds(0.6)) {
          const y0 = rnd.span(0.25, 0.6) * N;
          const s0 = rnd.odds(0.5) ? 1 : -1;
          for (let q = 0; q < 60; q += 5) {
            const x = foot + lean * y0 + s0 * q;
            if (x > 8 && x < N - 8) t.sliver(x, y0 + q * 0.8 - (q * q) / 70, s0 * (0.7 - q / 60), 12, 6, depth, (_, __, i) => { t.rgb(i, 0.5, 0.5, 0.42); t.a[i] = 1; });
          }
        }
      }
      for (let i = N * (N - 3); i < N * N; i += 1) t.a[i] = 0;
      return { relief: 1.4 };
    },
    terrace: (t) => {
      const u = N / 8;
      t.each((i, x, y) => {
        const e = Math.min(x % u, u - (x % u), y % u, u - (y % u));
        const one = ((Math.imul(Math.floor(x / u) * 7 + Math.floor(y / u) * 29 + 3, 2654435761) >>> 0) % 997) / 997;
        const face = smooth(0.5, 3, e);
        const moss = smooth(0.55, 0.9, broad[i] as number);
        const v = (0.43 + one * 0.11) * (0.8 + face * 0.2) - moss * 0.09;
        t.rgb(i, v, v + moss * 0.01, v);
        t.h[i] = face;
      });
      return { relief: 1 };
    },
    enamel: (t) => {
      t.each((i, x, y) => {
        const chip = smooth(0.74, 0.78, (mid[i] as number) * 0.6 + (broad[i] as number) * 0.4);
        const streak = smooth(0.6, 0.95, at(mid, x, y >> 4)) * 0.07;
        const v = 0.5 + ((broad[i] as number) - 0.5) * 0.06 - streak;
        t.rgb(i, v * (1 - chip * 0.35), v * (1 - chip * 0.5), v * (1 - chip * 0.6));
        t.h[i] = -chip * 0.6 + (fine[i] as number) * 0.06;
        t.rough[i] = 0.36 + chip * 0.5 + streak * 2;
      });
      return { relief: 1 };
    },
    fodder: (t) => { canopy(t, 47, 7000, 26, 13, 3, 0); return { relief: 2.4 }; },
    grain: (t) => { canopy(t, 53, 14000, 13, 6.5, 3, 0); return { relief: 1.8 }; },
    straw: (t) => { canopy(t, 59, 9000, 60, 3.6, 0.8, 0); return { relief: 2 }; },
    sackwall: (t) => {
      // Sacks laid flat, end on and side on by turns, bellied out between their neighbours.
      const rows = 12;
      const bh = N / rows;
      t.each((i, x, y) => {
        const row = Math.floor(y / bh);
        const across = row % 2 === 0 ? 3 : 6;
        const bw = N / across;
        const sx = x + (row % 4 < 2 ? 0 : bw * 0.5) + ((mid[i] as number) - 0.5) * 10;
        const col = Math.floor(sx / bw);
        const u = ((sx - col * bw) / bw) * 2 - 1;
        const v = ((y - row * bh) / bh) * 2 - 1;
        const belly = Math.sqrt(Math.max(0, 1 - u ** 6)) * Math.sqrt(Math.max(0, 1 - v * v * 0.98));
        const one = ((Math.imul((((col % across) + across) % across) * 13 + row * 57 + 5, 2654435761) >>> 0) % 997) / 997;
        const weave = ((x >> 1) + (y >> 1)) & 1 ? 0.02 : -0.02;
        const l = (0.4 + one * 0.14) * (0.35 + belly * 0.7) + weave;
        t.rgb(i, l, l * 0.99, l * 0.95);
        t.h[i] = belly * 9;
      });
      return { relief: 1.2 };
    },
    furrow: (t) => {
      t.each((i, _, y) => {
        const wave = 0.5 + 0.5 * Math.cos((y / N) * Math.PI * 2 * 7 + ((mid[i] as number) - 0.5) * 1.6);
        const clod = (fine[i] as number) * 0.5 + (mid[i] as number) * 0.5;
        const v = 0.33 + wave * 0.12 + clod * 0.14;
        t.rgb(i, v + 0.01, v, v - 0.01);
        t.h[i] = wave * 5 + clod * 3;
      });
      return { relief: 1.2 };
    },
    // One window to a tile in a plastered wall: for walls with too many of them to build each.
    windows: (t) => {
      const m = N / 3.2;
      t.each((i, x, y) => {
        const wx = Math.abs(x - N / 2) / m;
        const wy = y / m;
        const inside = smooth(0.66, 0.63, wx) * smooth(0.88, 0.91, wy) * smooth(2.46, 2.43, wy);
        const frame = Math.max(smooth(0.05, 0.03, Math.abs(wx - 0.02)), smooth(0.05, 0.03, Math.abs(wy - 1.95)), smooth(0.56, 0.6, wx), smooth(0.98, 0.94, wy), smooth(2.36, 2.4, wy));
        const sill = smooth(0.82, 0.8, wx) * smooth(0.74, 0.77, wy) * smooth(0.91, 0.88, wy);
        const slab = smooth(0.86, 0.84, wx) * smooth(2.5, 2.53, wy) * smooth(2.66, 2.63, wy);
        // Rain draws the dirt down from both ends of a sill.
        const run = smooth(0.8, 0.0, wy) * smooth(0.12, 0.0, Math.abs(wx - 0.68)) * 0.16;
        const wall = 0.5 + ((broad[i] as number) - 0.5) * 0.12 + ((fine[i] as number) - 0.5) * 0.05 - run;
        const pane = 0.07 + 0.05 * (mid[i] as number);
        const v = wall * (1 - inside) + (pane * (1 - frame) + 0.42 * frame) * inside + Math.max(sill, slab) * 0.1;
        t.rgb(i, v, v + inside * (1 - frame) * 0.012, v + inside * (1 - frame) * 0.02);
        t.h[i] = Math.max(sill, slab) * 4 - inside * (1 - frame * 0.4) * 5 + (fine[i] as number) * 0.4;
        t.rough[i] = inside > 0.5 && frame < 0.5 ? 0.25 : 0.92;
      });
      return { relief: 0.9 };
    },
    // Glass in iron bars, a pane here and there newer than the rest.
    panes: (t) => {
      t.each((i, x, y) => {
        const px = x / (N / 4);
        const py = y / (N / 3);
        const bar = Math.max(smooth(0.07, 0.04, Math.min(px % 1, 1 - (px % 1))), smooth(0.05, 0.03, Math.min(py % 1, 1 - (py % 1))));
        const one = ((Math.imul(Math.floor(px) * 13 + Math.floor(py) * 57 + 5, 2654435761) >>> 0) % 997) / 997;
        const v = (0.3 + one * 0.2 + (broad[i] as number) * 0.1) * (1 - bar) + 0.24 * bar;
        t.rgb(i, v, v, v);
        t.h[i] = bar * 3;
        t.rough[i] = bar > 0.5 ? 0.8 : 0.22 + one * 0.2;
      });
      return { relief: 1 };
    },
    lamp: () => ({ relief: 0 }),
  };

  const colour = new Uint8Array(N * N * 4 * LAYERS);
  const relief = new Uint8Array(N * N * 4 * LAYERS);
  for (const name of Object.keys(SURFACE) as Surface[]) {
    const t = new Tile();
    const { relief: strength } = painters[name](t);
    const base = SURFACE[name].layer * N * N * 4;
    for (let y = 0, i = 0; y < N; y += 1) {
      for (let x = 0; x < N; x += 1, i += 1) {
        const o = base + i * 4;
        colour[o] = clamp01(t.r[i] as number) * 255;
        colour[o + 1] = clamp01(t.g[i] as number) * 255;
        colour[o + 2] = clamp01(t.b[i] as number) * 255;
        colour[o + 3] = clamp01(t.a[i] as number) * 255;
        const here = t.h[i] as number;
        const dx = (at(t.h, x + 1, y) - at(t.h, x - 1, y)) * strength * 0.5;
        const dy = (at(t.h, x, y + 1) - at(t.h, x, y - 1)) * strength * 0.5;
        const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        relief[o] = (-dx * l * 0.5 + 0.5) * 255;
        relief[o + 1] = (-dy * l * 0.5 + 0.5) * 255;
        relief[o + 2] = clamp01(t.rough[i] as number) * 255;
        // How deep it lies under what is round it, looked at two pixels off.
        const round = (at(t.h, x + 3, y) + at(t.h, x - 3, y) + at(t.h, x, y + 3) + at(t.h, x, y - 3)) / 4;
        relief[o + 3] = clamp01(1 - Math.max(0, round - here) * strength * 0.35) * 255;
      }
    }
  }
  return { colour, relief };
}

/** Four soft fields in one tile, from broad to fine, for everything that varies over the land: ripeness, dust, wind and the shadows of clouds. */
export function paintClouds(): Uint8Array {
  const fields = [cloud(71, 3, 7), cloud(73, 6, 6), cloud(79, 14, 5), cloud(83, 60, 3)];
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i += 1) for (let c = 0; c < 4; c += 1) out[i * 4 + c] = ((fields[c] as Float32Array)[i] as number) * 255;
  return out;
}
