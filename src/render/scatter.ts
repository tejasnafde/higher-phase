// Everything there are many of: trees, houses, sacks, people. Each sort is kept
// once as plain numbers, and when the camera has moved, those in sight are
// copied into the buffers the GPU draws from, near ones in full and far ones
// simplified. Nothing is made anew while the camera flies.
import {
  BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type PerspectiveCamera, type Object3D, type ShaderMaterial, Matrix4, Vector4,
} from 'three';
import type { Finish } from './material';
import type { Palette } from './palette';
import { pack } from './solid';
import type { Stage } from './stage';

/** A sort of thing that is repeated, as the registry gives it. */
export interface Model {
  /** From near to far; each is drawn up to its distance in metres. The last distance is where the thing is no longer drawn. */
  lods: readonly { geometry: BufferGeometry; until: number }[];
  /** Its material. */
  finish: Finish;
  /** Which of the lods throws the shadow; the last if left out. Null throws none. */
  shade?: number | null;
  /** A few boxes that throw its shadow far off, where its last form would be too much. */
  mass?: BufferGeometry;
  /** It hides much of what is behind it: the lod whose every face is also in the nearer ones is drawn first, as depth alone. */
  hides?: number;
  /** Too small for its shadow to be seen from afar. */
  small?: boolean;
  /** It turns where it stands, and its shadow with it. */
  turns?: boolean;
}

/** One thing standing somewhere. */
/** A bent way as one number: metres aside in its middle to the left hand, and how much more in its first half than in its second. */
export const bowOf = (bow: number, wry: number): number => {
  const whole = (v: number): number => Math.min(511, Math.max(0, Math.round(v)));
  return -1 - whole((bow + 64) * 4) - 512 * whole((wry + 16) * 16);
};

export interface Stand {
  x: number;
  y?: number;
  z: number;
  /** Degrees clockwise from its front facing south. */
  turn?: number;
  /** Size, one for as made; or for each way. */
  size?: number | readonly [number, number, number];
  /** Its own colour, where the model leaves room for one. */
  colour?: string;
  /** Its own chance, 0 to 1. */
  own?: number;
  /** The way it goes: metres forward from where it stands, metres a second, where in it, and stride, or for wheels a bow of the way as bowOf gives it. With 0 metres: strokes a second. */
  walk?: readonly [number, number, number, number];
  /** It is there only between these times of the year, from 0 to 4. */
  when?: readonly [from: number, to: number];
  /** Metres it rises for each metre along its own length: rails and wagons on a slope. */
  pitch?: number;
  /** The same for a thing made along its own z. */
  nod?: number;
  /** Its height is its own and not one above the land: it hangs on a bridge or stands on a deck. */
  held?: boolean;
  /** It is a part of something larger that stands there, and is turned round that point with it. */
  about?: readonly [x: number, z: number];
  /** It is out of use: nothing in it turns or smokes. */
  idle?: boolean;
  /** The cell of ground it dresses. It makes way when something is built there. */
  cell?: number;
}

const BLOCK = 250;

/** One mesh for `n` things of a form, on a scene and with nothing in it yet. */
export function crowd(name: string, kind: Finish, geometry: BufferGeometry, material: ShaderMaterial, n: number, scene: Object3D): InstancedMesh {
  const own = new BufferGeometry();
  for (const [key, attribute] of Object.entries(geometry.attributes)) own.setAttribute(key, attribute);
  own.setIndex(geometry.index);
  const tint = new InstancedBufferAttribute(new Uint8Array(n * 4), 4, true);
  const walk = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  tint.setUsage(DynamicDrawUsage);
  walk.setUsage(DynamicDrawUsage);
  own.setAttribute('iTint', tint);
  own.setAttribute('iWalk', walk);
  const mesh = new InstancedMesh(own, material, n);
  mesh.name = name;
  // Whatever has holes in it goes last: before it, the GPU can throw away what is hidden.
  mesh.renderOrder = kind === 'leaves' || kind === 'stalks' ? 8 : 0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}
