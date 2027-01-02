// Puts a town on the screen: one draw for all that stands, one for the shadows, one for the streets, whatever the mix. Pieces
// of town are laid as the eye comes near, a few in each frame, and dropped when it is far away.
import { BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, Vector2, Vector3, Vector4, type IUniform, type Matrix4, type Scene, type ShaderMaterial, type Texture } from 'three';
import { EIGHT, houseMaterial, ONE, PATCH, streetMaterial, type HighAt } from './glsl';
import { inkOf, frontTable, type Model, type Stock } from './stock';
import { layTile, metresFrom, pieceAt, TILE, type Land, type Patch, type Stand, type Tile } from './town';
import type { Place } from './place';

export interface Scenery {
  /** GLSL that gives `float highAt(vec2 p)` in metres of the town, and the uniforms it reads. */
  highAt: HighAt; uniforms: Record<string, IUniform>;
  noise: Texture; sun: readonly [number, number, number]; air: readonly [number, number, number];
}
/** A piece that is laid, ready for the GPU. */
interface Laid { tile: Tile; x: number; z: number; round: number; most: number; high: number; low: number; far: Float32Array; shade: Float32Array; near: (Float32Array | null)[]; ground: Float32Array; levels: number[]; bands: number[]; seen: number }

/** Things are kept in bands by size, in metres, so that the small ones can be left out at one cut. */
const BANDS = [14, 8, 4, 0] as const;
/** What one sees of a thing from afar: its height, or its lesser width; a row of people is no larger than a man. */
const seenAs = (s: Stand): number => Math.max(s.m.h, Math.min(s.m.w, s.m.d)) * s.sx;
const bandOf = (s: Stand): number => { const v = seenAs(s); return BANDS.findIndex((b) => v >= b); };
const ROOM = 150_000, FLOORS = 60_000;

/** The numbers of one thing in one of its forms. */
function numbersOf(s: Stand, [from, eights]: readonly [number, number], out: Float32Array, at: number, model: Model = s.m): number {
  const packed = s.seed + (Math.round(s.age * 15) << 8) + (Math.min(511, Math.round(s.sink * 10)) << 12) + model.unit * 2 ** 21;
  for (let k = 0; k < eights; k += 1, at += ONE) {
    out[at] = s.x; out[at + 1] = s.y; out[at + 2] = s.z; out[at + 3] = s.turn; out[at + 4] = s.sx; out[at + 5] = s.sz; out[at + 6] = from + k * EIGHT; out[at + 7] = packed;
    out[at + 8] = s.inks[0]; out[at + 9] = s.inks[1]; out[at + 10] = s.inks[2]; out[at + 11] = s.inks[3];
  }
  return at;
}

class Heap {
  readonly geometry = new InstancedBufferGeometry();
  readonly array: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  n = 0;
  constructor(readonly stride: number, room: number, names: readonly string[], index: readonly number[]) {
    this.array = new Float32Array(room * stride);
    this.buffer = new InstancedInterleavedBuffer(this.array, stride, 1).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    names.forEach((name, k) => this.geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, 4, k * 4)));
    this.geometry.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  }
  add(from: Float32Array): void { if (this.n * this.stride + from.length <= this.array.length) { this.array.set(from, this.n * this.stride); this.n += from.length / this.stride; } }
  send(): void { this.geometry.instanceCount = this.n; this.buffer.clearUpdateRanges(); if (this.n > 0) { this.buffer.addUpdateRange(0, this.n * this.stride); this.buffer.needsUpdate = true; } }
}
const reachOf = (v: number): number => Math.round(v / 100);
const quads = (n: number): number[] => Array.from({ length: n }, (_, q) => [0, 1, 2, 0, 2, 3].map((k) => q * 4 + k)).flat();

/** What a town looks like from so far that its houses run together: roofs, and some of the walls. */
function farOf(p: Place): Vector3 { const out = new Vector3(), list = [...p.inks.roof, ...p.inks.roof, ...p.inks.wall]; for (const ink of list) { const c = inkOf(ink); out.add(new Vector3(((c >> 16) / 255) ** 2.2, (((c >> 8) & 255) / 255) ** 2.2, ((c & 255) / 255) ** 2.2)); } return out.divideScalar(list.length); }

