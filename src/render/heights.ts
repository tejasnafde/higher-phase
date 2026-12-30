// Which grounds have land with height, and how high it is at a point of the
// scene. Everything that stands, drives, casts a shadow or is picked asks here;
// where there is no such ground the answer is nought, the level of the map.
import { DataArrayTexture, FloatType, NearestFilter, RedFormat, Vector4, type IUniform } from 'three';
import type { Rect } from './place';
import type { Relief } from './relief';

/** Grounds there is room for. */
const MOST = 4;
/** The picture of heights that moving things read in the shader: points along and across. */
const [W, D] = [496, 340];

interface One { rail?: ((x: number, z: number) => number | null) | undefined; relief: Relief; ox: number; oz: number; area: Rect; top: number }

export class Heights {
  private readonly all: (One | null)[] = Array.from({ length: MOST }, () => null);
  private readonly rects = Array.from({ length: MOST }, () => new Vector4(0, 0, 1, 0));
  private readonly picture: IUniform<DataArrayTexture>;
  /** Goes up whenever land comes or goes, for whoever keeps heights. */
  version = 0;
  /** For the shaders: see `highAt` in material.ts. */
  readonly uniforms: Record<string, IUniform>;
  constructor() {
    this.picture = { value: Heights.sheet(1, 1, 1) };
    this.uniforms = { uHigh: this.picture, uHighAt: { value: this.rects } };
  }
  private static sheet(w: number, d: number, n: number): DataArrayTexture {
    const t = new DataArrayTexture(new Float32Array(w * d * n), w, d, n);
    t.format = RedFormat;
    t.type = FloatType;
    t.minFilter = t.magFilter = NearestFilter;
    t.needsUpdate = true;
    return t;
  }
  /** Takes the land of a ground whose corner lies at `ox`, `oz`. `way` gives the height for whoever moves, `over` where that is asked for. */
  add(relief: Relief, ox: number, oz: number, over: Rect, way: (x: number, z: number) => number, rail?: (x: number, z: number) => number | null): number {
    const at = this.all.indexOf(null);
    if (at < 0) throw new Error('no room for one more ground with hills');
    const { x0, y0, x1, y1, cell } = relief.plan;
    this.version += 1;
    this.all[at] = { rail, relief, ox, oz, area: { x0: x0 * cell + ox, z0: y0 * cell + oz, x1: x1 * cell + ox, z1: y1 * cell + oz }, top: relief.top };
    if (this.picture.value.image.width !== W) { this.picture.value.dispose(); this.picture.value = Heights.sheet(W, D, MOST); }
    const step = Math.max((over.x1 - over.x0) / (W - 1), (over.z1 - over.z0) / (D - 1));
    const data = this.picture.value.image.data as unknown as Float32Array;
    for (let j = 0; j < D; j += 1) for (let i = 0; i < W; i += 1) data[(at * D + j) * W + i] = way(over.x0 + i * step - ox, over.z0 + j * step - oz);
    this.picture.value.addLayerUpdate(at);
    this.picture.value.needsUpdate = true;
    this.rects[at]?.set(over.x0, over.z0, step, 1);
    return at;
  }
  take(at: number): void { this.version += 1; this.all[at] = null; this.rects[at]?.set(0, 0, 1, 0); }
  /** Whether any land has a height at all. */
  get any(): boolean { return this.all.some((o) => o !== null); }
  /** The highest of the land there is, in metres. */
  get top(): number { return this.all.reduce((n, o) => Math.max(n, o?.top ?? 0), 0); }
  /** Whether a point lies on land with a height. */
  over(x: number, z: number): boolean { return this.all.some((o) => o !== null && x >= o.area.x0 && x < o.area.x1 && z >= o.area.z0 && z < o.area.z1); }
  /** How high the land lies at a point of the scene. */
  at(x: number, z: number): number {
    for (const o of this.all) if (o && x >= o.area.x0 && x < o.area.x1 && z >= o.area.z0 && z < o.area.z1) return o.relief.at(x - o.ox, z - o.oz);
    return 0;
  }
  /** The same for what runs on rails: over a bridge or through a cutting it keeps to the line. */
  rail(x: number, z: number): number {
    for (const o of this.all) if (o && x >= o.area.x0 && x < o.area.x1 && z >= o.area.z0 && z < o.area.z1) return o.rail?.(x - o.ox, z - o.oz) ?? o.relief.at(x - o.ox, z - o.oz);
    return 0;
  }
  /** Where a ray meets the land: lengths of `to` from `from`, where `to` is one metre long, or null when it only meets the level of the map. */
  meet(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): number | null {
    let best: number | null = null;
    for (const o of this.all) {
      if (!o) continue;
      // Only the piece of the ray over this ground and below its highest top is walked.
      let [t0, t1] = [0, Infinity];
      for (const [p, d, lo, hi] of [[from.x, to.x, o.area.x0, o.area.x1], [from.z, to.z, o.area.z0, o.area.z1], [from.y, to.y, -8, o.top + 1]] as const) {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) t1 = -1; continue; }
        const [a, b] = [(lo - p) / d, (hi - p) / d];
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t1 <= t0) continue;
      const t = o.relief.meet([from.x + to.x * t0 - o.ox, from.y + to.y * t0, from.z + to.z * t0 - o.oz], [to.x, to.y, to.z], t1 - t0);
      if (t !== null && (best === null || t0 + t < best)) best = t0 + t;
    }
    return best;
  }
  dispose(): void { this.picture.value.dispose(); }
}