/** What a crowd has to itself. The rest of its form belongs to the model, and others of the same model are drawn from it. */
const OWN: ReadonlySet<string> = new Set(['iTint', 'iWalk']);
/** Takes a crowd down and frees what is its own. To free the whole form would take the corners away from every other crowd of the model. */
export function disband(mesh: InstancedMesh): void {
  mesh.removeFromParent();
  for (const key of Object.keys(mesh.geometry.attributes)) if (!OWN.has(key)) mesh.geometry.deleteAttribute(key);
  mesh.geometry.setIndex(null);
  mesh.geometry.dispose();
  mesh.dispose();
}
/** Sends the first `count` of a crowd to the GPU. */
export function send(mesh: InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count === 0) return;
  sendPart(mesh.instanceMatrix, count * 16);
  sendPart(mesh.geometry.attributes.iTint as InstancedBufferAttribute, count * 4);
  sendPart(mesh.geometry.attributes.iWalk as InstancedBufferAttribute, count * 4);
}
function sendPart(a: InstancedBufferAttribute, length: number): void {
  const range = a.updateRanges[0];
  if (range) range.count = length;
  else {
    // three.js empties this list after each upload, and filling it again makes garbage: half a megabyte a frame, for all crowds. So the one entry stays.
    a.updateRanges.push({ start: 0, count: length });
    a.clearUpdateRanges = () => undefined;
  }
  a.needsUpdate = true;
}
/** The sides and the near edge of what a camera sees, as planes that look inward. The sides stand `wide` times as far out and `slack` metres more. */
export function sidesOf(camera: PerspectiveCamera, m: Matrix4, out: readonly Vector4[], wide: number, slack: number): void {
  const e = m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  for (let i = 0; i < 5; i += 1) {
    const s = i % 2 === 0 ? 1 : -1;
    const k = i < 2 ? 0 : i < 4 ? 1 : 2;
    const w = i < 4 ? wide : 1;
    const p = out[i] as Vector4;
    p.set((e[3] as number) * w + s * (e[k] as number), (e[7] as number) * w + s * (e[k + 4] as number), (e[11] as number) * w + s * (e[k + 8] as number), (e[15] as number) * w + s * (e[k + 12] as number));
    p.divideScalar(Math.hypot(p.x, p.y, p.z));
    p.w += slack;
  }
}

interface Block { x: number; y: number; z: number; r: number; low: number; high: number; from: number; to: number }
/** The arrays of a crowd: where each stands, its tint, its walk. */
interface Room { m: Float32Array; t: Uint8Array; w: Float32Array }
const roomOf = (mesh: InstancedMesh): Room => ({
  m: mesh.instanceMatrix.array as Float32Array, t: (mesh.geometry.attributes.iTint as InstancedBufferAttribute).array as Uint8Array, w: (mesh.geometry.attributes.iWalk as InstancedBufferAttribute).array as Float32Array,
});
/** Whether a ball is on the inner side of five planes that lie one after the other. */
function within(sides: Float64Array, x: number, y: number, z: number, r: number): boolean {
  for (let p = 0; p < 20; p += 4) if ((sides[p] as number) * x + (sides[p + 1] as number) * y + (sides[p + 2] as number) * z + (sides[p + 3] as number) < -r) return false;
  return true;
}

