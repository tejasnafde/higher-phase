// The map: what a press means in each mode and the way out of it, every
// building act, alerts, overlays, and what stays under the pointer.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { checkBuilding, validSpots } from '../../src/shared/ground';
import type { ProjectId, SeatId } from '../../src/shared/ids';
import { corridor } from '../../src/shared/scenarios/corridor';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, ORDER, PATH, SEAT, SERVICE, SITE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { alertsOf, MOST_ALERTS, pins } from '../../src/ui/alerts';
import { boxOf, cardAt } from '../../src/ui/aside';
import { withDesk } from '../../src/ui/desk';
import { PLANNER } from '../../src/ui/dev/conditions';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { simApi } from '../../src/ui/dev/world';
import { firstStep } from '../../src/ui/ground';
import { inGame, type Game } from '../../src/ui/model';
import { overlaysOf } from '../../src/ui/views/legend';
import { textOf, type VNode } from '../../src/ui/vnode';
import { wayTo } from './player';
import { MapPlayer } from './map-player';

const play = (key = 'opening', seat: SeatId = SEAT.plain): MapPlayer => new MapPlayer(key, seat);
const game = (p: MapPlayer): Game => { const e = p.env; if (!inGame(e)) throw new Error('No game'); return e; };
/** The Plain's second piece of work: the siding was the first. */
const railhead = { kind: 'project', project: 1 as ProjectId } as const;

describe('the open map', () => {
  it('is where the game opens, with nothing over it but the strip, the bar and the pins', () => {
    const p = play();
    expect(p.model.screen).toBe('map');
    expect(p.model.panels).toEqual([]);
    expect(p.page.on).toBeNull();
    expect(p.page.foci.map((f) => f.id)).toEqual(expect.arrayContaining(['open:plan', 'open:weeks', 'open:congress', 'open:minutes', 'speed:0', 'menu:rail', 'adopt', 'ready']));
  });
  it('selects what lies under a click and opens its panel, and closes it on open ground', () => {
    const p = play('stalled').click(play('stalled').at(railhead));
    expect(p.model.selection).toEqual(railhead);
    expect(p.text).toMatch(/has stopped|0\.9 loads of steelwork/i);
    p.click({ x: 10, y: 400 });
    expect(p.model.panels).toEqual([]);
    expect(p.model.selection).toBeNull();
    expect(p.sent).toEqual([]);
  });
  it('goes from one thing to the next while a panel is open', () => {
    const p = play();
    p.click(p.at({ kind: 'plot', plot: 5 as never }));
    expect(p.text).toMatch(/Village common land/);
    p.click(p.at({ kind: 'plot', plot: 2 as never }));
    expect(p.model.panels.length).toBe(1);
    expect(p.model.selection).toEqual({ kind: 'plot', plot: 2 });
  });
  it('keeps the strip and the bar live under the pointer beside an open panel', () => {
    const p = play('stalled');
    p.click(p.at(railhead));
    p.under = { cell: 'speed:2', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 90, y: 780 }, button: 'primary' });
    expect(p.taken()).toMatchObject([{ type: 'setSpeed', speed: 2 }]);
    expect(p.model.panels.length).toBe(1);
  });
  it('opens a full table from the strip and comes back with back', () => {
    const p = play();
    p.under = { cell: 'row:0', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 290, y: 20 }, button: 'primary' });
    expect(p.model.screen).toBe('plan');
    p.under = null;
    expect(p.give({ type: 'back' }).model.screen).toBe('map');
  });
  it('gives every panel of every thing cells a controller can walk, in every condition and seat', () => {
    for (const c of GROUNDS) for (const seat of [0, 1, 2, 3] as SeatId[]) {
      const p = play(c.key, seat);
      const w = p.state!.works!;
      const map = p.scenario!.map!;
      const things = [
        ...map.plots.map((x) => ({ kind: 'plot' as const, plot: x.id })), ...w.buildings.map((x) => ({ kind: 'building' as const, building: x.id })), ...w.projects.map((x) => ({ kind: 'project' as const, project: x.id })),
        ...w.tracks.map((x) => ({ kind: 'track' as const, track: x.id })), ...map.stretches.map((x) => ({ kind: 'stretch' as const, stretch: x.id })), ...p.scenario!.sites.map((x) => ({ kind: 'site' as const, site: x.id })),
        ...p.scenario!.regions.map((x) => ({ kind: 'region' as const, region: x.id })), ...p.scenario!.services.map((x) => ({ kind: 'service' as const, service: x.id })), ...p.scenario!.paths.map((x) => ({ kind: 'path' as const, path: x.id })),
        ...p.scenario!.groups.map((x) => ({ kind: 'group' as const, group: x.id })), ...p.state!.orders.map((x) => ({ kind: 'order' as const, order: x.id })),
      ];
      for (const t of things) {
        p.model = { ...p.model, selection: t, panels: [{ kind: 'thing' }], focus: {} };
        const { foci, on, root } = p.page;
        const where = `${c.key}, seat ${seat}, ${JSON.stringify(t)}`;
        expect(new Set(foci.map((f) => f.id)).size, where).toBe(foci.length);
        for (const f of foci) expect(wayTo(foci, on!.id, f.id), `${where}: ${f.id}`).not.toBeNull();
        expect(textOf(root), where).not.toMatch(/undefined|\bNaN\b|\[object|\bnull\b|infeasible|[\u2013\u2014\u2190-\u21ff\u2600-\u27bf]/i);
      }
    }
  }, 60_000);
});

