// One place on the GPU: its sheets, its land, its houses.
import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, FloatType, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, RedFormat, RGBAFormat, RGFormat, Scene, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform, type ShaderMaterial } from 'three';
import { catalogue, type CampaignState, type TravelView } from '../../engine/index';
import { SIZE } from '../../engine/layout';
import { CELL_METRES, isInside, type PlaceId, type RealGround, slopeAt } from '../../ground/real';
import { FAR, MOST, PIECE, SMALL } from './fabric';
import { cornerOf, metresOf, middleOf, siteOf, type Flat, type Site } from './frame';
import { groundMaterial, KEPT } from './ground';
import { sheetOf, STEEP, type Coast, type Sheet } from './sheet';
import { type Ghost, Hand, LINE_KINDS } from './placing';
import { Track } from './route';
import { type By, classOf, figuresFor, type Leg, legsOf, longest, OUT, shared, SIGN_OF, stretches, walkOf } from './travel';
import { Marks } from './marks';
import { riversIn } from './rivers';
import { along, evenly, routeOf } from './route';
import { type Item, Layout } from './stands';
import { mainStreets, STREETS } from './streets';
import { levelled, outsideOf, type Yard } from './yards';
import { Smoke } from './smoke';
import { HOME_KIND, shapeOf } from './stock';
import { CORNERS, FACES, townMaterial } from './town';
import { Trees } from './trees';
import { BUS, RAIL, ROAD, Traffic, Ways, type Way } from './ways';
import { Works } from './works';
import { Ghosts } from './ghost';
import { CITY, type Kit } from './kit';

/** A part of a town with streets of its own: the quarter it lies in, and its radius in metres. */
type Grown = readonly [quarter: string, metres: number];
/** What a town is like, beside how many live there: degrees its streets are turned, its lanes, towers and sheds as shares, and how high it grows. */
export interface Manner { turn: number; lanes: number; towers: number; sheds: number; high: number; by: number; stride: number; old?: readonly Grown[]; colonies?: readonly Grown[] }
export const MANNERS: Readonly<Record<PlaceId, Manner>> = {
  faridabad: {
    turn: -14, lanes: 0.08, towers: 0.06, sheds: 0.36, high: 1, by: 4, stride: 1,
    old: [['Old Faridabad', 1150], ['Ballabgarh', 1200], ['Tigaon', 900], ['Dhauj', 800]], colonies: [['Dabua and Jawahar Colony', 2300], ['Sarai Khwaja', 1800], ['Badkhal and Sainik Colony', 1200]],
  },
  malwa: { turn: 4, lanes: 0.2, towers: 0, sheds: 0.22, high: 0.7, by: 2, stride: 4 },
  mumbai: { turn: 9, lanes: 0.4, towers: 0.2, sheds: 0.25, high: 1, by: 4, stride: 1 },
  rewari: { turn: -6, lanes: 0.2, towers: 0, sheds: 0.25, high: 0.8, by: 4, stride: 1 },
};
/** Metres from the eye at which houses begin to rise, stand whole, are drawn with all their blocks, and with what is on the roofs. */
export const RISE = 15_000, WHOLE = 8000, FULL = 3200, FINE = 1100;

/** An old town or a colony, its middle counted along the streets. `old` is 1 for the one and -1 for the other. */
export interface Knot { x: number; z: number; metres: number; old: 1 | -1 }
/** Those of a place, as `uKnots` has them: at most eight. */
export function knotsOf(ground: RealGround, manner: Manner): Knot[] {
  const a = (manner.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), of = (list: readonly Grown[] = [], old: 1 | -1): Knot[] => list.flatMap(([name, metres]) => { const q = ground.quarters.find((o) => o.name === name); if (!q) return []; const x = metresOf(q.x), z = metresOf(q.y); return [{ x: x * c + z * s, z: -x * s + z * c, metres, old }]; });
  return [...of(manner.old, 1), ...of(manner.colonies, -1)].slice(0, 8);
}
/** Where the grid of the streets lies, as the shaders have it (STREETS in glsl.ts). */
export function streets(turn: number, knots: readonly Knot[] = []): { to(x: number, z: number): [number, number]; from(x: number, z: number): [number, number] } {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), { sin } = Math;
  const bent = (x: number, y: number): [number, number] => {
    let old = 0, colony = 0;
    for (const k of knots) { const t = Math.max(0, Math.min(1, (1 - ((x - k.x) ** 2 + (y - k.z) ** 2) / k.metres ** 2) / 0.7)), f = t * t * (3 - 2 * t); if (k.old > 0) old = Math.max(old, f); else colony = Math.max(colony, f); }
    return [
      sin(y * 0.00187 + 1.3) * 92 + sin(y * 0.00071 + x * 0.00042) * 150 + old * (sin(y * 0.0098 + 0.7) * 27 + sin(y * 0.021 + x * 0.004) * 6) + colony * (sin(y * 0.017 + 1.9) * 10 + sin(x * 0.006 + y * 0.011) * 11),
      sin(x * 0.00163 + 0.4) * 88 + sin(x * 0.00083 - y * 0.00037 + 2) * 140 + old * (sin(x * 0.0107 + 2.1) * 25 + sin(x * 0.019 - y * 0.005) * 6) + colony * (sin(x * 0.0155 + 0.3) * 11 + sin(y * 0.007 - x * 0.01) * 11),
    ];
  };
  return {
    to: (x, z) => { const u = x * c + z * s, v = -x * s + z * c, [bx, by] = bent(u, v); return [u + bx, v + by]; },
    from: (x, z) => { let u = x, v = z; for (let i = 0; i < 4; i += 1) { const [bx, by] = bent(u, v); u = x - bx; v = z - by; } return [u * c - v * s, u * s + v * c]; },
  };
}

