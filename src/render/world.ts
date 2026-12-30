// The whole corridor on the stage: the land, four districts, and the country
// and the railway between them. What the camera opens on is put up first; the
// rest follows a few milliseconds at a time.
import type { Frame } from '../shared/net';
import type { GroundDef, MapDef, StretchState } from '../shared/works';
import { lowPlace, RUINED } from './breach';
import { District } from './district';
import { layCountry, layingLines, layLines, stationsOf } from './grounds/country';
import { layHarbour } from './grounds/harbour';
import { layJunction } from './grounds/junction';
import { layWorks } from './grounds/works';
import { layMade, madeOf, reachOf } from './grounds/made';
import { lookOf } from './grounds/made/lay';
import type { Look } from './grounds/made/looks';
import { Fleet } from './fleet';
import { Land } from './land';
import type { Layout, Town } from './lay';
import { Network, Way } from './network';
import { builtKey } from './models/built';
import { modelOf } from './registry';
import { Palette } from './palette';
import { GRADES } from './pace';
import { groundRect, type Flat, type Rect } from './place';
import { NearCrop } from './plain/crop';
import { layPlain } from './plain/layout';
import { ParcelMap } from './plain/parcels';
import { unbent } from './lay';
import { clearOf } from './rails';
import { Sites } from './sites';
import { SHEET } from './region';
import type { Year } from './season';
import type { Stand } from './scatter';
import type { Stage } from './stage';

/** How far the country is drawn field by field round each ground. Together they cover the corridor without overlap. */
const COUNTRY: Readonly<Record<string, Rect>> = {
  plain: { x0: -9700, z0: -14600, x1: 2700, z1: -3400 },
  works: { x0: 2700, z0: -7600, x1: 11200, z1: 3600 },
  junction: { x0: -6200, z0: -3400, x1: 2700, z1: 6400 },
  harbour: { x0: -11200, z0: 6400, x1: 200, z1: 9400 },
};
/** What is left of a rectangle round a ground. */
function around(outer: Rect, r: Rect): Rect[] {
  return [{ x0: outer.x0, z0: outer.z0, x1: outer.x1, z1: r.z0 }, { x0: outer.x0, z0: r.z1, x1: outer.x1, z1: outer.z1 }, { x0: outer.x0, z0: r.z0, x1: r.x0, z1: r.z1 }, { x0: r.x1, z0: r.z0, x1: outer.x1, z1: r.z1 }];
}
/** All that the lines of a map run over. */
function corridor(map: MapDef, net: Network): Rect {
  if (map.grounds.some((g) => g.key in COUNTRY)) return { x0: -9700, z0: -10000, x1: 7600, z1: 11500 };
  const all = [...net.lines.flat(), ...map.grounds.flatMap((g) => { const r = groundRect(g); return [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z1 }]; })];
  return all.reduce((r, p) => ({ x0: Math.min(r.x0, p.x), z0: Math.min(r.z0, p.z), x1: Math.max(r.x1, p.x), z1: Math.max(r.z1, p.z) }), { x0: 0, z0: 0, x1: 0, z1: 0 });
}
/** Milliseconds of a frame that may go into putting things up. */
const SLICE = 5;