describe('build', () => {
  it('starts on a place that fits, moves only over places that fit, turns, and is put away with back', () => {
    const p = play().ring('Stores');
    expect(p.model.mode).toMatchObject({ kind: 'build', building: BUILDING.coveredStore, reasons: [] });
    const spot = (): unknown => (p.model.mode.kind === 'build' ? p.model.mode.spot : null);
    const first = spot();
    p.give({ type: 'snapCursor', degrees: 270 });
    expect(spot()).not.toEqual(first);
    const all = validSpots(p.scenario!, p.state!, SEAT.plain, BUILDING.coveredStore, GROUND.plain).map((s) => `${s.x},${s.y}`);
    for (const degrees of [270, 0, 270, 180, 90, 90, 90]) {
      p.give({ type: 'snapCursor', degrees });
      const s = spot() as { x: number; y: number };
      expect(all).toContain(`${s.x},${s.y}`);
    }
    p.give({ type: 'inspect' });
    expect(p.model.mode).toMatchObject({ turn: 1 });
    p.give({ type: 'back' });
    expect(p.model.mode).toEqual({ kind: 'inspect' });
    expect(p.sent).toEqual([]);
    expect(p.model.desks[0].commands).toEqual([]);
  });
  it('is red under a pointer where it does not fit, says why, and cannot be put down there', () => {
    const p = play().ring('Rail', 'Railhead').move(play().cellAt(GROUND.plain, 13, 11));
    const { mode } = p.model;
    if (mode.kind !== 'build' || !mode.spot) throw new Error('No ghost');
    expect(mode.reasons).toEqual(checkBuilding(p.scenario!, p.state!, SEAT.plain, BUILDING.railhead, mode.spot));
    expect(mode.reasons.length).toBeGreaterThan(0);
    expect(p.text).toMatch(/siding/i);
    p.click(p.cellAt(GROUND.plain, 13, 11));
    expect(p.model.panels).toEqual([]);
    expect(p.model.notice).toMatch(/siding/i);
  });
  it('leaves the ghost without a place when the pointer leaves the ground', () => {
    const p = play().ring('Stores').move({ x: 5, y: 400 });
    expect(p.model.mode).toMatchObject({ kind: 'build', spot: null });
    p.give({ type: 'confirm' });
    expect(p.model.panels).toEqual([]);
  });
  it('asks who builds it, says what their week becomes, and lays it on the desk', () => {
    const p = play().ring('Stores').give({ type: 'confirm' });
    p.turnBy(`crew:${GROUP.labourers}:men`, 2);
    expect(p.text).toMatch(/week of 10 becomes 11/);
    p.press('lay');
    expect(p.sent).toEqual([]);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'placeBuilding', building: BUILDING.coveredStore, start: true, crews: [{ group: GROUP.labourers, sex: 'men', shifts: fx(2) }] }]);
    expect(p.model.mode.kind).toBe('inspect');
  });
  it('goes back to the ground from that question with the ghost still in the hand', () => {
    const p = play().ring('Stores').give({ type: 'confirm' }, { type: 'back' });
    expect(p.model.panels).toEqual([]);
    expect(p.model.mode.kind).toBe('build');
  });
  it('can be sent at once', () => {
    const p = play().ring('Stores').give({ type: 'confirm' }).turnBy('start', 1).press('send');
    expect(p.taken()).toMatchObject([{ type: 'placeBuilding', start: false, crews: [] }]);
    expect(p.model.desks[0].commands).toEqual([]);
  });
  it('shows what lies on the desk as marked out, and nothing may stand on it', () => {
    const p = play().ring('Stores').give({ type: 'confirm' }).press('lay').give({ type: 'back' });
    const w = withDesk(p.state!, p.scenario!, p.model.desks[0]);
    expect(w.works!.projects.filter((x) => x.seat === SEAT.plain)).toMatchObject([{ status: 'surveyed' }]);
    const c = p.model.desks[0].commands[0]!;
    if (c.type !== 'placeBuilding') throw new Error('No building');
    p.ring('Homes').move(p.cellAt(GROUND.plain, c.spot.x, c.spot.y));
    expect(p.model.mode).toMatchObject({ kind: 'build', reasons: expect.arrayContaining([expect.objectContaining({ kind: 'occupied' })]) });
  });
  it('lists what fits first, and says of the rest why not', () => {
    const p = play();
    p.under = { cell: 'menu:rail', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 330, y: 780 }, button: 'primary' });
    expect(p.page.foci.map((f) => f.id)).toEqual(['line:0', 'line:1', 'line:2', 'type:0', 'close', 'rest'].filter((x) => p.page.foci.some((f) => f.id === x)));
    expect(p.text).not.toMatch(/Lay a siding first/);
    p.press('rest');
    expect(p.text).toMatch(/Railhead .*siding/);
  });
});