class Flock {
  /** From when to when in the year each of them is there; null when all of them always are. */
  private readonly when: Float32Array | null;
  private away: Uint8Array | null = null;
  private readonly n: number;
  private readonly mat: Float32Array;
  private readonly tint: Uint8Array;
  private readonly walk: Float32Array;
  private readonly ball: Float32Array;
  private readonly cell: Int32Array;
  private readonly hidden: Uint8Array;
  private readonly blocks: Block[] = [];
  private readonly meshes: InstancedMesh[];
  /** What throws the shadow in the fine map, in the fine map seen from high up, and in the wide one. */
  private readonly shade: [InstancedMesh | null, InstancedMesh | null, InstancedMesh | null] = [null, null, null];
  /** The depth of those near by, drawn before all else. */
  private readonly veil: InstancedMesh | null;
  private readonly moves: boolean;
  private readonly leave: (() => void) | null = null;
  private readonly counts: Int32Array;
  private readonly until: Float64Array;
  private readonly rooms: Room[];
  private readonly veilRoom: Room | null;

  constructor(private readonly name: string, private readonly model: Model, stands: readonly Stand[], materials: { picture: ShaderMaterial; shadow: ShaderMaterial; veil: ShaderMaterial }, stage: Stage) {
    const block = (s: Stand): number => Math.floor(s.x / BLOCK) * 100003 + Math.floor(s.z / BLOCK);
    const sorted = [...stands].sort((a, b) => block(a) - block(b));
    const n = sorted.length;
    this.n = n;
    this.moves = model.turns === true || sorted.some((s) => (s.walk?.[0] ?? 0) > 0);
    if (model.turns) { stage.rotors += 1; this.leave = () => { stage.rotors -= 1; }; }
    this.mat = new Float32Array(n * 16);
    this.tint = new Uint8Array(n * 4);
    this.walk = new Float32Array(n * 4);
    this.ball = new Float32Array(n * 4);
    this.cell = new Int32Array(n);
    this.hidden = new Uint8Array(n);
    this.when = sorted.some((s) => s.when) ? new Float32Array(sorted.flatMap((s) => s.when ?? [-1, 9])) : null;
    if (this.when) { this.away = new Uint8Array(n).fill(1); this.hidden.fill(1); }
    const first = model.lods[0] as Model['lods'][number];
    const sphere = first.geometry.boundingSphere;
    const reach = sphere ? sphere.radius + Math.hypot(sphere.center.x, sphere.center.z) * 0.5 : 5;
    const lift = sphere ? sphere.center.y : 0;
    const m = new Matrix4();
    let last = Number.NaN;
    for (let i = 0; i < n; i += 1) {
      const s = sorted[i] as Stand;
      const [sx, sy, sz] = typeof s.size === 'number' || s.size === undefined ? [s.size ?? 1, s.size ?? 1, s.size ?? 1] : s.size;
      const a = (-(s.turn ?? 0) * Math.PI) / 180;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      m.set(c * sx, 0, d * sz, s.x, (s.pitch ?? 0) * sx, sy, (s.nod ?? 0) * sz, s.y ?? 0, -d * sx, 0, c * sz, s.z, 0, 0, 0, 1);
      m.toArray(this.mat, i * 16);
      const [r, g, b] = pack(s.colour ?? '#ffffff');
      this.tint.set([r, g, b, (s.own ?? 0.5) * 255], i * 4);
      if (s.walk) this.walk.set(s.walk, i * 4);
      const way = s.walk?.[0] ?? 0;
      const big = Math.max(sx, sy, sz);
      this.ball.set([s.x + (d * way) / 2, (s.y ?? 0) + lift * sy, s.z + (c * way) / 2, reach * big + way / 2], i * 4);
      this.cell[i] = s.cell ?? -1;
      const key = block(s);
      if (key !== last) {
        this.blocks.push({ x: (Math.floor(s.x / BLOCK) + 0.5) * BLOCK, y: 10, z: (Math.floor(s.z / BLOCK) + 0.5) * BLOCK, r: BLOCK * 0.71, low: s.y ?? 0, high: s.y ?? 0, from: i, to: i + 1 });
        last = key;
      }
      const open = this.blocks[this.blocks.length - 1] as Block;
      open.to = i + 1;
      open.r = Math.max(open.r, BLOCK * 0.71 + reach * big + way / 2);
      open.low = Math.min(open.low, s.y ?? 0);
      open.high = Math.max(open.high, s.y ?? 0);
    }
    // On hills a block of land is as high as it is wide.
    for (const b of this.blocks) if (b.high - b.low > 12 || b.low > 12) { b.y = (b.low + b.high) / 2; b.r += (b.high - b.low) / 2; }
    const make = (geometry: BufferGeometry, material: ShaderMaterial, scene: Object3D): InstancedMesh => crowd(this.name, model.finish, geometry, material, n, scene);
    this.meshes = model.lods.map((l) => make(l.geometry, materials.picture, stage.ground));
    this.counts = new Int32Array(model.lods.length);
    this.until = new Float64Array(model.lods.length);
    this.rooms = this.meshes.map(roomOf);
    this.veil = model.hides === undefined ? null : make((model.lods[model.hides] as Model['lods'][number]).geometry, materials.veil, stage.ground);
    if (this.veil) this.veil.renderOrder = -1;
    this.veilRoom = this.veil && roomOf(this.veil);
    if (model.shade !== null) {
      const last = model.lods.length - 1;
      const fine = model.shade ?? last;
      const map = this.moves ? stage.movers : stage.shades[0];
      const formOf = (k: number): BufferGeometry => (model.lods[k] as Model['lods'][number]).geometry;
      this.shade[0] = make(formOf(fine), materials.shadow, map);
      if (fine !== last) this.shade[1] = make(formOf(last), materials.shadow, map);
      if (!model.small && !this.moves) this.shade[2] = make(model.mass ?? formOf(last), materials.shadow, stage.shades[1]);
    }
  }

