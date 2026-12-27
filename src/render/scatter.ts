// Everything there are many of: trees, houses, sacks, people. Each sort is kept
// once as plain numbers, and when the camera has moved, those in sight are
// copied into the buffers the GPU draws from, near ones in full and far ones
// simplified. Nothing is made anew while the camera flies.
import {
  BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Camera, type Scene, type ShaderMaterial, Matrix4, Vector4,
} from 'three';
import type { Light } from './light';
import { finish, shadowOf, type Finish } from './material';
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
  /** Too small for its shadow to be seen from afar. */
  small?: boolean;
}

/** One thing standing somewhere. */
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
  /** The way it goes: metres forward from where it stands, metres a second, where in it, and stride. With 0 metres: strokes a second. */
  walk?: readonly [number, number, number, number];
  /** The cell of ground it dresses. It makes way when something is built there. */
  cell?: number;
}

const BLOCK = 250;

class Flock {
  private readonly n: number;
  private readonly mat: Float32Array;
  private readonly tint: Uint8Array;
  private readonly walk: Float32Array;
  private readonly ball: Float32Array;
  private readonly cell: Int32Array;
  private readonly hidden: Uint8Array;
  private readonly blocks: { x: number; z: number; r: number; from: number; to: number }[] = [];
  private readonly meshes: InstancedMesh[];
  private readonly shade: [InstancedMesh | null, InstancedMesh | null] = [null, null];
  private readonly counts: number[];

  constructor(private readonly name: string, private readonly model: Model, stands: readonly Stand[], materials: { picture: ShaderMaterial; shadow: ShaderMaterial }, stage: Stage) {
    const block = (s: Stand): number => Math.floor(s.x / BLOCK) * 100003 + Math.floor(s.z / BLOCK);
    const sorted = [...stands].sort((a, b) => block(a) - block(b));
    const n = sorted.length;
    this.n = n;
    this.mat = new Float32Array(n * 16);
    this.tint = new Uint8Array(n * 4);
    this.walk = new Float32Array(n * 4);
    this.ball = new Float32Array(n * 4);
    this.cell = new Int32Array(n);
    this.hidden = new Uint8Array(n);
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
      m.set(c * sx, 0, d * sz, s.x, 0, sy, 0, s.y ?? 0, -d * sx, 0, c * sz, s.z, 0, 0, 0, 1);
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
        this.blocks.push({ x: (Math.floor(s.x / BLOCK) + 0.5) * BLOCK, z: (Math.floor(s.z / BLOCK) + 0.5) * BLOCK, r: BLOCK * 0.71, from: i, to: i + 1 });
        last = key;
      }
      const open = this.blocks[this.blocks.length - 1] as { r: number; to: number };
      open.to = i + 1;
      open.r = Math.max(open.r, BLOCK * 0.71 + reach * big + way / 2);
    }
    const make = (geometry: BufferGeometry, material: ShaderMaterial, scene: Scene): InstancedMesh => {
      const own = new BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
      own.setIndex(geometry.index);
      const tint = new InstancedBufferAttribute(new Uint8Array(n * 4), 4, true);
      const walk = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
      tint.setUsage(DynamicDrawUsage);
      walk.setUsage(DynamicDrawUsage);
      own.setAttribute('iTint', tint);
      own.setAttribute('iWalk', walk);
      const mesh = new InstancedMesh(own, material, n);
      mesh.name = this.name;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    };
    this.meshes = model.lods.map((l) => make(l.geometry, materials.picture, stage.scene));
    this.counts = model.lods.map(() => 0);
    if (model.shade !== null) {
      const g = (model.lods[model.shade ?? model.lods.length - 1] as Model['lods'][number]).geometry;
      this.shade[0] = make(g, materials.shadow, stage.shades[0]);
      if (!model.small) this.shade[1] = make((model.lods[model.lods.length - 1] as Model['lods'][number]).geometry, materials.shadow, stage.shades[1]);
    }
  }

  /** Hides what dresses cells that something else now covers. */
  cover(cells: ReadonlySet<number>): void {
    for (let i = 0; i < this.n; i += 1) this.hidden[i] = cells.has(this.cell[i] as number) ? 1 : 0;
  }

  private copy(mesh: InstancedMesh, i: number, to: number): void {
    const m = mesh.instanceMatrix.array as Float32Array;
    for (let k = 0; k < 16; k += 1) m[to * 16 + k] = this.mat[i * 16 + k] as number;
    const t = (mesh.geometry.attributes.iTint as InstancedBufferAttribute).array as Uint8Array;
    const w = (mesh.geometry.attributes.iWalk as InstancedBufferAttribute).array as Float32Array;
    for (let k = 0; k < 4; k += 1) {
      t[to * 4 + k] = this.tint[i * 4 + k] as number;
      w[to * 4 + k] = this.walk[i * 4 + k] as number;
    }
  }
  private static send(mesh: InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.visible = count > 0;
    if (count === 0) return;
    for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.geometry.attributes.iTint, 4], [mesh.geometry.attributes.iWalk, 4]] as [InstancedBufferAttribute, number][]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * size);
      a.needsUpdate = true;
    }
  }

  /** Picks what is in sight. */
  fill(planes: readonly Vector4[], eye: { x: number; y: number; z: number }, stage: Stage): void {
    const { ball, model } = this;
    const lods = model.lods;
    const furthest = (lods[lods.length - 1] as Model['lods'][number]).until;
    this.counts.fill(0);
    for (const b of this.blocks) {
      const flat = Math.hypot(b.x - eye.x, eye.y, b.z - eye.z) - b.r;
      if (flat > furthest || !inside(planes, b.x, 10, b.z, b.r)) continue;
      for (let i = b.from; i < b.to; i += 1) {
        const x = ball[i * 4] as number;
        const y = ball[i * 4 + 1] as number;
        const z = ball[i * 4 + 2] as number;
        const r = ball[i * 4 + 3] as number;
        if (this.hidden[i] === 1 || !inside(planes, x, y, z, r)) continue;
        const far = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
        for (let l = 0; l < lods.length; l += 1) {
          if (far > (lods[l] as Model['lods'][number]).until) continue;
          this.copy(this.meshes[l] as InstancedMesh, i, this.counts[l] as number);
          this.counts[l] = (this.counts[l] as number) + 1;
          break;
        }
      }
    }
    for (let l = 0; l < lods.length; l += 1) Flock.send(this.meshes[l] as InstancedMesh, this.counts[l] as number);
    for (const k of [0, 1] as const) {
      const mesh = this.shade[k];
      if (!mesh) continue;
      const map = stage.shadows[k];
      const inner = k === 1 ? stage.shadows[0] : null;
      let count = 0;
      for (const b of this.blocks) {
        if (Math.hypot(b.x - map.at.x, b.z - map.at.z) > map.radius + b.r + 60) continue;
        if (Math.hypot(b.x - eye.x, eye.y, b.z - eye.z) - b.r > furthest) continue;
        for (let i = b.from; i < b.to; i += 1) {
          if (this.hidden[i] === 1) continue;
          const x = ball[i * 4] as number;
          const z = ball[i * 4 + 2] as number;
          // A shadow reaches three heights from its foot; what stands further out of sight than that throws none into the picture.
          if (!inside(planes, x, ball[i * 4 + 1] as number, z, (ball[i * 4 + 3] as number) * 4 + 8)) continue;
          if (Math.hypot(x - map.at.x, z - map.at.z) > map.radius + 60) continue;
          // The fine map covers the middle; the wide one leaves it out.
          if (inner && Math.hypot(x - inner.at.x, z - inner.at.z) < inner.radius * 0.72 - 30) continue;
          this.copy(mesh, i, count);
          count += 1;
        }
      }
      Flock.send(mesh, count);
    }
  }
  dispose(): void {
    for (const m of [...this.meshes, ...this.shade]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      m.dispose();
    }
  }
}

