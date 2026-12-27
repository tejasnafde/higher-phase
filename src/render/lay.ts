// The surveyor's kit: what every district lays its ground out with. It puts
// things down in metres from the ground's north-west corner, plants, peoples
// the lanes, runs roads and railways across the land and settles villages. It
// gives plain lists and long bodies; nothing here knows the GPU.
import type { GroundDef } from '../shared/works';
import { chance, type Chance } from './chance';
import { GroundMap } from './groundmap';
import { sweep, type Strip } from './models/landmarks';
import { LIVERY } from './models/machines';
import { CLOTH } from './models/people';
import { WASHES } from './models/village';
import type { Rect } from './place';
import type { Parcel } from './plain/parcels';
import { HOUSES, type ModelKey } from './registry';
import type { Stand } from './scatter';
import type { Solid, P3 } from './solid';

/** One source of dust or smoke. */
export interface Puff { x: number; y: number; z: number; way?: readonly [number, number, number, number]; life: number; size: number; rise: number; thick: number; ink: readonly [number, number, number]; many: number }
export interface Span { from: P3; to: P3; sag: number; r: number }

/** A district as it is laid out, before anything is drawn. */
export interface Layout {
  stands: Map<ModelKey, Stand[]>;
  /** Long bodies and paving, ready to draw. */
  bodies: Solid[];
  water: { x0: number; z0: number; x1: number; z1: number; y: number; way: 'x' | 'z'; sea?: boolean }[];
  ponds: { x: number; z: number; rx: number; rz: number; y: number }[];
  parcels: { near: Parcel[]; far: Parcel[] };
  spans: Span[];
  puffs: Puff[];
  map: GroundMap;
  /** Places out in the country where people live, round which nothing is sown. */
  towns?: readonly Town[];
}
export interface Town { x: number; z: number; r: number }

/** Top of the sleepers' bed, and of a platform. */
export const TRACK_Y = 0.72;
export const PLATFORM_Y = 1.72;
/** How far a ground is painted out past its edge. */
export const MARGIN = 400;

const TAR = '#6d665e';
const VERGE = '#b18c60';
/** A road of a half width at a height, with its verges of dust. */
export const roadway = (half: number, y: number): readonly Strip[] => [{ from: [half + 2.4, y - 0.05], to: [half - 0.2, y - 0.012], colour: VERGE, surface: 'soil' }, { from: [half, y], to: [-half, y], colour: TAR, surface: 'asphalt' }, { from: [-half + 0.2, y - 0.012], to: [-half - 2.4, y - 0.05], colour: VERGE, surface: 'soil' }];
/** A bed of ballast wide enough for tracks lying between two offsets from its middle. */
export const trackbed = (a: number, b: number): readonly Strip[] => [
  { from: [b + 9, 0], to: [b + 4.4, 0.42], colour: '#8d7c4a', surface: 'grass' }, { from: [b + 4.4, 0.42], to: [b + 2.1, TRACK_Y], colour: '#8a7f76', surface: 'ballast' }, { from: [b + 2.1, TRACK_Y], to: [a - 2.1, TRACK_Y], colour: '#857a70', surface: 'ballast' },
  { from: [a - 2.1, TRACK_Y], to: [a - 4.4, 0.42], colour: '#8a7f76', surface: 'ballast' }, { from: [a - 4.4, 0.42], to: [a - 9, 0], colour: '#8d7c4a', surface: 'grass' },
];

export type Kit = ReturnType<typeof kitFor>;

