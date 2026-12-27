// What a council can build: each sort whole, and at every step on the way up.
// A sort is written down once as a few halls, silos and slabs, and the mason
// here can put up any part of them, so that a site under construction is the
// building that will stand there and not a stand-in for it. All in metres from
// the middle of the footprint, front to the south.
import { hash2 } from '../chance';
import type { Model } from '../scatter';
import { Solid } from '../solid';
import type { Surface } from '../surfaces';

const CONCRETE = '#b3aa9a';
const BRICK = '#a5674c';
const CREAM = '#e6dcc2';
const RED = '#a3121a';
const TEAL = '#3f6b66';
const OCHRE = '#c88a3a';
const IRON = '#3a3633';
const STEEL = '#767b80';
const EARTH = '#7d6148';

/** How far a building has come: its groundwork, its frame, its fitting out, or all of it; and how much of that step is done. */
export type Phase = 'ground' | 'frame' | 'fitting' | 'whole';
interface Step { phase: Phase; part: number; light: boolean }

type Roof = 'flat' | 'vault' | 'fold' | 'shell' | 'saw';
interface Hall { x: number; z: number; w: number; d: number; h: number; roof: Roof; turn?: number; wall?: string; made?: Surface; band?: string; open?: boolean; bay?: number; glass?: number; doors?: number }

const share = (v: number, from: number, to: number): number => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** Height of a roof over its eaves: `a` runs across one bay, `v` from the front to the back. */
function rise(o: Hall, a: number, v: number): number {
  switch (o.roof) {
    case 'vault': return 0.4 + Math.sin(Math.PI * v) * o.d * 0.17;
    case 'fold': return 0.3 + 2.4 * (1 - Math.abs(2 * a - 1));
    case 'shell': return 0.3 + Math.sin(Math.PI * a) * (o.bay ?? 6) * 0.3;
    case 'saw': return 0.3 + a * 3.4;
    default: return 0.5;
  }
}

