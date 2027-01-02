// The stock of a place: each kind it asks for, made a few times over with other sizes, in near and far form, all in one list of
// faces that goes to the GPU as one texture. Pure, but for the last function.
import { DataTexture, FloatType, NearestFilter, RGBAFormat, RGBAIntegerFormat, ShortType } from 'three';
import { chance, type Chance } from '../chance';
import { EIGHT, ROW } from './glsl';
import type { Inks, Kind, Loose, Part, Plain, Sized } from './kind';
import { FACE, Fronts, Mason } from './mason';
import type { Place } from './place';

/** One made thing: where its faces lie, in eights, and how large it is. */
export interface Model { readonly kind: Kind<any>; readonly w: number; readonly d: number; readonly h: number; readonly near: readonly [from: number, eights: number]; readonly far: readonly [from: number, eights: number]; readonly unit: number; readonly faces: readonly [near: number, far: number] }
/** A model that may be taken, how often, and its inks. */
export interface Choice { readonly model: Model; readonly weight: number; readonly inks: Inks; readonly part: Part }

/** How many are made of each part of a mix. */
export const FEW = 6;

export const inkOf = (css: string): number => parseInt(css.slice(1, 7), 16);

/** Turns wishes into one set of numbers. */
export function settle<P extends Sized>(k: Kind<P>, how: Loose<P>, r: Chance): P {
  const out = { ...k.base } as Record<string, unknown>;
  for (const [key, v] of Object.entries(how)) {
    if (v === undefined) continue;
    if (!Array.isArray(v)) out[key] = v;
    else if (v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') out[key] = Number.isInteger(v[0]) && Number.isInteger(v[1]) && Math.abs(v[1]) < 60 && key !== 'w' && key !== 'd' ? v[0] + Math.floor(r.next() * (v[1] - v[0] + 1)) : r.span(v[0], v[1]);
    else out[key] = r.of(v);
  }
  return out as unknown as P;
}
/** Runs a maker once. */
export function made<P extends Sized>(k: Kind<P>, p: P, near: boolean, seed: number, fronts?: Fronts): Mason {
  // What is longer than the numbers of a corner reach is drawn smaller, and stretched again by the shader.
  const great = Math.max(p.w, p.d, Number((p as unknown as Plain).h ?? 0)), m = new Mason(near, seed, k.lies ? 1 : 2 ** Math.max(0, Math.ceil(Math.log2(great / 600))), fronts);
  k.make(m, p);
  return m;
}
const seedOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export class Stock {
  private data = new Int16Array(FACE * ROW * 64);
  readonly fronts = new Fronts();
  /** Faces written. */
  count = 0;
  private readonly kept = new Map<Part, Choice[]>();
  private readonly single = new Map<string, Model>();
  constructor(readonly place: Place) {}

  private write(m: Mason): readonly [number, number] {
    const from = this.count, eights = Math.ceil(m.count / EIGHT), to = (from + eights * EIGHT) * FACE;
    if (to > this.data.length) { const more = new Int16Array(Math.max(to, this.data.length * 2)); more.set(this.data); this.data = more; }
    this.data.set(m.faces, from * FACE);
    this.count = from + eights * EIGHT;
    return [from, eights];
  }
  /** One model by its exact numbers. */
  model(k: Kind<any>, p: Sized & Plain, seed = 1): Model {
    const key = `${k.name} ${seed} ${JSON.stringify(p)}`;
    let out = this.single.get(key);
    if (!out) {
      const near = made(k, p, true, seed, this.fronts), far = made(k, p, false, seed, this.fronts);
      out = { kind: k, w: p.w, d: p.d, h: Math.max(near.high, far.high), near: this.write(near), far: this.write(far), unit: k.lies ? 7 : Math.log2(near.unit), faces: [near.count, far.count] };
      this.single.set(key, out);
    }
    return out;
  }
  /** What there is to choose from for a part of a mix. */
  few(part: Part, inks: Inks = this.place.inks): Choice[] {
    let out = this.kept.get(part);
    if (!out) {
      const seed = seedOf(`${this.place.id} ${part.kind.name} ${JSON.stringify(part.how)}`), r = chance(seed), own = { ...inks, ...part.inks };
      out = Array.from({ length: FEW }, (_, i) => ({ model: this.model(part.kind, settle(part.kind, part.how, r) as Sized & Plain, (seed + i * 7919) >>> 0), weight: part.share / FEW, inks: own, part }));
      this.kept.set(part, out);
    }
    return out;
  }
  /** The faces as a texture. Make it after all models are made. */
  texture(): DataTexture {
    const rows = Math.max(1, Math.ceil(this.count / ROW)), t = new DataTexture(this.data.slice(0, rows * ROW * FACE), ROW * 8, rows, RGBAIntegerFormat, ShortType);
    t.internalFormat = 'RGBA16I'; t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  }
}
/** The table of all fronts for the shader: five points of four numbers for each. */
export function frontTable({ list }: Fronts): DataTexture {
  const n = Math.max(1, list.length), out = new Float32Array(n * 20);
  list.forEach((f, i) => {
    const sill = f.sill ?? Math.max(0, (f.storey - f.h) * 0.55), [px, py] = f.panes ?? [2, 2];
    out.set([(1 - f.w / f.bay) / 2, (1 + f.w / f.bay) / 2, sill / f.storey, Math.min(0.97, (sill + f.h) / f.storey), inkOf(f.pane ?? '#3a4247'), inkOf(f.frame ?? '#d8d0bf'), f.edge ?? 0.07, f.arch ?? 0,
      f.brow ?? 0, f.band ?? 0, 0, f.odds ?? 1, f.bay, f.storey, f.rail ?? 0, f.boxes ?? 0, px, py, f.shutters ?? 0, f.shut ?? 0], i * 20);
  });
  const t = new DataTexture(out, 5, n, RGBAFormat, FloatType);
  t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.needsUpdate = true;
  return t;
}
