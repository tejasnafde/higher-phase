// A district on the stage: from its plain lists to meshes. It is put up in
// small steps, so that the first picture does not wait for the whole country,
// and it is taken out of the picture when the camera is far from it.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Material, type Object3D } from 'three';
import type { Heights } from './heights';
import { burns, Glow } from './lamps';
import { unbent, type Hilly, type Layout, type Puff, type Sheet, type Town } from './lay';
import { wires } from './models/landmarks';
import type { Palette } from './palette';
import type { Rect } from './place';
import { GRADES } from './pace';
import { Headroom, LOW } from './headroom';
import { without, type Crop, type Parcel } from './plain/parcels';
import { modelOf, type ModelKey } from './registry';
import { KIND } from './season';
import { Scatter, type Stand } from './scatter';
import { pack, type P3 } from './solid';
import type { Stage } from './stage';
import { SURFACE, type Surface } from './surfaces';

const LOOK: Readonly<Record<Crop, Surface>> = { wheat: 'wheat', cut: 'stubble', stubble: 'stubble', fodder: 'fodder', cane: 'fodder', ploughed: 'furrow' };
const KINDS: Readonly<Record<Crop, number>> = { wheat: KIND.main, cut: KIND.cut, stubble: KIND.cut, fodder: KIND.always, cane: KIND.always, ploughed: KIND.ploughed };