/** A hall in bays along x. In its frame it rises bay by bay from the west: posts first, then roof, then walls. */
function hall(g: Solid, o: Hall, s: Step): void {
  g.within(o.x, 0, o.z, o.turn ?? 0, () => {
    const bay = o.bay ?? 6;
    const n = Math.max(1, Math.round(o.w / bay));
    const b = o.w / n;
    const [x0, zf, zb] = [-o.w / 2, o.d / 2, -o.d / 2];
    if (s.phase === 'ground') {
      // The pit, with the earth thrown up beside it; then footings along both sides, and the floor from the west.
      g.paint(EARTH, 'soil', { open: 0.7 }).quad([x0 - 3, 0.09, zf + 3], [-x0 + 3, 0.09, zf + 3], [-x0 + 3, 0.09, zb - 3], [x0 - 3, 0.09, zb - 3]);
      g.paint('#8a6a4c', 'soil');
      for (let i = 0; i < n; i += s.light ? 3 : 1) { const r = 1.6 + hash2(i, n, 3) * 1.6; g.lathe(x0 + (i + 0.5) * b, 0, zb - 6 - hash2(i, n, 4) * 2, [[r * 1.7, 0], [r * 0.8, r * 0.7], [0, r * 0.95]], s.light ? 5 : 8); }
      const poured = Math.floor(n * share(s.part, 0, 0.75) + 0.5);
      for (let i = 0; i <= n; i += 1) for (const z of [zf, zb]) {
        const x = x0 + i * b;
        if (i <= poured) g.paint(CONCRETE, 'concrete').block(x, 0, z, 1.7, 0.75, 1.7).block(x, 0.75, z, 0.8, 0.5, 0.8);
        else g.paint('#4d3b2c', 'soil', { open: 0.4 }).quad([x - 1.1, 0.12, z + 1.1], [x + 1.1, 0.12, z + 1.1], [x + 1.1, 0.12, z - 1.1], [x - 1.1, 0.12, z - 1.1]);
        if (!s.light && i <= poured) { g.paint('#6a4a38', 'enamel'); for (const [a, c] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) g.bar([x + a, 1.2, z + c], [x + a, 2.3, z + c], 0.035, 3); }
      }
      if (poured > 0) g.paint(CONCRETE, 'concrete').box(x0, 0, zf - 0.3, x0 + poured * b, 0.6, zf + 0.3).box(x0, 0, zb - 0.3, x0 + poured * b, 0.6, zb + 0.3);
      const floor = Math.floor(n * share(s.part, 0.45, 1));
      if (floor > 0) g.paint('#a59c8c', 'concrete').box(x0 + 0.3, 0, zb + 0.3, x0 + floor * b, 0.45, zf - 0.3);
      return;
    }
    const frame = s.phase === 'frame';
    const posts = frame ? Math.max(1, Math.round(n * share(s.part, 0, 0.6) + 0.4)) : n;
    const roofs = frame ? Math.floor(n * share(s.part, 0.2, 0.85)) : n;
    const walls = frame ? Math.floor(n * share(s.part, 0.42, 1.05)) : n;
    const over = o.roof === 'fold' || o.roof === 'shell' ? 2.4 : 0.5;
    g.paint('#a59c8c', 'concrete').box(x0 - 0.4, 0, zb - 0.4, -x0 + 0.4, 0.45, zf + 0.4);
    // Posts and the beams over them.
    const bare = o.open || walls < n || !s.light;
    if (bare) {
      g.paint(frame ? '#a9a090' : CONCRETE, 'concrete');
      for (let i = 0; i <= posts; i += 1) {
        const x = x0 + i * b;
        for (const z of o.d > 50 ? [zf, 0, zb] : [zf, zb]) g.block(x, 0.45, z, 0.6, o.h - 0.45, 0.8, 'ud');
        if (frame && i > roofs) g.box(x - 0.25, o.h - 0.7, zb, x + 0.25, o.h, zf, '');
        else if (o.open && !s.light) g.box(x - 0.2, o.h - 0.8, zb, x + 0.2, o.h - 0.1, zf, 'u');
      }
      if (posts > 0) for (const z of [zf, zb]) g.box(x0, o.h - 0.5, z - 0.25, x0 + posts * b, o.h, z + 0.25, '');
    }
    // The roof, a bay at a time.
    for (let i = 0; i < roofs; i += 1) {
      const xa = x0 + i * b;
      const steps = o.roof === 'shell' ? (s.light ? 4 : 8) : o.roof === 'fold' ? 2 : 1;
      const deep = o.roof === 'vault' ? (s.light ? 6 : 12) : 1;
      const top = (u: number, v: number, up: number): [number, number, number] => [xa + u * b, o.h + rise(o, u, v) + up, zf + over - v * (o.d + over * 2)];
      g.paint(o.roof === 'vault' ? '#9a9c97' : o.roof === 'saw' ? '#8f8c84' : '#c4bbaa', o.roof === 'vault' || o.roof === 'saw' ? 'sheet' : 'concrete');
      for (let k = 0; k < steps; k += 1) {
        const [ua, ub] = [k / steps, (k + 1) / steps];
        if (deep > 1) g.sheet(1, deep, (u, v) => top(u, v, 0), b, o.d * 1.1);
        else if (o.roof === 'shell') { if (k === 0) g.sheet(steps, 1, (u, v) => top(u, v, 0), b * 1.2, o.d); } else g.quad(top(ua, 0, 0), top(ub, 0, 0), top(ub, 1, 0), top(ua, 1, 0));
        if (deep > 1) continue;
        // The edge of the roof, drawn in white, and its underside where it stands out.
        g.paint('#efe8d8', 'plaster').quad(top(ua, 0, -0.35), top(ub, 0, -0.35), top(ub, 0, 0.06), top(ua, 0, 0.06)).quad(top(ub, 1, -0.35), top(ua, 1, -0.35), top(ua, 1, 0.06), top(ub, 1, 0.06));
        if (over > 1 && !s.light) g.paint('#a89f8e', 'concrete', { open: 0.55 }).quad(top(ub, 0, -0.3), top(ua, 0, -0.3), top(ua, 1, -0.3), top(ub, 1, -0.3));
        g.paint(o.roof === 'saw' ? '#8f8c84' : '#c4bbaa', o.roof === 'saw' ? 'sheet' : 'concrete');
      }
      if (o.roof === 'saw') g.paint('#aebfc0', 'panes').quad([xa + b, o.h + 0.4, zf], [xa + b, o.h + 0.4, zb], [xa + b, o.h + 3.7, zb], [xa + b, o.h + 3.7, zf]);
    }
    if (o.open) {
      if (roofs > 0 && o.roof === 'vault') for (const e of [1, -1]) if (e < 0 || roofs === n) g.within(e > 0 ? x0 + roofs * b : x0, 0, 0, e > 0 ? -90 : 90, () => { g.paint('#7f827d', 'sheet').sheet(s.light ? 6 : 12, 1, (u, v) => { const z = zb + u * o.d; return [z, o.h - 1.4 + v * (1.4 + rise(o, 0, u)), 0.02]; }, o.d, 6); });
      return;
    }
    // The walls between the posts: a foot, the glass, and a band under the roof.
    const [wall, made] = [o.wall ?? BRICK, o.made ?? 'brick'] as const;
    const sill = o.glass === undefined ? 1.6 : o.h * (1 - o.glass);
    const doors = o.doors ?? 1;
    for (let i = 0; i < walls; i += 1) for (const e of [1, -1]) g.within(x0 + (i + 0.5) * b, 0, e * o.d / 2, e > 0 ? 0 : 180, () => {
      const door = e > 0 && doors > 0 && i % Math.max(1, Math.floor(n / doors)) === Math.floor(n / doors / 2);
      g.paint(wall, made).quad([-b / 2, 0.45, 0], [b / 2, 0.45, 0], [b / 2, sill, 0], [-b / 2, sill, 0]);
      g.paint('#6f8587', 'panes').quad([-b / 2, sill, -0.1], [b / 2, sill, -0.1], [b / 2, o.h - 0.9, -0.1], [-b / 2, o.h - 0.9, -0.1]);
      g.paint(o.band ?? wall, o.band ? 'enamel' : made).quad([-b / 2, o.h - 0.9, 0.02], [b / 2, o.h - 0.9, 0.02], [b / 2, o.h, 0.02], [-b / 2, o.h, 0.02]);
      if (o.roof === 'fold') g.paint('#8fa3a4', 'panes').tri([-b / 2, o.h, 0], [b / 2, o.h, 0], [0, o.h + 2.5, 0]);
      else if (o.roof === 'shell') g.paint('#8fa3a4', 'panes').sheet(s.light ? 3 : 8, 1, (u, v) => [(u - 0.5) * b, o.h + v * rise(o, u, 0), 0], b, 2);
      else if (o.roof === 'saw') g.paint(wall, made).tri([-b / 2, o.h, 0], [b / 2, o.h, 0], e > 0 ? [b / 2, o.h + 3.6, 0] : [-b / 2, o.h + 3.6, 0]);
      else g.paint(wall, made).quad([-b / 2, o.h, 0], [b / 2, o.h, 0], [b / 2, o.h + 0.6, 0], [-b / 2, o.h + 0.6, 0]);
      if (door) {
        const open = s.phase === 'fitting';
        const dh = Math.min(o.h - 1.2, 5);
        g.paint(open ? '#1d1a18' : TEAL, open ? 'plain' : 'sheet', { open: open ? 0.3 : 1 }).quad([-b * 0.36, 0.1, 0.05], [b * 0.36, 0.1, 0.05], [b * 0.36, dh, 0.05], [-b * 0.36, dh, 0.05]);
        if (!s.light) g.paint(CONCRETE, 'concrete').box(-b * 0.45, dh, 0, b * 0.45, dh + 0.25, 2.2, 'n');
      }
      if (!s.light) g.paint(CONCRETE, 'concrete').box(b / 2 - 0.3, 0.45, 0, b / 2 + 0.3, o.h, 0.35, 'dn');
    });
    for (const e of [-1, 1]) if (e < 0 ? walls > 0 : walls === n) g.within((e * o.w) / 2, 0, 0, e > 0 ? -90 : 90, () => {
      g.paint(wall, made).quad([zb, 0.45, 0], [zf, 0.45, 0], [zf, o.h + 0.5, 0], [zb, o.h + 0.5, 0]);
      if (o.roof === 'vault') g.sheet(s.light ? 6 : 12, 1, (u, v) => [zb + u * o.d, o.h + v * rise(o, 0, u), 0], o.d, 6);
      g.paint('#6f8587', 'panes').quad([zb * 0.7, sill, 0.05], [zf * 0.7, sill, 0.05], [zf * 0.7, o.h - 1.2, 0.05], [zb * 0.7, o.h - 1.2, 0.05]);
    });
    // Poles and planks where they are at work.
    if (frame) {
      const at = x0 + Math.min(n, Math.max(posts, 1)) * b;
      g.paint('#8a6a45', 'wood');
      for (const e of [1, -1]) for (let k = 0; k < (s.light ? 2 : 6); k += 1) {
        const x = at - 1 - k * 2.4;
        g.bar([x, 0, e * (o.d / 2 + 1.6)], [x, o.h + 1, e * (o.d / 2 + 1.6)], 0.09, 4);
        if (k > 0) for (let y = 2.4; y < o.h; y += 2.4) g.box(x, y, e * (o.d / 2 + 1.6) - 0.5, x + 2.4, y + 0.08, e * (o.d / 2 + 1.6) + 0.5, '');
      }
    }
  });
}

