// The trains of the open round, and the signals they pass. The state says
// where each one is at a turn; between two turns it is drawn on its way from
// the one to the other. A held train stands at a red lamp.
import { Matrix4, Vector4 } from 'three';
import { toNumber } from '../shared/fixed';
import type { Frame } from '../shared/net';
import type { ServiceDef } from '../shared/scenario';
import type { TrainState } from '../shared/works';
import { coatsOf, consistOf, SORTS, type Consist } from './consist';
import { headOf, type Journey, type Network } from './network';
import type { Palette } from './palette';
import { GRADES } from './pace';
import type { Flat } from './place';
import { modelOf } from './registry';
import { sidesOf } from './scatter';
import { pack } from './solid';
import type { Stage } from './stage';
import { Troop } from './troop';

/** Rail tops, metres over the land. */
const RAIL_TOP = 0.985;
/** Turns over which a train is emptied, as the sim has it. */
const UNLOADING = 40;
/** From the head of a waiting train to the signal it waits at, and from there to where the next one lets it go. */
const AHEAD = 16;
const BLOCK = 1100;
/** Room for this many of a sort at once. */
const ROOM = 200;

interface Run {
  service: number;
  journey: Journey;
  train: Consist;
  coats: Uint8Array;
  /** What the consist was put together from. */
  made: string;
  /** Metres to the head at the last turn, at this one, and as drawn. */
  was: number;
  is: number;
  shown: number;
  held: number;
}
interface Signal { x: number; z: number; fx: number; fz: number; marks: { run: Run; at: number; leg: number }[] }

/** The spare track of each service where it starts and where it ends: freight first, since the siding is for freight. */
export function berthsOf(services: readonly ServiceDef[], service: ServiceDef): [number, number] {
  const rank = [...services].sort((a, b) => Number(b.freightSlots > 0) - Number(a.freightSlots > 0) || b.freightSlots - a.freightSlots || a.id - b.id);
  const at = (region: number): number => rank.filter((s) => s.from === region || s.to === region).indexOf(service);
  return [at(service.from), at(service.to)];
}

export class Fleet {
  private readonly troops: Troop[];
  private readonly red: Troop;
  private readonly green: Troop;
  private readonly planes = Array.from({ length: 5 }, () => new Vector4());
  private readonly m = new Matrix4();
  private readonly a: Flat = { x: 0, z: 0 };
  private readonly b: Flat = { x: 0, z: 0 };
  private readonly plain = new Uint8Array([255, 255, 255, 128]);
  private runs: Run[] = [];
  private signals: Signal[] = [];
  private seen: unknown = null;
  private turn = -1;
  private round = -1;
  private ways = '';
  constructor(private readonly stage: Stage, palette: Palette, private readonly network: Network) {
    this.troops = SORTS.map((s) => new Troop(stage, palette, s, modelOf(`rail.${s}`), ROOM));
    this.red = new Troop(stage, palette, 'signalRed', modelOf('rail.signalRed'), 64);
    this.green = new Troop(stage, palette, 'signalGreen', modelOf('rail.signalGreen'), 64);
  }

  /** Takes over a new turn. */
  private take(frame: Frame): void {
    const { state, scenario } = frame;
    const { works, clock } = state;
    if (!works) { this.runs = []; this.signals = []; return; }
    const ways = JSON.stringify([works.stretches, works.tracks.map((t) => t.spot), state.services.map((s) => s.route ?? 0), works.trains.map((t) => t.service)]);
    const anew = ways !== this.ways || clock.round !== this.round;
    this.ways = ways;
    this.round = clock.round;
    const before = this.runs;
    if (anew) this.runs = [];
    for (const t of works.trains) {
      const def = scenario.services[t.service];
      if (!def) continue;
      const old = before.find((r) => r.service === t.service);
      let run = anew ? undefined : old;
      const left = t.status === 'arrived' ? 0 : t.status === 'unloading' ? 1 - Math.min(1, Math.max(0, (clock.progress - t.arrivesAt) / UNLOADING)) : 1;
      const made = `${left.toFixed(2)}${JSON.stringify(t.loads.map((l) => [l.good, l.amount]))}`;
      if (!run || run.made !== made) {
        const train = consistOf(toNumber(def.freightSlots), toNumber(def.passengerSeats), t.loads.map((l) => ({ good: scenario.goods[l.good]?.key ?? '', amount: toNumber(l.amount) })).filter((l) => l.good !== 'seats'), left);
        if (run) { run.train = train; run.made = made; } else {
          const journey = this.network.journey(def, state.services[t.service]?.route ?? def.route, train.length, works.stretches, berthsOf(scenario.services, def), works.tracks.map((k) => k.spot));
          if (!journey) continue;
          const head = headOf(journey, t);
          // A line that was changed under a train on its way does not throw it back.
          run = { service: t.service, journey, train, coats: coatsOf(t.service, train.sorts.length, pack), made, was: head, is: head, shown: head, held: -1 };
          this.runs.push(run);
        }
      }
      const head = headOf(run.journey, t);
      run.was = head < run.is ? head : run.is;
      run.is = head;
      if (head < run.shown - 1) run.shown = head;
      run.held = t.status === 'held' ? this.legOf(run.journey, t) : -1;
    }
    if (anew) this.place();
  }
  private legOf(j: Journey, t: TrainState): number { return j.legs.findIndex((l) => l.path === t.path && l.stretch === t.stretch) + 1; }

