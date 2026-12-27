// What councils have built and are building, put up on the stage from the
// state and put up anew when the state says otherwise. The new picture of a
// ground is made beside the old one, a few milliseconds at a time, and takes
// its place when it is whole.
import type { Frame } from '../shared/net';
import type { WorldState } from '../shared/state';
import type { GroundDef, MapDef, WorksState } from '../shared/works';
import { layBuilt, layLineWorks } from './building';
import { District } from './district';
import type { Network } from './network';
import type { Palette } from './palette';
import { cellsRect, groundRect, type Rect } from './place';
import { blocks } from './ink';
import type { NearCrop } from './plain/crop';
import type { Stand } from './scatter';
import type { Stage } from './stage';
import { tarpsOut } from './weather';

const EVERYWHERE: Rect = { x0: -9700, z0: -10000, x1: 7600, z1: 11500 };

interface Site { is: string; district: District | null }

export class Sites {
  private readonly sites: Site[];
  private readonly line: Site = { is: '', district: null };
  private turn = -2;
  private at = 0;
  private seen: WorldState | null = null;
  private readonly siteGround: (number | undefined)[] = [];
  constructor(private readonly stage: Stage, private readonly palette: Palette, private readonly map: MapDef, private readonly network: Network, private readonly base: ReadonlyMap<string, District>, private readonly todo: Generator<void>[], private readonly crop: NearCrop, private readonly heaps: readonly Stand[]) {
    this.sites = map.grounds.map(() => ({ is: '', district: null }));
  }

  /** All that a ground's picture hangs on, as one string. */
  private sign(frame: Frame, works: WorksState, ground: GroundDef, tarps: boolean): string {
    const here = (g: number): boolean => g === ground.id;
    const projects = works.projects.filter((p) => {
      const { what } = p;
      if (what.kind === 'building') return here(what.spot.ground);
      if (what.kind === 'line') return what.place.kind === 'ground' && here(what.place.spot.ground);
      return what.kind === 'lift' ? works.tracks.some((t) => t.id === what.track && here(t.spot.ground)) : works.buildings.some((b) => b.id === what.building && here(b.spot.ground));
    });
    const stock = frame.state.actual.stock.map((rows, i) => (this.siteGround[i] === ground.id ? rows : 0));
    return JSON.stringify([projects.map((p) => [p.id, p.what, p.status, p.stage, p.done, p.delivered, p.shiftsLast, p.kit]), works.buildings.filter((b) => here(b.spot.ground)), works.tracks.filter((t) => here(t.spot.ground)), stock, tarps]);
  }

  private *raise(site: Site, area: Rect, make: () => { layout: Parameters<District['raise']>[0]; covered?: ReadonlySet<number> }, on: string | null): Generator<void> {
    const { layout, covered } = make();
    yield;
    const next = new District(this.stage, this.palette, area);
    next.seen = false;
    yield* next.raise(layout);
    // The ground itself has to stand before anything on it can make way.
    while (on !== null && !this.base.get(on)?.whole) yield;
    yield* this.stage.warm();
    site.district?.dispose();
    site.district = next;
    const ground = this.map.grounds.find((g) => g.key === on);
    if (!covered || !ground) return;
    const holes = blocks([...covered].map((c) => ({ x: c % 1000, y: Math.floor(c / 1000) }))).map((b) => cellsRect(ground, b.x, b.y, b.w, b.d));
    this.base.get(ground.key)?.cover(covered, holes);
    this.crop.clear(ground.id, holes);
  }

  private look(frame: Frame, works: WorksState, ground: GroundDef): void {
    const site = this.sites[ground.id] as Site;
    const tarps = tarpsOut(frame.scenario, frame.state) && ground.key === 'plain';
    const now = this.sign(frame, works, ground, tarps);
    if (now === site.is) return;
    site.is = now;
    const { scenario, state } = frame;
    this.todo.push(this.raise(site, groundRect(ground), () => layBuilt(scenario, state, works, ground, this.network, tarps, this.heaps), ground.key));
  }
  private lookAtLines(works: WorksState): void {
    const own = works.projects.filter((p) => p.what.kind === 'line' && p.what.place.kind === 'stretch');
    const now = JSON.stringify(own.map((p) => [p.id, p.what, p.status, p.stage, p.done, p.delivered, p.shiftsLast]));
    if (now === this.line.is) return;
    this.line.is = now;
    this.todo.push(this.raise(this.line, EVERYWHERE, () => ({ layout: layLineWorks(works, this.network) }), null));
  }

  /** Looks at the state once a turn, a ground at a time; at all of them when it is another state altogether. */
  take(frame: Frame): void {
    const { clock, works } = frame.state;
    if (!works || (clock.turn === this.turn && frame.state === this.seen)) return;
    if (this.siteGround.length === 0) for (const s of frame.scenario.sites) this.siteGround.push(this.map.grounds.find((g) => g.region === s.region)?.id);
    const all = this.seen === null || clock.turn !== this.turn + 1;
    this.turn = clock.turn;
    this.seen = frame.state;
    if (all) { for (const g of this.map.grounds) this.look(frame, works, g); this.lookAtLines(works); return; }
    this.at = (this.at + 1) % (this.map.grounds.length + 1);
    const ground = this.map.grounds[this.at];
    if (ground) this.look(frame, works, ground); else this.lookAtLines(works);
  }
  see(): void { for (const s of this.sites) s.district?.see(); this.line.district?.see(); }
  /** How high the eye has to be at a point to be clear of what is built there. */
  need(x: number, z: number): number {
    let most = this.line.district?.need(x, z) ?? 0;
    for (const s of this.sites) if (s.district) most = Math.max(most, s.district.need(x, z));
    return most;
  }
  dispose(): void { for (const s of [...this.sites, this.line]) s.district?.dispose(); }
}