  /** Hides what dresses cells that something else now covers. */
  cover(cells: ReadonlySet<number>): void {
    this.covered = cells;
    for (let i = 0; i < this.n; i += 1) this.hidden[i] = this.away?.[i] === 1 || cells.has(this.cell[i] as number) ? 1 : 0;
  }
  private covered: ReadonlySet<number> = new Set();
  /** Sends home those whose time of the year is over and calls out those whose time it is. Whether anything changed. */
  turn(at: number): boolean {
    const { when, away } = this;
    if (!when || !away) return false;
    let moved = false;
    for (let i = 0; i < this.n; i += 1) {
      const gone = at >= (when[i * 2] as number) && at < (when[i * 2 + 1] as number) ? 0 : 1;
      if (gone !== away[i]) { away[i] = gone; moved = true; }
    }
    if (moved) this.cover(this.covered);
    return moved;
  }

  /** Puts one of them into a crowd. The arrays are handed in, and nothing is made, not even a pair to take apart: this runs for thousands in a frame. */
  private copy(m: Float32Array, t: Uint8Array, w: Float32Array, i: number, to: number): void {
    const { mat, tint, walk } = this;
    const a = i * 16;
    const b = to * 16;
    for (let k = 0; k < 16; k += 1) m[b + k] = mat[a + k] as number;
    for (let k = 0; k < 4; k += 1) {
      t[to * 4 + k] = tint[i * 4 + k] as number;
      w[to * 4 + k] = walk[i * 4 + k] as number;
    }
  }
  /** Picks what is in sight. `sides` are five planes of four numbers. */
  fill(sides: Float64Array, eye: { x: number; y: number; z: number }, reach: number): void {
    const { ball, model, hidden, counts, until, rooms } = this;
    const levels = model.lods.length;
    // Forms give way sooner on a lower grade; where a thing ends altogether does not change.
    for (let l = 0; l < levels; l += 1) { const u = (model.lods[l] as Model['lods'][number]).until * (l === levels - 1 ? 1 : reach); until[l] = u * u; }
    const furthest = Math.sqrt(until[levels - 1] as number);
    const [ex, ey, ez] = [eye.x, eye.y, eye.z];
    counts.fill(0);
    let veiled = 0;
    const { veilRoom } = this;
    const hides = model.hides ?? -1;
    for (let n = 0; n < this.blocks.length; n += 1) {
      const b = this.blocks[n] as Block;
      const bx = b.x - ex;
      const bz = b.z - ez;
      const most = furthest + b.r;
      if (bx * bx + (ey - b.y + 10) * (ey - b.y + 10) + bz * bz > most * most || !within(sides, b.x, b.y, b.z, b.r)) continue;
      const to = b.to;
      for (let i = b.from; i < to; i += 1) {
        if (hidden[i] === 1) continue;
        const k = i * 4;
        const x = ball[k] as number;
        const y = ball[k + 1] as number;
        const z = ball[k + 2] as number;
        const r = ball[k + 3] as number;
        let out = false;
        for (let p = 0; p < 20; p += 4) if ((sides[p] as number) * x + (sides[p + 1] as number) * y + (sides[p + 2] as number) * z + (sides[p + 3] as number) < -r) { out = true; break; }
        if (out) continue;
        const far = (x - ex) * (x - ex) + (y - ey) * (y - ey) + (z - ez) * (z - ez);
        for (let l = 0; l < levels; l += 1) {
          if (far > (until[l] as number)) continue;
          const room = rooms[l] as Room;
          const c = counts[l] as number;
          this.copy(room.m, room.t, room.w, i, c);
          counts[l] = c + 1;
          if (veilRoom && l <= hides) { this.copy(veilRoom.m, veilRoom.t, veilRoom.w, i, veiled); veiled += 1; }
          break;
        }
      }
    }
    for (let l = 0; l < levels; l += 1) send(this.meshes[l] as InstancedMesh, counts[l] as number);
    if (this.veil) send(this.veil, veiled);
  }

