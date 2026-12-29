// What the bare land is like from place to place: how green, how trodden, how
// wet, and how much of the sky is hidden by what stands near. Painted once into
// a small picture that the land's shader reads.
import type { Rect } from './place';

/** The four things kept, in the order of the picture's channels. */
export type Trait = 'green' | 'open' | 'trodden' | 'wet';
const CHANNEL: Readonly<Record<Trait, number>> = { green: 0, open: 1, trodden: 2, wet: 3 };

export class GroundMap {
  readonly w: number;
  readonly d: number;
  readonly data: Uint8Array;
  private readonly cover: Float32Array;
  constructor(readonly area: Rect, private readonly step = 2.5) {
    this.w = Math.ceil((area.x1 - area.x0) / step);
    this.d = Math.ceil((area.z1 - area.z0) / step);
    this.data = new Uint8Array(this.w * this.d * 4);
    this.cover = new Float32Array(this.w * this.d);
    for (let i = 0; i < this.w * this.d; i += 1) this.data.set([150, 255, 0, 0], i * 4);
  }
  private over(x0: number, z0: number, x1: number, z1: number, each: (i: number, x: number, z: number) => void): void {
    const s = this.step;
    const cx0 = Math.max(0, Math.floor((x0 - this.area.x0) / s));
    const cx1 = Math.min(this.w - 1, Math.floor((x1 - this.area.x0) / s));
    const cz0 = Math.max(0, Math.floor((z0 - this.area.z0) / s));
    const cz1 = Math.min(this.d - 1, Math.floor((z1 - this.area.z0) / s));
    for (let z = cz0; z <= cz1; z += 1) for (let x = cx0; x <= cx1; x += 1) each(z * this.w + x, this.area.x0 + (x + 0.5) * s, this.area.z0 + (z + 0.5) * s);
  }
  private mix(i: number, trait: Trait, value: number, share: number): void {
    if (share <= 0) return;
    const k = i * 4 + CHANNEL[trait];
    this.data[k] = (this.data[k] as number) * (1 - share) + value * 255 * share;
  }
  /** Sets a trait in a rectangle, fading out over `soft` metres past its edge. */
  rect(r: Rect, trait: Trait, value: number, soft = 6): this {
    this.over(r.x0 - soft, r.z0 - soft, r.x1 + soft, r.z1 + soft, (i, x, z) => {
      const away = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
      this.mix(i, trait, value, 1 - Math.min(1, away / Math.max(soft, 0.01)));
    });
    return this;
  }
  /** Sets a trait round a point. */
  disc(cx: number, cz: number, radius: number, trait: Trait, value: number, soft = radius): this {
    this.over(cx - radius - soft, cz - radius - soft, cx + radius + soft, cz + radius + soft, (i, x, z) => {
      this.mix(i, trait, value, 1 - Math.min(1, Math.max(0, Math.hypot(x - cx, z - cz) - radius) / Math.max(soft, 0.01)));
    });
    return this;
  }
  /** A path trodden or driven between points. */
  path(points: readonly (readonly [number, number])[], width: number, trait: Trait, value: number, share = 1): this {
    for (let k = 1; k < points.length; k += 1) {
      const [ax, az] = points[k - 1] as readonly [number, number];
      const [bx, bz] = points[k] as readonly [number, number];
      const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
      const m = width + 3;
      this.over(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, (i, x, z) => {
        const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
        const off = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
        this.mix(i, trait, value, share * (1 - Math.min(1, Math.max(0, off - width * 0.4) / (width * 0.6))));
      });
    }
    return this;
  }
  /** Something stands here and hides the sky from the land at its foot. */
  shade(cx: number, cz: number, w: number, d: number, strength: number): this {
    this.over(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, (i) => { this.cover[i] = Math.max(this.cover[i] as number, strength); });
    return this;
  }
  /** Draws the whole picture anew, each place with what lay where `from` says. It is asked for every 25 metres. */
  bend(from: (x: number, z: number) => readonly [number, number]): this {
    const { w, d, step, area } = this;
    const [data, cover] = [this.data.slice(), this.cover.slice()];
    const every = Math.max(1, Math.round(25 / step));
    const gw = Math.ceil(w / every) + 1;
    const gd = Math.ceil(d / every) + 1;
    const [fx, fz] = [new Float32Array(gw * gd), new Float32Array(gw * gd)];
    for (let j = 0; j < gd; j += 1) for (let i = 0; i < gw; i += 1) { const [x, z] = from(area.x0 + (i * every + 0.5) * step, area.z0 + (j * every + 0.5) * step); fx[j * gw + i] = (x - area.x0) / step - 0.5; fz[j * gw + i] = (z - area.z0) / step - 0.5; }
    for (let z = 0; z < d; z += 1) for (let x = 0; x < w; x += 1) {
      const [i, j] = [Math.floor(x / every), Math.floor(z / every)];
      const [u, v, o] = [x / every - i, z / every - j, j * gw + i];
      const at = (l: Float32Array): number => ((l[o] as number) * (1 - u) + (l[o + 1] as number) * u) * (1 - v) + ((l[o + gw] as number) * (1 - u) + (l[o + gw + 1] as number) * u) * v;
      const [px, pz] = [Math.min(w - 1.001, Math.max(0, at(fx))), Math.min(d - 1.001, Math.max(0, at(fz)))];
      if (Math.abs(px - x) + Math.abs(pz - z) < 0.02) continue;
      const [a, b] = [Math.floor(px), Math.floor(pz)];
      const [s, t, k] = [px - a, pz - b, b * w + a];
      for (let c = 0; c < 4; c += 1) this.data[(z * w + x) * 4 + c] = ((data[k * 4 + c] as number) * (1 - s) + (data[k * 4 + 4 + c] as number) * s) * (1 - t) + ((data[(k + w) * 4 + c] as number) * (1 - s) + (data[(k + w) * 4 + 4 + c] as number) * s) * t;
      this.cover[z * w + x] = cover[Math.round(pz) * w + Math.round(px)] as number;
    }
    return this;
  }
  /** Softens the shade and gives the picture. */
  settled(): Uint8Array {
    const { w, d } = this;
    const tmp = new Float32Array(w * d);
    const r = 2;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let z = 0; z < d; z += 1) for (let x = 0; x < w; x += 1) { let s = 0; for (let k = -r; k <= r; k += 1) s += this.cover[z * w + Math.min(w - 1, Math.max(0, x + k))] as number; tmp[z * w + x] = s / (2 * r + 1); }
      for (let z = 0; z < d; z += 1) for (let x = 0; x < w; x += 1) { let s = 0; for (let k = -r; k <= r; k += 1) s += tmp[Math.min(d - 1, Math.max(0, z + k)) * w + x] as number; this.cover[z * w + x] = s / (2 * r + 1); }
    }
    for (let i = 0; i < w * d; i += 1) this.data[i * 4 + 1] = (this.data[i * 4 + 1] as number) * (1 - Math.min(0.75, this.cover[i] as number));
    return this.data;
  }
}
