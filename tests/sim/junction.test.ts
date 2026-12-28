// What only the Junction decides: the timetable, the way a train takes, what
// goes first, and where the gangs of the line are sent.
import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import type { ConditionState, TrainWish } from '../../src/shared/state';
import { LINE_WORK, PATH, SERVICE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { botCommands } from '../../src/sim/bots';
import { lateTrains } from '../../src/sim/trains';
import { GROUND, Ground, GROUP, grainLine as s, SEAT } from './ground';

const J = SEAT.junction;
const came = (key: string, step: number, round: number): Ground => {
  const g = new Ground(s, round);
  const condition = s.conditions!.findIndex((d) => d.key === key);
  g.w.conditions = [{ condition, round, weights: s.conditions![condition]!.steps.map((_, i) => fx(i === step ? 1 : 0)), narrowed: true, step } satisfies ConditionState];
  return g;
};

describe('the timetable', () => {
  const acts: Act[] = [
    { type: 'setService', service: SERVICE.grainTrain, runs: true, window: 2, priority: false },
    { type: 'setRoute', service: SERVICE.grainTrain, route: [PATH.oldLine, PATH.trunkSouth] },
  ];
  it('is set by the Junction and by nobody else', () => {
    for (const act of acts) {
      const g = new Ground();
      for (const seat of [SEAT.plain, SEAT.harbour, SEAT.works]) expect(g.act(seat, act)).toBe('notYourSeat');
      expect(g.act(J, act)).toBeNull();
    }
  });
  it('decides within the round what comes late: left as it is the grain waits for the fog, sent round it does not', () => {
    const [left, sent] = [came('winterFog', 2, 7), came('winterFog', 2, 7)];
    expect(sent.act(J, acts[1]!)).toBeNull();
    const inHarbour = (g: Ground) => { g.round(); return g.w.receipts.filter((r) => r.service === SERVICE.grainTrain).reduce((n, r) => n + r.received, 0); };
    expect(inHarbour(left)).toBe(0);
    expect(inHarbour(sent)).toBeGreaterThan(0);
  });
  it('on a stretch where two meet, priority says which of them is late', () => {
    const late = (first: number) => {
      const g = new Ground();
      for (const service of [SERVICE.grainTrain, SERVICE.worksNorth]) expect(g.act(J, { type: 'setService', service, runs: true, window: 2, priority: service === first })).toBeNull();
      return lateTrains(g.c).includes(SERVICE.grainTrain);
    };
    expect([late(SERVICE.grainTrain), late(SERVICE.worksNorth)]).toEqual([false, true]);
  });
});

describe('asking for a train', () => {
  const service = SERVICE.grainTrain;
  const wish = { runs: true, window: 2, priority: false, route: [PATH.oldLine, PATH.trunkSouth] };
  const ask: Act = { type: 'askForTrain', service, wish };
  const answer = (agree: boolean): Act => ({ type: 'answerTrain', service, from: SEAT.harbour, agree });
  const row = (g: Ground) => g.w.services[service]!;
  it('changes nothing until the Junction agrees, and then everything asked for', () => {
    const g = new Ground();
    const before = structuredClone(row(g));
    expect(g.act(SEAT.harbour, ask)).toBeNull();
    expect({ ...row(g), asks: undefined }).toEqual({ ...before, asks: undefined });
    expect(g.act(SEAT.plain, answer(true))).toBe('notYourSeat');
    expect(g.act(J, answer(true))).toBeNull();
    expect(row(g)).toMatchObject(wish);
    expect(g.act(J, answer(false))).toBe('notPossible');
  });
  it('a refusal can be read until the round closes; an open ask stays, a new one takes its place, and it can be taken back', () => {
    const g = new Ground();
    expect(g.act(SEAT.harbour, ask)).toBeNull();
    expect(g.act(SEAT.plain, ask)).toBeNull();
    expect(g.act(SEAT.plain, { type: 'askForTrain', service, wish: { ...wish, route: null } })).toBeNull();
    expect(row(g).asks?.map((x) => [x.seat, x.wish.route === null])).toEqual([[SEAT.plain, true], [SEAT.harbour, false]]);
    expect(g.act(J, answer(false))).toBeNull();
    expect(row(g).route).toBeUndefined();
    expect(row(g).asks?.find((x) => x.seat === SEAT.harbour)?.answer).toBe('refused');
    g.round();
    expect(row(g).asks?.map((x) => x.seat)).toEqual([SEAT.plain]);
    expect(g.act(SEAT.plain, { type: 'askForTrain', service, wish: null })).toBeNull();
    expect(g.act(SEAT.plain, { type: 'askForTrain', service, wish: null })).toBe('notPossible');
  });
  it('is refused for what could not be done, for what is so already, and from the Junction itself', () => {
    const g = new Ground();
    const now = row(g);
    expect(g.act(J, ask)).toBe('notPossible');
    expect(g.act(SEAT.harbour, { type: 'askForTrain', service, wish: { ...wish, route: [PATH.oldLine] } })).toBe('notPossible');
    expect(g.act(SEAT.harbour, { type: 'askForTrain', service, wish: { ...wish, window: 99 } })).toBe('unknownId');
    expect(g.act(SEAT.harbour, { type: 'askForTrain', service, wish: { runs: now.runs, window: now.window, priority: now.priority, route: null } })).toBe('notPossible');
  });
});

describe('the gangs of the line', () => {
  it('may lay a siding for another council, but not its buildings', () => {
    const g = new Ground();
    const siding: Act = { type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 } }, start: true, crews: [] };
    expect(g.act(SEAT.plain, siding)).toBeNull();
    const send = (group: typeof GROUP.trainCrews, project: number): Act => ({ type: 'assignCrews', project: project as never, group, sex: 'men', shifts: fx(8) });
    expect(g.act(SEAT.works, send(GROUP.engineers, 0))).toBe('notYourSeat');
    expect(g.act(SEAT.plain, send(GROUP.trainCrews, 0))).not.toBeNull();
    expect(g.act(J, send(GROUP.trainCrews, 0))).toBeNull();
    expect(g.canteen(true, null)).toBeNull();
    expect(g.act(J, send(GROUP.trainCrews, 1))).toBe('notYourSeat');
    expect(g.round().some((e) => e.type === 'constructionCompleted' && e.project === 0)).toBe(true);
  });
});

