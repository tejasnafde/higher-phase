// A player with a controller and no browser: it moves the focus one step at a
// time, so a cell it presses is a cell a controller can reach.
import { fakeSim } from '../../src/ui/dev/fake';
import type { Command } from '../../src/shared/commands';
import type { SeatId } from '../../src/shared/ids';
import type { Direction4, Intent } from '../../src/shared/input';
import type { Scenario } from '../../src/shared/scenario';
import type { WorldState } from '../../src/shared/state';
import { openingModel, type Effect, type Env, type Hit, type Model, type Screen } from '../../src/ui/model';
import { buildPage, radialItems } from '../../src/ui/page';
import type { ScreenPoint } from '../../src/shared/view';
import { step, type StepResult } from '../../src/ui/step';
import { moveFocus, textOf, type Focus } from '../../src/ui/vnode';

const WAYS: Direction4[] = ['up', 'down', 'left', 'right'];

/** The shortest way for a controller from one cell to another, or null when there is none. */
export function wayTo(foci: readonly Focus[], from: string | null, to: string): Direction4[] | null {
  if (from === to) return [];
  const seen = new Set<string | null>([from]);
  let edge: { at: string | null; way: Direction4[] }[] = [{ at: from, way: [] }];
  while (edge.length > 0) {
    const next: typeof edge = [];
    for (const { at, way } of edge) for (const d of WAYS) {
      const id = moveFocus(foci, at, d);
      if (id === null || seen.has(id)) continue;
      if (id === to) return [...way, d];
      seen.add(id);
      next.push({ at: id, way: [...way, d] });
    }
    edge = next;
  }
  return null;
}

export class Player {
  model: Model;
  sent: Command[] = [];
  effects: Effect[] = [];
  under: Hit | null = null;
  cursor: ScreenPoint = { x: 0, y: 0 };
  look: StepResult['look'] = null;
  private turn = 0;

  constructor(readonly scenario: Scenario | null, public state: WorldState | null, readonly seat: SeatId | null, screen: Screen = 'plan', readonly more: Partial<Env> = {}) {
    this.model = { ...openingModel(seat), screen };
  }
  get env(): Env {
    return {
      scenario: this.scenario, state: this.state, seat: this.seat, epoch: `${this.turn}`, calm: true, sim: fakeSim, label: (i) => i, scenarioKeys: ['corridor'], findScenario: () => this.scenario,
      lobby: null, saves: [], problem: null, waitingFor: [], hit: () => this.under, pick: (at) => ({ target: null, snap: at }), pickToward: (at) => ({ target: null, snap: at }),
      project: () => null, projectCell: () => null, bearing: () => null, ground: null, clear: { left: 0, top: 48, right: 1280, bottom: 716 }, cursor: this.cursor, ...this.more,
    } as Env;
  }
  get page() { return buildPage(this.env, this.model); }
  /** What the ring shows. */
  get radial(): string[] { return radialItems(this.env, this.model).map((x) => x.word); }
  get text(): string { return textOf(this.page.root); }
  give(...intents: Intent[]): this {
    const r = step(this.model, intents, this.env);
    this.model = r.model; this.sent.push(...r.commands); this.effects.push(...r.effects); this.cursor = r.cursor; this.look = r.look;
    return this;
  }
  /** Walks to a cell. Fails when no way leads there. */
  to(id: string): this {
    const p = this.page;
    const way = wayTo(p.foci, p.on?.id ?? null, id);
    if (way === null) throw new Error(`No way to ${id} on ${p.place} from ${p.on?.id}. There: ${p.foci.map((f) => f.id).join(', ')}`);
    for (const direction of way) this.give({ type: 'navigate', direction });
    if (this.page.on?.id !== id) throw new Error(`Went to ${id} and came to ${this.page.on?.id}`);
    return this;
  }
  press(id: string): this { return this.to(id).give({ type: 'confirm' }); }
  turnBy(id: string, steps: number, large = false): this {
    this.to(id);
    for (let i = 0; i < Math.abs(steps); i++) this.give({ type: 'adjust', steps: Math.sign(steps), large });
    return this;
  }
  /** Opens a full table: from the menu on the map, and with the shoulder button from one table to the next. */
  sheet(name: Screen): this {
    if (name === 'map') { while (this.model.screen !== 'map') this.give({ type: 'back' }); return this; }
    if (this.model.screen === 'map') this.give({ type: 'menu' }).press(`table:${name}`);
    for (let i = 0; i < 8 && this.model.screen !== name; i++) this.give({ type: 'page', by: 1 });
    if (this.model.screen !== name) throw new Error(`No sheet ${name}`);
    return this;
  }
  /** Sends what lies on the desk, and hands over what was sent since the last call. */
  adopt(): Command[] { this.press('adopt'); return this.taken(); }
  taken(): Command[] { const out = this.sent; this.sent = []; return out; }
  changed(state: WorldState): this { this.state = state; this.turn += 1; return this; }
}
