// A district on the stage: from its plain lists to meshes. It is put up in
// small steps, so that the first picture does not wait for the whole country,
// and it is taken out of the picture when the camera is far from it.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Material, type Object3D } from 'three';
import type { Layout, Puff } from './lay';
import { wires } from './models/landmarks';
import type { Palette } from './palette';
import type { Rect } from './place';
import { GRADES } from './pace';
import type { Crop, Parcel } from './plain/parcels';
import { modelOf } from './registry';
import { Scatter } from './scatter';
import { pack } from './solid';
import type { Stage } from './stage';
import { SURFACE, type Surface } from './surfaces';

const LOOK: Readonly<Record<Crop, Surface>> = { wheat: 'wheat', cut: 'stubble', stubble: 'stubble', fodder: 'fodder', cane: 'fodder', ploughed: 'furrow' };

/** One mesh for many parcels: a top, and sides where they can be seen. */
function fields(parcels: readonly Parcel[], sides: boolean): BufferGeometry {
  const faces = sides ? 5 : 1;
  const n = parcels.length * faces;
  const pos = new Float32Array(n * 12);
  const nor = new Int8Array(n * 16);
  const uv = new Float32Array(n * 8);
  const tone = new Uint8Array(n * 16);
  const bend = new Uint8Array(n * 16);
  const index = new Uint32Array(n * 6);
  let v = 0;
  let q = 0;
  const face = (p: Parcel, c: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], uvs: readonly (readonly [number, number])[], open: readonly [number, number]): void => {
    const [r, g, b] = pack(p.colour);
    const { layer, size } = SURFACE[LOOK[p.crop]];
    for (let k = 0; k < 4; k += 1) {
      pos.set(c[k] as readonly [number, number, number], (v + k) * 3);
      nor.set([normal[0] * 127, normal[1] * 127, normal[2] * 127, 0], (v + k) * 4);
      const t = uvs[k] as readonly [number, number];
      uv.set([t[0] / size, t[1] / size], (v + k) * 2);
      tone.set([r, g, b, layer], (v + k) * 4);
      // For crops these say which way the drills run; see CROP in material.ts.
      bend.set([p.drilled === 'x' ? 255 : 128, 0, p.drilled === 'x' ? 128 : 255, (k < 2 ? open[0] : open[1]) * 255], (v + k) * 4);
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
  g.setIndex(new BufferAttribute(index, 1));
  g.computeBoundingSphere();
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
  for (const p of list) {
    for (let i = 0; i < p.many; i += 1) {
      from.push(p.x, p.y, p.z, (i + 0.5) / p.many);
      way.push(...(p.way ?? [0, 0, 0, 0]));
      puff.push(p.life, p.size, p.rise, p.thick);
      ink.push(...p.ink);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iFrom', new InstancedBufferAttribute(new Float32Array(from), 4));
  g.setAttribute('iWay', new InstancedBufferAttribute(new Float32Array(way), 4));
  g.setAttribute('iPuff', new InstancedBufferAttribute(new Float32Array(puff), 4));
  g.setAttribute('iInk', new InstancedBufferAttribute(new Float32Array(ink), 3));
  g.instanceCount = from.length / 4;
  return g;
}

/** Things further from the camera than this are left to the land's own quilt. */
const OUT_OF_SIGHT = 15000;

export class District {
  readonly scatter: Scatter;
  private readonly own: { mesh: Object3D; geometry: BufferGeometry }[] = [];
  /** Whether the camera is near enough for it to be drawn. */
  seen = true;
  /** Whether all of it stands. */
  whole = false;
  constructor(private readonly stage: Stage, private readonly palette: Palette, private readonly area: Rect) {
    this.scatter = new Scatter(stage, palette);
  }
  private show(geometry: BufferGeometry, material: Material, shadow?: Material, order = 0): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.visible = this.seen;
    this.stage.scene.add(mesh);
    this.own.push({ mesh, geometry });
    if (shadow) for (const s of this.stage.shades) { const m = new Mesh(geometry, shadow); m.visible = this.seen; s.add(m); this.own.push({ mesh: m, geometry }); }
    return mesh;
  }
  /** Puts it up, a part at each step. */
  *raise(plan: Layout): Generator<void> {
    const { palette: p } = this;
    const solid = p.pair('solid');
    if (plan.parcels.near.length > 0) this.show(fields(plan.parcels.near, true), p.crop, p.cropShadow, 4);
    if (plan.parcels.far.length > 0) this.show(fields(plan.parcels.far, false), p.crop, undefined, 4);
    yield;
    for (const b of plan.bodies) if (b.triangles > 0) this.show(b.build(), solid.picture, solid.shadow, 3);
    for (const w of plan.water) this.show(flat(w.x0, w.z0, w.x1, w.z1, w.y, w.way, w.sea ? 24 : 60, w.sea), w.sea ? p.sea : p.canal, undefined, 6);
    for (const q of plan.ponds) this.show(pool(q), p.still);
    yield;
    for (const [key, list] of plan.stands) {
      this.scatter.add(key, modelOf(key), list);
      yield;
    }
    if (plan.spans.length > 0) this.show(wires(plan.spans), p.wire, undefined, 20);
    if (plan.puffs.length > 0) this.show(puffs(plan.puffs), p.puff, undefined, 21).frustumCulled = false;
    this.scatter.stir();
    this.whole = true;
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
    this.scatter.dispose();
    for (const o of this.own) { o.mesh.removeFromParent(); o.geometry.dispose(); }
  }
}