export class World {
  /** Wheat heaped in the open on the Plain, for the covers when it rains. */
  private readonly heaps: Stand[] = [];
  readonly palette: Palette;
  readonly network: Network;
  readonly districts = new Map<string, District>();
  readonly land: Land;
  readonly fleet: Fleet;
  private readonly sites: Sites;
  private readonly crop: NearCrop;
  private readonly todo: Generator<void>[] = [];
  /** How far the land stays plain round each ground: to the edge of its fields, or only round the ground when they are not drawn. */
  private readonly reaches: { i: number; key: string; near: Rect; far: Rect; is: boolean | null }[] = [];
  /** The time of year that the fields and those who work in them were last told. */
  private at = Number.NaN;
  private lines: District | null = null;
  /** The time of year and the colours of the first made ground. */
  readonly look: Pick<Look, 'year' | 'far' | 'lush'> | null;
  private linesAre = '';
  private states: readonly StretchState[] = [];
  private readonly everywhere: Rect;
  /** Where water has been over the fields. */
  private spoilt: Town[] = [];
  private done = 0;
  /** The towns by the stations; nothing is sown where they stand. */
  private readonly stations: Town[];
  constructor(private readonly stage: Stage, private readonly map: MapDef) {
    this.palette = new Palette(stage);
    this.land = new Land(stage, Math.max(1, map.grounds.length));
    this.network = new Network(map);
    const first = map.grounds.map(madeOf).find((m) => m !== null);
    this.look = first ? lookOf(first) : null;
    this.everywhere = corridor(map, this.network);
    this.stations = stationsOf(map, this.network).flatMap((s) => [-1, 0, 1].map((k): Town => ({ x: s.at.x + s.heading.x * k * 260 - s.heading.z * 190, z: s.at.z + s.heading.z * k * 260 + s.heading.x * 190, r: 170 })));
    // Nor in the low places by the line, where the water comes.
    for (const s of map.stretches) for (const share of [0.25, 0.5]) { const way = new Way(this.network.lines[s.id] as Flat[]); this.stations.push({ ...way.at(way.length * share, { x: 0, z: 0 }), r: 46 }); }
    this.fleet = new Fleet(stage, this.palette, this.network);
    this.crop = new NearCrop(stage, this.palette.pair('stalks').picture);
    this.sites = new Sites(stage, this.palette, map, this.network, this.districts, this.todo, this.crop, this.heaps);
    for (const g of map.grounds) this.todo.push(this.raise(g));
    // The country between them is that of the grain line.
    if (map.grounds.some((g) => g.key in COUNTRY)) this.todo.splice(1, 0, this.between());
    this.todo.push(this.ready());
  }
  /** How much of what is to be put up stands, 0 to 1. */
  get share(): number { return this.done / Math.max(1, this.done + this.todo.length); }
  /** Puts the lines and buildings of a state on the list, so that they stand with the rest. */
  begin(frame: Frame): void {
    this.lay(frame.state.works?.stretches ?? []);
    this.sites.take(frame);
  }
  /** Whether everything stands. */
  get whole(): boolean { return this.todo.length === 0; }

