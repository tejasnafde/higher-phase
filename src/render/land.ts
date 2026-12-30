// The land under everything: one sheet that goes with the camera, painted from
// a picture of each ground, and past them a quilt of fields to the edge of sight.
import { BufferAttribute, BufferGeometry, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, Sphere, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform, type ShaderMaterial } from 'three';
import type { GroundMap } from './groundmap';
import { finish, shadowOf } from './material';
import type { Rect } from './place';
import type { Hilly } from './lay';
import { pack } from './solid';
import type { Stage } from './stage';

/** Grounds there is room for. */
export const GROUNDS = 4;
const SNAP = 220;

/** The land: small faces near the middle and ever larger ones outward, since a face of a hundred kilometres is not drawn true. */
function sheet(): BufferGeometry {
  const lines = [0];
  for (let step = 220; (lines[lines.length - 1] as number) < 60000; step *= step > 440 || lines.length > 14 ? 1.45 : 1) lines.push((lines[lines.length - 1] as number) + step);
  const cuts = [...lines.slice(1).reverse().map((l) => -l), ...lines];
  const n = cuts.length;
  const pos = new Float32Array(n * n * 3);
  const index: number[] = [];
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      pos.set([(cuts[i] as number), -0.03, (cuts[j] as number)], (j * n + i) * 3);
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

/** Puts a picture into the corner of a sheet that is as large or larger. Its last row and column go on to the edge, so that no blank gets into it from far off. */
export function lie(p: { data: Uint8Array; w: number; d: number }, sheet: Uint8Array, W: number, D: number): void {
  if (p.w > W || p.d > D) throw new Error('the picture is larger than its sheet');
  for (let j = 0; j < D; j += 1) {
    const from = Math.min(j, p.d - 1) * p.w * 4;
    const to = j * W * 4;
    sheet.set(p.data.subarray(from, from + p.w * 4), to);
    for (let i = p.w; i < W; i += 1) sheet.copyWithin(to + i * 4, to + (p.w - 1) * 4, to + p.w * 4);
  }
}

export class Land {
  /** The land whole, and the land with a hole for the sea; one of them is seen. */
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly shore: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly dry: ShaderMaterial;
  private readonly wet: ShaderMaterial;
  /** The pictures of the grounds, for whoever else draws them. */
  readonly grounds: Record<string, IUniform>;
  private readonly maps: { value: DataArrayTexture | null } = { value: null };
  private readonly rects = Array.from({ length: GROUNDS }, () => new Vector4(1e9, 1e9, 1, 1));
  /** How much of its layer the picture of each ground takes, and the pictures themselves. */
  private readonly parts = Array.from({ length: GROUNDS }, () => new Vector2(1, 1));
  private readonly painted: { data: Uint8Array; w: number; d: number }[] = [];
  private readonly sea = Array.from({ length: 4 }, () => new Vector4(1e9, 1e9, 1, 1));
  private seas = 0;
  /** Where the sheet makes way for land with hills. */
  private readonly holes = Array.from({ length: GROUNDS }, () => new Vector4(1e9, 1e9, 1e9, 1e9));
  private readonly risen: { meshes: Mesh[]; materials: ShaderMaterial[] }[] = [];
  private readonly country = Array.from({ length: GROUNDS + 1 }, () => new Vector4(1e9, 1e9, 1, 1));
  private readonly extra: Record<string, IUniform>;
  constructor(private readonly stage: Stage, private readonly layers = GROUNDS) {
    const base = sheet();
    const count = base.attributes.position?.count ?? 0;
    base.setAttribute('normal', new BufferAttribute(new Int8Array(count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true));
    base.setAttribute('tone', new BufferAttribute(new Uint8Array(count * 4).fill(128), 4, true));
    base.setAttribute('bend', new BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 === 3 ? 255 : 0)), 4, true));
    this.grounds = { uGroundMap: this.maps, uGroundRect: { value: this.rects }, uGroundPart: { value: this.parts } };
    const extra = { ...this.grounds, uCountry: { value: this.country }, uSea: { value: this.sea }, uHole: { value: this.holes } };
    this.extra = extra;
    this.dry = finish(stage.light, 'land', extra);
    this.wet = finish(stage.light, 'land', extra, { SEA: '' });
    this.mesh = new Mesh(base, this.dry);
    this.shore = new Mesh(base, this.wet);
    for (const m of [this.mesh, this.shore]) { m.renderOrder = 5; m.frustumCulled = false; stage.ground.add(m); }
    this.shore.visible = false;
  }
  /** A sheet for all the pictures of grounds that is at least so large; what was painted before goes over to it. */
  private spread(w: number, d: number): DataArrayTexture {
    const old = this.maps.value;
    if (old && old.image.width >= w && old.image.height >= d) return old;
    const [W, D] = [Math.max(w, old?.image.width ?? 0), Math.max(d, old?.image.height ?? 0)];
    const t = new DataArrayTexture(new Uint8Array(W * D * 4 * this.layers), W, D, this.layers);
    t.format = RGBAFormat;
    t.type = UnsignedByteType;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    this.maps.value = t;
    old?.dispose();
    this.painted.forEach((p, i) => { if (p) this.enter(t, i, p); });
    return t;
  }
  private enter(t: DataArrayTexture, index: number, p: { data: Uint8Array; w: number; d: number }): void {
    const { width: W, height: D } = t.image;
    lie(p, (t.image.data as Uint8Array).subarray(index * W * D * 4, (index + 1) * W * D * 4), W, D);
    this.parts[index]?.set(p.w / W, p.d / D);
    t.addLayerUpdate(index);
    t.needsUpdate = true;
  }
  /** Takes the picture of a ground, of whatever size. */
  paint(index: number, map: GroundMap): void {
    if (index >= this.layers) throw new Error('no room for one more ground');
    const own = { data: map.settled(), w: map.w, d: map.d };
    this.painted[index] = own;
    const before = this.maps.value;
    // A new sheet takes them all in; the old one only this.
    if (this.spread(map.w, map.d) === before && before) this.enter(before, index, own);
    const { x0, z0, x1, z1 } = map.area;
    this.rects[index]?.set(x0, z0, x1 - x0, z1 - z0);
  }
  /** Puts up the land of a ground that has hills, in the place of the sheet. */
  raise(index: number, h: Hilly): void {
    const { plan } = h.relief;
    const form = h.relief.mesh(h.ox, h.oz);
    const r = { x0: plan.x0 * plan.cell + h.ox, z0: plan.y0 * plan.cell + h.oz, x1: plan.x1 * plan.cell + h.ox, z1: plan.y1 * plan.cell + h.oz };
    this.holes[index]?.set(r.x0, r.z0, r.x1, r.z1);
    for (const m of [this.dry, this.wet]) if (!('HOLES' in m.defines)) { m.defines.HOLES = ''; m.needsUpdate = true; }
    const rock = pack(h.rock).map((v) => (v / 255) ** 2) as [number, number, number];
    const picture = finish(this.stage.light, 'land', { ...this.extra, uRock: { value: new Vector4(...rock, h.bare) } }, { RELIEF: '' });
    // It is the land itself that the eye rests on; nothing has to win against it by a hair.
    picture.polygonOffsetUnits = 2;
    picture.polygonOffsetFactor = 0.5;
    const shadow = shadowOf(this.stage.light, 'solid', { RELIEF: '' });
    const attributes = { position: new BufferAttribute(form.pos, 3), normal: new BufferAttribute(form.nor, 4, true), tone: new BufferAttribute(form.tone, 4, true), bend: new BufferAttribute(form.bend, 4, true) };
    const all = new BufferAttribute(form.index, 1);
    const meshes: Mesh[] = [];
    for (const p of form.patches) {
      const g = new BufferGeometry();
      for (const [k, a] of Object.entries(attributes)) g.setAttribute(k, a);
      g.setIndex(all);
      g.setDrawRange(p.start, p.count);
      g.boundingSphere = new Sphere(new Vector3(p.ball[0], p.ball[1], p.ball[2]), p.ball[3]);
      for (const [material, scene] of [[picture, this.stage.ground], [shadow, this.stage.shades[0]], [shadow, this.stage.shades[1]]] as const) { const m = new Mesh(g, material); m.renderOrder = 5; scene.add(m); meshes.push(m); }
    }
    this.risen[index] = { meshes, materials: [picture, shadow] };
    const { uSnow, uSnowLine } = this.stage.light.uniforms;
    if (h.snow) { (uSnow?.value as Vector4).set(r.x0, r.z0, r.x1, r.z1); (uSnowLine?.value as Vector4).set(h.snow.from, h.snow.to, h.snow.roofs, 0); }
    for (const s of this.stage.shadows) s.stale = true;
  }
  /** Says how far fields are drawn one by one round a ground; the quilt begins past that. */
  reach(index: number, r: Rect): void { this.country[index]?.set(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }
  /** A piece of sea, for which the land leaves a hole. */
  flood(r: Rect): void { this.sea[this.seas]?.set(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); this.seas += 1; }
  /** `covered` says that a printed sheet lies over all that is seen. */
  see(covered: boolean): void {
    const { x, y, z } = this.stage.camera.position;
    for (const r of this.risen) for (const m of r?.meshes ?? []) m.visible = !covered;
    if (covered) { this.mesh.visible = false; this.shore.visible = false; return; }
    // Leaving a hole costs the GPU something, so it is done only where the sea can be seen.
    let near = y > 2600;
    for (let i = 0; i < this.seas && !near; i += 1) { const r = this.sea[i] as Vector4; near = Math.hypot(Math.max(r.x - x, 0, x - r.x - r.z), Math.max(r.y - z, 0, z - r.y - r.w)) < 12000; }
    this.shore.visible = near && this.seas > 0;
    this.mesh.visible = !this.shore.visible;
    const [nx, nz] = [Math.round(x / SNAP) * SNAP, Math.round(z / SNAP) * SNAP];
    if (this.mesh.position.x === nx && this.mesh.position.z === nz) return;
    for (const m of [this.mesh, this.shore]) { m.position.set(nx, 0, nz); m.updateMatrix(); m.updateMatrixWorld(true); }
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.shore.removeFromParent();
    for (const r of this.risen) { for (const m of r?.meshes ?? []) { m.removeFromParent(); m.geometry.dispose(); } for (const m of r?.materials ?? []) m.dispose(); }
    (this.stage.light.uniforms.uSnow?.value as Vector4).set(0, 0, 0, 0);
    this.mesh.geometry.dispose();
    this.dry.dispose();
    this.wet.dispose();
    this.maps.value?.dispose();
  }
}
