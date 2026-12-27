// The same player with a map under the page: the flat drawing answers what lies
// where, and the camera goes where the interface asks.
import type { SeatId } from '../../src/shared/ids';
import type { Intent } from '../../src/shared/input';
import type { Sim } from '../../src/shared/sim';
import type { Frame } from '../../src/shared/net';
import type { ScreenPoint, Target, ViewState } from '../../src/shared/view';
import type { Condition } from '../../src/ui/dev/conditions';
import { createFlat } from '../../src/ui/dev/flat';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { simApi } from '../../src/ui/dev/world';
import type { Env } from '../../src/ui/model';
import { Player } from './player';

export class MapPlayer extends Player {
  readonly flat = createFlat(null);
  /** The running game, where the condition was played in the simulation. */
  readonly sim: Sim | undefined;
  readonly view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 }, covered: { left: 0, top: 50, right: 0, bottom: 74 }, still: true };

  constructor(key: string, seat: SeatId, all: readonly Condition[] = GROUNDS, more: Partial<Env> = {}) {
    const { scenario, state, sim } = all.find((c) => c.key === key)!.make(seat);
    super(scenario, state, seat, 'map', { ...(sim ? { sim: simApi } : {}), ...more });
    this.sim = sim;
    this.view.focus = { kind: 'site', site: scenario.seats[seat]!.firstSite };
    this.cursor = { x: 640, y: 388 };
    this.settle();
  }
  settle(): void {
    if (this.look) { this.view.focus = this.look.target; this.view.scale = this.look.scale; }
    this.flat.update({ scenario: this.scenario, state: this.state, events: [], sessionEvents: [], localSeat: this.seat, alpha: 0 } as unknown as Frame, this.view, 0);
    this.view.scale = this.flat.camera.scale;
  }
  override get env(): Env {
    const f = this.flat;
    return {
      ...super.env, pick: (at, w) => f.pick(at, w), pickToward: (at, d, w) => f.pickToward(at, d, w), project: (t) => f.project(t), projectCell: (g, x, y) => f.projectCell!(g, x, y),
      bearing: (t) => f.bearing!(t), ground: f.camera.ground, clear: { left: 0, top: 50, right: 1280, bottom: 726 },
    };
  }
  override give(...intents: Intent[]): this { for (const i of intents) { super.give(i); this.settle(); } return this; }
  /** Pushes the stick one way until something holds. */
  push(degrees: number, until: () => boolean, most = 30): this {
    for (let i = 0; i < most && !until(); i++) this.give({ type: 'snapCursor', degrees });
    if (!until()) throw new Error(`Pushed ${degrees} degrees ${most} times and came to ${JSON.stringify(this.model.mode)}, ${JSON.stringify(this.model.selection)}`);
    return this;
  }
  /** Opens the ring and takes the line whose name begins so. */
  ring(...words: string[]): this {
    this.give({ type: 'radialOpen' });
    for (const w of words) {
      const items = this.radial;
      const at = items.findIndex((x) => x.startsWith(w));
      if (at < 0) throw new Error(`No ${w} on the ring. There: ${items.join(', ')}`);
      this.give({ type: 'radialAim', degrees: (at * 360) / items.length, reach: 1 }, { type: 'radialClose', choose: true });
    }
    return this;
  }
  /** On the map the plan is adopted from the ring, with no table and no pointer. */
  override adopt() { while (this.model.panels.length > 0) this.give({ type: 'back' }); return this.ring('Adopt').taken(); }
  /** Where a cell is, for the pointer. */
  cellAt(ground: number, x: number, y: number): ScreenPoint { return this.flat.projectCell!(ground as Parameters<NonNullable<typeof this.flat.projectCell>>[0], x, y)!; }
  at(t: Target): ScreenPoint { return this.flat.project(t)!; }
  move(at: ScreenPoint): this { return this.give({ type: 'pointerMove', at }); }
  click(at: ScreenPoint): this { return this.give({ type: 'pointerDown', at, button: 'primary' }, { type: 'pointerUp', at, button: 'primary' }); }
  /** Plays what was sent as one turn, as the session would, and says what the simulation refused. */
  play(): string[] {
    const refused = this.sim!.step(this.taken()).flatMap((e) => (e.type === 'commandRefused' && e.seat === this.seat ? [e.reason] : []));
    this.changed(this.sim!.state); this.settle();
    return refused;
  }
}
