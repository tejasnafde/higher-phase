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
import { COATS, type CountryName } from './models/country';
import { WASHES as FLAT_WASHES, type HomeName } from './models/homes';
import { stirred } from './models/campaign';
import { pieceOf, type PieceKey } from './models/pieces';
import type { TreeName } from './models/trees';
import type { Rect } from './place';
import type { Relief } from './relief';
import type { Parcel } from './plain/parcels';
import { HOUSES, type ModelKey } from './registry';
import type { Stand } from './scatter';
import type { Solid, P3 } from './solid';

/** One source of dust or smoke. */
export interface Puff { x: number; y: number; z: number; /** What it rises from, when that is turned with the land. */ about?: readonly [number, number]; way?: readonly [number, number, number, number]; life: number; size: number; rise: number; thick: number; ink: readonly [number, number, number]; many: number; /** It rises only between these times of the year, from 0 to 4. */ when?: readonly [number, number] }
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
  /** The land, where it is not flat. What stands on it is lifted already; fields are laid over it when they are drawn. */
  hills?: Hilly;
  /** Water with a shore of its own. */
  sheets?: readonly Sheet[];
  /** Pieces of open sea for which the land makes way. */
  floods?: readonly Rect[];
  /** Places out in the country where people live, round which nothing is sown. */
  towns?: readonly Town[];
}
/** Water as triangles: places, and how near the bank. */
export interface Sheet { pos: readonly number[]; uv: readonly number[]; index?: readonly number[]; /** Of a reef: uv.x says how shallow it is, from 0 to 1. */ kind: 'sea' | 'reef' | 'river' | 'canal' }
/** Land with height: its surface, the corner it is measured from, and what it is made of. */
export interface Hilly {
  relief: Relief;
  ox: number;
  oz: number;
  /** Heights for whoever moves, and where they are asked for: metres from the corner. */
  way(x: number, z: number): number;
  /** The same for trains; null off the line. */
  rail?(x: number, z: number): number | null;
  over: Rect;
  /** How the squares of the survey are bent on the land: from a place on them to where it is drawn, and back. */
  bent?: { to(x: number, z: number): readonly [number, number]; from(x: number, z: number): readonly [number, number] };
  /** The rock under it, and how much of a steep slope it takes. */
  rock: string;
  bare: number;
  /** Metres between which the snow begins to lie, and how much of it lies on roofs. */
  snow?: { from: number; to: number; roofs: number };
}
/** From where something is drawn to where it lies on the squares, both on the map. */
export const unbent = (h: Hilly | undefined): ((x: number, z: number) => readonly [number, number]) | undefined => {
  const b = h?.bent;
  if (!h || !b) return undefined;
  return (x, z) => { const [p, q] = b.from(x - h.ox, z - h.oz); return [p + h.ox, q + h.oz]; };
};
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
  { from: [b + 9, 0], to: [b + 4.4, 0.42], colour: '#6e6a45', surface: 'grass' }, { from: [b + 4.4, 0.42], to: [b + 2.1, TRACK_Y], colour: '#8a7f76', surface: 'ballast' }, { from: [b + 2.1, TRACK_Y], to: [a - 2.1, TRACK_Y], colour: '#857a70', surface: 'ballast' },
  { from: [a - 2.1, TRACK_Y], to: [a - 4.4, 0.42], colour: '#8a7f76', surface: 'ballast' }, { from: [a - 4.4, 0.42], to: [a - 9, 0], colour: '#6e6a45', surface: 'grass' },
];