  /** Sets a signal before every train and where each stretch ends, on the left of the way, one for all who pass it. */
  private place(): void {
    this.signals = [];
    for (const run of this.runs) {
      const { way, marks } = run.journey;
      for (let i = 0; i < marks.length - 1; i += 1) {
        const at = (marks[i] as number) + AHEAD;
        const p = way.at(at, { x: 0, z: 0 });
        const q = way.at(at + 6, { x: 0, z: 0 });
        const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        const [hx, hz] = [(q.x - p.x) / l, (q.z - p.z) / l];
        const [x, z] = [p.x + hz * 2.65, p.z - hx * 2.65];
        const same = this.signals.find((s) => Math.hypot(s.x - x, s.z - z) < 8 && s.fx * -hx + s.fz * -hz > 0.9);
        if (same) same.marks.push({ run, at, leg: i });
        else this.signals.push({ x, z, fx: -hx, fz: -hz, marks: [{ run, at, leg: i }] });
      }
    }
  }

  /** Call for each frame, once the camera is set. */
  see(frame: Frame | null, dt: number): void {
    if (frame && (frame.state.clock.turn !== this.turn || frame.state !== this.seen)) { this.turn = frame.state.clock.turn; this.seen = frame.state; this.take(frame); }
    for (const t of this.troops) t.clear();
    this.red.clear();
    this.green.clear();
    const alpha = Math.min(1, Math.max(0, frame?.alpha ?? 1));
    const reach = GRADES[this.stage.quality].reach;
    sidesOf(this.stage.camera, this.m, this.planes, 1, 0);
    const { heights } = this.stage;
    const hilly = heights.any;
    // A train of six hundred metres does not start in a tick: what is drawn follows what is so.
    const pull = 1 - Math.exp(-3.2 * dt);
    for (const run of this.runs) {
      const to = run.was + (run.is - run.was) * alpha;
      run.shown = to - run.shown > 4000 ? to : run.shown + (to - run.shown) * pull;
      const { sorts, mid, half } = run.train;
      for (let i = 0; i < sorts.length; i += 1) {
        const s = run.shown - (mid[i] as number);
        const h = half[i] as number;
        run.journey.way.at(s + h, this.a);
        run.journey.way.at(s - h, this.b);
        const [dx, dz] = [this.a.x - this.b.x, this.a.z - this.b.z];
        const l = Math.hypot(dx, dz) || 1;
        const [ya, yb] = hilly ? [heights.rail(this.a.x, this.a.z), heights.rail(this.b.x, this.b.z)] : [0, 0];
        (this.troops[sorts[i] as number] as Troop).add(this.planes, reach, (this.a.x + this.b.x) / 2, RAIL_TOP + (ya + yb) / 2, (this.a.z + this.b.z) / 2, dx / l, dz / l, run.coats, i, (ya - yb) / l);
      }
    }
    for (const s of this.signals) {
      // Green while a train is let on, red before and behind it.
      let go = false;
      let stop = false;
      for (const { run, at, leg } of s.marks) {
        if (run.held === leg || (run.shown > at && run.shown < at + BLOCK)) stop = true;
        else if (run.is > at - AHEAD + 1 && run.shown <= at) go = true;
        else if (leg > 0 && run.shown <= at && run.shown > at - 2600) go = true;
      }
      (go && !stop ? this.green : this.red).add(this.planes, reach, s.x, 0.4 + heights.rail(s.x, s.z), s.z, s.fx, s.fz, this.plain, 0);
    }
    for (const t of this.troops) t.show();
    this.red.show();
    this.green.show();
  }
  /** Where the engine of a service's train is drawn and its heading in degrees clockwise from north, or null when it does not run. */
  headAt(service: number): (Flat & { heading: number }) | null {
    const r = this.runs.find((k) => k.service === service);
    if (!r) return null;
    const [p, q] = [r.journey.way.at(r.shown - 10, { x: 0, z: 0 }), r.journey.way.at(r.shown, { x: 0, z: 0 })];
    return { ...p, heading: (Math.atan2(q.x - p.x, p.z - q.z) * 180) / Math.PI };
  }
  /** A point of a train so many metres behind its head, as it is drawn; null past its end or when it does not run. */
  spot(service: number, behind: number): Flat | null {
    const at: Flat = { x: 0, z: 0 };
    return behind <= this.long(service) + 20 && this.into(service, behind, at) ? at : null;
  }
  /** The same, put into `out`. */
  into(service: number, behind: number, out: Flat): boolean {
    for (const r of this.runs) if (r.service === service) { r.journey.way.at(r.shown - behind, out); return true; }
    return false;
  }
  /** Metres of a train; none when it does not run. */
  long(service: number): number {
    for (const r of this.runs) if (r.service === service) return r.train.length;
    return 0;
  }
  dispose(): void { for (const t of [...this.troops, this.red, this.green]) t.dispose(); }
}
