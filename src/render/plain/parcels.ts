// The fields. Land here was measured out in squares after the canals came, and
// is still worked in strips and squares with a low bund between. A block of
// fields is split again and again until the pieces are the size one household
// or cooperative works, and each piece gets its crop. Pure and seeded.
import { chance, hash2, type Chance } from '../chance';
import type { Rect } from '../place';

/** What stands on a parcel in the second week of April. */
export type Crop = 'wheat' | 'cut' | 'stubble' | 'fodder' | 'cane' | 'ploughed';

export interface Parcel extends Rect {
  crop: Crop;
  /** Drilled from west to east, or from north to south. */
  drilled: 'x' | 'z';
  /** Metres it stands high. */
  height: number;
  colour: string;
  /** Its own chance, 0 to 1: when in the season its work is done, and what is planted on it. */
  own: number;
}

export const HEIGHT: Readonly<Record<Crop, number>> = { wheat: 0.6, cut: 0.1, stubble: 0.12, fodder: 0.55, cane: 2.3, ploughed: 0.12 };
const COLOURS: Readonly<Record<Crop, readonly string[]>> = {
  wheat: ['#cfa866', '#c8a05e', '#d4b072', '#c69b5a', '#d1ab6a', '#c2a065', '#d8b67c'],
  cut: ['#ccb283', '#c6ab7c'],
  stubble: ['#c2a878', '#baa073', '#c8b184'],
  fodder: ['#6c7c4a', '#627243', '#788753'],
  cane: ['#7f8d55', '#88965c'],
  ploughed: ['#8f7257', '#846a51'],
};

const BUND = 1.1;
const TRACK = 4.2;

function crop(rnd: Chance): Crop {
  const r = rnd.next();
  if (r < 0.72) return 'wheat';
  if (r < 0.83) return 'stubble';
  if (r < 0.915) return 'fodder';
  if (r < 0.945) return 'cane';
  return 'ploughed';
}

/** Splits a block of land into parcels no longer than `most` on a side. */
export function split(block: Rect, most: number, rnd: Chance, out: Parcel[] = []): Parcel[] {
  const w = block.x1 - block.x0;
  const d = block.z1 - block.z0;
  if (w < 9 || d < 9) return out;
  // Long strips are welcome, so the longer side is cut first and only then the other.
  if (w > most || d > most * 0.62) {
    const byX = w / most > d / (most * 0.62);
    const long = byX ? w : d;
    const cut = Math.round((long * rnd.span(0.4, 0.6)) / 5) * 5;
    const gap = long > most * 2.2 && rnd.odds(0.6) ? TRACK / 2 : BUND / 2;
    if (byX) {
      split({ ...block, x1: block.x0 + cut - gap }, most, rnd, out);
      split({ ...block, x0: block.x0 + cut + gap }, most, rnd, out);
    } else {
      split({ ...block, z1: block.z0 + cut - gap }, most, rnd, out);
      split({ ...block, z0: block.z0 + cut + gap }, most, rnd, out);
    }
    return out;
  }
  const c = crop(rnd);
  out.push({ ...block, crop: c, drilled: w >= d ? 'x' : 'z', height: HEIGHT[c] * rnd.span(0.94, 1.06), colour: rnd.of(COLOURS[c]), own: Math.round(hash2(Math.round(block.x0), Math.round(block.z0), 19) * 255) / 255 });
  return out;
}

/** A parcel with the combine in it: the cut part first, then what still stands. The combine goes along the edge between. */
export function harvesting(p: Parcel, share: number): [Parcel, Parcel] {
  const wheat: Parcel = { ...p, crop: 'wheat', height: HEIGHT.wheat, colour: COLOURS.wheat[0] as string };
  const cut: Parcel = { ...p, crop: 'cut', height: HEIGHT.cut, colour: COLOURS.cut[0] as string };
  if (p.drilled === 'x') {
    const z = p.z0 + (p.z1 - p.z0) * share;
    return [{ ...cut, z1: z }, { ...wheat, z0: z }];
  }
  const x = p.x0 + (p.x1 - p.x0) * share;
  return [{ ...cut, x1: x }, { ...wheat, x0: x }];
}

/** All parcels: those of the ground, and those of the country round it, which grow larger with distance. */
export function parcelsOf(fields: readonly Rect[], country: readonly Rect[], seed: number): { near: Parcel[]; far: Parcel[] } {
  const rnd = chance(seed);
  const near: Parcel[] = [];
  const far: Parcel[] = [];
  for (const f of fields) split({ x0: f.x0 + 2, z0: f.z0 + 2, x1: f.x1 - 2, z1: f.z1 - 2 }, 128, rnd, near);
  for (const c of country) split({ x0: c.x0 + 2, z0: c.z0 + 2, x1: c.x1 - 2, z1: c.z1 - 2 }, 205, rnd, far);
  return { near, far };
}

/** Parcels with some land taken out of them: what is left of each, in at most four pieces for every hole. */
export function without(parcels: readonly Parcel[], holes: readonly Rect[]): Parcel[] {
  let left = [...parcels];
  for (const h of holes) {
    left = left.flatMap((p) => {
      if (h.x1 <= p.x0 || h.x0 >= p.x1 || h.z1 <= p.z0 || h.z0 >= p.z1) return [p];
      const [z0, z1] = [Math.max(p.z0, h.z0), Math.min(p.z1, h.z1)];
      const pieces: Parcel[] = [{ ...p, z1: z0 }, { ...p, z0: z1 }, { ...p, z0, z1, x1: h.x0 }, { ...p, z0, z1, x0: h.x1 }];
      // A strip too narrow to be worked is not sown.
      return pieces.filter((q) => q.x1 - q.x0 > 3 && q.z1 - q.z0 > 3);
    });
  }
  return left;
}

/** Which parcel lies under a point, by a raster: 0 for none, else its index and one. */
export class ParcelMap {
  private readonly w: number;
  private readonly d: number;
  private readonly cells: Uint16Array;
  /** `from` says where on the squares of the survey a place lies, when they are bent on the land. */
  constructor(readonly parcels: readonly Parcel[], private readonly area: Rect, private readonly step = 2, private readonly from?: (x: number, z: number) => readonly [number, number]) {
    this.w = Math.ceil((area.x1 - area.x0) / step);
    this.d = Math.ceil((area.z1 - area.z0) / step);
    this.cells = new Uint16Array(this.w * this.d);
    parcels.forEach((p, i) => {
      const x0 = Math.max(0, Math.ceil((p.x0 - area.x0) / step - 0.5));
      const x1 = Math.min(this.w, Math.floor((p.x1 - area.x0) / step + 0.5));
      const z0 = Math.max(0, Math.ceil((p.z0 - area.z0) / step - 0.5));
      const z1 = Math.min(this.d, Math.floor((p.z1 - area.z0) / step + 0.5));
      for (let z = z0; z < z1; z += 1) this.cells.fill(i + 1, z * this.w + x0, z * this.w + Math.max(x0, x1));
    });
  }
  covers(x: number, z: number): boolean { const a = this.area; return x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1; }
  /** The place as the parcels were measured out. */
  own(x: number, z: number): readonly [number, number] { return this.from ? this.from(x, z) : [x, z]; }
  at(x: number, z: number): Parcel | null {
    const cx = Math.floor((x - this.area.x0) / this.step);
    const cz = Math.floor((z - this.area.z0) / this.step);
    if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.d) return null;
    const i = this.cells[cz * this.w + cx] as number;
    return i === 0 ? null : this.parcels[i - 1] ?? null;
  }
}