describe('a bot at the Junction', () => {
  const does = (g: Ground) => botCommands(g.w, s, J);
  it('sends the grain round a line that is shut, and brings it back when the line is clear', () => {
    const g = came('winterFog', 2, 7);
    const act = does(g).find((x) => x.type === 'setRoute')!;
    expect(act).toMatchObject({ service: SERVICE.grainTrain, route: [PATH.oldLine, PATH.trunkSouth] });
    expect(g.act(J, act)).toBeNull();
    g.w.conditions![0]!.step = 0;
    expect(does(g)).toContainEqual(expect.objectContaining({ type: 'setRoute', service: SERVICE.grainTrain, route: s.services[SERVICE.grainTrain]!.route }));
  });
  it('sends gangs to a washed-out bank at once, though it makes their week the longest on the line', () => {
    const g = came('waterOnTheLine', 2, 5);
    g.works.stretches[STRETCH.ambalaSaharanpur]!.damage = fx(2);
    for (const x of g.w.groups) x.weekPerCrew = { women: fx(8), men: fx(8) };
    const act = does(g).find((x) => x.type === 'placeLineWork' && x.work === LINE_WORK.repair);
    expect(act).toMatchObject({ start: true, crews: [{ shifts: fx(8) }] });
  });
});

describe('a bot at the Junction that is asked for a train', () => {
  const service = SERVICE.grainTrain;
  const round = [PATH.oldLine, PATH.trunkSouth];
  const usual = s.services[service]!.route;
  const wish = (g: Ground, change: Partial<TrainWish>): Act => {
    const { runs, window, priority } = g.w.services[service]!;
    return { type: 'askForTrain', service, wish: { runs, window, priority, route: null, ...change } };
  };
  const answers = (g: Ground) => botCommands(g.w, s, J).filter((x) => x.type === 'answerTrain').map((x) => [x.from, x.agree]);
  it('agrees when it feeds people, after it has said it is ready, and does not send the train back in the same round', () => {
    const g = came('winterFog', 2, 7);
    g.w.seats[J]!.readyStage = g.w.clock.stage;
    expect(g.act(SEAT.harbour, wish(g, { route: round }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.harbour, true]]);
    expect(g.act(J, { type: 'answerTrain', service, from: SEAT.harbour, agree: true })).toBeNull();
    g.w.seats[J]!.readyStage = -1;
    g.w.conditions![0]!.step = 0;
    expect(botCommands(g.w, s, J).some((x) => x.type === 'setRoute' && x.service === service)).toBe(false);
  });
  it('agrees to the older line in the first round: it lets two loads by, and hands at the mandi load no more than two', () => {
    const g = new Ground();
    expect(g.act(SEAT.plain, wish(g, { route: round }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.plain, true]]);
  });
  it('refuses when somebody would go short, and leaves no ask open', () => {
    const g = new Ground();
    expect(g.act(SEAT.works, wish(g, { runs: false }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.works, false]]);
  });
  it('of two asks that contradict each other takes the one that serves people best, whoever sits first, and refuses the other', () => {
    const g = came('winterFog', 2, 7);
    expect(g.act(SEAT.plain, wish(g, { priority: false }))).toBeNull();
    expect(g.act(SEAT.harbour, wish(g, { route: round }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.plain, false], [SEAT.harbour, true]]);
    for (const x of botCommands(g.w, s, J)) if (x.type === 'answerTrain') expect(g.act(J, x)).toBeNull();
    // A third wish for the same train in the same round would undo what was agreed.
    expect(g.act(SEAT.works, wish(g, { route: usual }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.works, false]]);
  });
  it('two that ask for the same are both agreed to', () => {
    const g = came('winterFog', 2, 7);
    for (const seat of [SEAT.plain, SEAT.harbour]) expect(g.act(seat, wish(g, { route: round }))).toBeNull();
    expect(answers(g)).toEqual([[SEAT.plain, true], [SEAT.harbour, true]]);
  });
  it('a bot that only holds the seat refuses', () => {
    const g = came('winterFog', 2, 7);
    g.act(SEAT.harbour, wish(g, { route: round }));
    g.w.seats[J]!.control = 'botHolding';
    expect(answers(g)).toEqual([[SEAT.harbour, false]]);
  });
});