describe('what must come first', () => {
  const LAY = 'Lay a siding first';
  it('is said in the same words by the card, the menu and the ghost, and the card begins with it', () => {
    const p = play();
    p.under = { cell: 'menu:rail', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 330, y: 780 }, button: 'primary' });
    p.under = null;
    p.press('rest');
    expect(p.text).toMatch(new RegExp(`Railhead [^R]*${LAY}`));
    p.under = null;
    const q = play().ring('Rail', 'Railhead');
    expect(q.text).toContain(`${LAY}.`);
    q.give({ type: 'confirm' });
    expect(q.model.notice).toBe(`${LAY}.`);
    const c = play();
    c.model = { ...c.model, panels: [{ kind: 'loading', ground: GROUND.plain }] };
    expect(c.text).toContain(`Railhead 3 more a round. ${LAY}`);
    c.press(`type:${BUILDING.railhead}`);
    expect(c.model.mode).toMatchObject({ kind: 'line', work: LINE_WORK.siding });
  });
  it('is under way once it is on the desk, and gone once it lies there', () => {
    const p = play().ring('Rail', 'Siding').give({ type: 'confirm' }).press('lay');
    p.model = { ...p.model, panels: [{ kind: 'loading', ground: GROUND.plain }] };
    expect(p.text).toContain('Railhead 3 more a round. The siding is not laid yet');
    expect(p.press(`type:${BUILDING.railhead}`).model.selection).toMatchObject({ kind: 'project' });
    const q = play('siding');
    q.model = { ...q.model, panels: [{ kind: 'loading', ground: GROUND.plain }] };
    expect(q.text).toMatch(/Railhead 3 more a round Covered store/);
    expect(q.press(`type:${BUILDING.railhead}`).model.mode).toMatchObject({ kind: 'build', building: BUILDING.railhead, reasons: [] });
  });
  it('comes from the rule of the building and not from its name', () => {
    const p = play();
    const own = JSON.parse(JSON.stringify(p.scenario)) as NonNullable<typeof p.scenario>;
    own.map!.buildingTypes[BUILDING.creche]!.touches = [{ what: 'building', type: BUILDING.canteen, within: 1, length: 0 }];
    const g = { ...game(p), scenario: own };
    expect(firstStep(g, p.model, BUILDING.creche, GROUND.plain)).toMatchObject({ take: { kind: 'building', building: BUILDING.canteen }, words: expect.stringMatching(/^Build a .* first$/) });
    expect(firstStep(g, p.model, BUILDING.coveredStore, GROUND.plain)).toBeNull();
  });
});

