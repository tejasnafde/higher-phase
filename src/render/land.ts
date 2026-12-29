// The land under everything: one sheet that goes with the camera, painted from
// a picture of each ground, and past them a quilt of fields to the edge of sight.
import { BufferAttribute, BufferGeometry, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, UnsignedByteType, Vector4, type IUniform, type ShaderMaterial } from 'three';
import type { GroundMap } from './groundmap';
import { finish } from './material';
import type { Rect } from './place';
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
  private readonly sea = Array.from({ length: 4 }, () => new Vector4(1e9, 1e9, 1, 1));
  private seas = 0;
  private readonly country = Array.from({ length: GROUNDS + 1 }, () => new Vector4(1e9, 1e9, 1, 1));
  constructor(private readonly stage: Stage) {
    const base = sheet();
    const count = base.attributes.position?.count ?? 0;
    base.setAttribute('normal', new BufferAttribute(new Int8Array(count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true));
    base.setAttribute('tone', new BufferAttribute(new Uint8Array(count * 4).fill(128), 4, true));
    base.setAttribute('bend', new BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 === 3 ? 255 : 0)), 4, true));
    this.grounds = { uGroundMap: this.maps, uGroundRect: { value: this.rects } };
    const extra = { ...this.grounds, uCountry: { value: this.country }, uSea: { value: this.sea } };
    this.dry = finish(stage.light, 'land', extra);
    this.wet = finish(stage.light, 'land', extra, { SEA: '' });
    this.mesh = new Mesh(base, this.dry);
    this.shore = new Mesh(base, this.wet);
    for (const m of [this.mesh, this.shore]) { m.renderOrder = 5; m.frustumCulled = false; stage.ground.add(m); }
    this.shore.visible = false;
  }
  /** Takes the picture of a ground. All of them are of one size. */
  paint(index: number, map: GroundMap): void {
    const data = map.settled();
    if (!this.maps.value) {
      const t = new DataArrayTexture(new Uint8Array(map.w * map.d * 4 * GROUNDS), map.w, map.d, GROUNDS);
      t.format = RGBAFormat;
      t.type = UnsignedByteType;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      this.maps.value = t;
    }
    const maps = this.maps.value;
    if (data.length !== map.w * map.d * 4 || map.w !== maps.image.width || map.d !== maps.image.height) throw new Error('the grounds are not of one size');
    (maps.image.data as Uint8Array).set(data, index * data.length);
    maps.addLayerUpdate(index);
    maps.needsUpdate = true;
    const { x0, z0, x1, z1 } = map.area;
    this.rects[index]?.set(x0, z0, x1 - x0, z1 - z0);
  }
  /** Says how far fields are drawn one by one round a ground; the quilt begins past that. */
  reach(index: number, r: Rect): void { this.country[index]?.set(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }
  /** A piece of sea, for which the land leaves a hole. */
  flood(r: Rect): void { this.sea[this.seas]?.set(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); this.seas += 1; }
  /** `covered` says that a printed sheet lies over all that is seen. */
  see(covered: boolean): void {
    const { x, y, z } = this.stage.camera.position;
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
    this.mesh.geometry.dispose();
    this.dry.dispose();
    this.wet.dispose();
    this.maps.value?.dispose();
  }
}
