// The survey of a made ground is a net of squares of a hundred metres, and no
// country is. So all that is laid out by the squares is moved a little, in long
// waves: streets come to bend, fields to have crooked sides, a village to turn.
// The line, the works and the canals do not move at all, and the land kept for
// building only a little: there the squares are the game's own. Pure, and in metres from the
// ground's north-west corner.
import { DEEP, WIDE, type MadeGround } from '../../../ground';
import { ease, noise } from '../../relief';
import type { P2 } from './wide';

const CELL = 100;
/** Metres between the points at which the bend is worked out. */
const STEP = 25;
/** Metres to the side at most, and metres from one crest to the next: a long wave and a short one on it. */
const WAVES = [{ far: 190, wide: 1050 }, { far: 46, wide: 370 }] as const;
/** How much the land may be drawn out or pressed together: past it streets would run into each other. */
const MOST = 0.42;
/** Metres round what stays in its place that do not move either. */
const STILL = 32;
/** Metres that land kept for building may move: a road beside it lies in a cell of a hundred metres and must stay in it. */
const PLOT = 36;
/** Metres of country round the ground for which it is kept; past that nobody sees the squares. */
const OUT = 1700;

export interface Bend {
  /** Where a point of the squares is drawn. */
  to(x: number, z: number): P2;
  /** The point of the squares that is drawn there. */
  from(x: number, z: number): P2;
  /** Degrees by which a thing that stands there is turned with the land. */
  turn(x: number, z: number): number;
}
export const STRAIGHT: Bend = { to: (x, z) => [x, z], from: (x, z) => [x, z], turn: () => 0 };

