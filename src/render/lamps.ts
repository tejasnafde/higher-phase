// Lamplight on the ground. No lamp is a light of the renderer: where they stand
// is painted once into one picture of a ground, seen from above, and whatever is
// drawn while lamps burn reads it once. It fades with height over the ground, so
// that a street is bright and the roofs over it are not.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, UnsignedByteType, type IUniform, type Texture, type Vector4 } from 'three';
import { pieceOf, PIECE_KEYS, type PieceKey } from './models/pieces';
import type { Rect } from './place';
import type { ModelKey } from './registry';
import type { Stand } from './scatter';

/** Metres to a point of the picture. */
const STEP = 3;
/** What sheds light besides the windows of the pieces: how far, and how strongly from 0 to 1. */
const POOLS: Partial<Record<ModelKey, readonly [reach: number, strong: number]>> = { 'power.poleWood': [17, 0.75], 'power.poleConcrete': [21, 0.9], 'power.poleTransformer': [21, 0.9], 'mandi.mast': [58, 0.85] };
/** Metres and strength of the light that comes out of windows and doors. */
const SPILL = [8, 0.24] as const;
const lights: ReadonlySet<string> = new Set(PIECE_KEYS);
/** Whether a model has panes that burn at night. */
export const burns = (key: ModelKey): key is PieceKey & ModelKey => lights.has(key);

/** A picture of light from above, 0 to 1, in which the brighter of two lamps has more say than their sum. */
export class Glow {
  readonly w: number;
  readonly d: number;
  readonly data: Uint8Array;
  constructor(readonly area: Rect) {
    this.w = Math.ceil((area.x1 - area.x0) / STEP);
    this.d = Math.ceil((area.z1 - area.z0) / STEP);
    this.data = new Uint8Array(this.w * this.d);
  }
  private each(x: number, z: number, reach: number, light: (x: number, z: number) => number): void {
    const { area: a, w, d, data } = this;
    const [i0, i1] = [Math.max(1, Math.floor((x - reach - a.x0) / STEP)), Math.min(w - 2, Math.ceil((x + reach - a.x0) / STEP))];
    const [k0, k1] = [Math.max(1, Math.floor((z - reach - a.z0) / STEP)), Math.min(d - 2, Math.ceil((z + reach - a.z0) / STEP))];
    for (let k = k0; k <= k1; k += 1) for (let i = i0; i <= i1; i += 1) {
      const add = light(a.x0 + (i + 0.5) * STEP - x, a.z0 + (k + 0.5) * STEP - z);
      if (add <= 0) continue;
      const o = k * w + i;
      const was = (data[o] as number) / 255;
      data[o] = Math.round((was + add - was * add) * 255);
    }
  }
  lamp(x: number, z: number, reach: number, strong: number): this { this.each(x, z, reach, (a, b) => strong * Math.max(0, 1 - Math.hypot(a, b) / reach) ** 1.7); return this; }
  /** A house: light lies round its foot. */
  house(x: number, z: number, w: number, d: number, turn: number, strong: number = SPILL[1]): this {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    this.each(x, z, Math.hypot(w, d) / 2 + SPILL[0], (a, b) => { const [u, v] = [Math.abs(a * c + b * s) - w / 2, Math.abs(b * c - a * s) - d / 2]; return strong * Math.max(0, 1 - Math.hypot(Math.max(u, 0), Math.max(v, 0)) / SPILL[0]); });
    return this;
  }
  stand(key: ModelKey, list: readonly Stand[]): this {
    const pool = POOLS[key];
    if (pool) for (const s of list) this.lamp(s.x, s.z, ...pool);
    else if (burns(key) && !key.startsWith('power.')) { const p = pieceOf(key); for (const s of list) { const k = typeof s.size === 'number' ? s.size : 1; this.house(s.x, s.z, p.w * k, p.d * k, s.turn ?? 0); } }
    return this;
  }
}

/** The pictures of all grounds, of which the one below the camera is shown. */
export class Lamps {
  private readonly laid: { area: Rect; texture: Texture }[] = [];
  constructor(private readonly uniforms: Record<string, IUniform>) {}
  get burn(): boolean { return (this.uniforms.uLamps?.value as number) > 0; }
  add(glow: Glow): () => void {
    const texture = new DataTexture(glow.data, glow.w, glow.d, RedFormat, UnsignedByteType);
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = true;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    const one = { area: glow.area, texture };
    this.laid.push(one);
    return () => { this.laid.splice(this.laid.indexOf(one), 1); texture.dispose(); };
  }
  see(x: number, z: number): void {
    if (!this.burn) return;
    let [best, least] = [null as (typeof this.laid)[number] | null, Infinity];
    for (const l of this.laid) { const off = Math.hypot(Math.max(l.area.x0 - x, 0, x - l.area.x1), Math.max(l.area.z0 - z, 0, z - l.area.z1)); if (off < least) { least = off; best = l; } }
    (this.uniforms.uLampMap as IUniform).value = best?.texture ?? null;
    const at = this.uniforms.uLampAt?.value as Vector4;
    if (best) at.set(best.area.x0, best.area.z0, best.area.x1 - best.area.x0, best.area.z1 - best.area.z0); else at.set(1e9, 1e9, 1, 1);
  }
}