describe('the other bots', () => {
  const asks = (g: Ground, seat: SeatId) => botCommands(g.w, s, seat).filter((x) => x.type === 'askForTrain');
  it('ask a person at the Junction to send the grain round the fog, once, and not again when it is refused', () => {
    const g = came('winterFog', 2, 7);
    g.w.seats[J]!.control = 'player';
    const [act, ...more] = asks(g, SEAT.harbour);
    expect(more).toEqual([]);
    expect(act).toMatchObject({ service: SERVICE.grainTrain, wish: { route: [PATH.oldLine, PATH.trunkSouth] } });
    expect(g.act(SEAT.harbour, act!)).toBeNull();
    for (const seat of [SEAT.plain, SEAT.harbour]) expect(asks(g, seat)).toEqual([]);
    expect(g.act(J, { type: 'answerTrain', service: SERVICE.grainTrain, from: SEAT.harbour, agree: false })).toBeNull();
    for (const seat of [SEAT.plain, SEAT.harbour]) expect(asks(g, seat)).toEqual([]);
  });
  it('ask for nothing on a clear day, nor when a bot keeps the timetable', () => {
    const clear = came('winterFog', 0, 7);
    clear.w.seats[J]!.control = 'player';
    expect(asks(clear, SEAT.harbour)).toEqual([]);
    const g = came('winterFog', 2, 7);
    g.w.seats[J]!.control = 'bot';
    expect(asks(g, SEAT.harbour)).toEqual([]);
  });
});