  /** Picks what throws a shadow into a map: everything within it, whichever way the camera looks, so that the map can be kept. */
  cast(k: 0 | 1, stage: Stage): void {
    const [fine, coarse, wide] = this.shade;
    const map = stage.shadows[k];
    if (k === 0 && coarse && fine) send(map.texel > 0.3 ? fine : coarse, 0);
    const mesh = k === 1 ? wide : coarse && map.texel > 0.3 ? coarse : fine;
    if (!mesh) return;
    const { ball, model, hidden } = this;
    const furthest = (model.lods[model.lods.length - 1] as Model['lods'][number]).until;
    const { texel, radius } = map;
    const [ax, az] = [map.at.x, map.at.z];
    const inner = stage.shadows[0];
    const [ix, iz] = [inner.at.x, inner.at.z];
    // The fine map covers the middle; the wide one leaves it out.
    const hole = k === 1 ? Math.max(0, inner.radius * 0.5 - 60) : 0;
    const { m, t, w } = roomOf(mesh);
    let count = 0;
    // What is not drawn from here throws nothing either.
    if (stage.distance - radius < furthest) {
      for (let n = 0; n < this.blocks.length; n += 1) {
        const b = this.blocks[n] as Block;
        const bx = b.x - ax;
        const bz = b.z - az;
        const most = radius + b.r + 60;
        if (bx * bx + bz * bz > most * most) continue;
        for (let i = b.from; i < b.to; i += 1) {
          const x = ball[i * 4] as number;
          const z = ball[i * 4 + 2] as number;
          const r = ball[i * 4 + 3] as number;
          // Less than two texels of the map would only flicker.
          if (hidden[i] === 1 || r < texel) continue;
          const reach = radius + r * 4;
          if ((x - ax) * (x - ax) + (z - az) * (z - az) > reach * reach) continue;
          if (hole > 0 && (x - ix) * (x - ix) + (z - iz) * (z - iz) < hole * hole) continue;
          this.copy(m, t, w, i, count);
          count += 1;
        }
      }
    }
    send(mesh, count);
  }
  hide(): void { for (const m of [...this.meshes, ...this.shade, this.veil]) if (m) { m.count = 0; m.visible = false; } }
  dispose(): void {
    this.leave?.();
    for (const m of [...this.meshes, ...this.shade, this.veil]) if (m) disband(m);
  }
}

