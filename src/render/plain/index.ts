// The Malwa at Sangrur, put on the stage: land, fields, water, the long bodies,
// everything that stands and walks, wires and dust.
import {
  BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Material, type Object3D, Vector4,
} from 'three';
import type { GroundDef } from '../../shared/works';
import { groundRect, middle, type Flat } from '../place';
import { wires } from '../models/landmarks';
import { paintSigns } from '../models/signs';
import { modelOf } from '../registry';
import { Scatter } from '../scatter';
import { finish, puffMaterial, shadowOf, waterMaterial, wireMaterial } from '../material';
import { pack } from '../solid';
import { GRADES } from '../pace';
import type { Stage } from '../stage';
import { SURFACE, type Surface } from '../surfaces';
import { NearCrop } from './crop';
import { layPlain, type Puff } from './layout';
import { ParcelMap, type Crop, type Parcel } from './parcels';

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

function flat(x0: number, z0: number, x1: number, z1: number, y: number, way: 'x' | 'z', cuts: number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= cuts; i += 1) {
    const t = i / cuts;
    if (way === 'x') { const x = x0 + (x1 - x0) * t; pos.push(x, y, z1, x, y, z0); } else { const z = z0 + (z1 - z0) * t; pos.push(x0, y, z, x1, y, z); }
    uv.push(t, -1, t, 1);
    if (i < cuts) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** The land: small faces near the middle and ever larger ones outward, since a face of a hundred kilometres is not drawn true. */
function land(centre: Flat): BufferGeometry {
  const lines = [0];
  for (let step = 220; (lines[lines.length - 1] as number) < 60000; step *= step > 440 || lines.length > 14 ? 1.45 : 1) lines.push((lines[lines.length - 1] as number) + step);
  const cuts = [...lines.slice(1).reverse().map((l) => -l), ...lines];
  const n = cuts.length;
  const pos = new Float32Array(n * n * 3);
  const index: number[] = [];
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      pos.set([centre.x + (cuts[i] as number), -0.03, centre.z + (cuts[j] as number)], (j * n + i) * 3);
      if (i > 0 && j > 0) { const a = j * n + i; index.push(a - 1, a, a - n, a - 1, a - n, a - n - 1); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(n * n * 2), 2));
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

/** A district on the stage. */
export interface District {
  /** Call when the camera has moved. */
  see(heading: number): void;
  dispose(): void;
}

export function createPlain(stage: Stage, ground: GroundDef): District {
  const plan = layPlain(ground);
  const { light } = stage;
  const scatter = new Scatter(stage, light);
  const own: { mesh: Object3D; geometry: BufferGeometry }[] = [];
  const materials: Material[] = [];
  const keep = <T extends Material>(m: T): T => { materials.push(m); return m; };
  const show = (geometry: BufferGeometry, material: Material, shadow?: Material, order = 0): void => {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    stage.scene.add(mesh);
    own.push({ mesh, geometry });
    if (!shadow) return;
    for (const s of stage.shades) { const m = new Mesh(geometry, shadow); s.add(m); own.push({ mesh: m, geometry }); }
  };

  const signs = paintSigns();
  const solid = scatter.material('solid');
  scatter.material('sign').picture.uniforms.uSigns = { value: signs };

  // The land under everything.
  const map = plan.map.finish();
  const { area } = plan.map;
  const base = land(middle(groundRect(ground)));
  const count = base.attributes.position?.count ?? 0;
  base.setAttribute('normal', new BufferAttribute(new Int8Array(count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true));
  base.setAttribute('tone', new BufferAttribute(new Uint8Array(count * 4).fill(128), 4, true));
  base.setAttribute('bend', new BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 === 3 ? 255 : 0)), 4, true));
  show(base, keep(finish(light, 'land', { uGroundMap: { value: map }, uGroundRect: { value: new Vector4(area.x0, area.z0, area.x1 - area.x0, area.z1 - area.z0) } })), undefined, 5);

  const cropMaterial = keep(finish(light, 'standing'));
  const cropShadow = keep(shadowOf(light, 'crop'));
  show(fields(plan.parcels.near, true), cropMaterial, cropShadow, 4);
  show(fields(plan.parcels.far, false), cropMaterial, undefined, 4);
  for (const b of plan.bodies) if (b.triangles > 0) show(b.build(), solid.picture, solid.shadow, 3);

  const canal = keep(waterMaterial(light, { flow: 0.9, colour: [0.105, 0.125, 0.075] }));
  const still = keep(waterMaterial(light, { flow: 0.05, colour: [0.07, 0.095, 0.04] }));
  for (const w of plan.water) show(flat(w.x0, w.z0, w.x1, w.z1, w.y, w.way, 60), canal);
  for (const p of plan.ponds) show(pool(p), still);

  for (const [key, list] of plan.stands) scatter.add(key, modelOf(key), list);
  show(wires(plan.spans), keep(wireMaterial(light, stage.pixel)), undefined, 20);
  const dust = puffs(plan.puffs);
  show(dust, keep(puffMaterial(light)), undefined, 21);
  (own[own.length - 1] as { mesh: Object3D }).mesh.frustumCulled = false;

  const crop = new NearCrop(stage, new ParcelMap(plan.parcels.near, { x0: area.x0, z0: area.z0, x1: area.x1, z1: area.z1 }), scatter.material('stalks').picture);
  return {
    see(heading) {
      scatter.fill(stage.camera, GRADES[stage.quality].reach);
      crop.fill(heading);
    },
    dispose() {
      crop.dispose();
      scatter.dispose();
      for (const o of own) { o.mesh.removeFromParent(); o.geometry.dispose(); }
      for (const m of materials) m.dispose();
      map.dispose();
      signs.dispose();
    },
  };
}