/** `still` are points near which nothing may move, besides the plots and the works. */
export function bend(m: MadeGround, still: readonly (readonly P2[])[]): Bend {
  const [w, d] = [Math.ceil((WIDE * CELL + OUT * 2) / STEP) + 1, Math.ceil((DEEP * CELL + OUT * 2) / STEP) + 1];
  /** Metres each point of the net may move at most. */
  const may = new Float32Array(w * d).fill(1e6);
  const at = (x: number, z: number): number => Math.min(d - 1, Math.max(0, Math.round((z + OUT) / STEP))) * w + Math.min(w - 1, Math.max(0, Math.round((x + OUT) / STEP)));
  const hold = (x0: number, z0: number, x1: number, z1: number, most: number): void => { for (let z = z0; z <= z1; z += STEP) for (let x = x0; x <= x1; x += STEP) { const i = at(x, z); may[i] = Math.min(may[i] as number, most); } };
  const stay = -STILL * MOST;
  for (const line of still) for (const [x, z] of line) if (x > -OUT && z > -OUT && x < WIDE * CELL + OUT && z < DEEP * CELL + OUT) may[at(x, z)] = stay;
  const letter = (x: number, y: number): string => m.ground.rows[y]?.[x] ?? '';
  for (const p of m.plots) for (let y = p.y; y < p.y + p.d; y += 1) for (let x = p.x; x < p.x + p.w; x += 1) {
    const shore = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => letter(x + a, y + b) === 'w'));
    hold(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL, shore ? stay : PLOT);
  }
  const works = new Set((m.places.find((p) => p.key === 'works')?.cells ?? []).map((c) => c.y * WIDE + c.x));
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < WIDE; x += 1) if ('mtqd'.includes(m.survey.marks[y]?.[x] || '-') || works.has(y * WIDE + x)) hold(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL, stay);
  // Away from these each point may move a little more than the one before it: two sweeps over the net.
  const spread = (l: Float32Array): void => {
    const [a, b] = [STEP * MOST, STEP * Math.SQRT2 * MOST];
    const less = (i: number, k: number, add: number): void => { const v = (l[k] as number) + add; if (v < (l[i] as number)) l[i] = v; };
    for (let z = 0; z < d; z += 1) for (let x = 0; x < w; x += 1) { const i = z * w + x; if (x > 0) less(i, i - 1, a); if (z > 0) { less(i, i - w, a); if (x > 0) less(i, i - w - 1, b); if (x < w - 1) less(i, i - w + 1, b); } }
    for (let z = d - 1; z >= 0; z -= 1) for (let x = w - 1; x >= 0; x -= 1) { const i = z * w + x; if (x < w - 1) less(i, i + 1, a); if (z < d - 1) { less(i, i + w, a); if (x < w - 1) less(i, i + w + 1, b); if (x > 0) less(i, i + w - 1, b); } }
  };
  spread(may);

  const move = (salt: number): Float32Array => {
    const l = new Float32Array(w * d);
    for (let j = 0; j < d; j += 1) for (let i = 0; i < w; i += 1) {
      const [x, z] = [i * STEP - OUT, j * STEP - OUT];
      const past = Math.max(-x, x - WIDE * CELL, -z, z - DEEP * CELL, 0);
      const most = Math.max(0, may[j * w + i] as number);
      if (most === 0) continue;
      let v = 0;
      WAVES.forEach(({ far, wide }, n) => { v += far * noise(x / wide + salt * 7.13, z / wide + salt * 3.77, m.seed + 41 + n * 2 + salt); });
      l[j * w + i] = most * Math.tanh(v / most) * (1 - ease(OUT - 900, OUT - 60, past));
    }
    // Whichever way it moves, no point leaves the one beside it behind; then its corners are rubbed off.
    for (const sign of [1, -1]) { const part = l.map((v) => Math.max(0, v * sign)); spread(part); for (let i = 0; i < l.length; i += 1) if ((l[i] as number) * sign > 0) l[i] = sign * (part[i] as number); }
    for (let n = 0; n < 2; n += 1) {
      const was = l.slice();
      for (let j = 1; j < d - 1; j += 1) for (let i = 1; i < w - 1; i += 1) { const o = j * w + i; if ((may[o] as number) <= 0) continue; l[o] = ((was[o] as number) * 4 + (was[o - 1] as number) + (was[o + 1] as number) + (was[o - w] as number) + (was[o + w] as number)) / 8; }
    }
    return l;
  };
  const [dx, dz] = [move(0), move(1)];
  const read = (l: Float32Array, x: number, z: number): number => {
    const [fx, fz] = [Math.min(w - 1.001, Math.max(0, (x + OUT) / STEP)), Math.min(d - 1.001, Math.max(0, (z + OUT) / STEP))];
    const [i, k] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - k];
    const o = k * w + i;
    return ((l[o] as number) * (1 - u) + (l[o + 1] as number) * u) * (1 - v) + ((l[o + w] as number) * (1 - u) + (l[o + w + 1] as number) * u) * v;
  };
  const to = (x: number, z: number): P2 => [x + read(dx, x, z), z + read(dz, x, z)];
  // The way back is asked for so often that it is worked out once for every point of the net.
  const [bx, bz] = [new Float32Array(w * d), new Float32Array(w * d)];
  for (let j = 0; j < d; j += 1) for (let i = 0; i < w; i += 1) {
    const [x, z] = [i * STEP - OUT, j * STEP - OUT];
    let [p, q] = [x, z];
    for (let n = 0; n < 12; n += 1) { const [a, b] = [x - read(dx, p, q), z - read(dz, p, q)]; const same = Math.abs(a - p) + Math.abs(b - q) < 0.02; [p, q] = [a, b]; if (same) break; }
    bx[j * w + i] = p - x;
    bz[j * w + i] = q - z;
  }
  return {
    to,
    from: (x, z) => {
      if (x < -OUT || z < -OUT || x > WIDE * CELL + OUT || z > DEEP * CELL + OUT) return [x, z];
      return [x + read(bx, x, z), z + read(bz, x, z)];
    },
    turn: (x, z) => { const [p, q] = [to(x - 8, z), to(x + 8, z)]; return (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI; },
  };
}