const halves = (from: Float32Array): Uint16Array => { const out = new Uint16Array(from.length); for (let i = 0; i < from.length; i += 1) out[i] = DataUtils.toHalfFloat(from[i]!); return out; };
function smooth(t: DataTexture, mips: boolean): DataTexture { t.magFilter = LinearFilter; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t; }
function bytes(data: Uint8Array, wide: number, deep: number, soft: boolean): DataTexture { const t = new DataTexture(data, wide, deep, RedFormat, UnsignedByteType); t.unpackAlignment = 1; t.magFilter = soft ? LinearFilter : NearestFilter; t.minFilter = t.magFilter; t.needsUpdate = true; return t; }
export function numbers(data: Float32Array, wide: number, deep: number): DataTexture { const t = new DataTexture(data, wide, deep, RGBAFormat, FloatType); t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.needsUpdate = true; return t; }

/** Pieces of town that are in sight go into these each time the eye moves. */
class Pieces {
  readonly cells: Float32Array;
  readonly attribute: InstancedBufferAttribute;
  readonly geometry = new InstancedBufferGeometry();
  count = 0;
  constructor(blocks: number, room: number) {
    const index = new Uint16Array(blocks * FACES.length);
    for (let b = 0; b < blocks; b += 1) FACES.forEach((f, i) => { index[b * FACES.length + i] = b * CORNERS + f; });
    this.cells = new Float32Array(room * 2);
    this.attribute = new InstancedBufferAttribute(this.cells, 2).setUsage(35048);
    this.geometry.setIndex(new BufferAttribute(index, 1));
    this.geometry.setAttribute('iCell', this.attribute);
    this.geometry.instanceCount = 0;
  }
  add(x: number, y: number): void { if (this.count * 2 + 1 < this.cells.length) { this.cells[this.count * 2] = x; this.cells[this.count * 2 + 1] = y; this.count += 1; } }
  send(): void { this.geometry.instanceCount = this.count; this.attribute.clearUpdateRanges(); this.attribute.addUpdateRange(0, this.count * 2); this.attribute.needsUpdate = true; }
}

/** Where the box of figures may stand, from the building, in heights of a name: under it first. */
const SPOTS = [[0, 3.6], [4, 3.6], [-4, 3.6], [5, 5.6], [-5, 5.6], [0, 6], [5, -5], [-5, -5], [0, -6.5]] as const;

/** Hands that one line of a kind needs. */
const STAFF = new Map(catalogue().map((o) => [o.kind, o.staff]));

export class One {
  readonly site: Site;
  readonly sheet: Sheet;
  /** Its rivers as lines, in its own metres. */
  readonly rivers: readonly (readonly Flat[])[];
  readonly manner: Manner;
  /** What only this place has; everything else is shared by all. */
  readonly own: Record<string, IUniform>;
  readonly meshes: Mesh[] = [];
  /** Where something has been built and no house may stand: a byte for a quarter of a cell. */
  readonly clear: DataTexture;
  private readonly lattice: Float32Array;
  private readonly far = new Pieces(FAR, 2600);
  private readonly near = new Pieces(MOST, 420);
  private readonly fine = new Pieces(SMALL, 60);
  private readonly made: { dispose(): void }[] = [];
  private readonly houses: Mesh[] = [];
  private readonly works: Works;
  private readonly smoke: Smoke;
  private readonly ways: Ways;
  private readonly traffic: Traffic;
  private readonly trees: Trees;
  private readonly layout: Layout;
  /** Hook for the game's screens: what stands here and where, in metres of the place, as it was last told. Only to be read. */
  items: readonly Item[] = [];
  private readonly ghosts: Ghosts;
  private readonly avenues: readonly Way[];
  /** The land as it was before anything was laid on it, and how it is drawn now. */
  private heights: Float32Array;
  private readonly highs: DataTexture;
  /** For each cell the two quarters nearest to it, and for which quarters that was found. */
  private readonly whose: DataTexture;
  private settled = '';
  /** The yards the land was last levelled for, and the streets that are left between them. */
  private yards = '';
  private open: readonly Way[] = [];
  private readonly routes = new Map<string, Flat[]>();
  private readonly under = new Uint8Array(64 * 64);
  /** Where the quarters of the engine are, in metres of the place. */
  quarters: { q: number; name: string; at: Flat; people: number }[] = [];
  /** What the player holds over this place, once the engine has been heard. */
  hand: Hand | null = null;
  private state: CampaignState | null = null;

