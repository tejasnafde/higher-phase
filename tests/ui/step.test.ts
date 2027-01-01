// Intents in, commands out: the acts the worked example leaves out, the desk,
// the pointer, the radial menu and the clock.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import { corridor, GOOD, GROUP, ORDER, REGION, SEAT, SERVICE, SITE } from '../../src/shared/scenarios/corridor';
import type { WorldState } from '../../src/shared/state';
import { CONGRESS, PLANNER } from '../../src/ui/dev/conditions';
import type { Hit } from '../../src/ui/model';
import { Player } from './player';

const opening = (seat: SeatId): WorldState => openingState(corridor, 1, [seat]);
const player = (seat: SeatId, screen: Player['model']['screen'] = 'plan'): Player => new Player(corridor, opening(seat), seat, screen);
const made = (all: typeof PLANNER, key: string, seat: SeatId, screen: Player['model']['screen']): Player => {
  const c = all.find((x) => x.key === key)!.make(seat);
  return new Player(c.scenario, c.state, seat, screen);
};
const point = { x: 10, y: 10 };

describe('planning acts', () => {
  it('sets a final use and a floor where they stand', () => {
    const p = player(SEAT.harbour).turnBy(`setFinalUse:${REGION.harbour}:${GOOD.meals}`, -1).turnBy(`setFloor:${REGION.harbour}:${GOOD.meals}`, -1, true);
    expect(p.adopt()).toEqual([
      { seat: SEAT.harbour, round: 0, type: 'setFinalUse', region: REGION.harbour, good: GOOD.meals, perRound: fx(9) },
      { seat: SEAT.harbour, round: 0, type: 'setFloor', region: REGION.harbour, good: GOOD.meals, perRound: fx(5) },
    ]);
  });
  it('makes a good free, and changes the runs of a process', () => {
    const p = player(SEAT.junction).press(`free:${REGION.junction}:${GOOD.meals}`);
    const runs = p.page.foci.find((f) => f.id.startsWith('runs:'))!.id;
    const sent = p.turnBy(runs, -1).adopt();
    expect(sent.map((c) => c.type)).toEqual(['freeGood', 'setRuns']);
    expect(sent[0]).toMatchObject({ region: REGION.junction, good: GOOD.meals, free: true });
  });
  it('sends crews to class and limits a week', () => {
    const p = player(SEAT.harbour, 'weeks').press(`group:${GROUP.dockers}`).turnBy(`train:${SITE.school}`, 1).turnBy('limit', -1);
    p.give({ type: 'back' });
    expect(p.adopt()).toMatchObject([{ type: 'train', group: GROUP.dockers, crews: fx(1), site: SITE.school }, { type: 'setLimit', remove: false, limit: { kind: 'week', group: GROUP.dockers, shifts: fx(5) } }]);
  });
  it('changes a technique that needs no kit', () => {
    const p = player(SEAT.harbour, 'kits');
    const bare = p.page.foci.find((f) => f.id.startsWith('bare:'))!.id;
    expect(p.press(bare).adopt()).toMatchObject([{ type: 'setTechnique' }]);
  });
  it('offers an order of its own', () => {
    const p = player(SEAT.plain).press(`order:${ORDER.grain}`).press('offer').turnBy('round:0', 1).press('lay');
    expect(p.sent).toEqual([]);
    expect(p.adopt()).toMatchObject([{ type: 'offerOrder', recipient: SEAT.harbour, terms: { kind: 'delivery', from: REGION.plain, to: REGION.harbour } }]);
  });
  it('moves care between women and men and never cuts it', () => {
    const p = player(SEAT.harbour, 'weeks').press(`group:${GROUP.dockers}`);
    const week = p.state!.groups[GROUP.dockers]!.week;
    p.turnBy(`line:${week.findIndex((l) => l.kind === 'care' && l.sex === 'women')}`, -1).give({ type: 'back' });
    const [c] = p.adopt();
    const care = (all: typeof week): number => all.filter((l) => l.kind === 'care').reduce((a, l) => a + l.shifts, 0);
    expect(c?.type === 'setRota' && care(c.week)).toBe(care(week));
  });
  it('does not let a recipient raise what a giver sends, or a stranger touch it', () => {
    const p = player(SEAT.harbour).turnBy(`amount:${ORDER.grain}:0`, 1);
    expect(p.model.desks[0].commands).toEqual([]);
    expect(p.model.notice).not.toBeNull();
    const works = player(SEAT.works, 'timetable').press(`train:${SERVICE.grainTrain}`).turnBy(`load:${ORDER.grain}:0`, -1);
    expect(works.model.desks[0].commands).toEqual([]);
  });
});

