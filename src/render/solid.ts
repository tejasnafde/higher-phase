// A mason for geometry. Everything on the map is built with it: walls, sacks,
// trees and people come out as one kind of mesh with the same attributes, so
// that one material draws them all. One unit is a metre, y is up, and the front
// of a thing faces south (+z).
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { SURFACE, type Surface } from './surfaces';

export type P3 = readonly [number, number, number];

/** How the next faces are painted. */
export interface Paint {
  /** Colour as it is written in CSS. */
  colour: string;
  /** What it is made of. */
  surface: Surface;
  /** How far the colour of the single instance takes over, 0 to 1. */
  tint?: number;
  /** How far the wind moves it at its top, 0 to 1. */
  sway?: number;
  /** Which limb of a figure or wheel of a machine it belongs to; the material moves it. 0 stands still. */
  limb?: number;
  /** How open it is to the sky, 0 to 1. */
  open?: number;
}

const linear = new Map<string, readonly [number, number, number]>();
/** A CSS colour as three bytes, linear and packed by its root so that dark paint keeps its steps. */
export function pack(colour: string): readonly [number, number, number] {
  let out = linear.get(colour);
  if (!out) {
    const c = new Color(colour);
    out = [Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255];
    linear.set(colour, out);
  }
  return out;
}

/** Geometry under construction. */
export class Solid {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly tone: number[] = [];
  private readonly bend: number[] = [];
  private readonly index: number[] = [];
  private readonly stack: Matrix4[] = [];
  private m = new Matrix4();
  private now: Paint = { colour: '#888888', surface: 'plain' };
  /** Height over which walls darken towards the ground; 0 for things that hang free. */
  private footing = 0;
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly o = new Vector3();

  /** Paints what follows. */
  paint(colour: string, surface: Surface, more: Omit<Paint, 'colour' | 'surface'> = {}): this {
    this.now = { colour, surface, ...more };
    return this;
  }
  /** Walls that follow darken towards the ground over this height. */
  grounded(height: number): this { this.footing = height; return this; }
  /** Works in a frame of its own: moved, turned by degrees about y, then leaned about x and z. */
  within(x: number, y: number, z: number, turn: number, work: (s: this) => void, lean = 0, roll = 0): this {
    this.stack.push(this.m.clone());
    const r = Math.PI / 180;
    this.m.multiply(new Matrix4().makeTranslation(x, y, z)).multiply(new Matrix4().makeRotationY(-turn * r));
    if (lean !== 0) this.m.multiply(new Matrix4().makeRotationX(lean * r));
    if (roll !== 0) this.m.multiply(new Matrix4().makeRotationZ(roll * r));
    work(this);
    this.m = this.stack.pop() as Matrix4;
    return this;
  }
  get triangles(): number { return this.index.length / 3; }

  private vertex(p: P3, n: Vector3, u: number, v: number, open: number): number {
    const at = this.pos.length / 3;
    this.o.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    this.pos.push(this.o.x, this.o.y, this.o.z);
    this.nor.push(n.x * 127, n.y * 127, n.z * 127, 0);
    const { colour, surface, tint = 0, sway = 0, limb = 0, open: base = 1 } = this.now;
    const { layer, size } = SURFACE[surface];
    this.uvs.push(u / size, v / size);
    const [r, g, b] = pack(colour);
    this.tone.push(r, g, b, layer);
    const foot = this.footing > 0 && Math.abs(n.y) < 0.9 ? 0.5 + 0.5 * Math.min(1, Math.max(0, this.o.y) / this.footing) : 1;
    this.bend.push(sway * 255, limb, tint * 255, open * base * foot * 255);
    return at;
  }

