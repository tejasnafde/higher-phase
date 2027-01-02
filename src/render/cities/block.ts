// A piece of ground with four corners, and how it is cut. Corners go round with the sun seen from above: x to the east, z to
// the south, so that the inside always lies to the right of a side. Pure.
export type P2 = readonly [x: number, z: number];
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const far = (a: P2, b: P2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

export class Block {
  constructor(readonly a: P2, readonly b: P2, readonly c: P2, readonly d: P2) {}
  get corners(): readonly [P2, P2, P2, P2] { return [this.a, this.b, this.c, this.d]; }
  /** How long it is along its first side, and how deep. */
  get wide(): number { return (far(this.a, this.b) + far(this.d, this.c)) / 2; }
  get deep(): number { return (far(this.a, this.d) + far(this.b, this.c)) / 2; }
  get middle(): P2 { return this.at(0.5, 0.5); }
  at(u: number, v: number): P2 { return mix(mix(this.a, this.b, u), mix(this.d, this.c, u), v); }
  /** The side k, from its first corner to its second. */
  side(k: number): readonly [P2, P2] { const c = this.corners; return [c[k & 3]!, c[(k + 1) & 3]!]; }
  /** Draws its sides in by so many metres each: north, east, south, west for one that is not turned. Null when nothing is left. */
  inset(n: number, e = n, s = n, w = n): Block | null {
    const by = [n, e, s, w], lines = [0, 1, 2, 3].map((k) => { const [p, q] = this.side(k), l = far(p, q) || 1, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l; return [p[0] - dz * by[k]!, p[1] + dx * by[k]!, dx, dz] as const; });
    const cross = (i: number, j: number): P2 | null => { const [ax, az, adx, adz] = lines[i]!, [bx, bz, bdx, bdz] = lines[j]!, q = adx * bdz - adz * bdx; if (Math.abs(q) < 0.15) return null; const t = ((bx - ax) * bdz - (bz - az) * bdx) / q; return [ax + adx * t, az + adz * t]; };
    const p = [cross(3, 0), cross(0, 1), cross(1, 2), cross(2, 3)];
    if (p.some((v) => v === null)) return null;
    const out = new Block(...(p as [P2, P2, P2, P2]));
    for (let k = 0; k < 4; k += 1) { const [x0, x1] = out.side(k), [y0, y1] = this.side(k); if ((x1[0] - x0[0]) * (y1[0] - y0[0]) + (x1[1] - x0[1]) * (y1[1] - y0[1]) <= 0) return null; }
    return out;
  }
  /** Cuts it from its first side to its third at `t`, with a lane of so many metres between, more or less askew. */
  cut(t: number, lane: number, askew = 0): readonly [Block, Block] {
    const t0 = t + askew, t1 = t - askew, h0 = lane / 2 / (far(this.a, this.b) || 1), h1 = lane / 2 / (far(this.d, this.c) || 1);
    return [new Block(this.a, mix(this.a, this.b, t0 - h0), mix(this.d, this.c, t1 - h1), this.d), new Block(mix(this.a, this.b, t0 + h0), this.b, this.c, mix(this.d, this.c, t1 + h1))];
  }
  /** The same ground told from its next corner, so that what ran across now runs along. */
  get turned(): Block { return new Block(this.b, this.c, this.d, this.a); }
}
/** Cuts ground in even pieces, each about so wide and deep, with lanes between. `askew` bends every cut by chance. */
export function pieces(q: Block, wide: number, deep: number, lane: number, across: number, askew = 0, dice: () => number = () => 0.5): Block[] {
  const out: Block[] = [];
  const split = (b: Block, n: number, gap: number, then: (b: Block) => void): void => {
    if (n <= 1) { then(b); return; }
    const k = n >> 1, l = (b.wide - gap * (n - 1)) / n, t = (l * k + gap * (k - 0.5)) / b.wide, [x, y] = b.cut(Math.min(0.8, Math.max(0.2, t + (dice() - 0.5) * askew * 0.35)), gap, (dice() - 0.5) * askew * 0.3);
    split(x, k, gap, then); split(y, n - k, gap, then);
  };
  const num = (long: number, each: number, gap: number): number => Math.max(1, Math.round((long + gap) / (each + gap)));
  split(q.turned, num(q.deep, deep, lane), lane, (row) => { const r = row.turned.turned.turned; split(r, num(r.wide, wide, across), across, (b) => out.push(b)); });
  return out;
}