  private *raise(ground: GroundDef): Generator<void> {
    if (!(ground.key in COUNTRY)) { yield* this.raiseMade(ground); return; }
    const outer = COUNTRY[ground.key] ?? groundRect(ground);
    const country = ground.key === 'harbour' ? [outer] : around(outer, groundRect(ground));
    const lay: Record<string, () => Layout> = {
      plain: () => layPlain(ground, this.network), works: () => layWorks(ground, this.network, country), junction: () => layJunction(ground, this.network, country), harbour: () => layHarbour(ground, this.network, country),
    };
    const plan = lay[ground.key]?.();
    if (!plan) return;
    if (ground.id !== 0) yield;
    if (ground.key === 'plain') this.heaps.push(...(plan.stands.get('mandi.heap') ?? []));
    clearOf(plan, this.network.lines, this.stations);
    const i = this.map.grounds.indexOf(ground);
    const own = groundRect(ground);
    this.reaches.push({ i, key: ground.key, near: ground.key === 'harbour' ? { ...outer, z1: own.z1 + 1200 } : outer, far: ground.key === 'harbour' ? { ...own, x0: own.x0 - 700, z0: own.z0 - 1100, z1: own.z1 + 1200 } : own, is: null });
    this.land.paint(i, plan.map);
    for (const w of plan.water) if (w.sea) this.land.flood(w);
    if (ground.id !== 0) yield;
    const district = new District(this.stage, this.palette, outer);
    this.districts.set(ground.key, district);
    district.spoil(this.spoilt);
    yield* district.raise(plan);
    district.turn(Number.isNaN(this.at) ? 0 : this.at);
    if (plan.parcels.near.length > 0) this.crop.sow(new ParcelMap(plan.parcels.near, plan.map.area));
  }
  /** A ground made from a kind and a seed, with its hills and its water. */
  private *raiseMade(ground: GroundDef): Generator<void> {
    const made = madeOf(ground);
    if (!made) return;
    if (ground.id !== 0) yield;
    const laid = layMade(made, this.network.lines);
    const plan = laid.layout;
    clearOf(plan, this.network.lines, this.stations);
    const i = this.map.grounds.indexOf(ground);
    const area = reachOf(laid);
    this.reaches.push({ i, key: ground.key, near: area, far: groundRect(ground), is: null });
    this.land.paint(i, plan.map);
    if (plan.hills) this.land.raise(i, plan.hills);
    for (const r of plan.floods ?? []) this.land.flood(r);
    yield;
    const district = new District(this.stage, this.palette, area);
    this.districts.set(ground.key, district);
    yield* district.raise(plan);
    district.turn(Number.isNaN(this.at) ? 0 : this.at);
    if (plan.parcels.near.length > 0) this.crop.sow(new ParcelMap(plan.parcels.near, plan.map.area, 2, unbent(plan.hills)));
    // The lines were laid on flat land; now there is a hill or a valley under them.
    const { states } = this;
    this.linesAre = '';
    if (this.lines) this.lay(states);
  }
  private *between(): Generator<void> {
    const { everywhere } = this;
    const country = new District(this.stage, this.palette, everywhere);
    this.districts.set('country', country);
    yield* country.raise(layCountry(this.map, this.network));
  }
  /** Lays the lines as the state has them, and again when a council has built on them. */
  lay(states: readonly StretchState[]): void {
    const now = states.map((s) => `${s.tracks}${s.loops}${s.damage ? 'x' : ''}`).join();
    this.states = states;
    if (now === this.linesAre) return;
    this.linesAre = now;
    this.spoilt = states.filter((s) => s.damage).map((s) => { const way = new Way(this.network.lines[s.id] as Flat[]); return { ...way.at(way.length * lowPlace(s.loops), { x: 0, z: 0 }), r: RUINED }; });
    for (const d of this.districts.values()) d.spoil(this.spoilt);
    const next = new District(this.stage, this.palette, this.everywhere, true);
    if (!this.lines) { this.lines = next; for (const _ of next.raise(layLines(this.network, states))) void _; return; }
    // The new line is made beside the old one, a part at a time, so that no frame waits for it.
    next.seen = false;
    this.todo.unshift(this.relay(next, states, now));
  }
  private *relay(next: District, states: readonly StretchState[], is: string): Generator<void> {
    const layout = yield* layingLines(this.network, states);
    yield;
    yield* next.raise(layout);
    yield* this.stage.warm();
    // Another change may have come in the meantime.
    if (is !== this.linesAre) { next.dispose(); return; }
    this.lines?.dispose();
    this.lines = next;
  }
  /** The time of the year and what the land is under. Call for each frame; most of the time it is nearly nothing. */
  season(year: Year): void {
    this.crop.year(year);
    if (Math.abs(year.at - this.at) < 0.004) return;
    this.at = year.at;
    for (const d of this.districts.values()) d.turn(year.at);
  }
  /** What a player may ask for next is made before it is asked for. */
  private *ready(): Generator<void> {
    yield* this.stage.warm();
    for (const t of this.map.buildingTypes) { for (const phase of ['whole', 'fitting'] as const) { modelOf(builtKey(t.key, phase)); yield; } }
  }
  /** Something else to be put up in slices, before the last things are made ready. */
  later(work: Generator<void>): void { this.todo.splice(Math.max(1, this.todo.length - 1), 0, work); }
  work(ms: number): void {
    const until = performance.now() + ms;
    while (this.todo.length > 0 && performance.now() < until) {
      if ((this.todo[0] as Generator<void>).next().done) { this.todo.shift(); this.done += 1; }
      // The driver answers only between frames.
      if (this.stage.waiting) break;
    }
  }
  /** How high the eye has to be at a point to be clear of all that stands there. */
  readonly need = (x: number, z: number): number => {
    let most = this.sites.need(x, z);
    for (const d of this.districts.values()) if (d.seen) most = Math.max(most, d.need(x, z));
    return most;
  };
  /** Call for each frame once the camera is set. */
  see(heading: number, frame: Frame | null, dt: number, laid = 0): void {
    if (frame) this.sites.take(frame);
    if (this.todo.length > 0) this.work(SLICE);
    // The survey hides the land wherever its own edge is out of sight.
    const eye = this.stage.camera.position;
    // From where one looks almost straight down that is half the window's width; lower, the view runs on ahead.
    const { distance, width, height } = this.stage;
    const reach = distance * (distance > 22000 ? 0.06 + 0.24 * Math.max(1, width / height) : 0.75);
    const covered = laid >= 1 && Math.max(Math.abs(eye.x), Math.abs(eye.z)) + reach < SHEET.side * (distance > 50000 ? 0.46 : 0.43);
    // When it is almost night the Earth's own sheet covers what is left.
    // On the low grade nothing is drawn under a sheet that hides it. The others keep it, for the shade it leaves in the corners.
    this.stage.ground.visible = !(covered && GRADES[this.stage.quality].spare);
    this.land.see(covered || (this.stage.fold?.night ?? 0) > 0.85);
    for (const d of this.districts.values()) d.see();
    this.sites.see();
    for (const r of this.reaches) {
      const seen = this.districts.get(r.key)?.seen ?? false;
      if (seen !== r.is) { r.is = seen; this.land.reach(r.i, seen ? r.near : r.far); }
    }
    this.lines?.see();
    this.fleet.see(frame, dt);
    this.crop.fill(heading);
  }
  dispose(): void {
    this.crop.dispose();
    this.fleet.dispose();
    this.sites.dispose();
    this.lines?.dispose();
    for (const d of this.districts.values()) d.dispose();
    this.land.dispose();
    this.palette.dispose();
  }
}
