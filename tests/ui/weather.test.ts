// What differs from game to game, as a player meets it: the forecast in words,
// who sets the trains, a broken line and its gangs, news, and the week rule.
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import { weeksOver } from '../../src/shared/opening';
import { GROUP, LINE_WORK, SEAT, SERVICE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { alertsOf } from '../../src/ui/alerts';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { simApi } from '../../src/ui/dev/world';
import { inGame, openingModel, type Game } from '../../src/ui/model';
import { newsOf } from '../../src/ui/news';
import { hurts, outlooks } from '../../src/ui/outlook';
import { fig } from '../../src/ui/words';
import { MapPlayer } from './map-player';

const play = (key = 'opening', seat: SeatId = SEAT.plain): MapPlayer => new MapPlayer(key, seat);
const game = (p: MapPlayer): Game => { const e = p.env; if (!inGame(e)) throw new Error('No game'); return e; };
const click = (p: MapPlayer, cell: string): MapPlayer => { p.under = { cell, step: 0 }; p.give({ type: 'pointerDown', at: { x: 9, y: 9 }, button: 'primary' }); p.under = null; return p; };
const seen = (p: MapPlayer, selection: MapPlayer['model']['selection']): MapPlayer => { p.model = { ...p.model, selection, panels: [{ kind: 'thing' }], focus: {} }; return p; };
const broken = { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur } as const;
const WATER = 2;

describe('the forecast', () => {
  it('stands beside the clock in words, without a percentage, and tells nothing open as settled', () => {
    for (const c of GROUNDS) for (const seat of [0, 1, 2, 3] as SeatId[]) {
      const p = play(c.key, seat);
      for (const o of outlooks(game(p))) {
        click(p, `forecast:${o.key}`);
        expect(p.model.panels).toEqual([{ kind: 'forecast', condition: o.now.condition, round: o.now.round }]);
        expect(p.text).not.toMatch(/%|\bper cent\b|\b0\.\d+ (likely|possible)/);
        if (o.now.step === null) { expect(p.text).toMatch(/Nobody knows yet which of these it will be/); expect(p.text).not.toMatch(/It happened/); } else expect(p.text).toMatch(/It happened/);
        for (const word of o.now.step === null ? o.def.prepare : []) expect(p.text).toContain(word);
        expect(p.text).toContain(o.def.repair);
        p.press('close');
      }
    }
  });
  it('says the worst that is open and how likely that is, from the published likelihoods alone', () => {
    const p = play();
    const now = p.state!.conditions!.find((x) => x.condition === WATER)!;
    now.weights = [450, 300, 250].map((n) => n as never);
    p.changed(p.state!);
    expect(p.text).toMatch(/Round II, water on the single line A bank washed out : possible/);
    now.weights = [600, 400, 0].map((n) => n as never);
    expect(p.changed(p.state!).text).toMatch(/Water over the rails until midday : possible/);
    now.weights = [0, 200, 800].map((n) => n as never);
    expect(p.changed(p.state!).text).toMatch(/A bank washed out : likely/);
  });
  it('is pinned where it would strike, for those whom it can hurt', () => {
    const at = (seat: SeatId): string[] => alertsOf(game(play('opening', seat))).filter((a) => a.letter === 'W').map((a) => JSON.stringify(a.at));
    expect(at(SEAT.plain)).toContain(JSON.stringify(broken));
    expect(at(SEAT.junction)).toContain(JSON.stringify(broken));
    // The wells are the Plain's own matter.
    expect(outlooks(game(play('opening', SEAT.harbour))).filter((o) => o.def.key === 'monsoon' && hurts(o))).toEqual([]);
  });
  it('is reached with a controller from the menu', () => {
    const p = play().give({ type: 'menu' }).press('forecast');
    expect(p.model.panels).toMatchObject([{ kind: 'forecast' }]);
    const other = p.page.foci.find((f) => f.id.startsWith('other:'))!.id;
    expect(p.press(other).model.panels.length).toBe(1);
    expect(`other:${(p.model.panels[0] as { condition: number }).condition}:${(p.model.panels[0] as { round: number }).round}`).toBe(other);
    expect(p.press('place').model.selection).not.toBeNull();
  });
  it('is named on a card of missing goods that rests on it', () => {
    const p = play();
    const card = p.state!.shortages[0]!;
    card.restsOn = [{ condition: WATER, round: 1 }, { condition: 3, round: 3 }];
    p.changed(p.state!);
    p.model = { ...p.model, panels: [{ kind: 'shortage', index: 0 }] };
    expect(p.text).toMatch(/This depends on the weather Round II, water on the single line/);
    expect(p.text).toMatch(/no forecast covers yet: winter fog/);
    expect(p.press(`rests:${WATER}:1`).model.panels).toMatchObject([{ kind: 'shortage' }, { kind: 'forecast', condition: WATER }]);
    delete card.restsOn;
    p.model = { ...p.model, panels: [{ kind: 'shortage', index: 0 }] };
    expect(p.changed(p.state!).text).not.toMatch(/rests on/);
  });
});

describe('the timetable', () => {
  const train = { kind: 'service', service: SERVICE.grainTrain } as const;
  it('is set by the Junction, and what the others change there is an ask and never an order', () => {
    for (const seat of [SEAT.plain, SEAT.harbour, SEAT.works]) {
      const p = seen(play('opening', seat), train);
      expect(p.text).toMatch(/The Junction sets when it runs/);
      p.sheet('timetable');
      expect(p.text).toMatch(/The Junction sets when trains leave/);
      p.turnBy(`window:${SERVICE.worksNorth}`, 1);
      expect(p.model.desks[0].commands).toMatchObject([{ type: 'askForTrain', service: SERVICE.worksNorth }]);
    }
  });
  it('gives the Junction every control, and the simulation takes what it sends', () => {
    const p = seen(play('opening', SEAT.junction), train);
    p.turnBy('window', 1).turnBy('first', 1);
    expect(p.adopt()).toMatchObject([{ type: 'setService', service: SERVICE.grainTrain }]);
    const q = play('opening', SEAT.junction).sheet('timetable').turnBy(`window:${SERVICE.worksNorth}`, 1);
    q.press('adopt');
    expect(q.play()).toEqual([]);
  });
});

describe('a broken line', () => {
  it('says what is lost, and only its own council can send the gangs', () => {
    const p = seen(play('washout'), broken);
    expect(p.text).toMatch(/It is damaged\. 2 fewer loads a round can pass/);
    expect(p.text).toMatch(/One track[^.]*\. 1 load a round/);
    expect(p.page.foci.map((f) => f.id)).not.toContain('mend');
    expect(p.text).toMatch(/The Junction decides here/);
    expect(alertsOf(game(play('washout'))).map((a) => a.words)).toContainEqual(expect.stringMatching(/^The line is damaged between Ambala and Saharanpur\. 2 fewer loads a round can pass/));
  });
  it('is mended with two presses, by the gang with the shortest week', () => {
    const p = seen(play('washout', SEAT.junction), broken).press('mend');
    expect(p.model.panels).toMatchObject([{ kind: 'thing' }, { kind: 'place', what: { work: LINE_WORK.repair }, start: true, crews: [{ shifts: fx(8) }] }]);
    p.press('send');
    expect(p.sent).toMatchObject([{ type: 'placeLineWork', work: LINE_WORK.repair, place: broken }]);
    expect(p.play()).toEqual([]);
    expect(seen(p, broken).text).toMatch(/Track crews are repairing it/);
    expect(p.page.foci.map((f) => f.id)).not.toContain('mend');
  });
  it('puts a repair on the menu only while something is broken, and does not push a loop off the desk', () => {
    const rows = (p: MapPlayer): string[] => click(p, 'menu:rail').page.foci.map((f) => f.id);
    expect(rows(play('opening', SEAT.junction))).not.toContain(`line:${LINE_WORK.repair}`);
    expect(rows(play('washout', SEAT.junction))).toContain(`line:${LINE_WORK.repair}`);
    const p = seen(play('washout', SEAT.junction), broken).press(`line:${LINE_WORK.loop}`).give({ type: 'confirm' }).press('lay');
    seen(p, broken).press('mend').press('lay');
    expect(p.model.desks[0].commands.map((c) => (c.type === 'placeLineWork' ? c.work : -1)).sort()).toEqual([LINE_WORK.loop, LINE_WORK.repair]);
  });
  it('holds a train behind nobody: the line is shut, and the words say so', () => {
    const p = play('water');
    const held = p.state!.works!.trains.find((t) => t.status === 'held' && t.behind === null)!;
    expect(alertsOf(game(p)).map((a) => a.words)).toContainEqual(expect.stringMatching(/waits for the line to open: water over the rails until midday/));
    expect(seen(p, { kind: 'service', service: held.service }).text).toMatch(/It waits for the line to open between Ambala and Saharanpur/);
    expect(p.text).not.toMatch(/stands behind|wait behind/);
  });
});

describe('gangs of the line', () => {
  it('can be lent to a siding in another district', () => {
    const p = play('opening');
    p.ring('Rail', 'Siding').give({ type: 'confirm' }).press('send');
    expect(p.play()).toEqual([]);
    const { id } = p.state!.works!.projects.find((x) => x.what.kind === 'line')!;
    const q = play('opening', SEAT.junction);
    q.sim!.restore(p.sim!.snapshot());
    q.sim!.step([{ type: 'setControl', target: SEAT.junction, control: 'player', seat: SEAT.plain, round: 0 }]);
    seen(q.changed(q.sim!.state), { kind: 'project', project: id });
    expect(q.text).toMatch(/Lend your track crews/);
    expect(q.page.foci.map((f) => f.id)).not.toContain('cancel');
    const crew = q.page.foci.find((f) => f.id.startsWith('crew:'))!.id;
    q.turnBy(crew, 1).adopt().forEach((c) => q.sent.push(c));
    expect(q.sent).toMatchObject([{ type: 'assignCrews', project: id }]);
    expect(q.play()).toEqual([]);
    expect(seen(play('stalled', SEAT.works), { kind: 'project', project: 1 as never }).text).not.toMatch(/Lend your track crews/);
  });
});

describe('news', () => {
  const env = (): Game => game(play('washout'));
  const came = (condition: number, step: number): SimEvent => ({ type: 'conditionCame', condition, round: 1, step });
  const broke: SimEvent = { type: 'stretchDamaged', stretch: STRETCH.ambalaSaharanpur, slots: fx(2) };
  it('tells a broken line once, with what broke it, and before anything else', () => {
    const all = newsOf(env(), openingModel(), [came(1, 0), came(WATER, 2), broke]);
    expect(all.map((n) => n.words)).toEqual(['A bank washed out between Ambala and Saharanpur: 2 loads a round fewer until track crews repair it.', 'The monsoon: good rains.']);
    expect(all[0]!.at).toEqual(broken);
    expect(newsOf(env(), openingModel(), [{ type: 'stretchRepaired', stretch: STRETCH.ambalaSaharanpur }])[0]!.words).toBe('The line between Ambala and Saharanpur is repaired.');
  });
  it('tells a clearer forecast only where it can hurt, and as open as it is', () => {
    const p = play('secondYear');
    const e = game(p);
    for (const x of p.state!.conditions!) for (const n of newsOf(e, openingModel(), [{ type: 'forecastNarrowed', condition: x.condition, round: x.round }])) expect(n.words).toMatch(/, (unlikely|possible|likely|certain)\.$/);
  });
  it('leads to its place, and is put away with back', () => {
    const p = play('washout');
    const news = newsOf(game(p), openingModel(), [came(WATER, 2), broke, came(1, 0)]);
    p.model = { ...p.model, news };
    expect(p.text).toContain(news[0]!.words);
    click(p, 'news');
    expect(p.model).toMatchObject({ selection: broken, panels: [{ kind: 'thing' }] });
    expect(p.look).toMatchObject({ target: broken });
    expect(p.model.news).toEqual(news.slice(1));
    expect(p.give({ type: 'back' }).model.news).toEqual(news.slice(1));
    expect(p.give({ type: 'back' }).model.news).toEqual([]);
  });
});

describe('the week rule', () => {
  it('names the group and by how much, before the order is sent, with the figures of the code', () => {
    const p = play().ring('Stores').give({ type: 'confirm' }).turnBy(`crew:${GROUP.labourers}:men`, 3);
    const p0 = p.scenario!.groups[GROUP.labourers]!;
    const then = { id: GROUP.labourers, weekPerCrew: { ...p.state!.groups[GROUP.labourers]!.weekPerCrew, men: (p.state!.groups[GROUP.labourers]!.weekPerCrew.men + fx(3) / (p0.crews.men / 1000)) as never } };
    const [over] = weeksOver(p.scenario!, [then]);
    expect(over).toBeDefined();
    const words = `${p0.name}, men: ${fig(over!.now)} shifts a week. To win, their week may be ${fig(over!.most)} at most in the last round, so this is ${fig(over!.over)} too many`;
    expect(p.text).toContain(words);
    p.press('lay');
    p.model = { ...p.model, panels: [{ kind: 'desk' }] };
    expect(p.text).toContain(words);
    expect(play().text).not.toMatch(/too many/);
    p.sheet('weeks');
    expect(p.text).toContain('To win, nobody may work more in the last round than at the start.');
    expect(p.text).toMatch(/too long/);
  });
});

describe('the trial of what is in the hand', () => {
  it('is not worked while the hand moves, once for a place, and always before it is laid', () => {
    let calm = true;
    let trials = 0;
    const p = new MapPlayer('opening', SEAT.plain, undefined, { sim: { ...simApi, previewWorks: (a, b, c) => { trials += 1; return simApi.previewWorks!(a, b, c); } } });
    Object.defineProperty(p.more, 'calm', { get: () => calm, enumerable: true });
    p.ring('Rail', 'Siding');
    const first = trials;
    calm = false;
    for (let x = 2; x < 24; x++) p.move(p.cellAt(0, x, 10));
    void p.page;
    expect(trials).toBe(first);
    expect(p.text).toMatch(/Hold it still/);
    p.click(p.cellAt(0, 14, 10));
    expect(trials).toBe(first + 1);
    expect(p.model.panels).toMatchObject([{ kind: 'place' }]);
  });
});