describe('line', () => {
  const lies = (p: MapPlayer) => { const { mode } = p.model; if (mode.kind !== 'line' || mode.place?.kind !== 'ground') throw new Error('No siding in the hand'); return { ...mode.place.spot, reasons: mode.reasons }; };
  const siding = (): MapPlayer => play().ring('Rail', 'Siding');
  it('lays a whole siding with one click, on the nearest ground that takes one', () => {
    const p = siding().move(play().cellAt(GROUND.plain, 14, 6));
    const { reasons, ...spot } = lies(p);
    expect(reasons).toEqual([]);
    expect(spot).toMatchObject({ ground: GROUND.plain, length: 7 });
    expect(p.text).toMatch(/700 m 1\.4 steelwork of 1\.5 in store/);
    expect(p.text).not.toMatch(/\bcells?\b/);
    p.click(p.cellAt(GROUND.plain, 14, 6)).press('lay');
    expect(p.adopt()).toMatchObject([{ type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot } }]);
    expect(p.play()).toEqual([]);
  });
  it('is drawn out longer with the button held, and springs back from where it may not lie', () => {
    const p = siding().move(play().cellAt(GROUND.plain, 13, 10));
    const at = p.cellAt(GROUND.plain, 13, 10);
    p.give({ type: 'pointerDown', at, button: 'primary' });
    const from = lies(p);
    p.move(p.cellAt(GROUND.plain, from.x + 8, from.y));
    expect(lies(p)).toMatchObject({ x: from.x, length: 9, reasons: [] });
    p.move(p.cellAt(GROUND.plain, from.x + 2, from.y));
    expect(lies(p).length).toBe(7);
    // West of the yard lies the cooperative's plot, and no siding crosses from one to the other.
    p.move(p.cellAt(GROUND.plain, from.x - 4, from.y));
    expect(lies(p).reasons.length).toBeGreaterThan(0);
    p.give({ type: 'pointerUp', at: p.cellAt(GROUND.plain, from.x - 4, from.y), button: 'primary' });
    expect(p.model).toMatchObject({ panels: [], laid: null });
    expect(p.model.notice).toBeTruthy();
    expect(lies(p)).toEqual(from);
  });
  it('is laid by a controller with one press, moved by the stick and made longer', () => {
    expect(siding().give({ type: 'confirm' }).model.panels).toMatchObject([{ kind: 'place', what: { place: { spot: { length: 7 } } } }]);
    const p = siding();
    const first = lies(p);
    p.give({ type: 'snapCursor', degrees: 90 });
    expect(lies(p)).not.toEqual(first);
    expect(lies(p).reasons).toEqual([]);
    p.give({ type: 'inspect' });
    expect(lies(p)).toMatchObject({ length: 8, reasons: [] });
    for (let i = 0; i < 12 && lies(p).length !== 7; i++) { p.give({ type: 'inspect' }); expect(lies(p).reasons).toEqual([]); }
    expect(lies(p).length).toBe(7);
    expect(p.give({ type: 'back' }).model.mode.kind).toBe('inspect');
  });
  it('is refused with its reason on ground that is another council\'s, and is never said to start there', () => {
    const p = siding();
    p.view.focus = { kind: 'region', region: p.scenario!.map!.grounds[GROUND.harbour]!.region };
    p.settle();
    const at = p.cellAt(GROUND.harbour, 20, 10);
    p.move(at);
    expect(lies(p).reasons.length).toBeGreaterThan(0);
    expect(p.text).toMatch(/The Harbour decides here/);
    expect(p.text).not.toMatch(/It starts here/);
    p.click(at);
    expect(p.model.panels).toEqual([]);
    expect(p.model.notice).toBe('The Harbour decides here.');
  });
  it('is red where the simulation itself would not take it', () => {
    const p = new MapPlayer('opening', SEAT.plain, undefined, { sim: { ...simApi, previewWorks: (state, scenario, draft) => { const r = simApi.previewWorks!(state, scenario, draft); return { ...r, projects: r.projects.slice(0, -1) }; } } });
    p.ring('Rail', 'Siding');
    expect(lies(p).reasons).toEqual([{ kind: 'unknown' }]);
  });
  it('puts a passing loop on a stretch, the tightest first', () => {
    const p = play('opening', SEAT.junction).ring('Rail', 'Passing loop');
    expect(p.model.mode).toMatchObject({ kind: 'line', work: LINE_WORK.loop, place: { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur }, reasons: [] });
    p.give({ type: 'snapCursor', degrees: 180 });
    expect(p.model.mode).toMatchObject({ kind: 'line', place: { kind: 'stretch' } });
    p.give({ type: 'snapCursor', degrees: 0 }, { type: 'confirm' }).press('lay');
    expect(p.adopt()).toMatchObject([{ type: 'placeLineWork', work: LINE_WORK.loop, place: { kind: 'stretch' } }]);
    expect(play('opening', SEAT.junction).ring('Rail', 'Passing loop').give({ type: 'back' }).model.mode.kind).toBe('inspect');
  });
});