describe('the desk', () => {
  it('sends nothing before the plan is adopted, whatever is changed', () => {
    const p = player(SEAT.plain);
    p.press(`order:${ORDER.grain}`).press('sign').turnBy(`amount:${ORDER.grain}:0`, -1).turnBy(`reserve:${SITE.barn}:${GOOD.grain}:seed`, -1).sheet('timetable').press(`train:${SERVICE.grainTrain}`).press('window:1');
    p.press('desk:1').sheet('weeks').give({ type: 'back' }, { type: 'inspect' }, { type: 'radialOpen' }, { type: 'radialClose', choose: false });
    expect(p.sent).toEqual([]);
    expect(p.model.desks[0].commands.length).toBeGreaterThan(1);
  });
  it('keeps two plans apart and sends only the one in hand', () => {
    const p = player(SEAT.harbour).turnBy(`reserve:${SITE.store}:${GOOD.grain}:emergency`, -1).press('desk:1').turnBy(`setFinalUse:${REGION.harbour}:${GOOD.meals}`, -1);
    expect(p.adopt()).toMatchObject([{ type: 'setFinalUse' }]);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'setReserve' }]);
  });
  it('drops a change that only puts back what stood', () => {
    const p = player(SEAT.harbour).turnBy(`reserve:${SITE.store}:${GOOD.grain}:emergency`, -2).turnBy(`reserve:${SITE.store}:${GOOD.grain}:emergency`, 2);
    expect(p.model.desks[0].commands).toEqual([]);
  });
  it('stamps the round that is open when the plan is sent', () => {
    const p = player(SEAT.harbour).turnBy(`reserve:${SITE.store}:${GOOD.grain}:emergency`, -1);
    p.state!.clock.round = 2;
    expect(p.changed(p.state!).adopt()[0]!.round).toBe(2);
  });
  it('lays a remedy from the shortage card on the desk', () => {
    const p = made(PLANNER, 'opening', SEAT.plain, 'plan').press('card').press('remedy:0');
    expect(p.sent).toEqual([]);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'setFinalUse', region: REGION.plain }]);
  });
  it('warns once when a seat is ready with changes unsent', () => {
    const p = player(SEAT.harbour).turnBy(`reserve:${SITE.store}:${GOOD.grain}:emergency`, -1).give({ type: 'ready' });
    expect(p.sent).toEqual([]);
    expect(p.give({ type: 'ready' }).taken()).toEqual([{ seat: SEAT.harbour, round: 0, type: 'ready', stage: 0 }]);
  });
});