export class City {
  readonly uniforms: Record<string, IUniform>;
  readonly meshes: readonly Mesh[];
  /** How many points of the picture a thing must be high or wide to be drawn in its near form. */
  fine = 58;
  /** What is lower and narrower than so many points is not drawn at all. */
  least = 3;
  /** Metres to which houses are drawn one by one. */
  reach = 5200;
  /** Milliseconds in a frame for writing the lists, and how much more than the picture they hold: 1 is a little, 2 is twice that. */
  patience = 0.8;
  slack = 2;
  /** One set is on the screen while the next is written. */
  private readonly sets = [0, 1].map(() => ({ houses: new Heap(ONE, ROOM, ['iAt', 'iBy', 'iInk'], quads(EIGHT)), shades: new Heap(ONE, ROOM, ['iAt', 'iBy', 'iInk'], quads(EIGHT)), floors: new Heap(PATCH, FLOORS, ['iA', 'iB', 'iC'], [0, 1, 2, 0, 2, 3]) }));
  private on = 0;
  private writing: Generator<void, void> | null = null;
  /** From where the lists being written, or those last written, are seen. */
  private from = { x: 0, y: 0, z: 0, a: 0, b: 0 };
  private readonly laid = new Map<string, Laid>();
  private readonly marks: { stand: Stand; round: number }[] = [];
  private faces: Texture | null = null;
  private fronts: Texture | null = null;
  private written = -1;
  private was = '';
  /** How often the lists were written. */
  rewrites = 0;
  private time = 0;

  constructor(private readonly scene: Scene, readonly stock: Stock, readonly land: Land, scenery: Scenery) {
    const p = stock.place;
    // Everything the place asks for is made now, so that the texture is sent once.
    for (const q of p.quarters) for (const part of [...q.mix, ...(q.plants ?? []), ...(q.things ?? [])]) stock.few(part, { ...p.inks, ...q.inks });
    for (const part of [...p.wood.trees, ...Object.values(p.work)]) stock.few(part);
    for (const m of p.marks ?? []) {
      const [x, z] = metresFrom(p, m.at), model = stock.model(m.kind, { ...m.kind.base, ...m.how }), ink = (k: 'wall' | 'roof' | 'trim' | 'accent'): number => inkOf(m.inks?.[k]?.[0] ?? p.inks[k][0]!);
      this.marks.push({ stand: { m: model, x, y: land.high(x, z), z, turn: ((m.turn ?? 0) * Math.PI) / 180, sx: 1, sz: 1, inks: [ink('wall'), ink('roof'), ink('trim'), ink('accent')], seed: 77, age: p.age[0], sink: 2 }, round: Math.hypot(model.w, model.d, model.h) });
    }
    const uniforms: Record<string, IUniform> = this.uniforms = {
      uNoise: { value: scenery.noise }, uEye: { value: new Vector3() }, uShift: { value: new Vector3() }, uSun: { value: new Vector3(...scenery.sun) }, uAir: { value: new Vector3(...scenery.air) }, uHaze: { value: new Vector2(3000, 30_000) },
      uGrow: { value: new Vector2(this.reach, this.reach * 0.8) }, uCover: { value: new Vector4() }, uTime: { value: 0 }, uRoofs: { value: farOf(p) }, uFaces: { value: null }, uFronts: { value: null }, ...scenery.uniforms,
    };
    const mesh = (h: Heap, m: ShaderMaterial, order: number): Mesh => { const out = new Mesh(h.geometry, m); out.frustumCulled = false; out.matrixAutoUpdate = false; out.renderOrder = order; scene.add(out); return out; };
    this.meshes = [mesh(this.sets[0]!.houses, houseMaterial(uniforms, scenery.highAt, false), 0), mesh(this.sets[0]!.floors, streetMaterial(uniforms, scenery.highAt), 8), mesh(this.sets[0]!.shades, houseMaterial(uniforms, scenery.highAt, true), 10)];
  }
  get place(): Place { return this.stock.place; }