/** A plan that can stand along a lane: one of the houses of the grain line, or a home of the campaign. */
export type Plan = keyof typeof HOUSES | `home.${HomeName | CountryName}`;
interface Lot { key: ModelKey; w: number; d: number; town: boolean; washes: readonly string[]; grows: readonly [low: number, high: number] }
const lots = new Map<Plan, Lot>();
export function lotOf(name: Plan): Lot {
  let lot = lots.get(name);
  if (!lot) {
    if (name.startsWith('home.')) {
      const p = pieceOf(name as PieceKey);
      const own = name.slice(5);
      lot = { key: name as PieceKey, w: p.w, d: p.d, town: false, washes: COATS[own as CountryName] ?? FLAT_WASHES[own as HomeName] ?? ['#ffffff'], grows: [0.93, 1.09] };
    } else { const h = HOUSES[name as keyof typeof HOUSES]; lot = { key: `house.${name as keyof typeof HOUSES}`, w: h.w, d: h.d, town: h.kind === 'town', washes: WASHES, grows: [0.78, 1.24] }; }
    lots.set(name, lot);
  }
  return lot;
}
/** What grows and lies about between houses: on a square, in a yard, on an empty lot. */
export interface Growth { square: readonly TreeName[]; yard: readonly TreeName[]; lot: readonly TreeName[]; low: TreeName; heaps: readonly ModelKey[] }
const MALWA: Growth = { square: ['pipal', 'neem', 'neem'], yard: ['neem', 'neem', 'shisham', 'kikar'], lot: ['neem', 'shisham'], low: 'kikar', heaps: ['yard.fuelStack', 'yard.brickStack', 'yard.strawRick'] };
/** Metres of shade under each tree as it is made. */
const TREE_SHADE: Readonly<Record<TreeName, number>> = {
  eucalyptus: 3, poplar: 2.5, neem: 7, shisham: 6.5, kikar: 5, pipal: 13, bush: 1.6, spruce: 5, larch: 4, pine: 5, birch: 4, birchBare: 2, oak: 10, lime: 6.5, cypress: 1.8, coconut: 5, datePalm: 5, banana: 3, acacia: 8, baobab: 7,
};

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
  const tree = (name: TreeName, x: number, z: number, size = 1, cell?: number): void => {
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

  /** A piece of the campaign with all that belongs to it: who works there, its trees, its smoke. */
  const piece = (key: PieceKey, s: Stand): void => {
    const p = pieceOf(key);
    put(key, s);
    const a = ((s.turn ?? 0) * Math.PI) / 180;
    const to = (x: number, z: number): { x: number; z: number } => ({ x: s.x + x * Math.cos(a) - z * Math.sin(a), z: s.z + x * Math.sin(a) + z * Math.cos(a) });
    for (const d of p.dress ?? []) put(d.key as ModelKey, { ...to(d.x, d.z), y: (s.y ?? 0) + (d.y ?? 0), turn: (d.turn ?? 0) + (s.turn ?? 0), size: d.size ?? 1, colour: d.colour ?? '#ffffff', own: rnd.next(), about: [s.x + ox, s.z + oz], ...stirred(d, s), ...(s.cell === undefined ? {} : { cell: s.cell }) });
    if (!s.idle) for (const u of p.plumes ?? []) { const q = to(u.x, u.z); puffs.push({ x: q.x + ox, y: u.y + (s.y ?? 0), z: q.z + oz, about: [s.x + ox, s.z + oz], life: u.life, size: u.size, rise: u.rise, thick: u.thick, ink: u.ink, many: u.many }); }
  };
  const taken: Rect[] = [];
  const free = (x0: number, z0: number, x1: number, z1: number): boolean => taken.every((t) => x1 < t.x0 || x0 > t.x1 || z1 < t.z0 || z0 > t.z1);
  const settle = (r: Rect, names: readonly Plan[], lane: number, depth: number, fill: number, r2: Chance, wild = 1, growth: Growth = MALWA): void => {
    // Lanes here were walked before they were drawn: the whole settlement bends a little.
    // The bend dies away at its edge, where the road and the fields are straight.
    const seedX = r.x0 * 0.013;
    const bent = (x: number, z: number): [number, number] => {
      const edge = Math.min(1, Math.max(0, Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z)) / 70) * wild;
      return [x + edge * (13 * Math.sin(z / 61 + seedX) + 5 * Math.sin(z / 27 + x / 90)), z + edge * (15 * Math.sin(x / 97 + seedX) + 6 * Math.sin(x / 38 + z / 80))];
    };
    // It grew ward by ward, and each ward faced its own well: some rows run one way, some the other.
    const wards: Rect[] = [];
    const divide = (w: Rect): void => {
      const [dx, dz] = [w.x1 - w.x0, w.z1 - w.z0];
      const least = depth * 2 + 1;
      const long = Math.max(dx, dz);
      if (long < Math.max(88, depth * 6) + r2.span(0, 45) || long < least * 2 + lane) { wards.push(w); return; }
      const at = r2.span(0.36, 0.64) * long;
      const gap = lane * r2.span(0.5, 1.1);
      const cut = dx > dz ? w.x0 + at : w.z0 + at;
      map.path(Array.from({ length: 9 }, (_, i): [number, number] => { const [bx, bz] = dx > dz ? bent(cut, w.z0 + (dz * i) / 8) : bent(w.x0 + (dx * i) / 8, cut); return [bx + ox, bz + oz]; }), lane * 1.3, 'trodden', 0.95);
      if (dx > dz) { divide({ ...w, x1: cut - gap }); divide({ ...w, x0: cut + gap }); } else { divide({ ...w, z1: cut - gap }); divide({ ...w, z0: cut + gap }); }
    };
    divide({ x0: r.x0, z0: r.z0 + 3, x1: r.x1, z1: r.z1 });
    for (const w of wards) {
      const [dx, dz] = [w.x1 - w.x0, w.z1 - w.z0];
      const cross = r2.odds(dx > dz ? 0.3 : 0.7);
      const [run, deep] = cross ? [dz, dx] : [dx, dz];
      /** From along the rows and across them to the ground. */
      const to = (u: number, v: number): [number, number] => (cross ? [w.x0 + v, w.z0 + u] : [w.x0 + u, w.z0 + v]);
      // Rows stand back to back in pairs, with a lane after each pair; a row may be left over at the end.
      const pair = depth * 2 + 0.4;
      const whole = Math.floor((deep + lane) / (pair + lane));
      const odd = deep - whole * (pair + lane) >= depth - 1 ? 1 : 0;
      const strips = Math.max(1, whole * 2 + odd);
      const lanes = Math.ceil(strips / 2) - 1;
      const slack = lanes > 0 ? Math.min(lane * 0.8, Math.max(0, deep - whole * pair - odd * depth - lanes * lane) / lanes) : 0;
      // In some wards a square is left open, with its tree.
      const square = run > 75 && deep > depth * 4 && r2.odds(0.55) ? { u: run * r2.span(0.35, 0.65), v: deep * r2.span(0.3, 0.7), r: r2.span(12, 19) } : null;
      if (square) { const [x, z] = bent(...to(square.u, square.v)); tree(r2.of(growth.square), x, z, 0.85); map.disc(x + ox, z + oz, square.r, 'trodden', 0.9, 8); for (let i = 0; i < 4; i += 1) person(r2.of(['sits', 'sits', 'womanWalks']), x + r2.span(-6, 6), z + r2.span(-6, 6), r2.span(0, 360)); }
      for (let strip = 0; strip < strips; strip += 1) {
        const back = strip % 2 === 1;
        const v0 = Math.floor(strip / 2) * (pair + lane + slack) + (back ? depth + 0.4 : 0);
        let u = r2.span(0, 9);
        while (u < run - 8) {
          const name = r2.of(names);
          const h = lotOf(name);
          if (u + h.w > run) break;
          const mid = back ? v0 + depth - h.d / 2 : v0 + h.d / 2;
          const [fx, fz] = to(u + h.w / 2, mid);
          const [hx, hz] = bent(fx, fz);
          const [ax, az] = bent(...to(u + h.w / 2 - 4, mid));
          const [bx, bz] = bent(...to(u + h.w / 2 + 4, mid));
          const skew = (Math.atan2(cross ? -(bx - ax) : bz - az, cross ? bz - az : bx - ax) * 180) / Math.PI;
          const [c0x, c0z] = to(u, v0);
          const [c1x, c1z] = to(u + h.w, v0 + depth);
          const open = free(c0x, c0z, c1x, c1z) && !(square && Math.hypot(u + h.w / 2 - square.u, mid - square.v) < square.r + h.w * 0.4);
          const corner = Math.min(hx - r.x0, r.x1 - hx) < 42 && Math.min(hz - r.z0, r.z1 - hz) < 42;
          if (open && r2.odds(corner ? fill * 0.45 : fill)) {
            // The front faces the lane: rows along x face south or north, the others west or east.
            put(h.key, { x: hx, z: hz, turn: (cross ? (back ? 270 : 90) : back ? 0 : 180) + skew + r2.span(-1.6, 1.6), size: [r2.span(0.95, 1.02), r2.span(...h.grows), r2.span(0.84, 1.02)], colour: r2.of(h.washes), own: r2.next() });
            map.shade(hx + ox, hz + oz, cross ? h.d : h.w, cross ? h.w : h.d, 0.62);
            if (!h.town && r2.odds(0.36)) { const [tu, tv] = [r2.span(-0.32, 0.32) * h.w, (back ? 1 : -1) * h.d * 0.3]; tree(r2.of(growth.yard), hx + (cross ? tv : tu), hz + (cross ? tu : tv), r2.span(0.55, 0.85)); }
          } else if (open && !h.town) {
            // An empty lot is never empty: fuel, straw, a tree with a bed under it.
            put(r2.of(growth.heaps), { x: hx - 3, z: hz - 3, turn: r2.span(0, 360), size: r2.span(0.8, 1.1) });
            tree(r2.of(growth.lot), hx + 4, hz + 3, 1.05);
            if (r2.odds(0.5)) tree(growth.low, hx - 4, hz + 5, 0.9);
          }
          u += h.w + (r2.odds(0.07) ? lane * 0.9 : 0.35);
        }
        if (!back || strip >= strips - 1) continue;
        const lv = v0 + depth + (lane + slack) / 2;
        const way: [number, number][] = [];
        for (let t = 0; t <= run + 1; t += 16) { const [bx, bz] = bent(...to(Math.min(t, run), lv)); way.push([bx + ox, bz + oz]); }
        map.path(way, lane, 'trodden', 0.9).path(way, lane * 0.3, 'wet', 0.4, 0.5);
        for (let i = 0; i < run / 36; i += 1) {
          const wu = r2.span(4, Math.max(5, run - 34));
          const from = bent(...to(wu, lv));
          const end = bent(...to(wu + r2.span(14, 30), lv));
          if (r2.odds(0.6)) walker(r2.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), from[0], from[1], end[0], end[1], 1.1);
          else person(r2.of(['sits', 'womanWorks', 'manWalks']), from[0] + r2.span(-1.2, 1.2), from[1] + r2.span(-1.2, 1.2), r2.span(0, 360));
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

  return { rnd, ox, oz, W, D, stands, spans, puffs, towns, map, put, cellOf, area, cloth, tree, person, walker, drive, piece, settle, taken, free, lay, wire, road };
}