describe('a wagon', () => {
  it('is picked up, carried to another round and put down', () => {
    const p = player(SEAT.plain, 'timetable').press(`load:${ORDER.grain}:0`);
    expect(p.model.held).toMatchObject({ order: ORDER.grain, from: 0, over: 0, amount: fx(1) });
    for (let i = 0; i < 3; i++) p.give({ type: 'navigate', direction: 'right' });
    p.give({ type: 'confirm' });
    expect(p.model.held).toBeNull();
    expect(p.adopt()).toMatchObject([{ type: 'setOrder', order: ORDER.grain, terms: { byRound: [fx(3), fx(3), fx(3), fx(1)] } }]);
  });
  it('goes back where it was with back, and off the timetable when carried down', () => {
    const p = player(SEAT.plain, 'timetable').press(`load:${ORDER.grain}:0`).give({ type: 'navigate', direction: 'right' }, { type: 'back' });
    expect(p.model.desks[0].commands).toEqual([]);
    p.press(`load:${ORDER.grain}:0`).give({ type: 'navigate', direction: 'down' }, { type: 'confirm' });
    expect(p.adopt()).toMatchObject([{ terms: { byRound: [fx(3), fx(3), fx(3), fx(0)] } }]);
  });
  it('follows a pressed pointer, and stays in the hand after a click', () => {
    const over = (p: Player, id: string): Player => { p.under = { cell: id, step: 0 } satisfies Hit; return p.give({ type: 'pointerMove', at: point }); };
    const p = over(player(SEAT.plain, 'timetable'), `load:${ORDER.grain}:0`).give({ type: 'pointerDown', at: point, button: 'primary' });
    over(p, `load:${ORDER.grain}:3`).give({ type: 'pointerUp', at: point, button: 'primary' });
    expect(p.model.held).toBeNull();
    expect(p.model.desks[0].commands).toMatchObject([{ terms: { byRound: [fx(3), fx(3), fx(3), fx(1)] } }]);
    over(p, `load:${ORDER.grain}:0`).give({ type: 'pointerDown', at: point, button: 'primary' }, { type: 'pointerUp', at: point, button: 'primary' });
    expect(p.model.held).not.toBeNull();
    // Away from the rounds it hangs where it came from, so letting go there changes nothing.
    over(p, `load:${ORDER.grain}:2`);
    p.under = null;
    p.give({ type: 'pointerMove', at: point });
    expect(p.model.held).toMatchObject({ over: 0 });
    over(p, `load:${ORDER.grain}:off`);
    expect(p.model.held).toMatchObject({ over: null });
  });
  it('shows the round it hangs over, with the room there before and after', () => {
    const p = player(SEAT.plain, 'timetable').press(`load:${ORDER.grain}:0`).give({ type: 'navigate', direction: 'right' });
    expect(p.text).toMatch(/Trains in round II/);
    expect(p.text).toMatch(/One load from I to II/);
  });
});

describe('the pointer and the radial menu', () => {
  it('a click presses a cell by pointerDown alone, and the steps beside a number change it', () => {
    const p = player(SEAT.harbour);
    p.under = { cell: 'open:weeks', step: 0 };
    p.give({ type: 'pointerDown', at: point, button: 'primary' }, { type: 'pointerUp', at: point, button: 'primary' });
    expect(p.model.screen).toBe('weeks');
    p.sheet('plan').under = { cell: `reserve:${SITE.store}:${GOOD.grain}:emergency`, step: -1 };
    p.give({ type: 'pointerDown', at: point, button: 'primary' });
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'setReserve', amount: fx(1) }]);
  });
  it('a right click opens the menu and presses nothing under it', () => {
    const p = player(SEAT.harbour);
    p.under = { cell: 'open:weeks', step: 0 };
    p.give({ type: 'pointerDown', at: point, button: 'secondary' }, { type: 'radialOpen' });
    expect(p.model.screen).toBe('plan');
    expect(p.model.radial).toEqual({ aim: null });
  });
  it('chooses by direction, and nothing at all from the middle', () => {
    const p = player(SEAT.harbour).give({ type: 'radialOpen' }, { type: 'radialAim', degrees: 95, reach: 1 }, { type: 'radialClose', choose: true });
    expect(p.model.screen).toBe('timetable');
    p.give({ type: 'radialOpen' }, { type: 'radialAim', degrees: 0, reach: 0.2 }, { type: 'radialClose', choose: true });
    expect(p.model.screen).toBe('timetable');
  });
});

