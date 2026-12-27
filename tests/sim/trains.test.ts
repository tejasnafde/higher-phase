// Trains in the open round: what leaves is fixed, who waits for whom, and that
// the books are the same whether the clock ran or everybody was ready at once.
import { describe, expect, it } from 'vitest';
import { TURNS_PER_ROUND } from '../../src/shared/constants';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import { openingState } from '../../src/shared/opening';
import { ORDER, SERVICE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import type { DeliveryTerms } from '../../src/shared/terms';
import { createSim } from '../../src/sim/clock';
import { textOf } from '../../src/sim/codec';
import { cardsOf } from '../../src/sim/planner';
import { runTrains, lateTrains, timetable } from '../../src/sim/trains';
import { ready } from './helpers';
import { GOOD, Ground, grainLine, GROUP, SEAT } from './ground';

const quiet = () => {};
/** Runs the clock of an open round forward. */
function run(g: Ground, to: number): SimEvent[] {
  g.c.ev.length = 0;
  const from = g.w.clock.progress;
  g.w.clock.progress = to;
  timetable(g.c);
  runTrains(g.c, from, to);
  return [...g.c.ev];
}
const train = (g: Ground, service: number) => g.works.trains.find((t) => t.service === service)!;
const schedule = (g: Ground) => g.w.orders[ORDER.schedule]!.terms as DeliveryTerms;

describe('a round of trains', () => {
  it('leaves when its window opens, moves over the stretches in turn, and is in before the close', () => {
    const g = new Ground();
    expect(g.works.trains.map((t) => t.service)).toEqual([...g.works.trains.map((t) => t.service)].sort((a, b) => a - b));
    expect(train(g, SERVICE.grainTrain).status).toBe('loading');
    expect(train(g, SERVICE.morningTrain)).toMatchObject({ status: 'standing', leavesAt: 200 });
    const left = run(g, 1);
    expect(left.find((e) => e.type === 'trainDeparted')).toMatchObject({ service: SERVICE.grainTrain, seats: 0 });
    const seen: (number | null)[] = [];
    for (let t = 2; t <= TURNS_PER_ROUND; t += 1) {
      run(g, t);
      const { stretch } = train(g, SERVICE.grainTrain);
      if (seen.at(-1) !== stretch) seen.push(stretch);
    }
    expect(seen).toEqual([STRETCH.ludhianaAmbala, STRETCH.ambalaSaharanpur, STRETCH.saharanpurKhurja, STRETCH.khurjaDadri, STRETCH.dadriRewari, STRETCH.rewariMadar, STRETCH.madarPalanpur, STRETCH.palanpurPort, null]);
    expect(g.works.trains.every((t) => t.status === 'arrived' || t.status === 'unloading')).toBe(true);
    expect(lateTrains(new Ground().c)).toEqual([]);
  });

  it('gives the same books at any speed, and when everybody is ready at once', () => {
    const ends = [0, 1, 2, 3].map((speed) => {
      const sim = createSim(grainLine, 5);
      sim.step(ready(sim));
      const { stage } = sim.state.clock;
      if (speed > 0) sim.step([{ seat: SEAT.plain, round: 0, type: 'setSpeed', speed: speed as never }]);
      for (let i = 0; i < 700 && sim.state.clock.stage === stage; i += 1) sim.step(speed === 0 ? ready(sim) : []);
      const { clock: _, minutes: __, seats: ___, receipts, ...rest } = sim.state;
      return textOf({ rest: { ...rest, nextIds: null }, receipts: receipts.map(({ id: ____, ...r }) => r).sort((a, b) => (textOf(a) < textOf(b) ? -1 : 1)) });
    });
    expect(new Set(ends).size).toBe(1);
  });

  it('fixes what a train carries when it leaves; a change after that holds from the next round', () => {
    const g = new Ground();
    const before = run(g, 1).length;
    expect(before).toBeGreaterThan(0);
    const carried = train(g, SERVICE.grainTrain).loads.reduce((n, l) => n + l.amount, 0);
    expect(carried).toBeGreaterThan(0);
    expect(g.act(SEAT.plain, { type: 'setOrder', order: ORDER.schedule, terms: { ...schedule(g), byRound: [fx(0), fx(1), fx(0), fx(0)] } })).toBeNull();
    g.round();
    expect(g.w.receipts.filter((r) => r.order === ORDER.schedule).at(-1)).toMatchObject({ sent: carried, received: carried });
    g.round();
    expect(g.w.receipts.filter((r) => r.order === ORDER.schedule).at(-1)).toMatchObject({ ordered: fx(1), received: fx(1) });
  });

  it('foretells after a train has left what it foretold before', () => {
    const g = new Ground();
    // What one more pair of hands is worth does change: this round's trains have gone without them.
    const cards = () => textOf(cardsOf(g.w, grainLine, quiet).map((x) => ({ ...x, oneMore: null })));
    const before = cards();
    run(g, 450);
    expect(cards()).toBe(before);
  });
});

describe('one track', () => {
  /** The Works sends a train up the single line in the window in which the grain comes down. */
  const meeting = (window: number, first: 'grain' | 'works' = 'grain') => {
    const g = new Ground();
    const set = (service: number, priority: boolean) => g.act(service === SERVICE.grainTrain ? SEAT.plain : SEAT.works, { type: 'setService', service: service as never, runs: true, window, priority });
    expect(set(SERVICE.grainTrain, first === 'grain')).toBeNull();
    expect(set(SERVICE.worksNorth, first === 'works')).toBeNull();
    return g;
  };
  it('holds the train that does not go first, until the other has passed', () => {
    const g = meeting(1);
    const events = run(g, TURNS_PER_ROUND);
    expect(events.find((e) => e.type === 'trainHeld')).toMatchObject({ service: SERVICE.worksNorth, behind: SERVICE.grainTrain });
    expect(events.find((e) => e.type === 'trainReleased')).toMatchObject({ service: SERVICE.worksNorth });
    const other = run(meeting(1, 'works'), 0);
    expect(other).toEqual([]);
  });
  it('lets one more by for each loop', () => {
    const g = meeting(1);
    for (const x of g.works.stretches) x.loops = 1;
    expect(run(g, TURNS_PER_ROUND).some((e) => e.type === 'trainHeld')).toBe(false);
  });
  it('brings a train that is held too long in the next round, with everything on it', () => {
    const g = meeting(2, 'works');
    expect(lateTrains(g.c)).toEqual([SERVICE.grainTrain]);
    const asked = schedule(g).byRound[0]!;
    g.round();
    const receipt = () => g.w.receipts.find((r) => r.order === ORDER.schedule)!;
    expect(receipt()).toMatchObject({ received: 0, receivedLate: 0 });
    expect(receipt().sent).toBeGreaterThan(0);
    expect(receipt().sent).toBeLessThanOrEqual(asked);
    expect(g.w.actual.transit).toEqual([{ receipt: receipt().id, amount: receipt().sent, arrivesRound: 1, waits: 'behindPassengerTrain' }]);
    // The gang at the dock sees the wagons waiting and has something to say.
    expect(g.w.proposals.map((p) => p.key)).toEqual(['nightGang']);
    g.round();
    expect(receipt().receivedLate).toBe(receipt().sent);
  });
});

describe('people who come for the season', () => {
  const here = (g: Ground) => g.w.groups[GROUP.migrants]!.here;
  it('are here in their rounds, eat while they are here, and are gone in the others', () => {
    const g = new Ground();
    for (let i = 0; i < 3; i += 1) {
      expect(g.round().some((e) => e.type === 'shortage' && e.group === GROUP.migrants)).toBe(false);
      expect(g.w.groups[GROUP.migrants]!.served.length).toBe(1);
    }
    expect(here(g)).toBe(0);
    g.round();
    expect(g.w.groups[GROUP.migrants]).toMatchObject({ served: [], missed: [], here: expect.any(Number) });
    // The next round is the harvest: they are expected again.
    expect(here(g)).toBeGreaterThan(0);
  });
  it('stay away without a seat, and then neither work nor eat', () => {
    const g = new Ground();
    expect(g.act(SEAT.junction, { type: 'setService', service: SERVICE.migrantsTrain, runs: false, window: 1, priority: true })).toBeNull();
    g.round();
    expect(g.w.groups[GROUP.migrants]!.served).toEqual([]);
    const [a, b] = [new Ground(), g];
    a.round();
    const sent = (x: Ground) => x.w.receipts.find((r) => r.good === GOOD.grain)!.sent;
    expect(sent(b)).toBeLessThanOrEqual(sent(a));
  });
});

it('opens with trains standing and none without a map', async () => {
  const { corridor } = await import('../../src/shared/scenarios/corridor');
  expect(new Ground(corridor).c.w.works).toBeUndefined();
  expect(openingState(grainLine, 1, []).works!.trains).toEqual([]);
});