/** One mesh for many parcels: a top, and sides where they can be seen. What stands on them the shader works out from the time of year; uv is in metres. */
function fields(parcels: readonly Parcel[], sides: boolean, hills?: Hilly): BufferGeometry {
  if (hills) return fieldsOver(parcels, sides, hills);
  const faces = sides ? 5 : 1;
  const n = parcels.length * faces;
  const pos = new Float32Array(n * 12);
  const nor = new Int8Array(n * 16);
  const uv = new Float32Array(n * 8);
  const tone = new Uint8Array(n * 16);
  const bend = new Uint8Array(n * 16);
  const lot = new Uint8Array(n * 16);
  const index = new Uint32Array(n * 6);
  let v = 0;
  let q = 0;
  const face = (p: Parcel, c: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], uvs: readonly (readonly [number, number])[], open: readonly [number, number]): void => {
    const [r, g, b] = pack(p.colour);
    const { layer } = SURFACE[LOOK[p.crop]];
    const wide = p.drilled === 'x' ? p.z1 - p.z0 : p.x1 - p.x0;
    const long = p.drilled === 'x' ? p.x1 - p.x0 : p.z1 - p.z0;
    for (let k = 0; k < 4; k += 1) {
      pos.set(c[k] as readonly [number, number, number], (v + k) * 3);
      nor.set([normal[0] * 127, normal[1] * 127, normal[2] * 127, 0], (v + k) * 4);
      const t = uvs[k] as readonly [number, number];
      uv.set(t, (v + k) * 2);
      tone.set([r, g, b, layer], (v + k) * 4);
      // For crops these say which way the drills run; see CROP in material.ts.
      bend.set([p.drilled === 'x' ? 255 : 128, 0, p.drilled === 'x' ? 128 : 255, (k < 2 ? open[0] : open[1]) * 255], (v + k) * 4);
      lot.set([Math.round(p.own * 255), KINDS[p.crop], Math.min(255, wide), Math.min(255, long)], (v + k) * 4);
    }
    index.set([v, v + 1, v + 2, v, v + 2, v + 3], q);
    v += 4;
    q += 6;
  };
  for (const p of parcels) {
    const { x0, x1, z0, z1, height: h } = p;
    const along = (x: number, z: number): [number, number] => (p.drilled === 'x' ? [x - x0, z - z0] : [z - z0, x - x0]);
    face(p, [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [0, 1, 0], [along(x0, z1), along(x1, z1), along(x1, z0), along(x0, z0)], [1, 1]);
    if (!sides) continue;
    const w = x1 - x0;
    const d = z1 - z0;
    face(p, [[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], [0, 0, 1], [[0, 0], [0, w], [h, w], [h, 0]], [0.45, 0.95]);
    face(p, [[x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]], [0, 0, -1], [[0, 0], [0, w], [h, w], [h, 0]], [0.45, 0.95]);
    face(p, [[x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1]], [1, 0, 0], [[0, 0], [0, d], [h, d], [h, 0]], [0.45, 0.95]);
    face(p, [[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], [-1, 0, 0], [[0, 0], [0, d], [h, d], [h, 0]], [0.45, 0.95]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 4, true));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('tone', new BufferAttribute(tone, 4, true));
  g.setAttribute('bend', new BufferAttribute(bend, 4, true));
  g.setAttribute('lot', new BufferAttribute(lot, 4));
  // On flat land all of them stand at nought.
  g.setAttribute('base', new BufferAttribute(new Uint8Array(n * 4), 1));
  g.setIndex(new BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

/** The same on land with height: every field is cut along the lines on which the land itself is cut, and lies on it. */
function fieldsOver(parcels: readonly Parcel[], sides: boolean, { relief, ox, oz, bent }: Hilly): BufferGeometry {
  const { cell } = relief.plan;
  const to = (x: number, z: number): readonly [number, number] => (bent ? bent.to(x, z) : [x, z]);
  /** A bent field no longer has its cuts where the land has them, so on a crest it is laid as much higher as the land bulges between two of them. */
  const rest = (x: number, z: number, step: number): number => {
    const [px, pz] = to(x, z);
    const y = relief.at(px, pz);
    if (!bent) return y;
    return y + 0.04 + 0.3 * Math.max(0, y - (relief.at(px - step, pz) + relief.at(px + step, pz)) / 2, y - (relief.at(px, pz - step) + relief.at(px, pz + step)) / 2);
  };
  const [P, N, U, T, B, L, H, I] = [[], [], [], [], [], [], [], []] as [number[], number[], number[], number[], number[], number[], number[], number[]];
  /** Where a stretch is cut: at its ends and wherever the land has a line. */
  const cuts = (a: number, b: number, step: number): number[] => { const out = [a]; for (let v = Math.ceil((a + 0.5) / step) * step; v < b - 0.5; v += step) out.push(v); out.push(b); return out; };
  for (const p of parcels) {
    const [x0, x1, z0, z1] = [p.x0 - ox, p.x1 - ox, p.z0 - oz, p.z1 - oz];
    let n = 1;
    for (let y = Math.floor(z0 / cell); y <= Math.floor((z1 - 0.01) / cell); y += 1) for (let x = Math.floor(x0 / cell); x <= Math.floor((x1 - 0.01) / cell); x += 1) n = Math.max(n, relief.finely(x, y));
    const step = cell / Math.min(n, sides ? 8 : 4);
    const [xs, zs] = [cuts(x0, x1, step), cuts(z0, z1, step)];
    const [r, g, b] = pack(p.colour);
    const { layer } = SURFACE[LOOK[p.crop]];
    const alongX = p.drilled === 'x';
    const [wide, long] = alongX ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0];
    const own = [Math.round(p.own * 255), KINDS[p.crop], Math.min(255, wide), Math.min(255, long)] as const;
    const corner = (x: number, z: number, h: number, y: number, normal: readonly [number, number, number], u: number, v: number, open: number): void => {
      const [px, pz] = to(x, z);
      P.push(px + ox, h, pz + oz); H.push(y); N.push(normal[0] * 127, normal[1] * 127, normal[2] * 127, 0); U.push(u, v); T.push(r, g, b, layer);
      B.push(alongX ? 255 : 128, 0, alongX ? 128 : 255, open * 255); L.push(...own);
    };
    const first = P.length / 3;
    const ys = zs.map((z) => xs.map((x) => rest(x, z, step)));
    zs.forEach((z, k) => xs.forEach((x, i) => {
      const [gx, gz] = relief.lean(...to(x, z), 8);
      const l = Math.hypot(gx, gz, 1);
      corner(x, z, p.height, (ys[k] as number[])[i] as number, [-gx / l, 1 / l, -gz / l], alongX ? x - x0 : z - z0, alongX ? z - z0 : x - x0, 1);
    }));
    const w = xs.length;
    for (let k = 1; k < zs.length; k += 1) for (let i = 1; i < w; i += 1) { const a = first + (k - 1) * w + i - 1; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    if (!sides) continue;
    const side = (pts: readonly (readonly [number, number, number])[], normal: readonly [number, number, number]): void => {
      let run = 0;
      for (let i = 1; i < pts.length; i += 1) {
        const [a, c] = [pts[i - 1] as readonly [number, number, number], pts[i] as readonly [number, number, number]];
        const s = P.length / 3;
        const next = run + Math.hypot(c[0] - a[0], c[1] - a[1]);
        corner(a[0], a[1], 0, a[2], normal, 0, run, 0.45); corner(c[0], c[1], 0, c[2], normal, 0, next, 0.45);
        corner(c[0], c[1], p.height, c[2], normal, p.height, next, 0.95); corner(a[0], a[1], p.height, a[2], normal, p.height, run, 0.95);
        I.push(s, s + 1, s + 2, s, s + 2, s + 3);
        run = next;
      }
    };
    const row = (k: number): (readonly [number, number, number])[] => xs.map((x, i) => [x, zs[k] as number, (ys[k] as number[])[i] as number] as const);
    const column = (i: number): (readonly [number, number, number])[] => zs.map((z, k) => [xs[i] as number, z, (ys[k] as number[])[i] as number] as const);
    side(row(zs.length - 1), [0, 0, 1]); side(row(0).reverse(), [0, 0, -1]); side(column(w - 1).reverse(), [1, 0, 0]); side(column(0), [-1, 0, 0]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(N), 4, true));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('tone', new BufferAttribute(new Uint8Array(T), 4, true));
  g.setAttribute('bend', new BufferAttribute(new Uint8Array(B), 4, true));
  g.setAttribute('lot', new BufferAttribute(new Uint8Array(L), 4));
  g.setAttribute('base', new BufferAttribute(new Float32Array(H), 1));
  g.setIndex(new BufferAttribute(new Uint32Array(I), 1));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += H.reduce((most, y) => Math.max(most, y), 0);
  return g;
}

function flat(x0: number, z0: number, x1: number, z1: number, y: number, way: 'x' | 'z', cuts: number, sea = false): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= cuts; i += 1) {
    const t = i / cuts;
    if (way === 'x') { const x = x0 + (x1 - x0) * t; pos.push(x, y, z1, x, y, z0); } else { const z = z0 + (z1 - z0) * t; pos.push(x0, y, z, x1, y, z); }
    uv.push(t, sea ? 0 : -1, t, sea ? 0 : 1);
    if (i < cuts) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** Water with a shore of its own form. */
export function shored(w: Sheet): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(w.pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(w.uv), 2));
  if (w.index) g.setIndex([...w.index]);
  g.computeBoundingSphere();
  return g;
}

/** Sets a layout that knows nothing of hills on the land as it lies. What belongs to the railway goes on its line. */
function settle(plan: Layout, heights: Heights, onRails: boolean): void {
  const land = (x: number, z: number): number => (onRails ? heights.rail(x, z) : heights.at(x, z));
  for (const b of plan.bodies) b.lift(land);
  for (const [name, list] of plan.stands) for (const s of list) {
    const y = land(s.x, s.z);
    if (y === 0) continue;
    s.y = (s.y ?? 0) + y;
    if (name !== 'mark.track') continue;
    const a = ((s.turn ?? 0) * Math.PI) / 180;
    s.pitch = (land(s.x + Math.cos(a) * 6, s.z + Math.sin(a) * 6) - land(s.x - Math.cos(a) * 6, s.z - Math.sin(a) * 6)) / 12;
  }
  for (const q of [...plan.ponds, ...plan.puffs]) q.y += land(q.x, q.z);
  plan.spans.forEach((s, i) => { const up = ([x, y, z]: P3): P3 => [x, y + land(x, z), z]; plan.spans[i] = { ...s, from: up(s.from), to: up(s.to) }; });
}

function pool(p: { x: number; z: number; rx: number; rz: number; y: number }): BufferGeometry {
  const pos = [p.x, p.y, p.z];
  const uv = [0, 0];
  const index: number[] = [];
  const n = 48;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5) + 0.02 * Math.sin(a * 13);
    pos.push(p.x + Math.cos(a) * p.rx * r, p.y, p.z - Math.sin(a) * p.rz * r);
    uv.push(0, 1);
    index.push(0, i + 1, ((i + 1) % n) + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

function puffs(list: readonly Puff[]): InstancedBufferGeometry {
  const from: number[] = [];
  const way: number[] = [];
  const puff: number[] = [];
  const ink: number[] = [];
  const when: number[] = [];
  for (const p of list) {
    for (let i = 0; i < p.many; i += 1) {
      from.push(p.x, p.y, p.z, (i + 0.5) / p.many);
      way.push(...(p.way ?? [0, 0, 0, 0]));
      puff.push(p.life, p.size, p.rise, p.thick);
      ink.push(...p.ink);
      when.push(...(p.when ?? [-1, 9]));
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iFrom', new InstancedBufferAttribute(new Float32Array(from), 4));
  g.setAttribute('iWay', new InstancedBufferAttribute(new Float32Array(way), 4));
  g.setAttribute('iPuff', new InstancedBufferAttribute(new Float32Array(puff), 4));
  g.setAttribute('iWhen', new InstancedBufferAttribute(new Float32Array(when), 2));
  g.setAttribute('iInk', new InstancedBufferAttribute(new Float32Array(ink), 3));
  g.instanceCount = from.length / 4;
  return g;
}

/** Things further from the camera than this are left to the land's own quilt. */
const OUT_OF_SIGHT = 15000;

export class District {
  readonly scatter: Scatter;
  /** How high its things stand, for the camera. */
  readonly room = new Headroom();
  private readonly own: { mesh: Object3D; geometry: BufferGeometry }[] = [];
  /** What was sown at first, the meshes of what is sown now, and which land was taken out. */
  private sown: readonly Parcel[] = [];
  /** The fields of the country round it, their mesh, and where a flood has been. */
  private country: readonly Parcel[] = [];
  private outer: { mesh: Object3D; geometry: BufferGeometry } | null = null;
  private spoilt: readonly Town[] = [];
  private sheets: { mesh: Object3D; geometry: BufferGeometry }[] = [];
  private cut = '';
  private at = 0;
  /** Whether the camera is near enough for it to be drawn. */
  seen = true;
  /** Whether all of it stands. */
  whole = false;
  /** The land it stands on, where that is not flat, and its place among the stage's heights. */
  private hills: Hilly | undefined;
  private high = -1;
  /** Puts its lamps out for good. */
  private dark: (() => void) | null = null;
  constructor(private readonly stage: Stage, private readonly palette: Palette, private readonly area: Rect, private readonly onRails = false) {
    this.scatter = new Scatter(stage, palette);
  }
  private show(geometry: BufferGeometry, material: Material, shadow?: Material, order = 0): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.visible = this.seen;
    this.stage.ground.add(mesh);
    this.own.push({ mesh, geometry });
    if (shadow) for (const s of this.stage.shades) { const m = new Mesh(geometry, shadow); m.visible = this.seen; s.add(m); this.own.push({ mesh: m, geometry }); }
    return mesh;
  }
  private sow(parcels: readonly Parcel[]): void {
    const from = this.own.length;
    this.show(fields(parcels, true, this.hills), this.palette.crop, this.palette.cropShadow, 4);
    this.sheets = this.own.slice(from);
  }
  private sowFar(): void {
    const { spoilt } = this;
    const left = spoilt.length === 0 ? this.country : this.country.filter((p) => !spoilt.some((s) => Math.hypot(Math.max(p.x0 - s.x, 0, s.x - p.x1), Math.max(p.z0 - s.z, 0, s.z - p.z1)) < s.r));
    if (this.outer) { this.outer.mesh.removeFromParent(); this.outer.geometry.dispose(); this.own.splice(this.own.indexOf(this.outer), 1); this.outer = null; }
    if (left.length === 0) return;
    this.show(fields(left, false, this.hills), this.palette.crop, undefined, 4);
    this.outer = this.own[this.own.length - 1] ?? null;
  }
  /** Whole fields go where a flood has been over them, and come back when it is made good. */
  spoil(places: readonly Town[]): void {
    const touched = [...places, ...this.spoilt].some((s) => this.country.some((p) => Math.hypot(Math.max(p.x0 - s.x, 0, s.x - p.x1), Math.max(p.z0 - s.z, 0, s.z - p.z1)) < s.r));
    this.spoilt = places;
    if (touched) this.sowFar();
  }
  /** Clears the ground for what is built on it: things that stand on those cells go, and nothing is sown there. */
  cover(cells: ReadonlySet<number>, holes: readonly Rect[]): void {
    this.scatter.cover(cells);
    // The fields are kept as they were measured out, so a hole is taken back to that, with whatever is bent into it.
    const back = unbent(this.hills);
    const left = without(this.sown, back ? holes.map((h) => { const c = [0, 0.25, 0.5, 0.75, 1].flatMap((t) => [back(h.x0 + (h.x1 - h.x0) * t, h.z0), back(h.x0 + (h.x1 - h.x0) * t, h.z1), back(h.x0, h.z0 + (h.z1 - h.z0) * t), back(h.x1, h.z0 + (h.z1 - h.z0) * t)]); const [xs, zs] = [c.map((q) => q[0]), c.map((q) => q[1])]; return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) }; }) : holes);
    const is = left.length === this.sown.length ? '' : JSON.stringify(holes);
    if (is === this.cut) return;
    this.cut = is;
    for (const o of this.sheets) { o.mesh.removeFromParent(); o.geometry.dispose(); this.own.splice(this.own.indexOf(o), 1); }
    this.sow(left);
  }
  /** Puts it up, a part at each step. */
  *raise(plan: Layout): Generator<void> {
    const { palette: p } = this;
    const solid = p.pair('solid');
    this.hills = plan.hills;
    if (plan.hills) { const { relief, ox, oz, over, way, rail } = plan.hills; this.high = this.stage.heights.add(relief, ox, oz, { x0: over.x0 + ox, z0: over.z0 + oz, x1: over.x1 + ox, z1: over.z1 + oz }, way, rail); }
    else if (this.stage.heights.any) settle(plan, this.stage.heights, this.onRails);
    this.sown = plan.parcels.near;
    if (this.sown.length > 0) this.sow(this.sown);
    this.country = plan.parcels.far;
    this.sowFar();
    yield;
    for (const b of plan.bodies) {
      if (b.triangles === 0) continue;
      const body = b.build();
      this.show(body, solid.picture, solid.shadow, 3);
      if (body.index) this.room.body((body.attributes.position as BufferAttribute).array, body.index.array, this.high < 0 ? undefined : (x, z) => this.stage.heights.at(x, z));
    }
    for (const w of plan.water) this.show(flat(w.x0, w.z0, w.x1, w.z1, w.y, w.way, w.sea ? 24 : 60, w.sea), w.sea ? p.sea : p.canal, undefined, 6);
    for (const w of plan.sheets ?? []) this.show(shored(w), { sea: p.deep, reef: p.reef, river: p.river, canal: p.canal }[w.kind], undefined, 6);
    for (const q of plan.ponds) this.show(pool(q), p.still);
    yield;
    const glow = this.stage.lamps.burn ? new Glow(plan.map.area) : null;
    for (const [key, list] of plan.stands) {
      const always = list.filter((s) => !s.when);
      this.scatter.add(key, modelOf(key), always);
      this.stand(key, always);
      // Who works in the fields comes and goes with the season, and is kept apart: only they have to be asked.
      this.scatter.add(key, modelOf(key), list.filter((s) => s.when));
      if (glow) {
        glow.stand(key, always);
        // In one house of eight nobody is at home, or they sleep.
        if (burns(key)) this.scatter.add(`lit.${key}`, modelOf(`lit.${key}`), always.flatMap((s) => (((s.own ?? 0.5) * 7.3) % 1 < 0.12 ? [] : [{ ...s, colour: '#ffffff', own: 0.5 }])));
      }
      yield;
    }
    if (glow) this.dark = this.stage.lamps.add(glow);
    if (plan.spans.length > 0) this.show(wires(plan.spans), p.wire, undefined, 20);
    if (plan.puffs.length > 0) this.show(puffs(plan.puffs), p.puff, undefined, 21).frustumCulled = false;
    this.turn(this.at);
    this.scatter.stir();
    this.whole = true;
  }
  /** The time of year has moved on, from 0 to 4: those whose work it is now are there. */
  turn(at: number): void {
    this.at = at;
    this.scatter.turn(at);
  }
  /** Notes how high things of a sort stand. What moves is not noted: it is gone before the camera is there. */
  private stand(key: ModelKey, list: readonly Stand[]): void {
    const { finish, lods } = modelOf(key);
    const form = (lods[0] as (typeof lods)[number]).geometry;
    if (!form.boundingBox) form.computeBoundingBox();
    const b = form.boundingBox;
    if (!b || b.max.y < LOW / 2) return;
    // Leaves thin out towards the edge of a crown.
    const full = finish === 'leaves' ? 0.75 : 1;
    for (const s of list) {
      if ((s.walk?.[0] ?? 0) > 0) continue;
      const [sx, sy, sz] = typeof s.size === 'number' || s.size === undefined ? [s.size ?? 1, s.size ?? 1, s.size ?? 1] : s.size;
      const a = ((s.turn ?? 0) * Math.PI) / 180;
      const [mx, mz] = [((b.min.x + b.max.x) / 2) * sx, ((b.min.z + b.max.z) / 2) * sz];
      this.room.box(s.x + mx * Math.cos(a) - mz * Math.sin(a), s.z + mx * Math.sin(a) + mz * Math.cos(a), ((b.max.x - b.min.x) / 2) * sx * full, ((b.max.z - b.min.z) / 2) * sz * full, a, (this.high < 0 ? (s.y ?? 0) : Math.max(0, (s.y ?? 0) - this.stage.heights.at(s.x, s.z))) + b.max.y * sy);
    }
  }
  /** How high the eye has to be at a point to be clear of what stands here. */
  need(x: number, z: number): number {
    const a = this.area;
    return x < a.x0 - 500 || x > a.x1 + 500 || z < a.z0 - 500 || z > a.z1 + 500 ? 0 : this.room.need(x, z) + (this.high < 0 ? 0 : this.stage.heights.at(x, z) + LOW);
  }
  see(): void {
    const { x, y, z } = this.stage.camera.position;
    const a = this.area;
    const away = Math.hypot(Math.max(a.x0 - x, 0, x - a.x1), y, Math.max(a.z0 - z, 0, z - a.z1));
    const seen = away < OUT_OF_SIGHT;
    if (seen !== this.seen) {
      this.seen = seen;
      for (const o of this.own) o.mesh.visible = seen;
      if (!seen) this.scatter.hide();
      else this.scatter.stir();
    }
    if (seen) this.scatter.fill(this.stage.camera, GRADES[this.stage.quality].reach);
  }
  dispose(): void {
    this.dark?.();
    if (this.high >= 0) this.stage.heights.take(this.high);
    this.scatter.dispose();
    for (const o of this.own) { o.mesh.removeFromParent(); o.geometry.dispose(); }
  }
}