  /** A flat face by its corners, against the clock seen from outside. u runs from the first to the second. */
  quad(p0: P3, p1: P3, p2: P3, p3: P3, u0 = 0, v0 = 0, open: readonly [number, number, number, number] = [1, 1, 1, 1]): this {
    const n = this.normalOf(p0, p1, p3);
    const w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const h = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
    const a = this.vertex(p0, n, u0, v0, open[0]);
    this.vertex(p1, n, u0 + w, v0, open[1]);
    this.vertex(p2, n, u0 + w, v0 + h, open[2]);
    this.vertex(p3, n, u0, v0 + h, open[3]);
    this.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    return this;
  }
  /** A three-cornered face. */
  tri(p0: P3, p1: P3, p2: P3): this {
    const n = this.normalOf(p0, p1, p2);
    const w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const h = Math.hypot(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    const a = this.vertex(p0, n, 0, 0, 1);
    this.vertex(p1, n, w, 0, 1);
    this.vertex(p2, n, w / 2, h, 1);
    this.index.push(a, a + 1, a + 2);
    return this;
  }
  private normalOf(p0: P3, p1: P3, p2: P3): Vector3 {
    this.a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    this.b.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    return this.c.crossVectors(this.a, this.b).transformDirection(this.m);
  }

  /** A block between two corners. Sides to leave out: n, s, e, w, u, d. The underside is left out unless asked for. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = 'd'): this {
    if (!skip.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], x0, y0);
    if (!skip.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], -x1, y0);
    if (!skip.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], -z1, y0);
    if (!skip.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], z0, y0);
    if (!skip.includes('u')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x0, -z1);
    if (!skip.includes('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x0, z0);
    return this;
  }
  /** A block by its middle on the ground, its width, height and depth. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, skip = 'd'): this {
    return this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, skip);
  }

  /** A sheet bent over a grid: at(u, v) gives the point for 0 to 1 both ways. Seen from outside, u runs right and v up. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => P3, uLength: number, vLength: number, open?: (u: number, v: number) => number): this {
    const start = this.pos.length / 3;
    const e = 1e-3;
    const du = new Vector3();
    const dv = new Vector3();
    for (let j = 0; j <= nv; j += 1) {
      for (let i = 0; i <= nu; i += 1) {
        const u = i / nu;
        const v = j / nv;
        const p = at(u, v);
        const u0 = at(Math.max(0, u - e), v);
        const u1 = at(Math.min(1, u + e), v);
        const v0 = at(u, Math.max(0, v - e));
        const v1 = at(u, Math.min(1, v + e));
        du.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]);
        dv.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
        const n = this.c.crossVectors(du, dv);
        if (n.lengthSq() < 1e-20) n.set(0, 1, 0);
        n.transformDirection(this.m);
        this.vertex(p, n, u * uLength, v * vLength, open ? open(u, v) : 1);
      }
    }
    for (let j = 0; j < nv; j += 1) {
      for (let i = 0; i < nu; i += 1) {
        const a = start + j * (nu + 1) + i;
        const b = a + nu + 1;
        this.index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    return this;
  }
  /** Turned on a wheel: radius and height from the foot up. */
  lathe(x: number, y: number, z: number, profile: readonly (readonly [number, number])[], sides = 12): this {
    let along = 0;
    for (let k = 1; k < profile.length; k += 1) {
      const [r0, y0] = profile[k - 1] as readonly [number, number];
      const [r1, y1] = profile[k] as readonly [number, number];
      const step = Math.hypot(r1 - r0, y1 - y0);
      const start = this.pos.length / 3;
      for (let i = 0; i <= sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const n = new Vector3((ca * (y1 - y0)) / step, (r0 - r1) / step, (-sa * (y1 - y0)) / step).transformDirection(this.m);
        const u = (i / sides) * Math.PI * 2 * Math.max(r0, r1);
        this.vertex([x + ca * r0, y + y0, z - sa * r0], n, u, along, 1);
        this.vertex([x + ca * r1, y + y1, z - sa * r1], n, u, along + step, 1);
      }
      for (let i = 0; i < sides; i += 1) {
        const a = start + i * 2;
        if (r0 > 0) this.index.push(a, a + 2, a + 1);
        if (r1 > 0) this.index.push(a + 1, a + 2, a + 3);
      }
      along += step;
    }
    return this;
  }
  /** An upright post, open below, closed above. */
  post(x: number, y: number, z: number, r: number, h: number, sides = 8, top = r): this {
    return this.lathe(x, y, z, [[r, 0], [top, h], [0, h]], sides);
  }
  /** A round bar between two points. */
  bar(p: P3, q: P3, r: number, sides = 6, r1 = r): this {
    const dir = new Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const length = dir.length();
    dir.divideScalar(length);
    const side = Math.abs(dir.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const u = new Vector3().crossVectors(side, dir).normalize();
    const w = new Vector3().crossVectors(dir, u);
    const start = this.pos.length / 3;
    for (let i = 0; i <= sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      const nn = n.clone().transformDirection(this.m);
      this.vertex([p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r], nn, a * r, 0, 1);
      this.vertex([q[0] + n.x * r1, q[1] + n.y * r1, q[2] + n.z * r1], nn, a * r, length, 1);
    }
    for (let i = 0; i < sides; i += 1) {
      const a = start + i * 2;
      this.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    return this;
  }
  /** A square beam between two points, w across and h high. */
  beam(p: P3, q: P3, w: number, h: number): this {
    const dir = new Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const length = dir.length();
    dir.divideScalar(length);
    const across = Math.abs(dir.y) > 0.98 ? new Vector3(1, 0, 0) : new Vector3(-dir.z, 0, dir.x).normalize();
    const up = new Vector3().crossVectors(across, dir).normalize();
    const c = (end: P3, a: number, u: number): P3 => [end[0] + across.x * a + up.x * u, end[1] + across.y * a + up.y * u, end[2] + across.z * a + up.z * u];
    const [aw, uh] = [w / 2, h / 2];
    this.quad(c(p, aw, -uh), c(q, aw, -uh), c(q, aw, uh), c(p, aw, uh));
    this.quad(c(q, -aw, -uh), c(p, -aw, -uh), c(p, -aw, uh), c(q, -aw, uh));
    this.quad(c(p, aw, uh), c(q, aw, uh), c(q, -aw, uh), c(p, -aw, uh));
    this.quad(c(p, -aw, -uh), c(q, -aw, -uh), c(q, aw, -uh), c(p, aw, -uh));
    this.quad(c(p, -aw, -uh), c(p, aw, -uh), c(p, aw, uh), c(p, -aw, uh));
    this.quad(c(q, aw, -uh), c(q, -aw, -uh), c(q, -aw, uh), c(q, aw, uh));
    return this;
  }
  /** A card for leaves or stalks: the whole tile on it, with a normal of its own so that a crown is lit as one round thing. */
  card(centre: P3, right: P3, up: P3, normal: P3, open = 1, both = false): this {
    const { size } = SURFACE[this.now.surface];
    const n = new Vector3(normal[0], normal[1], normal[2]).transformDirection(this.m);
    const at = (a: number, b: number): P3 => [centre[0] + right[0] * a + up[0] * b, centre[1] + right[1] * a + up[1] * b, centre[2] + right[2] * a + up[2] * b];
    const s = this.vertex(at(-1, -1), n, 0, 0, open);
    this.vertex(at(1, -1), n, size, 0, open);
    this.vertex(at(1, 1), n, size, size, open);
    this.vertex(at(-1, 1), n, 0, size, open);
    this.index.push(s, s + 1, s + 2, s, s + 2, s + 3);
    if (both) this.index.push(s, s + 2, s + 1, s, s + 3, s + 2);
    return this;
  }

  /** A face that carries a piece of a picture: its corners in the picture, 0 to 1 from the top left. */
  picture(p0: P3, p1: P3, p2: P3, p3: P3, left: number, top: number, right: number, foot: number): this {
    const { size } = SURFACE[this.now.surface];
    const n = this.normalOf(p0, p1, p3).clone();
    const a = this.vertex(p0, n, left * size, foot * size, 1);
    this.vertex(p1, n, right * size, foot * size, 1);
    this.vertex(p2, n, right * size, top * size, 1);
    this.vertex(p3, n, left * size, top * size, 1);
    this.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    return this;
  }

  /** Lifts every corner by what the land is high there. */
  lift(high: (x: number, z: number) => number): this {
    for (let i = 0; i < this.pos.length; i += 3) this.pos[i + 1] = (this.pos[i + 1] as number) + high(this.pos[i] as number, this.pos[i + 2] as number);
    return this;
  }

  /** Hands the mesh over. */
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2));
    g.setAttribute('tone', new BufferAttribute(new Uint8Array(this.tone), 4, true));
    g.setAttribute('bend', new BufferAttribute(new Uint8Array(this.bend), 4, true));
    const count = this.pos.length / 3;
    g.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }
}