/** Whether a ball is on the inner side of every plane. */
function inside(planes: readonly Vector4[], x: number, y: number, z: number, r: number): boolean {
  for (const p of planes) if (p.x * x + p.y * y + p.z * z + p.w < -r) return false;
  return true;
}

/** All flocks of a ground. */
export class Scatter {
  private readonly flocks: Flock[] = [];
  private readonly materials = new Map<Finish, { picture: ShaderMaterial; shadow: ShaderMaterial }>();
  private readonly planes = Array.from({ length: 5 }, () => new Vector4());
  private readonly m = new Matrix4();
  constructor(private readonly stage: Stage, private readonly light: Light) {}

  /** The pair of materials for a finish, made once. */
  material(kind: Finish): { picture: ShaderMaterial; shadow: ShaderMaterial } {
    let m = this.materials.get(kind);
    if (!m) {
      m = { picture: finish(this.light, kind), shadow: shadowOf(this.light, kind) };
      this.materials.set(kind, m);
    }
    return m;
  }
  add(name: string, model: Model, stands: readonly Stand[]): void {
    if (stands.length > 0) this.flocks.push(new Flock(name, model, stands, this.material(model.finish), this.stage));
  }
  cover(cells: ReadonlySet<number>): void { for (const f of this.flocks) f.cover(cells); }

  /** Call when the camera has moved or cells were covered. */
  fill(camera: Camera): void {
    const e = this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    const row = (k: number): [number, number, number, number] => [e[k] as number, e[k + 4] as number, e[k + 8] as number, e[k + 12] as number];
    const w = row(3);
    // Left, right, foot, head and near.
    const rows = [row(0), row(0), row(1), row(1), row(2)];
    for (let i = 0; i < 5; i += 1) {
      const s = i % 2 === 0 ? 1 : -1;
      const r = rows[i] as [number, number, number, number];
      const p = (this.planes[i] as Vector4).set(w[0] + s * r[0], w[1] + s * r[1], w[2] + s * r[2], w[3] + s * r[3]);
      p.divideScalar(Math.hypot(p.x, p.y, p.z));
    }
    for (const f of this.flocks) f.fill(this.planes, camera.position, this.stage);
  }
  dispose(): void {
    for (const f of this.flocks) f.dispose();
    for (const m of this.materials.values()) { m.picture.dispose(); m.shadow.dispose(); }
  }
}