/** Silos of concrete in a row, cast upward by a form that climbs. */
function silos(g: Solid, at: readonly (readonly [number, number])[], r: number, h: number, s: Step): void {
  for (const [i, [x, z]] of at.entries()) {
    if (s.phase === 'ground') {
      const done = s.part * at.length > i;
      g.paint(EARTH, 'soil', { open: 0.7 }).lathe(x, 0.08, z, [[r + 2.5, 0], [0, 0.02]], s.light ? 10 : 20);
      if (done) g.paint(CONCRETE, 'concrete').lathe(x, 0, z, [[r + 1, 0], [r + 1, 1.1], [0, 1.1]], s.light ? 10 : 24);
      continue;
    }
    // In the frame they stand at different heights, since the form goes from one to the next.
    const up = s.phase === 'frame' ? h * Math.min(1, Math.max(0.08, s.part * 1.25 - hash2(i, 1, 7) * 0.25)) : h;
    g.paint('#c2b8a6', 'concrete').lathe(x, 0, z, up < h ? [[r, 0], [r, up]] : [[r, 0], [r, h], [r + 0.4, h], [r + 0.4, h + 0.8], [0, h + 2.6]], s.light ? 12 : 28);
    if (up < h) {
      g.paint('#8a6a45', 'wood').lathe(x, up - 0.6, z, [[r + 0.1, 0], [r + 1.6, 0.05], [r + 1.6, 1.4]], s.light ? 10 : 20).lathe(x, up + 0.2, z, [[r + 1.5, 0], [0, 0.02]], s.light ? 10 : 20);
      if (!s.light) { g.paint('#6a4a38', 'enamel'); for (let k = 0; k < 16; k += 1) { const a = (k / 16) * Math.PI * 2; g.bar([x + Math.cos(a) * r, up, z + Math.sin(a) * r], [x + Math.cos(a) * r, up + 2, z + Math.sin(a) * r], 0.05, 3); } }
    } else if (!s.light) { g.paint('#a89f8e', 'concrete'); for (const y of [0.33, 0.66]) g.lathe(x, h * y, z, [[r + 0.06, 0], [r + 0.06, 0.25]], 28); }
  }
}