/** Whether a ball is on the inner side of every plane. */
export function inside(planes: readonly Vector4[], x: number, y: number, z: number, r: number): boolean {
  for (const p of planes) if (p.x * x + p.y * y + p.z * z + p.w < -r) return false;
  return true;
}

/** All flocks of a ground. */
export class Scatter {
  private readonly flocks: Flock[] = [];
  private readonly planes = Array.from({ length: 5 }, () => new Vector4());
  private readonly m = new Matrix4();
  private readonly seen = new Float64Array(8);
  private readonly sides = new Float64Array(20);
  private fresh = true;
  private reach = 1;
  constructor(private readonly stage: Stage, private readonly palette: Palette) {}
  add(name: string, model: Model, stands: readonly Stand[]): void {
    if (stands.length > 0) this.flocks.push(new Flock(name, model, stands, { ...this.palette.pair(model.finish), veil: this.palette.veil }, this.stage));
  }
  /** Sends home whose time of the year is over, and calls out whose time it is. */
  turn(at: number): void {
    let moved = false;
    for (const f of this.flocks) if (f.turn(at)) moved = true;
    if (moved) this.stir();
  }
  cover(cells: ReadonlySet<number>): void {
    for (const f of this.flocks) f.cover(cells);
    this.stir();
  }
  /** Something stands differently: look again, and throw the shadows again. */
  stir(): void {
    this.fresh = true;
    for (const m of this.stage.shadows) m.stale = true;
  }
  /** Takes all of it out of the picture until it is filled again. */
  hide(): void {
    for (const f of this.flocks) f.hide();
    this.fresh = true;
  }

  /** Whether the camera has left the margin that was filled for. */
  private left(camera: PerspectiveCamera): boolean {
    const e = camera.matrixWorld.elements;
    const s = this.seen;
    const d = this.stage.distance;
    const { position: p } = camera;
    // Turned by about a degree, or gone by a small part of the way to what it looks at.
    const turned = (e[8] as number) * (s[3] as number) + (e[9] as number) * (s[4] as number) + (e[10] as number) * (s[5] as number) < 0.99975;
    const gone = Math.hypot(p.x - (s[0] as number), p.y - (s[1] as number), p.z - (s[2] as number)) > d * 0.02;
    if (!this.fresh && !turned && !gone && camera.aspect === s[6] && camera.view === null === (s[7] === 0)) return false;
    this.fresh = false;
    s[0] = p.x;
    s[1] = p.y;
    s[2] = p.z;
    s[3] = e[8] as number;
    s[4] = e[9] as number;
    s[5] = e[10] as number;
    s[6] = camera.aspect;
    s[7] = camera.view === null ? 0 : 1;
    return true;
  }

  /** Call for each frame, before it is drawn. */
  fill(camera: PerspectiveCamera, reach: number): void {
    if (reach !== this.reach) { this.reach = reach; this.fresh = true; }
    for (const k of [0, 1] as const) if (this.stage.shadows[k].stale) for (const f of this.flocks) f.cast(k, this.stage);
    if (!this.left(camera)) return;
    // Sides stand a little wider than the picture, for as far as the camera may go before this is done again.
    sidesOf(camera, this.m, this.planes, 1.09, this.stage.distance * 0.03);
    for (let i = 0; i < 5; i += 1) (this.planes[i] as Vector4).toArray(this.sides, i * 4);
    for (const f of this.flocks) f.fill(this.sides, camera.position, reach);
  }
  /** Takes everything away, to be set up anew. */
  clear(): void {
    for (const f of this.flocks) f.dispose();
    this.flocks.length = 0;
  }
  dispose(): void { this.clear(); }
}