describe('Congress, promises and the clock', () => {
  it('sends an appeal at once', () => {
    expect(made(CONGRESS, 'readback', SEAT.harbour, 'congress').press(`appeal:${ORDER.grain}`).taken()).toEqual([{ seat: SEAT.harbour, round: 7, type: 'appeal', about: { order: ORDER.grain } }]);
  });
  it('supports another council\'s alternative and declines an amendment', () => {
    expect(made(CONGRESS, 'compared', SEAT.harbour, 'congress').press('endorse:0').taken()).toMatchObject([{ type: 'endorseDraft', draft: 0 }]);
    expect(made(CONGRESS, 'amendments', SEAT.plain, 'congress').press('decline:0').taken()).toMatchObject([{ type: 'answerAmendment', amendment: 0, accept: false }]);
  });
  it('shows how a bot would vote, and why, while an amendment is open', () => {
    const p = made(CONGRESS, 'amendments', SEAT.harbour, 'congress').press('amend:0');
    expect(p.text).toMatch(/Chose on .*: the choices differ, by \d/);
    expect(p.sent).toEqual([]);
  });
  it('lights who loses a shift', () => {
    expect(made(CONGRESS, 'compared', SEAT.harbour, 'congress').text).toMatch(/Longer weeks .*\+2 shifts a week Fitters, men/);
  });
  it('changes line in public, during a session', () => {
    expect(made(CONGRESS, 'dispute', SEAT.harbour, 'congress').press('line').press('line:2').press('take').taken()).toMatchObject([{ type: 'changeLine' }]);
  });
  it('puts the hall aside to look at a place, and any press brings it back', () => {
    const p = made(CONGRESS, 'dispute', SEAT.harbour, 'congress').press('where');
    expect(p.model.shown).not.toBeNull();
    expect(p.look?.target).toEqual(p.model.shown);
    p.give({ type: 'pan', x: 1, y: 0, zoom: 0, turn: 0 }, { type: 'pointerMove', at: point });
    expect(p.model.shown).not.toBeNull();
    expect(p.page.root.attrs['class']).toMatch(/peek/);
    p.give({ type: 'confirm' });
    expect(p.model).toMatchObject({ shown: null, screen: 'congress' });
    expect(p.page.root.attrs['class']).not.toMatch(/peek/);
    expect(p.sent).toEqual([]);
  });
  it('shows the place of the lit cell with the inspect button', () => {
    const p = made(CONGRESS, 'compared', SEAT.harbour, 'congress').to('endorse:0').give({ type: 'inspect' });
    expect(p.model.shown).not.toBeNull();
    expect(p.give({ type: 'back' }).model).toMatchObject({ shown: null, screen: 'congress' });
    expect(p.page.on?.id).toBe('endorse:0');
    expect(p.sent).toEqual([]);
  });
  it('sends a work team to a missed receipt', () => {
    const p = made(PLANNER, 'waiting', SEAT.harbour, 'timetable');
    const gap = p.state!.receipts.find((r) => r.received < r.sent)!;
    expect(p.press(`receipt:${gap.id}`).press('team').taken()).toMatchObject([{ type: 'sendWorkTeam', receipt: gap.id }]);
  });
  it('calls an emergency power only with a mandate', () => {
    const p = player(SEAT.plain);
    p.press(p.page.foci.find((f) => f.id.startsWith('power:'))!.id);
    expect(p.sent).toEqual([]);
    expect(p.press('invoke').taken()).toMatchObject([{ type: 'invokePower', mandate: { endRound: expect.any(Number) } }]);
  });
  it('holds the clock, changes its speed, and takes ready back', () => {
    const p = made(PLANNER, 'waiting', SEAT.harbour, 'plan').give({ type: 'pause' }, { type: 'speed', by: 1 });
    expect(p.taken()).toMatchObject([{ type: 'setSpeed', speed: 0 }, { type: 'setSpeed', speed: 2 }]);
    p.state!.seats[SEAT.harbour]!.readyStage = p.state!.clock.stage;
    expect(p.changed(p.state!).give({ type: 'ready' }).taken()).toMatchObject([{ type: 'notReady' }]);
  });
  it('lets a spectator read and send nothing', () => {
    const p = new Player(corridor, opening(SEAT.plain), null, 'plan').give({ type: 'ready' }, { type: 'pause' });
    for (const f of p.page.foci) if (f.id !== 'year') p.to(f.id).give({ type: 'adjust', steps: 1, large: false });
    expect(p.sent).toEqual([]);
    expect(p.model.desks[0].commands).toEqual([]);
  });
});