  private lay(i: number, j: number): Laid {
    const tile = layTile(this.stock, this.land, i, j), { stands } = tile, [x, z] = tile.middle;
    let eights = 0, round = TILE * 0.75, most = 0, high = 0, low = Infinity;
    for (const s of stands) { eights += s.m.far[1]; const size = Math.max(s.m.w, s.m.d, s.m.h); most = Math.max(most, size); high = Math.max(high, s.y + s.m.h); low = Math.min(low, s.y); round = Math.max(round, Math.hypot(s.x - x, s.z - z) + size / 2); }
    // The largest first: when a piece is far off only the first ones are drawn.
    stands.sort((a, b) => bandOf(a) - bandOf(b) || b.m.w * b.m.d * (b.m.h + 6) * b.sx - a.m.w * a.m.d * (a.m.h + 6) * a.sx);
    const far = new Float32Array(eights * ONE);
    let at = 0;
    for (const s of stands) at = numbersOf(s, s.m.far, far, at);
    const bands = BANDS.map((_, k) => stands.reduce((n, s) => n + (bandOf(s) <= k ? s.m.far[1] : 0), 0));
    const levels: number[] = [], sorted = [...tile.patches].sort((a, b) => a.level - b.level), ground = new Float32Array(sorted.length * PATCH);
    sorted.forEach((p: Patch, k) => { ground.set([...p.at[0], ...p.at[1], ...p.at[2], ...p.at[3], p.ink, p.floor, p.level, p.seed], k * PATCH); levels[p.level] = k + 1; });
    for (let l = 0; l < 5; l += 1) levels[l] ??= l > 0 ? levels[l - 1]! : 0;
    return { tile, x, z, round, most, high, low: low === Infinity ? this.land.high(x, z) : low, far, shade: far, near: [], ground, levels, bands, seen: 0 };
  }
  /** Lays what is missing within `reach` of a point, for so many milliseconds. Says whether all of it is there. */
  ensure(x: number, z: number, reach: number, ms = Infinity): boolean {
    const [ci, cj] = pieceAt(this.place, x, z, this.land), n = Math.ceil(reach / TILE) + 1, until = performance.now() + ms;
    for (let ring = 0; ring <= n; ring += 1) for (let i = ci - ring; i <= ci + ring; i += 1) for (let j = cj - ring; j <= cj + ring; j += i === ci - ring || i === ci + ring ? 1 : Math.max(1, ring * 2)) {
      if (Math.hypot(i - ci, j - cj) > n) continue;
      const key = `${i} ${j}`;
      if (this.laid.has(key)) continue;
      if (performance.now() > until) return false;
      this.laid.set(key, this.lay(i, j)); this.was = '';
    }
    return true;
  }
  /** Something was built or cleared within `round` metres of a point: the pieces there are laid anew when they are next asked for. */
  change(x: number, z: number, round: number): void { for (const [k, l] of this.laid) if (Math.hypot(l.x - x, l.z - z) < round + l.round) { this.laid.delete(k); this.was = ''; } }
  /** Brings the lists up to what the eye sees. `over` is the eye in metres of the town, `all` takes points less `shift` to the picture, `px` is the height of the picture in points over that of the view at one metre. */
  turn(eye: { x: number; y: number; z: number }, shift: { x: number; y: number; z: number }, all: Matrix4, px: number, dt = 0): void {
    const u = this.uniforms, { place } = this;
    this.time += dt; u.uTime!.value = this.time;
    (u.uEye!.value as Vector3).set(eye.x, eye.y, eye.z); (u.uShift!.value as Vector3).set(shift.x, shift.y, shift.z);
    (u.uGrow!.value as Vector2).set(this.reach, this.reach * 0.8);
    (u.uCover!.value as Vector4).x = place.snow ?? 0;
    if (this.written !== this.stock.count) { this.faces?.dispose(); this.fronts?.dispose(); this.faces = this.stock.texture(); this.fronts = frontTable(this.stock.fronts); u.uFaces!.value = this.faces; u.uFronts!.value = this.fronts; this.written = this.stock.count; }
    // The lists are written anew only when the eye has moved by a share of its height or turned by a few degrees: they hold
    // more than is in sight.
    const el = all.elements, wide = this.slack * 0.03, step = Math.max(1, Math.abs(eye.y - this.land.high(eye.x, eye.z)) * wide), n = (v: number, s: number): number => Math.round(v / s), now = { x: eye.x, y: eye.y, z: eye.z, a: Math.atan2(el[3]!, -el[11]!), b: el[7]! }, key = `${n(eye.x, step)} ${n(eye.y, step)} ${n(eye.z, step)} ${n(now.a, wide)} ${n(now.b, wide)} ${n(px, 40)} ${n(Math.hypot(el[0]!, el[4]!, el[8]!), 0.05)} ${reachOf(this.reach)}`;
    const f = this.from, far = this.rewrites === 0 || Math.hypot(now.x - f.x, now.y - f.y, now.z - f.z) > step * 2.5 || Math.abs(now.a - f.a) > wide * 2.5 || Math.abs(now.b - f.b) > wide * 2.5;
    if (key !== this.was && (!this.writing || far)) { this.was = key; this.from = now; this.writing = this.write({ x: eye.x, y: eye.y, z: eye.z }, { x: shift.x, y: shift.y, z: shift.z }, Float64Array.from(el), px); }
    if (!this.writing) return;
    // After a jump of the eye all is written at once; else a little in each frame, and then the two sets change places.
    for (const until = far ? Infinity : performance.now() + this.patience; ;) { if (this.writing.next().done) { this.writing = null; this.rewrites += 1; return; } if (performance.now() > until) return; }
  }
  private *write(eye: { x: number; y: number; z: number }, shift: { x: number; y: number; z: number }, e: Float64Array, px: number): Generator<void, void> {
    const room = 1 + 0.07 * this.slack;
    // Near the ground the first houses hide the rest, all but the tall ones.
    const low = eye.y - this.land.high(eye.x, eye.z) < 40;
    const { reach } = this, next = 1 - this.on, { houses, shades, floors } = this.sets[next]!, seen: [number, Laid][] = [];
    houses.n = 0; shades.n = 0; floors.n = 0;
    const inSight = (x: number, y: number, z: number, r: number): boolean => {
      const X = x + shift.x, Y = y + shift.y, Z = z + shift.z, w = e[3]! * X + e[7]! * Y + e[11]! * Z + e[15]!;
      if (w < -r) return false;
      const a = e[0]! * X + e[4]! * Y + e[8]! * Z + e[12]!, b = e[1]! * X + e[5]! * Y + e[9]! * Z + e[13]!;
      // How far a ball reaches on the picture is more than its size, by the lens.
      return Math.abs(a) < w * room + r * (1 + Math.hypot(e[0]!, e[4]!, e[8]!)) && Math.abs(b) < w * room + r * (1 + Math.hypot(e[1]!, e[5]!, e[9]!));
    };
    for (const l of this.laid.values()) { const y = (l.low + l.high) / 2, d = Math.hypot(l.x - eye.x, y - eye.y, l.z - eye.z); if (d < reach + l.round && inSight(l.x, y, l.z, l.round + (l.high - l.low) / 2)) seen.push([d, l]); }
    // The nearest first, so that what they hide is not painted.
    seen.sort((a, b) => a[0] - b[0]);
    for (const { stand: s, round } of this.marks) {
      const d = Math.max(1, Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z));
      if (!inSight(s.x, s.y + s.m.h / 2, s.z, round)) continue;
      const form = (Math.max(s.m.w, s.m.h) / d) * px > 90 ? s.m.near : s.m.far, buffer = new Float32Array(form[1] * ONE), shade = form === s.m.far ? buffer : new Float32Array(s.m.far[1] * ONE);
      numbersOf(s, form, buffer, 0); houses.add(buffer);
      if (shade !== buffer) numbersOf(s, s.m.far, shade, 0);
      shades.add(shade);
    }
    for (const [k, [d, l]] of seen.entries()) {
      if (k % 6 === 5) yield;
      const { stands } = l.tile, close = Math.max(1, d - l.round), cut = BANDS.slice(0, -1).filter((b) => (b / close) * px >= this.least).length, clear = l.bands[cut]!;
      if ((l.most / close) * px < this.fine) {
        // Far off: the small ones are left out first.
        const share = low ? Math.min(1, Math.max(0.1, 420 / d)) : Math.min(1, Math.max(0.24, 1.2 - (d / reach) * 1.05)), part = l.far.subarray(0, Math.min(clear, Math.ceil((l.far.length / ONE) * share)) * ONE);
        houses.add(part); if (d < reach * 0.45) shades.add(part);
      } else {
        for (const [k, s] of stands.entries()) {
          const away = Math.max(1, Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z)), fine = (Math.max(s.m.w * s.sx, s.m.h, s.m.d) / away) * px > this.fine;
          if (!fine && (seenAs(s) / away) * px < this.least) continue;
          if (!fine) { numbersOf(s, s.m.far, houses.array, houses.n * ONE); houses.n += s.m.far[1]; } else { let n = l.near[k]; if (!n) { n = new Float32Array(s.m.near[1] * ONE); numbersOf(s, s.m.near, n, 0); l.near[k] = n; } houses.add(n); }
          if (houses.n > ROOM - 600) break;
        }
        shades.add(l.far.subarray(0, clear * ONE));
      }
    }
    for (let level = 0; level < 5; level += 1) for (const [d, l] of seen) if (level === 0 || level === 2 || d < reach * 0.5) { const a = level > 0 ? l.levels[level - 1]! : 0, b = l.levels[level]!; if (b > a) floors.add(l.ground.subarray(a * PATCH, b * PATCH)); }
    yield;
    houses.send(); shades.send(); floors.send();
    this.on = next; [houses, floors, shades].forEach((h, k) => { this.meshes[k]!.geometry = h.geometry; });
    // What is far behind is laid again when it is wanted.
    if (this.laid.size > 4200) for (const [k, l] of this.laid) if (Math.hypot(l.x - eye.x, l.z - eye.z) > reach * 1.8) this.laid.delete(k);
    for (const l of this.laid.values()) if (l.near.length > 0 && Math.hypot(l.x - eye.x, l.z - eye.z) > 2500) l.near = [];
  }
  /** The middle of the nearest street to a point, and its way, in degrees, as near as may be to the one asked for. */
  nearestWay(x: number, z: number, heading: number): { x: number; z: number; heading: number } {
    const ways: { miss: number; x: number; z: number; heading: number }[] = [], near: Stand[] = [];
    for (const l of this.laid.values()) if (Math.hypot(l.x - x, l.z - z) < 520) {
      near.push(...l.tile.stands);
      for (const p of l.tile.patches) {
        if (p.level !== 2) continue;
        const [a, b, c, d] = p.at, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, way = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI, turns = [way, way + 180].map((w) => ((((w - heading) % 360) + 540) % 360) - 180), t = Math.abs(turns[0]!) < Math.abs(turns[1]!) ? turns[0]! : turns[1]!;
        ways.push({ miss: Math.hypot(mx - x, mz - z) + Math.abs(t) * 4 - Math.min(14, Math.hypot(d[0] - a[0], d[1] - a[1])) * 3, x: mx, z: mz, heading: heading + t });
      }
    }
    ways.sort((a, b) => a.miss - b.miss);
    // The first from which one sees down the street and not into a wall or a crown.
    const blocked = (X: number, Z: number, free: number): boolean => near.some((s) => { const dx = X - s.x, dz = Z - s.z, c = Math.cos(s.turn), n = Math.sin(s.turn); return Math.abs(dx * c + dz * n) < (s.m.w * s.sx) / 2 + free && Math.abs(-dx * n + dz * c) < (s.m.d * s.sz) / 2 + free; });
    return ways.slice(0, 400).find((w) => { const h = (w.heading * Math.PI) / 180; return !blocked(w.x, w.z, 1.9) && [6, 14, 24, 38, 55].every((t) => !blocked(w.x + Math.sin(h) * t, w.z - Math.cos(h) * t, 0.5)); }) ?? ways[0] ?? { x, z, heading };
  }
  /** What is drawn now: things and faces. */
  get drawn(): { houses: number; shades: number; floors: number; pieces: number; triangles: number } { const { houses, shades, floors } = this.sets[this.on]!; return { houses: houses.n, shades: shades.n, floors: floors.n, pieces: this.laid.size, triangles: (houses.n + shades.n) * EIGHT * 2 + floors.n * 2 }; }
  dispose(): void { for (const m of this.meshes) { this.scene.remove(m); (m.material as ShaderMaterial).dispose(); } for (const t of this.sets) for (const h of [t.houses, t.shades, t.floors]) h.geometry.dispose(); this.faces?.dispose(); this.fronts?.dispose(); }
}