/** A house of flats: floors with a gallery along the front, stairs in towers. */
function slab(g: Solid, o: { x: number; z: number; w: number; d: number; floors: number; wash: string }, s: Step): void {
  if (s.phase === 'ground') { hall(g, { x: o.x, z: o.z, w: o.w, d: o.d, h: 4, roof: 'flat' }, s); return; }
  g.within(o.x, 0, o.z, 0, () => {
    const [hw, hd] = [o.w / 2, o.d / 2];
    const frame = s.phase === 'frame';
    const decks = frame ? Math.max(1, Math.ceil(o.floors * share(s.part, 0, 0.7) + 0.01)) : o.floors;
    const walled = frame ? Math.floor(o.floors * share(s.part, 0.3, 1.1)) : o.floors;
    const n = Math.round(o.w / 6);
    g.paint('#a59c8c', 'concrete').box(-hw - 0.4, 0, -hd - 0.4, hw + 0.4, 0.5, hd + 2.4);
    for (let f = 0; f < decks; f += 1) {
      const y = 0.5 + f * 3.1;
      if (f < walled) {
        g.paint(o.wash, 'plaster').box(-hw, y, -hd, hw, y + 2.9, hd, 'ud');
        g.paint('#4e5a58', 'windows').quad([hw - 1, y + 0.7, -hd - 0.03], [-hw + 1, y + 0.7, -hd - 0.03], [-hw + 1, y + 2.4, -hd - 0.03], [hw - 1, y + 2.4, -hd - 0.03]);
        for (let i = 0; i < n; i += 1) { const x = -hw + (i + 0.5) * 6; g.paint(i % 3 === f % 3 ? TEAL : '#7d4a34', 'enamel').quad([x - 1.9, y, hd + 0.03], [x - 0.8, y, hd + 0.03], [x - 0.8, y + 2.2, hd + 0.03], [x - 1.9, y + 2.2, hd + 0.03]).paint('#39464a', 'panes').quad([x + 0.2, y + 0.9, hd + 0.03], [x + 1.9, y + 0.9, hd + 0.03], [x + 1.9, y + 2.2, hd + 0.03], [x + 0.2, y + 2.2, hd + 0.03]); }
      } else if (!s.light || f === decks - 1) { g.paint('#a9a090', 'concrete'); for (let i = 0; i <= n; i += 1) for (const z of [-hd + 0.3, hd - 0.3]) g.block(-hw + i * 6, y, z, 0.45, 2.9, 0.45, 'ud'); }
      g.paint('#c4bbaa', 'concrete').box(-hw - 0.2, y + 2.85, -hd - 0.2, hw + 0.2, y + 3.12, hd + 2.2, '');
      if (f < walled && !s.light) { g.paint(CREAM, 'plaster').box(-hw, y + 3.1 - 3.1, hd + 2.0, hw, y + 0.95, hd + 2.12, 'd'); for (let i = 0; i <= n; i += 2) g.block(-hw + i * 6, y, hd + 2, 0.24, 2.9, 0.24, 'ud'); }
    }
    if (walled === o.floors) {
      const top = 0.5 + o.floors * 3.1;
      g.paint(o.wash, 'plaster').box(-hw, top, -hd, hw, top + 0.8, hd, 'd');
      for (const x of [-hw * 0.5, hw * 0.5]) {
        g.paint(CREAM, 'plaster').box(x - 2, 0, hd + 2.2, x + 2, top + 2.6, hd + 6, 'd');
        g.paint('#8fa3a4', 'panes').quad([x - 0.9, 3, hd + 6.03], [x + 0.9, 3, hd + 6.03], [x + 0.9, top + 1.6, hd + 6.03], [x - 0.9, top + 1.6, hd + 6.03]);
        g.paint(CONCRETE, 'concrete').post(x + 6, top + 0.8, -1, 1.3, 2.2, s.light ? 6 : 12);
      }
      // The gable towards the road carries a picture in tiles: a sheaf, a wheel and the sun behind them.
      g.within(hw, 0, 0, -90, () => {
        g.paint(RED, 'enamel').quad([-hd + 0.6, 1.4, 0.05], [hd - 0.6, 1.4, 0.05], [hd - 0.6, top - 0.6, 0.05], [-hd + 0.6, top - 0.6, 0.05]);
        g.paint('#d8a92e', 'enamel').within(0, top * 0.62, 0.08, 0, () => g.lathe(0, 0, 0, [[2.6, 0], [0, 0.01]], 20), 90);
        g.paint(CREAM, 'enamel'); for (let k = -3; k <= 3; k += 1) g.tri([-0.3 + k * 0.25, 1.8, 0.11], [0.3 + k * 0.25, 1.8, 0.11], [k * 1.15, top * 0.62, 0.11]);
      });
    } else if (frame) { g.paint('#8a6a45', 'wood'); for (let k = 0; k < (s.light ? 3 : 10); k += 1) { const x = -hw + 2 + k * (o.w / (s.light ? 3 : 10)); g.bar([x, 0, hd + 4], [x, decks * 3.1 + 1.5, hd + 4], 0.09, 4); if (k > 0) for (let f = 1; f <= decks; f += 1) g.box(x - o.w / 10, f * 3.1 - 0.4, hd + 3.4, x, f * 3.1 - 0.32, hd + 4.4, ''); } }
  });
}