describe('route', () => {
  const by = (p: MapPlayer): MapPlayer => { p.model = { ...p.model, selection: { kind: 'service', service: SERVICE.grainTrain }, panels: [{ kind: 'thing' }] }; return p.press('route'); };
  it('picks lines one after another until they arrive, and lays the change on the desk', () => {
    const p = by(play('opening', SEAT.junction));
    expect(p.model.mode).toEqual({ kind: 'route', service: SERVICE.grainTrain, route: [], joins: false });
    const line = (stretch: number): void => { p.click(p.at({ kind: 'stretch', stretch: stretch as never })); };
    line(STRETCH.hisarBhiwani);
    expect(p.model.mode).toMatchObject({ route: [PATH.oldLine], joins: false });
    line(STRETCH.madarPalanpur);
    expect(p.model.mode).toMatchObject({ route: [PATH.oldLine, PATH.trunkSouth], joins: true });
    p.give({ type: 'confirm' });
    expect(p.model.mode.kind).toBe('inspect');
    expect(p.adopt()).toMatchObject([{ type: 'setRoute', service: SERVICE.grainTrain, route: [PATH.oldLine, PATH.trunkSouth] }]);
  });
  it('takes back one line at a time, then leaves', () => {
    const p = by(play('opening', SEAT.junction));
    p.click(p.at({ kind: 'stretch', stretch: STRETCH.hisarBhiwani }));
    expect(p.give({ type: 'back' }).model.mode).toMatchObject({ kind: 'route', route: [] });
    expect(p.give({ type: 'back' }).model.mode.kind).toBe('inspect');
    expect(p.sent).toEqual([]);
  });
});