/** The kit for one ground. */
export function kitFor(ground: Pick<GroundDef, 'at' | 'cell' | 'rows'>, seed: number, painted = true) {
  const rnd = chance(seed);
  const ox = ground.at.x;
  const oz = -ground.at.y;
  const W = (ground.rows[0]?.length ?? 0) * ground.cell;
  const D = ground.rows.length * ground.cell;
  const stands = new Map<ModelKey, Stand[]>();
  const spans: Span[] = [];
  const puffs: Puff[] = [];
  const towns: Town[] = [];
  const map = new GroundMap(painted ? { x0: ox - MARGIN, z0: oz - MARGIN, x1: ox + W + MARGIN, z1: oz + D + MARGIN } : { x0: 0, z0: 0, x1: 2, z1: 2 });
  const put = (key: ModelKey, s: Stand): void => {
    const list = stands.get(key) ?? [];
    if (list.length === 0) stands.set(key, list);
    const within = s.x >= 0 && s.x < W && s.z >= 0 && s.z < D;
    list.push({ ...(within ? { cell: Math.floor(s.z / ground.cell) * 1000 + Math.floor(s.x / ground.cell) } : {}), ...s, x: s.x + ox, z: s.z + oz });
  };
  const cellOf = (x: number, z: number): number => Math.floor(z / ground.cell) * 1000 + Math.floor(x / ground.cell);
  const area = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0: x0 + ox, z0: z0 + oz, x1: x1 + ox, z1: z1 + oz });
  const cloth = (): string => rnd.of(CLOTH);
  const TREE_SHADE = { eucalyptus: 3, poplar: 2.5, neem: 7, shisham: 6.5, kikar: 5, pipal: 13, bush: 1.6 } as const;
  const tree = (name: keyof typeof TREE_SHADE, x: number, z: number, size = 1, cell?: number): void => {
    const s = size * rnd.span(0.82, 1.18);
    put(`tree.${name}`, { x, z, turn: rnd.span(0, 360), size: [s, s * rnd.span(0.92, 1.12), s], own: rnd.next(), ...(cell === undefined ? {} : { cell }) });
    map.shade(x + ox, z + oz, TREE_SHADE[name] * s, TREE_SHADE[name] * s, 0.42);
  };
  const person = (name: 'manWalks' | 'womanWalks' | 'loader' | 'womanBundle' | 'womanBends' | 'manWorks' | 'womanWorks' | 'sits', x: number, z: number, turn: number, more: Partial<Stand> = {}): void => {
    put(`person.${name}`, { x, z, turn, y: 0.06, size: rnd.span(0.93, 1.06), colour: cloth(), own: rnd.next(), ...more });
  };
  /** Somebody going from one place to another and back. Headings run clockwise from south, as turns do. */
  const walker = (name: 'manWalks' | 'womanWalks' | 'loader' | 'womanBundle', x0: number, z0: number, x1: number, z1: number, speed = 1.2, y = 0.06): void => {
    const way = Math.hypot(x1 - x0, z1 - z0);
    person(name, x0, z0, (Math.atan2(-(x1 - x0), z1 - z0) * 180) / Math.PI, { y, walk: [way, speed * rnd.span(0.85, 1.15), rnd.next(), 1.45] });
  };


  const drive = (key: ModelKey, x0: number, z0: number, x1: number, z1: number, speed: number, at: number): void => {
    const way = Math.hypot(x1 - x0, z1 - z0);
    const turn = (Math.atan2(-(x1 - x0), z1 - z0) * 180) / Math.PI;
    put(key, { x: x0, y: 0.1, z: z0, turn, colour: rnd.of(LIVERY), walk: [way, speed, at, 0] });
    puffs.push({ x: x0 + ox, y: 0.6, z: z0 + oz, way: [(-turn * Math.PI) / 180, way, speed, at], life: 5, size: 5.5, rise: 0.25, thick: 0.13, ink: [0.6, 0.47, 0.32], many: 6 });
  };

  const taken: Rect[] = [];
  const free = (x0: number, z0: number, x1: number, z1: number): boolean => taken.every((t) => x1 < t.x0 || x0 > t.x1 || z1 < t.z0 || z0 > t.z1);
  const settle = (r: Rect, names: readonly (keyof typeof HOUSES)[], lane: number, depth: number, fill: number, r2: Chance, wild = 1): void => {
    // Lanes here were walked before they were drawn: the whole settlement bends a little.
    // The bend dies away at its edge, where the road and the fields are straight.
    const seedX = r.x0 * 0.013;
    const bent = (x: number, z: number): [number, number] => {
      const edge = Math.min(1, Math.max(0, Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z)) / 70) * wild;
      return [x + edge * (13 * Math.sin(z / 61 + seedX) + 5 * Math.sin(z / 27 + x / 90)), z + edge * (19 * Math.sin(x / 97 + seedX) + 7 * Math.sin(x / 38 + z / 80))];
    };
    const askew = (x: number, z: number): number => { const [ax, az] = bent(x - 4, z); const [bx, bz] = bent(x + 4, z); return (Math.atan2(bz - az, bx - ax) * 180) / Math.PI; };
    let strip = 0;
    for (let z = r.z0 + 3; z + depth <= r.z1; strip += 1) {
      const south = strip % 2 === 1;
      let x = r.x0 + r2.span(0, 8);
      let sinceLane = 0;
      while (x < r.x1 - 8) {
        const name = r2.of(names);
        const h = HOUSES[name];
        if (x + h.w > r.x1) break;
        const [hx, hz] = bent(x + h.w / 2, south ? z + depth - h.d / 2 : z + h.d / 2);
        const skew = askew(x + h.w / 2, z);
        const corner = Math.min(hx - r.x0, r.x1 - hx) < 42 && Math.min(hz - r.z0, r.z1 - hz) < 42;
        if (free(x, z, x + h.w, z + depth) && r2.odds(corner ? fill * 0.45 : fill)) {
          put(`house.${name}`, { x: hx, z: hz + r2.span(-0.5, 0.5), turn: (south ? 0 : 180) + skew + r2.span(-1.2, 1.2), size: [r2.span(0.96, 1.02), r2.span(0.86, 1.14), r2.span(0.88, 1.02)], colour: r2.of(WASHES), own: r2.next() });
          map.shade(hx + ox, hz + oz, h.w, h.d, 0.62);
          if (h.kind !== 'town' && r2.odds(0.42)) tree(r2.of(['neem', 'neem', 'shisham', 'kikar']), hx + r2.span(-0.32, 0.32) * h.w, hz + (south ? 1 : -1) * h.d * 0.3, 0.72);
        } else if (free(x, z, x + h.w, z + depth) && h.kind !== 'town') {
          // An empty lot is never empty: fuel, straw, a tree with a bed under it.
          put(r2.of(['yard.fuelStack', 'yard.brickStack', 'yard.strawRick']), { x: hx - 3, z: hz - 3, turn: r2.span(0, 360), size: r2.span(0.8, 1.1) });
          tree(r2.of(['neem', 'shisham']), hx + 4, hz + 3, 1.05);
          if (r2.odds(0.5)) tree('kikar', hx - 4, hz + 5, 0.9);
        }
        x += h.w + 0.35;
        sinceLane += h.w;
        if (sinceLane > r2.span(62, 105)) { x += lane * 0.85; sinceLane = 0; }
      }
      z += depth + (south ? lane : 0.4);
      if (south) {
        const lz = z - lane / 2 + oz;
        const way: [number, number][] = [];
        for (let x = r.x0 - 6; x <= r.x1 + 6; x += 20) { const [bx, bz] = bent(x, lz - oz); way.push([bx + ox, bz + oz]); }
        map.path(way, lane, 'trodden', 0.9).path(way, lane * 0.3, 'wet', 0.4, 0.5);
        for (let i = 0; i < (r.x1 - r.x0) / 42; i += 1) {
          const wx = r2.span(r.x0, r.x1 - 40);
          const from = bent(wx, z - lane / 2);
          const to = bent(wx + r2.span(14, 30), z - lane / 2);
          if (r2.odds(0.6)) walker(r2.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), from[0], from[1], to[0], to[1], 1.1);
          else person(r2.of(['sits', 'womanWorks', 'manWalks']), from[0], from[1] + r2.span(-1.2, 1.2), r2.span(0, 360));
        }
      }
    }
    map.rect({ x0: r.x0 + ox, z0: r.z0 + oz, x1: r.x1 + ox, z1: r.z1 + oz }, 'green', 0.12, 16);
  };

  /** Straight track in its sleepers along a line, and the wire over it on masts. */
  const lay = (way: 'x' | 'z', a: number, b: number, at: number, y = TRACK_Y): void => {
    for (let t = a; t < b - 1; t += 12) put('mark.track', way === 'x' ? { x: t + 6, y, z: at } : { x: at, y, z: t + 6, turn: 90 });
  };
  /** Masts `off` metres to the side, with the wire over a track at `at`. */
  const wire = (way: 'x' | 'z', a: number, b: number, at: number, off = -3.1, skip?: (t: number) => boolean): void => {
    let last: number | null = null;
    for (let t = a + 27; t < b; t += 54) {
      if (skip?.(t)) continue;
      const turn = way === 'x' ? (off < 0 ? 0 : 180) : off < 0 ? -90 : 90;
      put('mark.railMast', way === 'x' ? { x: t, y: 0.4, z: at + off, turn } : { x: at + off, y: 0.4, z: t, turn });
      if (last !== null) for (const [y, sag] of [[7.3, 0.75], [6.05, 0.04]] as const) {
        spans.push(way === 'x' ? { from: [ox + last, y, oz + at], to: [ox + t, y, oz + at], sag, r: 0.011 } : { from: [ox + at, y, oz + last], to: [ox + at, y, oz + t], sag, r: 0.011 });
      }
      last = t;
    }
  };
  /** A road with its trees, walkers left to the caller. */
  const road = (g: Solid, way: 'x' | 'z', a: number, b: number, at: number, half: number, y = 0.1): void => { sweep(g, way, way === 'x' ? ox + a : oz + a, way === 'x' ? ox + b : oz + b, way === 'x' ? oz + at : ox + at, roadway(half, y), 11, 0.3); };

  return { rnd, ox, oz, W, D, stands, spans, puffs, towns, map, put, cellOf, area, cloth, tree, person, walker, drive, settle, taken, free, lay, wire, road };
}