const whole = (s: Step): boolean => s.phase === 'whole' || s.phase === 'fitting';
/** A paved court, once there is something to walk to. */
const court = (g: Solid, w: number, d: number, s: Step, surface: Surface = 'paving', colour = '#a08a72'): void => {
  const done = whole(s);
  g.paint(done ? colour : '#97805f', done ? surface : 'soil');
  const [nx, nz] = [Math.ceil(w / 25), Math.ceil(d / 25)];
  const [a, b] = [w / nx, d / nz];
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) { const [x, z] = [i * a - w / 2, k * b - d / 2]; g.quad([x, 0.06, z + b], [x + a, 0.06, z + b], [x + a, 0.06, z], [x, 0.06, z]); }
};
/** Tables with benches under the open sky. */
const tables = (g: Solid, x0: number, z0: number, nx: number, nz: number): void => {
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) { const [x, z] = [x0 + i * 5.4, z0 + k * 3.6]; g.paint('#8a6a45', 'wood').box(x - 2, 0.72, z - 0.4, x + 2, 0.8, z + 0.4, '').box(x - 2, 0.42, z - 0.95, x + 2, 0.48, z - 0.65, '').box(x - 2, 0.42, z + 0.65, x + 2, 0.48, z + 0.95, '').paint(IRON, 'enamel').block(x - 1.6, 0, z, 0.1, 0.72, 0.9, 'ud').block(x + 1.6, 0, z, 0.1, 0.72, 0.9, 'ud'); }
};

/** The railhead's court: a dark way in three lanes for the trolleys, the weighbridge at its head, beds of grass between kerbs. */
const yard = (g: Solid, light: boolean): void => {
  g.paint('#6d675e', 'asphalt').box(-126, 0, 60, 186, 0.1, 84, 'dewns').box(148, 0, 26, 186, 0.1, 60, 'dewns').box(134, 0, 26, 148, 0.1, 42, 'dewns');
  for (const [x0, x1, z0, z1] of BEDS) g.paint('#b8b0a0', 'concrete').box(x0, 0, z0, x1, 0.32, z1, 'd').paint('#66703c', 'grass', { open: 0.9 }).quad([x0 + 0.4, 0.36, z1 - 0.4], [x1 - 0.4, 0.36, z1 - 0.4], [x1 - 0.4, 0.36, z0 + 0.4], [x0 + 0.4, 0.36, z0 + 0.4]);
  // The two plates of the weighbridge and the hut between them.
  g.paint(STEEL, 'sheet').box(-112, 0, 62, -98, 0.22, 65.4, 'd').box(-112, 0, 77, -98, 0.22, 80.4, 'd').paint(CREAM, 'plaster').box(-108, 0, 69, -102, 3.2, 73, 'd').paint(RED, 'enamel').box(-108.6, 3.2, 68.4, -101.4, 3.6, 73.6, '');
  g.paint('#e6e0d0', 'plain');
  for (const z of [68, 76]) for (let x = -88; x < 142; x += light ? 24 : 12) g.box(x, 0, z - 0.12, x + (light ? 14 : 7), 0.13, z + 0.12, 'dewns');
  for (const z of [60.6, 83.4]) g.box(-90, 0, z - 0.12, 146, 0.13, z + 0.12, 'dewns');
};
/** Beds in the railhead's court, by their sides. */
export const BEDS: readonly (readonly [x0: number, x1: number, z0: number, z1: number])[] = [[-116, -46, 6, 20], [-34, 36, 6, 20], [-126, 186, 89, 95]];