describe('kit and demolish', () => {
  it('puts the kit down on one half-built hall', () => {
    const p = play('stalled', SEAT.works);
    p.model = { ...p.model, panels: [{ kind: 'order', order: ORDER.kitYear1 }] };
    p.press('putdown');
    expect(p.model.mode).toEqual({ kind: 'kit', order: ORDER.kitYear1, onto: railhead, allowed: true });
    p.give({ type: 'confirm' });
    expect(p.adopt()).toMatchObject([{ type: 'setKit', order: ORDER.kitYear1, site: SITE.mandi, project: 1 }]);
    const q = play('stalled', SEAT.works);
    q.model = { ...q.model, panels: [{ kind: 'order', order: ORDER.kitYear1 }] };
    expect(q.press('putdown').give({ type: 'back' }).model.mode.kind).toBe('inspect');
    expect(q.model.desks[0].commands).toEqual([]);
  });
  it('takes down a building, and lifts a siding', () => {
    const p = play();
    p.under = { cell: 'menu:down', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 860, y: 780 }, button: 'primary' });
    p.under = null;
    expect(p.model.mode).toMatchObject({ kind: 'demolish', allowed: true });
    p.give({ type: 'snapCursor', degrees: 90 }, { type: 'confirm' });
    expect(p.adopt()).toMatchObject([{ type: 'demolish', what: { kind: 'building' } }]);
    const q = play('siding');
    q.model = { ...q.model, selection: { kind: 'track', track: 2 as never }, panels: [{ kind: 'thing' }] };
    q.press('demolish').give({ type: 'confirm' });
    expect(q.adopt()).toMatchObject([{ type: 'demolish', what: { kind: 'track', track: 2 } }]);
    q.model = { ...q.model, selection: { kind: 'track', track: 2 as never }, panels: [{ kind: 'thing' }] };
    expect(q.press('demolish').give({ type: 'back' }).model.mode.kind).toBe('inspect');
  });
});

describe('a project', () => {
  const open = (key = 'stalled'): MapPlayer => { const p = play(key); return p.click(p.at(railhead)); };
  it('is paused, begun again and given up', () => {
    expect(open().press('pause').adopt()).toMatchObject([{ type: 'pauseProject', project: 1 }]);
    const p = open();
    p.state!.works!.projects.find((x) => x.id === railhead.project)!.status = 'paused';
    expect(p.changed(p.state!).press('go').adopt()).toMatchObject([{ type: 'startProject', project: 1 }]);
    expect(open().press('cancel').adopt()).toMatchObject([{ type: 'cancelProject', project: 1 }]);
  });
  it('is given other crews, and shows what their week becomes', () => {
    expect(open().turnBy(`crew:${GROUP.owners}:men`, 3).adopt()).toMatchObject([{ type: 'assignCrews', project: 1, group: GROUP.owners, sex: 'men', shifts: fx(3) }]);
  });
  it('is served before or after the others', () => {
    const p = open();
    p.state!.works!.projects.push({ ...p.state!.works!.projects.find((x) => x.id === railhead.project)!, id: 90 as never, asks: [], what: { kind: 'building', type: BUILDING.housing, spot: { ground: GROUND.plain, x: 2, y: 11, turn: 0 } } });
    expect(p.changed(p.state!).press('rank').adopt()).toMatchObject([{ type: 'rankProject', project: 1 }]);
  });
  it('asks another council for what is short, which binds nobody and shows on its map', () => {
    const p = play('stalled');
    p.state!.works!.projects.find((x) => x.id === railhead.project)!.asks = [];
    p.changed(p.state!).click(p.at(railhead));
    const sent = p.press(`ask:${SEAT.works}:${GOOD.steelwork}`).adopt();
    expect(sent).toMatchObject([{ type: 'askForGoods', project: 1, from: SEAT.works, good: GOOD.steelwork }]);
    const works = play('stalled', SEAT.works);
    expect(alertsOf(game(works)).map((a) => a.words)).toContainEqual(expect.stringMatching(/The Plain asks you for 0\.9 loads of steelwork/));
  });
  it('that lies only on the desk is changed and taken off there', () => {
    const p = play().ring('Stores').give({ type: 'confirm' }).press('lay');
    p.give({ type: 'confirm' }).turnBy(`crew:${GROUP.owners}:men`, 4);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'placeBuilding', crews: [{ group: GROUP.owners, shifts: fx(4) }] }]);
    expect(p.press('cancel').model.desks[0].commands).toEqual([]);
  });
});

describe('a building', () => {
  it('is put to another use or shut', () => {
    const p = play('secondYear');
    p.click(p.at({ kind: 'building', building: 2 as never }));
    expect(p.text).toMatch(/no crew is assigned to it/);
    expect(p.press('use:1').adopt()).toMatchObject([{ type: 'setBuildingUse', building: 2, use: null }]);
  });
});