  constructor(readonly ground: RealGround, shared: Record<string, IUniform>, tables: { blocks: DataTexture; fittings: DataTexture }, kit: Kit, scene: Scene, coast?: Coast) {
    const manner = this.manner = MANNERS[ground.id], site = this.site = siteOf(ground), rivers = this.rivers = coast ? [] : riversIn(ground, site), sheet = this.sheet = sheetOf(ground, manner.by, coast, rivers), a = (manner.turn * Math.PI) / 180;
    const kinds = smooth(new DataTexture(sheet.kinds, sheet.cols, sheet.rows, RGBAFormat, UnsignedByteType), true), facts = smooth(new DataTexture(halves(sheet.facts), sheet.cols, sheet.rows, RGBAFormat, HalfFloatType), true);
    this.heights = sheet.heights;
    const high = this.highs = smooth(new DataTexture(halves(sheet.heights), ground.cols, ground.rows, RedFormat, HalfFloatType), false);
    this.clear = smooth(new DataTexture(new Uint8Array(ground.cols * ground.rows * 32), ground.cols * 4, ground.rows * 4, RGFormat, UnsignedByteType), false);
    this.clear.unpackAlignment = 1;
    this.whose = new DataTexture(new Uint8Array(ground.cols * ground.rows * 2).fill(255), ground.cols, ground.rows, RGFormat, UnsignedByteType);
    this.whose.unpackAlignment = 1;
    this.own = {
      uKinds: { value: kinds }, uFacts: { value: facts }, uHigh: { value: high }, uClear: { value: this.clear }, uShift: { value: new Vector3() }, uEye: { value: new Vector3() }, uCorner: { value: new Vector2(site.origin.x, site.origin.z) },
      uSheet: { value: new Vector4(sheet.west, sheet.north, sheet.cols * sheet.step, sheet.rows * sheet.step) }, uGrid: { value: new Vector4(site.wide, site.deep, Math.cos(a), Math.sin(a)) }, uTowns: { value: new Vector4(manner.lanes, manner.towers, manner.sheds, manner.high) },
      uKnots: { value: Array.from({ length: 8 }, (_, i) => { const k = knotsOf(ground, manner)[i]; return k ? new Vector4(k.x, k.z, 1 / k.metres, k.old) : new Vector4(0, 0, 0, 0); }) },
      uCity: { value: CITY[ground.id] }, uWhose: { value: this.whose }, uCore: { value: bytes(this.cores(), ground.cols, ground.rows, true) },
      uGrow: { value: new Vector2(RISE, WHOLE) },
      uKeep: { value: Array.from({ length: KEPT }, () => new Vector4()) }, uUnder: { value: bytes(this.under, 64, 64, false) }, uGhost: { value: new Vector4() }, uHand: { value: new Vector3() }, uQuarters: { value: Array.from({ length: SIZE.Q }, () => new Vector4()) },
    };
    const uniforms = { ...shared, ...this.own };
    const put = (g: BufferGeometry, m: ShaderMaterial, order: number): Mesh => {
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
      scene.add(mesh); this.meshes.push(mesh); this.made.push(g, m);
      return mesh;
    };
    put(this.land(manner.stride), groundMaterial(uniforms, kit, true, coast !== undefined), 1);
    const blocks = { uBlocks: { value: tables.blocks }, uHouses: { value: tables.blocks } }, houses = townMaterial({ ...uniforms, ...blocks }, kit, false, false), shade = townMaterial({ ...uniforms, ...blocks }, kit, true, false);
    this.houses.push(put(this.far.geometry, houses, 0), put(this.near.geometry, houses, 0), put(this.far.geometry, shade, 10), put(this.near.geometry, shade, 10), put(this.fine.geometry, townMaterial({ ...uniforms, uBlocks: { value: tables.fittings }, uHouses: { value: tables.blocks } }, kit, false, true), 0));
    this.made.push(this.whose, this.own.uCore!.value as DataTexture, kinds, facts, high, this.clear);
    this.lattice = this.pieces();
    this.works = new Works(scene, uniforms, (x, z) => this.high(x, z));
    this.smoke = new Smoke(scene, uniforms);
    this.ways = new Ways(scene, uniforms, true);
    this.traffic = new Traffic(scene, uniforms, true);
    this.trees = new Trees(scene, uniforms, site.wide, site.deep);
    this.ghosts = new Ghosts(scene, uniforms);
    const cell = (x: number, z: number): [number, number] => [Math.floor(x / CELL_METRES), Math.floor(z / CELL_METRES)], on = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < site.wide && z < site.deep;
    this.layout = new Layout({ wide: site.wide, deep: site.deep, rows: ground.rows, share: (k, x, z) => this.share(k, x, z), shore: (x, z) => this.shore(x, z), inside: (x, z) => isInside(ground, ...cell(x, z)), steep: (x, z) => on(x, z) && slopeAt(ground, ...cell(x, z)) > 1 }, ground.id.length * 131 + ground.cols);
    this.avenues = mainStreets({ wide: site.wide, deep: site.deep, town: (x, z) => this.share(0, x, z), dry: (x, z) => this.shore(x, z) < -50 }, ground.quarters.map((q) => ({ x: metresOf(q.x), z: metresOf(q.y) })), ground.cols).map((line, i) => ({ key: `street ${i}`, kind: STREETS, line, stage: 1, full: 0 }));
    this.open = this.avenues;
    this.ways.show(this.avenues);
    this.made.push(this.works, this.smoke, this.ways, this.traffic, this.trees, this.ghosts, this.own.uUnder!.value as DataTexture);
  }
  /** Shows what the engine says of this place. Call it after every turn, and after an act. */
  tell(state: CampaignState, name: string): void {
    this.state = state;
    this.travels = this.asked ? state.travel(name) : null;
    this.hand ??= new Hand(() => this.state!, name, this.ground.rows);
    const { rows } = this.ground, quarters = state.quarters(name), plots = state.plots(name), sites = state.sites(name);
    this.quarters = quarters.map((q) => ({ q: q.q, name: q.name, at: middleOf(rows, q.east, q.north), people: q.people }));
    const uq = this.own.uQuarters!.value as Vector4[];
    uq.forEach((v) => v.set(0, 0, 0, 0));
    for (const q of quarters) { const m = middleOf(rows, q.east, q.north); uq[q.q]!.set(m.x, m.z, this.overMark(q.q), 1); }
    this.nearest();
    const items = this.items = this.layout.items(quarters, state.works(name), plots, sites);
    const yards = items.flatMap((i): Yard[] => shapeOf(i.kind).yards.map((y) => {
      // Turned by less than a quarter it takes the square it lies in.
      const a = (i.turn * Math.PI) / 180, c = Math.cos(a) * i.size, s = Math.sin(a) * i.size, x = (y.x0 + y.x1) / 2, z = (y.z0 + y.z1) / 2, w = ((y.x1 - y.x0) * (i.size - Math.abs(s)) + (y.z1 - y.z0) * Math.abs(s)) / 2, d = ((y.z1 - y.z0) * (i.size - Math.abs(s)) + (y.x1 - y.x0) * Math.abs(s)) / 2, mx = i.x + x * c - z * s, mz = i.z + x * s + z * c;
      return { x0: mx - w, z0: mz - d, x1: mx + w, z1: mz + d };
    }));
    this.settle(yards);
    this.works.show(items);
    this.smoke.show(items);
    const laid: Way[] = state.lines(name).map((l) => ({ key: `${l.kind} ${l.from} ${l.to}`, kind: l.kind, line: this.route(l.from, l.to, l.kind === RAIL), stage: 1, full: l.room === 0 ? 0 : l.riders / l.room }));
    for (const s of sites) if (s.kind >= ROAD && s.kind <= RAIL) laid.push({ key: `site ${s.row}`, kind: s.kind, line: this.route(s.quarter, s.other, s.kind === RAIL), stage: Math.min(0.99, s.stage / 100), full: 0 });
    this.traffic.run(laid);
    // A main street that runs where a road, a rail or a works lies is not drawn twice: the houses give way to both alike.
    laid.unshift(...this.open);
    this.ways.show(laid);
    // No house stands where something was built, nor on a way.
    const data = this.clear.image.data as Uint8Array, wide = this.ground.cols * 4, step = CELL_METRES / 4;
    data.fill(0);
    const block = (x0: number, z0: number, x1: number, z1: number, what = 0): void => { for (let j = Math.max(0, Math.floor(z0 / step)); j < Math.min(rows * 4, Math.ceil(z1 / step)); j += 1) for (let i = Math.max(0, Math.floor(x0 / step)); i < Math.min(wide, Math.ceil(x1 / step)); i += 1) data[(j * wide + i) * 2 + what] = 255; };
    for (const y of yards) block(y.x0 + 20, y.z0 + 20, y.x1 - 20, y.z1 - 20);
    // Where a site has several yards the town goes on between them, and where there was none it grows there once they stand.
    for (const p of plots) if (p.kind <= HOME_KIND) { const c = cornerOf(rows, p.east, p.north, p.deep), several = shapeOf(p.kind).yards.length > 1; if (!several || p.standing) block(c.x, c.z, c.x + p.wide * CELL_METRES, c.z + p.deep * CELL_METRES, several ? 1 : 0); }
    for (const w of laid) if (w.kind !== BUS) for (let i = 0; i + 1 < w.line.length; i += 1) { const a = w.line[i]!, b = w.line[i + 1]!, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 40); for (let k = 0; k <= n; k += 1) { const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n; block(x - 8, z - 8, x + 8, z + 8); } }
    this.clear.needsUpdate = true;
    this.hand.look();
    this.show();
  }
  /** Lays the land level under the yards and leads the streets round them, when a yard has come or gone. */
  private settle(yards: readonly Yard[]): void {
    const key = yards.map((y) => `${Math.round(y.x0)} ${Math.round(y.z0)} ${Math.round(y.x1)} ${Math.round(y.z1)}`).join();
    if (key === this.yards) return;
    this.yards = key;
    this.heights = levelled(this.sheet.heights, this.ground.cols, this.ground.rows, yards);
    (this.highs.image.data as Uint16Array).set(halves(this.heights));
    this.highs.needsUpdate = true;
    this.open = this.avenues.flatMap((w) => outsideOf(w.line, yards).map((line, i) => ({ ...w, key: `${w.key} ${i}`, line })));
  }
  private tracks: readonly (readonly Flat[])[] = [];
  private readonly tracked = new Set<number>();
  /** The great railways, on the country sheet. A line of rail that the town builds runs on their bed where it can. */
  rail(lines: readonly (readonly Flat[])[]): void {
    const { site } = this, { x: ox, z: oz } = site.origin, near = (p: Flat): boolean => p.x > -2000 && p.z > -2000 && p.x < site.wide + 2000 && p.z < site.deep + 2000;
    this.tracks = lines.map((l) => l.map((p) => ({ x: p.x - ox, z: p.z - oz })).filter(near)).filter((l) => l.length > 1);
    for (const l of this.tracks) for (const p of evenly(l, CELL_METRES / 2)) this.tracked.add(this.stepAt(p.x, p.z));
  }
  private get stride(): number { return CELL_METRES * (this.site.wide > 100_000 ? 3 : 1); }
  private stepAt(x: number, z: number): number { return Math.floor(z / this.stride) * 4096 + Math.floor(x / this.stride); }
  /** The way between two quarters, found once. */
  private route(a: number, b: number, rail = false): Flat[] {
    const from = this.quarters.find((q) => q.q === Math.min(a, b))?.at, to = this.quarters.find((q) => q.q === Math.max(a, b))?.at;
    if (!from || !to) return [];
    const key = `${rail ? 'rail ' : ''}${from.x} ${from.z} ${to.x} ${to.z}`;
    let line = this.routes.get(key);
    if (!line) {
      const { site, ground } = this, step = this.stride, cost = (x: number, z: number): number => (this.shore(x, z) > -60 ? 7 : 1) + this.share(3, x, z) * 2.5 + this.share(1, x, z) * 1.4 + slopeAt(ground, Math.min(ground.cols - 1, Math.floor(x / CELL_METRES)), Math.min(ground.rows - 1, Math.floor(z / CELL_METRES))) * 2.4 - this.share(0, x, z) * 0.35;
      line = routeOf({ wide: site.wide, deep: site.deep, step, cost: rail ? (x, z) => (this.tracked.has(this.stepAt(x, z)) ? 0.3 : cost(x, z)) : cost }, from, to);
      if (rail) line = [from, ...along(evenly(line, CELL_METRES).slice(1, -1), this.tracks, step * 1.5), to];
      this.routes.set(key, line);
    }
    return a <= b ? line : [...line].reverse();
  }
  private readonly walks = new Map<string, Flat[]>();
  private walk(a: Flat, b: Flat): Flat[] {
    const key = `${a.x} ${a.z} ${b.x} ${b.z}`;
    let line = this.walks.get(key);
    if (!line) { if (this.walks.size > 4000) this.walks.clear(); this.walks.set(key, line = walkOf(this.state!.ground(this.hand!.at), a, b)); }
    return line;
  }
  /** Draws what is in the hand as it is now. */
  show(): void {
    const { hand, own } = this, h = own.uHand!.value as Vector3, g = hand?.ghost, d = hand?.drawn;
    h.set(g ? 1 : 0, g?.why === null ? 1 : 0, 0);
    if (g && hand) {
      const c = cornerOf(this.ground.rows, g.east, g.north, g.deep), spot = { x: c.x + CELL_METRES / 2, z: c.z + (g.deep - 0.5) * CELL_METRES };
      (own.uGhost!.value as Vector4).set(c.x, c.z, c.x + g.wide * CELL_METRES, c.z + g.deep * CELL_METRES);
      for (let j = 0; j < 64; j += 1) for (let i = 0; i < 64; i += 1) this.under[j * 64 + i] = g.cells[Math.floor((j / 64) * g.deep) * g.wide + Math.floor((i / 64) * g.wide)]!;
      (own.uUnder!.value as DataTexture).needsUpdate = true;
      this.ghosts.building(g, c, this.travelTo(g, spot));
    } else if (d && hand) {
      this.coming = null;
      const { kind } = LINE_KINDS[d.way], of = (q: number): Flat => this.quarters.find((x) => x.q === q)!.at, first = d.stops[0], last = d.stops.at(-1);
      // Between two quarters it shows the way it will take; before that, a straight thread.
      this.ghosts.line(d, kind, [...d.stops.flatMap((q, i) => (i > 0 ? this.route(d.stops[i - 1]!, q, kind === RAIL) : [])), ...(last === undefined ? [hand.middle, hand.middle] : d.to === null ? [of(last), hand.middle] : this.route(last, d.to, kind === RAIL))], first === undefined ? hand.middle : of(first));
    } else if (this.travels && hand) { this.coming = null; this.ghosts.ways(this.longest(this.travels)); return; } else { this.coming = null; this.ghosts.none(); }
    this.going = null;
  }
  private coming: { kind: number; legs: readonly Leg[]; /** What is walked and ridden, each stretch once. */ tracks: readonly { track: Track; of: number; by: By }[]; /** Ways nobody can go. */ barred: readonly Track[]; hands: readonly number[] | null; at: Flat; high: number } | null = null;
  /** The ways to the building in the hand, as lines. Those who share a stretch share its line. */
  private travelTo(g: Ghost, spot: Flat): Way[] {
    const legs = legsOf(g.ways), where = (q: number | null): Flat => (q === null ? { ...spot } : this.quarters.find((x) => x.q === q)!.at);
    // Crossed-out ways are for a spot that nobody reaches. Where some do, those who cannot have their grey mark and no line.
    const apart = legs.some((l) => !l.refused) ? [] : [...legs].sort((a, b) => a.minutes - b.minutes).slice(0, 3);
    // A walk goes round the water. A way that nobody can go is a straight dashed line.
    const ways = shared(legs).map((w) => ({ ...w, line: w.by === 'foot' || w.to === null ? this.walk(where(w.from), where(w.to)) : this.route(w.from, w.to, w.by === 'train') })).filter((w) => w.line.length > 1);
    const barred = apart.map((l) => [where(l.quarter), where(null)]);
    const tracks = ways.map((w) => ({ track: new Track(w.line), of: w.of, by: w.by }));
    const staff = (STAFF.get(g.kind) ?? 0) * g.lines;
    const m = this.hand!.middle;
    this.coming = { kind: g.kind, legs, tracks, barred: barred.map((l) => new Track(l)), hands: staff > 0 ? figuresFor(staff, legs, new Map(this.quarters.map((q) => [q.q, q.people]))) : null, at: m, high: this.high(m.x, m.z) };
    return [...barred.map((line, i): Way => ({ key: `barred ${i}`, kind: ROAD, line, stage: 1, full: 0, reach: OUT })), ...ways.sort((a, b) => b.of - a.of).map((w): Way => ({ key: `way ${w.from} ${w.to} ${w.by}`, kind: ROAD, line: w.line, stage: 1, full: 0, reach: w.of }))];
  }
  /** Whether a point of the picture lies on the name or the mark of a quarter, where nothing may pass over it. */
  private named(on: (x: number, y: number, z: number, out: [number, number]) => boolean, [x, y]: readonly [number, number], size: number): boolean {
    const { origin } = this.site, o: [number, number] = [0, 0];
    return this.quarters.some((q) => on(origin.x + q.at.x, 0, origin.z + q.at.z, o) && Math.abs(o[0] - x) < size * 3.6 && o[1] - y > -size * 1.3 && o[1] - y < size * 2.9);
  }
  /** Small signs that go along the ways, three to a stretch at most and none over a name. */
  private move(ways: readonly { track: Track; of: number; by: By }[], marks: Marks, on: (x: number, y: number, z: number, out: [number, number]) => boolean, size: number, time: number): void {
    const { origin } = this.site, out: [number, number] = [0, 0], step: [number, number, number, number] = [0, 0, 0, 0];
    ways.forEach((w, i) => {
      const [a, b] = [0, w.track.length].map((m) => { w.track.at(m, step); return on(origin.x + step[0], 0, origin.z + step[1], out) ? [out[0], out[1]] : [0, 0]; }) as [[number, number], [number, number]], many = Math.min(3, Math.floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / (size * 4)));
      for (let k = 0; k < many; k += 1) { w.track.at(w.track.length * ((time * 0.06 + k / many + i * 0.37) % 1), step); if (on(origin.x + step[0], this.high(step[0], step[1]), origin.z + step[1], out) && !this.named(on, out, size)) marks.mover(out[0], out[1], size * 0.92, w.of, w.by); }
    });
  }
  private markGoing(g: NonNullable<One['going']>, marks: Marks, on: (x: number, y: number, z: number, out: [number, number]) => boolean, size: number, time: number): void {
    const { origin } = this.site, out: [number, number] = [0, 0], step: [number, number, number, number] = [0, 0, 0, 0], kept: [number, number][] = [], h = size * 1.25;
    this.move(g.ways, marks, on, size, time);
    for (const m of g.marks) { if (!on(origin.x + m.at.x, this.high(m.at.x, m.at.z), origin.z + m.at.z, out)) continue; const x = Math.round(out[0]), y = Math.round(out[1] - size * 1.75); if (kept.some(([a, b]) => Math.abs(a - x) < Marks.wide(m.minutes, h) + 4 && Math.abs(b - y) < h * 1.5)) continue; kept.push([x, y]); marks.quarter(x, y, h, classOf(m.minutes), m.by, m.minutes); }
    // A train or bus with more people than places says so on its own line, where there is room for the sign.
    for (const l of g.packed) for (const k of [0.5, 0.38, 0.62, 0.26, 0.74]) {
      l.track.at(l.track.length * k, step);
      if (!on(origin.x + step[0], this.high(step[0], step[1]), origin.z + step[1], out)) continue;
      const x = Math.round(out[0]), y = Math.round(out[1]), w = Marks.packedWide(l.percent, h);
      if (this.named(on, out, size) || kept.some(([a, b]) => Math.abs(a - x) < (w + Marks.wide(60, h)) / 2 + 4 && Math.abs(b - y) < h * 1.8)) continue;
      kept.push([x, y]); marks.packed(x, y, h, l.bus, l.percent); break;
    }
  }
  /** Sets the marks of travel on the picture. `on` takes a point of the country sheet to it. */
  mark(marks: Marks, on: (x: number, y: number, z: number, out: [number, number]) => boolean, size: number, time: number): void {
    const t = this.coming, g = this.going;
    if (g) { this.markGoing(g, marks, on, size, time); return; }
    if (!t) return;
    const { origin } = this.site, out: [number, number] = [0, 0], step: [number, number, number, number] = [0, 0, 0, 0], kept: [number, number, number][] = [], h = size * 1.25, end: [number, number] = [0, 0];
    const there = on(origin.x + t.at.x, t.high, origin.z + t.at.z, end);
    // Those on the way first, so that the marks lie over them.
    for (const track of t.barred) { track.at(track.length / 2, step); if (on(origin.x + step[0], this.high(step[0], step[1]), origin.z + step[1], out)) marks.cross(out[0], out[1], size * 0.95); }
    this.move(t.tracks, marks, on, size, time);
    // The box stands where it covers least of the ways, and stays there until another spot is plainly better.
    const box: [number, number] = [0, 0];
    if (there) {
      const points: number[] = [];
      for (const track of [...t.tracks.map((w) => w.track), ...t.barred]) for (let k = 0; k <= 24; k += 1) { track.at((track.length * k) / 24, step); if (on(origin.x + step[0], 0, origin.z + step[1], out)) points.push(out[0], out[1]); }
      for (const q of this.quarters) if (on(origin.x + q.at.x, 0, origin.z + q.at.z, out)) for (const dx of [-2, 0, 2]) points.push(out[0] + dx * size, out[1], out[0] + dx * size, out[1] - size * 1.75);
      let least = Infinity, best = 0;
      SPOTS.forEach(([dx, dy], i) => { const x = end[0] + dx * size, y = end[1] + dy * size; let n = Math.hypot(dx, dy) * 0.12 - (i === this.spot ? 1.5 : 0); for (let k = 0; k < points.length; k += 2) if (Math.abs(points[k]! - x) < size * 5.6 && Math.abs(points[k + 1]! - y) < size * 1.5) n += 1; if (n < least) { least = n; best = i; } });
      this.spot = best;
      box[0] = Math.round(end[0] + SPOTS[best]![0] * size); box[1] = Math.round(end[1] + SPOTS[best]![1] * size);
      kept.push([box[0], box[1], size * (t.hands ? 10.5 : 2)]);
    }
    for (const l of [...t.legs].sort((a, b) => a.minutes - b.minutes)) {
      const a = this.quarters.find((q) => q.q === l.quarter)!.at, none = l.refused;
      if (!on(origin.x + a.x, this.high(a.x, a.z), origin.z + a.z, out)) continue;
      const x = Math.round(out[0]), y = Math.round(out[1] - size * 1.75), w = Marks.wide(none ? null : l.minutes, h);
      if (kept.some(([a_, b_, c_]) => Math.abs(a_ - x) < (c_ + w) / 2 + 4 && Math.abs(b_ - y) < h * 1.5)) continue;
      kept.push([x, y, w]);
      marks.quarter(x, y, h, classOf(l.minutes, l.refused), l.most, none ? null : l.minutes);
    }
    if (there) marks.hands(box[0], box[1], size * 1.35, t.hands, end[0], box[1] > end[1], t.kind);
  }
  /** Where people live and work now, and how they go. Worked out once after each turn or act, and only while somebody asks. */
  private travels: TravelView | null = null;
  private asked = false;
  private spot = 0;
  private going: { marks: { at: Flat; minutes: number; by: By }[]; ways: { track: Track; of: number; by: By }[]; /** Lines that carry more than they have places for, the fullest first. */ packed: { track: Track; bus: boolean; percent: number }[] } | null = null;
  private overMark(q: number): number { const h = this.travels?.residents.find((x) => x.q === q); return h && h.travel > 0 ? h.overMark / h.travel : 0; }
  /** Whether the look for travel is on: where those live who travel over the mark, and the largest of their journeys from home to work. */
  ask(on: boolean): void {
    if (on === this.asked || !this.state || !this.hand) return;
    this.asked = on;
    if (on) { this.travels = this.state.travel(this.hand.at); this.shares(); } else this.travels = null;
    this.show();
  }
  private shares(): void { for (const q of this.quarters) (this.own.uQuarters!.value as Vector4[])[q.q]!.z = this.overMark(q.q); }
  private longest({ flows }: TravelView): Way[] {
    const state = this.state!, lines = state.lines(this.hand!.at), quarters = state.quarters(this.hand!.at), where = (q: number): Flat => this.quarters.find((x) => x.q === q)!.at, ways = new Map<string, { line: Flat[]; of: number; by: By }>(), marks: { at: Flat; minutes: number; by: By }[] = [];
    for (const f of longest(flows)) {
      const legs = stretches(f, lines, quarters), of = Math.min(3, classOf(f.minutes));
      if (legs.length === 0) continue;
      for (const l of legs) { const key = `${l.from} ${l.to}`, was = ways.get(key); if (!was) ways.set(key, { line: l.by === 'foot' ? this.walk(where(l.from), where(l.to)) : this.route(l.from, l.to, l.by === 'train'), of, by: l.by }); else was.of = Math.max(was.of, of); }
      if (!marks.some((m) => m.at === where(f.home))) marks.push({ at: where(f.home), minutes: f.minutes, by: SIGN_OF[f.mode] });
    }
    const packed = lines.filter((l) => l.crushed > 0 && l.room > 0).sort((a, b) => b.riders / b.room - a.riders / a.room).map((l) => ({ track: new Track(this.route(l.from, l.to, l.kind === RAIL)), bus: l.kind !== RAIL, percent: Math.round((l.riders / l.room) * 100) }));
    this.going = { packed, marks, ways: [...ways.values()].map((w) => ({ track: new Track(w.line), of: w.of, by: w.by })) };
    return [...ways].map(([key, w]) => ({ key: `go ${key}`, kind: ROAD, line: w.line, stage: 1, full: 0, reach: w.of }));
  }
  /** Land that has to stay empty for a reason: danger, noise, flood. Nothing else may look like this. */
  keep(zones: readonly { x: number; z: number; metres: number }[]): void { const u = this.own.uKeep!.value as Vector4[]; u.forEach((v, i) => { const z = zones[i]; v.set(z?.x ?? 0, z?.z ?? 0, z?.metres ?? 0, 0); }); }
  /** What moves by itself. */
  step(time: number, distance: number): void {
    // Trains are drawn larger the farther one is, and not at all where they would be dust.
    const eye = this.own.uEye!.value as Vector3, near = Math.hypot(Math.max(-eye.x, eye.x - this.site.wide, 0), Math.max(-eye.z, eye.z - this.site.deep, 0));
    if (distance > 70_000 || near > distance * 3) { this.traffic.mesh.visible = false; return; }
    this.traffic.step(time, Math.max(1, Math.min(13, distance / 2100)));
  }
  private land(stride: number): BufferGeometry {
    const { site, sheet } = this, step = CELL_METRES * stride, line = (long: number, pad: number): number[] => [-pad, ...Array.from({ length: Math.round(long / step) + 1 }, (_, i) => i * step), long + pad];
    const xs = line(site.wide, sheet.west), zs = line(site.deep, sheet.north), at = new Float32Array(xs.length * zs.length * 3), index = new Uint32Array((xs.length - 1) * (zs.length - 1) * 6);
    zs.forEach((z, j) => xs.forEach((x, i) => { at.set([x, 0, z], (j * xs.length + i) * 3); }));
    for (let j = 0, n = 0; j + 1 < zs.length; j += 1) for (let i = 0; i + 1 < xs.length; i += 1, n += 6) { const a = j * xs.length + i, b = a + xs.length; index.set([a, b, a + 1, a + 1, b, b + 1], n); }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setIndex(new BufferAttribute(index, 1));
    return g;
  }
  /** Finds for each cell the two quarters nearest to it, when a quarter has come. To look for them at every point of the picture cost too much. */
  private nearest(): void {
    const key = this.quarters.map(({ q, at }) => `${q} ${at.x} ${at.z}`).join();
    if (key === this.settled) return;
    this.settled = key;
    const { cols, rows } = this.ground, data = this.whose.image.data as Uint8Array;
    for (let j = 0, i = 0; j < rows; j += 1) for (let k = 0; k < cols; k += 1, i += 2) {
      let a = Infinity, b = Infinity, first = 255, second = 255;
      for (const { q, at } of this.quarters) { const d = (at.x - (k + 0.5) * CELL_METRES) ** 2 + (at.z - (j + 0.5) * CELL_METRES) ** 2; if (d < a) { b = a; second = first; a = d; first = q; } else if (d < b) { b = d; second = q; } }
      data[i] = first; data[i + 1] = second;
    }
    this.whose.needsUpdate = true;
  }
  /** For each cell, how far it is to the middle of the nearest quarter: 255 stands for 20 km. */
  private cores(): Uint8Array {
    const { cols, rows, quarters } = this.ground, at = quarters.map((q) => ({ x: metresOf(q.x), z: metresOf(q.y) })), out = new Uint8Array(cols * rows);
    for (let j = 0, i = 0; j < rows; j += 1) for (let k = 0; k < cols; k += 1, i += 1) { let d = 4e8; for (const q of at) d = Math.min(d, (q.x - (k + 0.5) * CELL_METRES) ** 2 + (q.z - (j + 0.5) * CELL_METRES) ** 2); out[i] = Math.round((Math.sqrt(d) / 20_000) * 255); }
    return out;
  }
  /** The share of a kind (0 town, 1 trees, 2 open, 3 marsh) at a point of the place. */
  share(kind: number, x: number, z: number): number {
    const { sheet } = this, i = Math.floor((x + sheet.west) / sheet.step), j = Math.floor((z + sheet.north) / sheet.step);
    return i < 0 || j < 0 || i >= sheet.cols || j >= sheet.rows ? 0 : sheet.kinds[(j * sheet.cols + i) * 4 + kind]! / 255;
  }
  /** Metres to the shore, above nought in the water. */
  shore(x: number, z: number): number {
    const { sheet } = this, i = Math.floor((x + sheet.west) / sheet.step), j = Math.floor((z + sheet.north) / sheet.step);
    return i < 0 || j < 0 || i >= sheet.cols || j >= sheet.rows ? -1 : sheet.facts[(j * sheet.cols + i) * 4]!;
  }
  /** How high the land is drawn at a point. */
  high(x: number, z: number): number {
    const { cols, rows } = this.ground, { heights } = this, u = Math.max(0, Math.min(cols - 1.001, x / CELL_METRES - 0.5)), v = Math.max(0, Math.min(rows - 1.001, z / CELL_METRES - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * cols + i;
    return ((heights[k]! * (1 - a) + heights[k + 1]! * a) * (1 - b) + (heights[k + cols]! * (1 - a) + heights[k + cols + 1]! * a) * b) * STEEP;
  }
  /** Every piece of the grid of streets that has town in it, with its middle and its height. */
  private pieces(): Float32Array {
    const { site } = this, grid = streets(this.manner.turn, knotsOf(this.ground, this.manner)), ends = [[0, 0], [site.wide, 0], [0, site.deep], [site.wide, site.deep]].map(([x, z]) => grid.to(x!, z!)), lo = [0, 1].map((k) => Math.floor(Math.min(...ends.map((e) => e[k]!)) / PIECE) - 3), hi = [0, 1].map((k) => Math.ceil(Math.max(...ends.map((e) => e[k]!)) / PIECE) + 3), out: number[] = [];
    for (let j = lo[1]!; j < hi[1]!; j += 1) for (let i = lo[0]!; i < hi[0]!; i += 1) {
      const [x, z] = grid.from((i + 0.5) * PIECE, (j + 0.5) * PIECE);
      if (x < 0 || z < 0 || x > site.wide || z > site.deep) continue;
      if ([[0, 0], [95, 95], [-95, 95], [95, -95], [-95, -95]].some(([a, b]) => this.share(0, x + a!, z + b!) > 0.34)) out.push(i, j, x, this.high(x, z), z);
    }
    return Float32Array.from(out);
  }
  /** Puts the place where it lies from the eye and finds the pieces of town in sight. `all` takes map metres round what the eye looks at to the picture. */
  turn(at: Flat, over: { x: number; y: number; z: number }, all: Matrix4): void {
    const { origin, wide, deep } = this.site, sx = origin.x - at.x, sz = origin.z - at.z, eye = this.own.uEye!.value as Vector3;
    (this.own.uShift!.value as Vector3).set(sx, 0, sz);
    eye.set(over.x - sx, over.y, over.z - sz);
    const { far, near, fine, lattice } = this;
    far.count = 0; near.count = 0; fine.count = 0;
    const off = Math.max(-eye.x, eye.x - wide, -eye.z, eye.z - deep, 0);
    if (off < RISE && eye.y < RISE) {
      const e = all.elements, R = 240;
      for (let k = 0; k < lattice.length; k += 5) {
        const x = lattice[k + 2]!, y = lattice[k + 3]!, z = lattice[k + 4]!, away = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
        if (away > RISE) continue;
        const X = x + sx, Z = z + sz, w = e[3]! * X + e[7]! * y + e[11]! * Z + e[15]!, r = R * 4.3;
        if (w < -R) continue;
        const cx = e[0]! * X + e[4]! * y + e[8]! * Z + e[12]!, cy = e[1]! * X + e[5]! * y + e[9]! * Z + e[13]!;
        if (cx > w + r || cx < -w - r || cy > w + r || cy < -w - r * 1.6) continue;
        (away < FULL ? near : far).add(lattice[k]!, lattice[k + 1]!);
        if (away < FINE) fine.add(lattice[k]!, lattice[k + 1]!);
      }
      far.send(); near.send(); fine.send();
    }
    const counts = [far.count, near.count, far.count, near.count, fine.count];
    this.houses.forEach((m, i) => { m.visible = counts[i]! > 0; });
    // A place nobody can see costs nothing.
    const seen = this.seen = this.inSight(all, sx, sz);
    this.meshes[0]!.visible = seen;
    this.works.visible = seen && over.y < 600_000;
    this.works.turn(eye, { x: sx, z: sz }, all);
    this.smoke.visible = seen && over.y < 260_000;
    if (!seen) this.ways.mesh.visible = false; else this.ways.mesh.visible = (this.ways.mesh.geometry.index?.count ?? 0) > 0 && over.y < 500_000;
    this.trees.turn(eye, { x: sx, z: sz }, all);
  }
  seen = true;
  private inSight(all: Matrix4, sx: number, sz: number): boolean {
    const { west, north } = this.sheet, { wide, deep } = this.site, e = all.elements, out = [0, 0, 0, 0, 0];
    for (const x of [-west, wide + west]) for (const z of [-north, deep + north]) {
      const X = x + sx, Z = z + sz, w = e[3]! * X + e[11]! * Z + e[15]!, a = e[0]! * X + e[8]! * Z + e[12]!, b = e[1]! * X + e[9]! * Z + e[13]!;
      if (a > w) out[0]! += 1; if (a < -w) out[1]! += 1; if (b > w) out[2]! += 1; if (b < -w) out[3]! += 1; if (w < 0) out[4]! += 1;
    }
    return out.every((n) => n < 4);
  }
  dispose(): void { for (const m of this.meshes) m.removeFromParent(); for (const m of this.made) m.dispose(); }
}