/** By the key of the building's sort. */
const SORTS: Readonly<Record<string, (g: Solid, s: Step) => void>> = {
  /** Four cells by two: ten silos, the tower that lifts the grain, the dryer for paddy, the shed where trolleys tip. */
  railhead(g, s) {
    court(g, 396, 196, s, 'concrete', '#a3987f');
    silos(g, Array.from({ length: 10 }, (_, i) => [-160 + Math.floor(i / 2) * 27, i % 2 === 0 ? -72 : -45] as const), 12.5, 36, s);
    hall(g, { x: 92, z: 34, w: 84, d: 26, h: 7, roof: 'shell', bay: 12, open: true }, s);
    hall(g, { x: 66, z: -52, w: 36, d: 26, h: 17, roof: 'flat', wall: CREAM, made: 'plaster', band: RED, glass: 0.35 }, s);
    hall(g, { x: 122, z: -52, w: 48, d: 22, h: 10, roof: 'saw', wall: BRICK, bay: 8 }, s);
    hall(g, { x: -150, z: 58, w: 42, d: 13, h: 4.6, roof: 'fold', wall: CREAM, made: 'plaster', glass: 0.7 }, s);
    if (whole(s)) yard(g, s.light);
    const lift = s.phase === 'ground' ? 0 : s.phase === 'frame' ? share(s.part, 0.1, 0.95) : 1;
    if (lift > 0) {
      const h = 52 * lift;
      g.paint(CREAM, 'plaster').box(-18, 0, -70, 0, h, -47, lift < 1 ? 'du' : 'd');
      g.paint('#7d9193', 'panes').quad([-12, 6, -46.95], [-6, 6, -46.95], [-6, Math.max(7, h - 4), -46.95], [-12, Math.max(7, h - 4), -46.95]);
      if (lift === 1) {
        g.paint(RED, 'enamel').box(-18.2, 47, -70.2, 0.2, 50.5, -46.8, 'ud').paint('#8b867c', 'concrete').box(-18.6, 52, -70.6, 0.6, 52.8, -46.4, '');
        // The gallery over the silos, the belt up from the shed, and the spouts over the track.
        g.paint('#9a9c97', 'sheet').box(-168, 40, -62, -18, 44.5, -55, '').paint('#7d9193', 'panes').box(-167, 41.2, -62.1, -19, 43.2, -54.9, 'udew');
        g.paint(CONCRETE, 'concrete'); for (let i = 0; i < 5; i += 1) g.block(-160 + i * 27, 37, -58.5, 3, 3, 3);
        g.paint('#9a9c97', 'sheet').beam([92, 8, 24], [-1, 45, -54], 4.2, 3.6);
        g.paint(STEEL, 'enamel'); for (const t of [0.25, 0.5, 0.75]) { const [x, y, z] = [92 - 93 * t, 8 + 37 * t - 1.8, 24 - 78 * t]; for (const k of [-1.6, 1.6]) g.beam([x + k * 1.6, 0, z + k], [x + k * 0.4, y, z + k * 0.4], 0.5, 0.5); }
        g.paint('#9a9c97', 'sheet').box(-12, 17, -98, -5, 21, -70, '').beam([-8.5, 18, -98], [-8.5, 18, -142], 4.4, 3.6);
        g.paint(STEEL, 'enamel'); for (const z of [-96, -118, -140]) for (const x of [-11, -6]) g.beam([x, 0, z], [x, 16.4, z], 0.5, 0.5);
        g.paint(STEEL, 'enamel').beam([-8.5, 16.5, -141], [-8.5, 5.2, -149.5], 1.5, 1.5);
        g.paint('#c6c0b2', 'enamel'); for (const x of [56, 76]) g.post(x, 17, -52, 1.3, 9, s.light ? 7 : 14);
      } else if (!s.light) { g.paint('#8a6a45', 'wood'); for (const x of [-20, 2]) for (const z of [-72, -58, -45]) g.bar([x, 0, z], [x, h + 3, z], 0.1, 4); }
    }
  },
  /** Two by two: the great hall with its boilers, and long tables under roofs of their own. */
  commonKitchen(g, s) {
    court(g, 192, 192, s);
    hall(g, { x: -8, z: -34, w: 120, d: 44, h: 9, roof: 'shell', bay: 12, wall: CREAM, made: 'plaster', band: TEAL, glass: 0.72, doors: 3 }, s);
    hall(g, { x: 74, z: -36, w: 30, d: 30, h: 12, roof: 'flat', wall: BRICK, band: CREAM, glass: 0.4 }, s);
    for (const x of [-42, 30]) hall(g, { x, z: 30, w: 60, d: 16, h: 4.2, roof: 'fold', open: true }, s);
    if (whole(s) || s.part > 0.6) g.paint(BRICK, 'brick').lathe(84, 0, -62, [[2.6, 0], [2.4, 4], [1.5, s.phase === 'frame' ? 20 : 33], [1.8, s.phase === 'frame' ? 20.4 : 34]], s.light ? 8 : 16);
    if (!whole(s)) return;
    if (!s.light) { for (const x of [-68, 4]) tables(g, x, 25, 10, 4); }
    // The boilers show behind the glass, and their steam goes up through the roof.
    g.paint('#c6c0b2', 'enamel'); for (let i = 0; i < 5; i += 1) g.post(-50 + i * 20, 12.4, -40, 0.8, 2.6, s.light ? 6 : 12);
    g.paint(RED, 'enamel').box(-68.4, 1, -14, -68, 8, -50, 'e');
  },
  /** Two by two: two long roofs with nothing under them but the stacks. */
  coveredStore(g, s) {
    court(g, 194, 194, s, 'concrete', '#a39a88');
    for (const z of [-48, 48]) hall(g, { x: 0, z, w: 180, d: 78, h: 9, roof: 'vault', open: true, bay: 10 }, s);
    if (whole(s)) g.paint(CREAM, 'plaster').box(-4, 0, 88.5, 4, 3.4, 95);
  },
  /** One cell: a light roof in folds over a room of tables, the stove behind it. */
  canteen(g, s) {
    court(g, 92, 92, s);
    hall(g, { x: -4, z: -14, w: 54, d: 20, h: 4.8, roof: 'fold', wall: CREAM, made: 'plaster', band: RED, glass: 0.78, doors: 2 }, s);
    hall(g, { x: 34, z: -20, w: 14, d: 16, h: 5.6, roof: 'flat', wall: BRICK, doors: 1 }, s);
    if (!whole(s)) return;
    g.paint(STEEL, 'enamel').post(38, 5.6, -24, 0.5, 7, 8);
    if (!s.light) tables(g, -34, 10, 9, 5);
  },
  /** One cell: rooms round a garden, painted doors, a slide and swings. */
  creche(g, s) {
    court(g, 92, 92, s, 'grass', '#7c8a4a');
    hall(g, { x: 0, z: -26, w: 60, d: 13, h: 4, roof: 'fold', wall: '#d9a441', made: 'plaster', glass: 0.66, doors: 4 }, s);
    hall(g, { x: -30, z: 4, w: 36, d: 12, h: 4, roof: 'fold', wall: '#5f8d86', made: 'plaster', glass: 0.66, turn: 90, doors: 2 }, s);
    if (!whole(s)) return;
    g.paint('#c9b189', 'paving').lathe(14, 0.09, 8, [[13, 0], [0, 0.02]], s.light ? 10 : 24).paint('#d9c08e', 'soil').lathe(26, 0.1, 26, [[6, 0], [0, 0.03]], 14);
    if (s.light) return;
    g.paint(RED, 'enamel').beam([6, 2.4, 6], [12, 0.3, 6], 0.9, 0.12).beam([4.6, 2.4, 6], [6, 2.4, 6], 1.2, 0.1); g.bar([4.7, 0, 5.5], [4.7, 3.2, 5.5], 0.06, 5).bar([4.7, 0, 6.5], [4.7, 3.2, 6.5], 0.06, 5);
    g.paint(TEAL, 'enamel'); for (const x of [17, 24]) g.bar([x, 0, 9.4], [x, 3, 8], 0.07, 5).bar([x, 0, 6.6], [x, 3, 8], 0.07, 5); g.bar([17, 3, 8], [24, 3, 8], 0.07, 5);
    for (const x of [18.6, 20.5, 22.4]) g.paint(IRON, 'enamel').bar([x - 0.2, 3, 8], [x - 0.2, 0.6, 8], 0.02, 3).bar([x + 0.2, 3, 8], [x + 0.2, 0.6, 8], 0.02, 3).paint(OCHRE, 'wood').box(x - 0.28, 0.55, 7.85, x + 0.28, 0.6, 8.15, '');
    g.paint(CREAM, 'plaster'); for (const [a, b, c, d] of [[-46, 45.6, 46, 46], [45.6, -46, 46, 46], [-46, -46, -45.6, 46]] as const) g.box(a, 0, b, c, 1.2, d);
  },
  /** Two by one: two houses of four floors with a green between them. */
  housing(g, s) {
    court(g, 194, 94, s, 'grass', '#7c8a4a');
    slab(g, { x: -8, z: -30, w: 150, d: 11, floors: 4, wash: '#d3b48a' }, s);
    slab(g, { x: 8, z: 16, w: 150, d: 11, floors: 4, wash: '#c9a08a' }, s);
    if (whole(s)) g.paint('#a08a72', 'paving').box(-90, 0, -8, 90, 0.12, -4, 'd').box(-90, 0, 40, 90, 0.12, 44, 'd');
  },
  /** One cell: a basin behind banks where the rain stands and clears, and the shaft that leads it down. */
  rechargeWell(g, s) {
    const dug = s.phase === 'ground' ? s.part * 0.5 : s.phase === 'frame' ? 0.5 + s.part * 0.5 : 1;
    const h = 0.4 + 1.8 * dug;
    g.paint('#8a6a4c', 'soil').quad([-44, 0.07, 44], [44, 0.07, 44], [44, 0.07, -44], [-44, 0.07, -44]);
    for (const [turn, l] of [[0, 34], [90, 34], [180, 34], [270, 34]] as const) g.within(0, 0, 0, turn, () => {
      const a = l; const o = l + 7;
      g.paint(dug < 1 ? '#8a6a4c' : '#8b8a4c', dug < 1 ? 'soil' : 'grass').quad([-o, 0, o], [o, 0, o], [a + 3, h, a + 3], [-a - 3, h, a + 3]);
      g.paint('#b79a72', 'soil').quad([-a - 3, h, a + 3], [a + 3, h, a + 3], [a, h, a], [-a, h, a]);
      g.paint(dug < 1 ? '#7d6148' : '#a87e66', dug < 1 ? 'soil' : 'terrace', { open: 0.8 }).quad([a, 0.1, a - 4], [-a, 0.1, a - 4], [-a, h, a], [a, h, a]);
    });
    if (dug < 0.75) return;
    g.paint(CONCRETE, 'concrete').lathe(18, 0, -16, [[3.4, 0], [3.4, 3.4], [2.9, 3.4], [2.9, 2.4], [0, 2.4]], s.light ? 10 : 24);
    if (dug < 1) return;
    g.paint('#5e6f68', 'enamel').quad([-31, 0.75, 31], [31, 0.75, 31], [31, 0.75, -31], [-31, 0.75, -31]);
    g.paint('#93897a', 'ballast').box(6, 0, -28, 30, 0.95, -4);
    g.paint(CREAM, 'plaster'); for (let k = 0; k < 4; k += 1) { const t = (k / 4) * Math.PI * 2 + 0.785; g.block(18 + Math.cos(t) * 4.2, 0.9, -16 + Math.sin(t) * 4.2, 0.35, 4.6, 0.35); }
    g.paint(RED, 'enamel').lathe(18, 5.5, -16, [[6, 0], [6, 0.3], [0, 2]], s.light ? 8 : 16);
    g.paint(CONCRETE, 'concrete').box(-50, 0, 18, -34, 1.1, 18.6).box(-50, 0, 23.4, -34, 1.1, 24);
  },
  /** Four cells long: a course of brick and concrete between its banks, gates to the fields on both sides. */
  linedCourse(g, s) {
    const n = 32;
    const upTo = whole(s) ? n : Math.floor(n * (s.phase === 'ground' ? s.part * 0.4 : 0.4 + s.part * 0.6));
    const lined = whole(s) ? n : Math.max(0, upTo - 5);
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [-200 + (i * 400) / n, -200 + ((i + 1) * 400) / n];
      if (i >= upTo) { g.paint(EARTH, 'soil').quad([a, 0.96, 5], [b, 0.96, 5], [b, 0.96, -5], [a, 0.96, -5]); continue; }
      const c = i < lined;
      for (const e of [1, -1]) {
        const q = (y0: number, z0: number, y1: number, z1: number): void => { if (e > 0) g.quad([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]); else g.quad([b, y0, -z0], [a, y0, -z0], [a, y1, -z1], [b, y1, -z1]); };
        g.paint(c ? '#8b8a4c' : EARTH, c ? 'grass' : 'soil'); q(0, 10, 1.9, 6.4);
        g.paint('#b79a72', 'soil'); q(1.9, 6.4, 1.9, 4);
        g.paint(c ? '#c2b8a6' : EARTH, c ? 'concrete' : 'soil', { open: 0.8 }); q(1.9, 4, 0.95, 2.4);
      }
      g.paint(c && whole(s) ? '#5e6f68' : '#8f8475', c && whole(s) ? 'enamel' : 'concrete').quad([a, whole(s) ? 1.5 : 0.95, 3.2], [b, whole(s) ? 1.5 : 0.95, 3.2], [b, whole(s) ? 1.5 : 0.95, -3.2], [a, whole(s) ? 1.5 : 0.95, -3.2]);
      if (c && i % 8 === 4) for (const e of [1, -1]) g.paint(CONCRETE, 'concrete').block((a + b) / 2, 1.5, e * 4.6, 2.4, 1.5, 0.5).paint(RED, 'enamel').block((a + b) / 2, 1.9, e * 4.6, 1.2, 1.9, 0.12);
    }
  },
  /** Two by two: machines under a north light, and rooms to draw and reckon in. */
  schoolWorkshop(g, s) {
    court(g, 192, 192, s);
    hall(g, { x: 0, z: -36, w: 140, d: 44, h: 7, roof: 'saw', bay: 10, wall: BRICK, band: CREAM, doors: 3 }, s);
    hall(g, { x: -30, z: 34, w: 84, d: 14, h: 10.5, roof: 'flat', wall: CREAM, made: 'plaster', band: TEAL, glass: 0.82 }, s);
    hall(g, { x: 48, z: 34, w: 42, d: 22, h: 6, roof: 'shell', bay: 14, wall: CREAM, made: 'plaster', glass: 0.75 }, s);
    if (whole(s) && !s.light) { g.paint('#c9c0ae', 'concrete'); for (let i = 0; i < 28; i += 1) g.box(-71.4 + i * 3, 4, 41, -71.2 + i * 3, 9.4, 42.2, 'd'); g.box(-72, 3.7, 41, 12, 3.9, 42.4, '').box(-72, 6.9, 41, 12, 7.1, 42.4, ''); }
  },
  /** Two by one: one high hall with a crane, glass from wall to wall. */
  jig(g, s) {
    court(g, 194, 94, s, 'concrete', '#a39a88');
    hall(g, { x: -10, z: -12, w: 132, d: 34, h: 16, roof: 'saw', bay: 12, wall: CREAM, made: 'plaster', band: RED, glass: 0.8, doors: 2 }, s);
    hall(g, { x: 74, z: -12, w: 30, d: 20, h: 7, roof: 'flat', wall: BRICK, glass: 0.6 }, s);
  },
  /** Two by two: a raised floor of brick, limewashed at its edge. */
  openPlinth(g) {
    g.paint('#9b6450', 'brick').box(-96, 0, -94, 96, 0.85, 94, 'du').paint('#b3aa9a', 'concrete');
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) g.quad([-96 + i * 48, 0.85, -47 + j * 47], [-48 + i * 48, 0.85, -47 + j * 47], [-48 + i * 48, 0.85, -94 + j * 47], [-96 + i * 48, 0.85, -94 + j * 47]);
    g.paint('#efe8d8', 'plaster').box(-96.3, 0.78, -94.3, 96.3, 0.92, 94.3, 'du');
  },
};