describe('alerts', () => {
  it('are made of the state alone: ranked, at most eight, and named by kind and place', () => {
    for (const c of GROUNDS) for (const seat of [0, 1, 2, 3] as SeatId[]) {
      const p = play(c.key, seat);
      const all = alertsOf(game(p));
      expect(all.length).toBeLessThanOrEqual(MOST_ALERTS);
      expect(new Set(all.map((a) => a.key)).size).toBe(all.length);
      expect(alertsOf({ ...game(p), epoch: 'later' })).toEqual(all);
    }
  });
  it('begin at the opening with the trouble of today, then what may come over one\'s own loads, then who goes hungry elsewhere', () => {
    expect(alertsOf(game(play())).map((a) => a.words)).toEqual(['Ten loads are scheduled. Eight can leave.', expect.stringMatching(/^Round II: /), 'The Harbour: 1 share of meals short in year 2, round I']);
    expect(alertsOf(game(play()))[0]).toMatchObject({ kind: 'full', urgency: 'now', at: { kind: 'site', site: SITE.mandi } });
  });
  it('name the project that stands still, the train that is held, and the building without a crew', () => {
    expect(alertsOf(game(play('stalled')))[0]).toMatchObject({ kind: 'projectStalled', key: 'projectStalled:1', at: railhead });
    expect(alertsOf(game(play('held'))).map((a) => a.kind)).toContain('trainHeld');
    expect(alertsOf(game(play('secondYear'))).map((a) => a.kind)).toContain('idle');
  });
  it('go when the trouble goes', () => {
    const p = play('stalled');
    p.state!.works!.projects = []; p.state!.works!.stalls = [];
    expect(alertsOf(game(p.changed(p.state!))).map((a) => a.kind)).not.toContain('projectStalled');
  });
  it('hang at their place, or at the edge of the clear part with the way to go', () => {
    const p = play('stalled');
    const at = (): ReturnType<typeof pins>[number] => pins(p.env, alertsOf(game(p)))[0]!;
    expect(at().edge).toBeNull();
    p.view.focus = { kind: 'region', region: 1 as never }; p.settle();
    expect(at().edge).not.toBeNull();
    expect(at().at.y).toBeGreaterThanOrEqual(50);
    expect(at().at.y).toBeLessThanOrEqual(726);
  });
  it('stack long captions that meet even when the marks are far apart', () => {
    const env = game(play());
    const a = alertsOf(env)[0]!;
    const b = { ...a, key: 'other', at: { kind: 'region' as const, region: env.scenario.regions[1]!.id } };
    const project = (t: typeof a.at) => ({ x: t === a.at ? 700 : 1100, y: 400 });
    const pinWidths = new Map([[a.key, 350], [b.key, 260]]);
    const [first, second] = pins({ ...env, project, projectCell: () => null, pinWidths }, [a, b]);
    expect(first!.facesLeft).toBe(false);
    expect(second!.facesLeft).toBe(true);
    expect(first!.right).toBeGreaterThan(second!.left);
    expect(Math.abs(first!.at.y - second!.at.y)).toBeGreaterThanOrEqual(32);
  });
  it('stand above what they point at, so that its marks stay in sight', () => {
    const p = play('stalled');
    const pin = pins(p.env, alertsOf(game(p)))[0]!;
    const top = p.cellAt(GROUND.plain, 12, 11).y;
    expect(pin.at.y + 14 + pin.stem).toBeLessThanOrEqual(top);
    expect(pin.stem).toBeGreaterThan(0);
  });
  it('bring forward the figures of the strip they are about, and no others', () => {
    const loud = (p: MapPlayer): string[] => { const out: string[] = []; const walk = (v: VNode): void => { if (String(v.attrs['class']).split(' ').includes('loud')) out.push(textOf(v)); v.kids.forEach((k) => { if (typeof k !== 'string') walk(k); }); }; walk(p.page.root); return out; };
    expect(loud(play())).toEqual([expect.stringMatching(/Freight slots/)]);
  });
  it('open their card and move the camera there when one is chosen', () => {
    const p = play('stalled');
    p.under = { cell: 'alert:projectStalled:1', step: 0 };
    p.give({ type: 'pointerDown', at: { x: 560, y: 450 }, button: 'primary' });
    expect(p.look).toEqual({ target: railhead, scale: 'district' });
    expect(p.model.panels).toEqual([{ kind: 'shortage', index: 1, of: 'stalls' }]);
    expect(p.model.selection).toEqual(railhead);
  });
});

describe('overlays', () => {
  it('turn with the shoulder buttons, one legend at a time, in words and figures', () => {
    for (const c of GROUNDS) {
      const p = play(c.key);
      const seen = overlaysOf(p.env).slice(1).map(() => { p.give({ type: 'page', by: 1 }); expect(p.text).toContain(p.model.overlay === 'weeks' ? 'Hours' : ''); return p.model.overlay; });
      expect(seen).toEqual(['weeks', 'meals', 'needs', 'freight', 'water', 'land', 'works']);
      expect(p.give({ type: 'page', by: 1 }).model.overlay).toBe('none');
    }
  });
});

describe('the abstract corridor', () => {
  it('has the same layers without the build menu', () => {
    const p = new MapPlayer('opening', 0 as SeatId, PLANNER);
    expect(p.scenario).toBe(corridor);
    expect(p.page.foci.map((f) => f.id)).toContain('open:plan');
    expect(p.page.foci.map((f) => f.id)).not.toContain('menu:rail');
    expect(p.give({ type: 'radialOpen' }).radial).toContain('Timetable');
  });
});

describe('a remedy under way', () => {
  const full = (p: MapPlayer) => alertsOf(game(p)).find((a) => a.kind === 'full')!;
  it('is said on the pin with the round it is due, once it is sent', () => {
    const p = play();
    expect(full(p).under).toBeNull();
    p.ring('Rail', 'Siding').give({ type: 'confirm' }).turnBy(`crew:${GROUP.labourers}:men`, 8).press('send');
    expect(p.play()).toEqual([]);
    expect(full(p).under).toMatch(/^Siding under way, due in round II$/);
    expect(p.text).toMatch(/Eight can leave\.\s*Siding under way, due in round II/);
  });
});

describe('the card beside the ghost', () => {
  const clear = { left: 0, top: 50, right: 1280, bottom: 726 };
  const size = { w: 290, h: 170 };
  const apart = (p: { x: number; y: number }, b: typeof clear): boolean => p.x + size.w <= b.left || p.x >= b.right || p.y + size.h <= b.top || p.y >= b.bottom;
  it('keeps off the ghost and the cursor wherever they are', () => {
    for (let x = 20; x < 1270; x += 90) for (let y = 70; y < 720; y += 50) {
      const ghost = boxOf([{ x: x - 440, y }, { x: x + 440, y }], 40)!;
      const cursor = boxOf([{ x, y }], 22)!;
      const p = cardAt(size, clear, [ghost, cursor], [], { x, y });
      expect(apart(p, ghost) && apart(p, cursor), `${x},${y} ${JSON.stringify(p)}`).toBe(true);
      expect(p.x >= 0 && p.x + size.w <= 1280 && p.y >= 50 && p.y + size.h <= 726).toBe(true);
    }
  });
  it('keeps off the pins where there is room elsewhere', () => {
    const ghost = boxOf([{ x: 500, y: 400 }, { x: 700, y: 400 }], 30)!;
    const pin = { left: 560, top: 440, right: 900, bottom: 470 };
    const p = cardAt(size, clear, [ghost], [pin], { x: 600, y: 400 });
    expect(apart(p, ghost) && apart(p, pin)).toBe(true);
  });
});

it('offers the quality of the map where the map has levels, and hands on what was chosen', () => {
  const p = play().give({ type: 'menu' });
  expect(p.text).not.toMatch(/Map quality/);
  p.model = { ...p.model, settings: { ...p.model.settings, quality: 'medium' } };
  expect(p.text).toMatch(/Map quality\s*Medium/);
  p.turnBy('quality', 1);
  expect(p.text).toMatch(/Map quality\s*High/);
  expect(p.model.settings.quality).toBe('high');
  p.turnBy('quality', 1);
  expect(p.model.settings.quality).toBe('low');
});