/** Steps that a stage is drawn in. */
export const PARTS = 5;
/** The key of a building as far as it has come. */
export const builtKey = (sort: string, phase: Phase, part = 0): `build.${string}` => (phase === 'whole' || phase === 'fitting' ? `build.${sort}.${phase}` : `build.${sort}.${phase}.${Math.min(PARTS - 1, Math.max(0, Math.floor(part * PARTS)))}`);

/** Makes a building from what stands behind `build.` in its key. */
export function builtModel(name: string): Model {
  const [sort, phase, part] = name.split('.') as [string, Phase, string | undefined];
  // A sort that has no maker yet is at least a hall, so that what was built can be seen.
  const make = SORTS[sort] ?? ((g: Solid, s: Step) => { court(g, 90, 90, s); hall(g, { x: 0, z: 0, w: 60, d: 30, h: 7, roof: 'saw' }, s); });
  const [near, far] = [false, true].map((light) => { const g = new Solid().grounded(3); make(g, { phase, part: (Number(part ?? 0) + 0.5) / PARTS, light }); return g.build(); });
  return { finish: 'solid', shade: 1, lods: [{ geometry: near as NonNullable<typeof near>, until: 700 }, { geometry: far as NonNullable<typeof far>, until: 16000 }] };
}
export const BUILT = Object.keys(SORTS);
