// Asking Rewari for a train change, from both sides of the table, and
// what is kept on this machine. The commands are played in the simulation.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SeatId, ServiceId } from '../../src/shared/ids';
import { PATH, SEAT, SERVICE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { alertsOf } from '../../src/ui/alerts';
import { effectsOf, hasLeft, theTrain, waysOf } from '../../src/ui/asks';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { inGame, type Game } from '../../src/ui/model';
import { addNews, newsOf, slipOf } from '../../src/ui/news';
import { FIRST_KEYS } from '../../src/shared/keys';
import { DEFAULTS } from '../../src/ui/settings';
import { outlooks } from '../../src/ui/outlook';
import { readSettings, writeSettings } from '../../src/ui/saves';
import { ready } from '../../src/ui/views/strip';
import { MapPlayer } from './map-player';

const grain = SERVICE.grainTrain;
const round = [PATH.oldLine, PATH.trunkSouth];
const game = (p: MapPlayer): Game => { const e = p.env; if (!inGame(e)) throw new Error('No game'); return e; };
const seen = (p: MapPlayer, selection: MapPlayer['model']['selection']): MapPlayer => { p.model = { ...p.model, selection, panels: [{ kind: 'thing' }], focus: {} }; return p; };
const train = (seat: SeatId = SEAT.plain, key = 'opening', service: ServiceId = grain): MapPlayer => seen(new MapPlayer(key, seat), { kind: 'service', service });
const led = (p: MapPlayer, seat: SeatId): void => { p.sim!.step([{ seat, round: p.state!.clock.round, type: 'setControl', target: seat, control: 'player' }]); };
/** One act of another council, which a player leads from then on. */
const say = (p: MapPlayer, seat: SeatId, act: object) => { led(p, seat); const e = p.sim!.step([{ seat, round: p.state!.clock.round, ...act } as never]); p.changed(p.sim!.state); return e; };
const wish = { runs: true, window: 1, priority: true, route: round };

describe('asking Rewari', () => {
  it('goes by the desk, in words, with what it would do, and can be taken back before and after it is sent', () => {
    const p = train();
    led(p, SEAT.junction);
    p.press('way:0');
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'askForTrain', service: grain, wish }]);
    expect(p.text).toMatch(/In your draft: ask Rewari to send the grain train by the older line, Bathinda to Rewari\./);
    expect(p.text).toMatch(/If Rewari agrees/);
    expect(p.press('undo').model.desks[0].commands).toEqual([]);
    p.press('way:0').adopt();
    p.sent = [];
    seen(p, { kind: 'service', service: grain }).press('way:0');
    p.model = { ...p.model, panels: [] };
    p.adopt().forEach((c) => p.sent.push(c));
    expect(p.play()).toEqual([]);
    expect(p.state!.services[grain]!.asks).toMatchObject([{ seat: SEAT.plain, wish }]);
    expect(p.state!.services[grain]!.route).toBeUndefined();
    seen(p, { kind: 'service', service: grain });
    expect(p.text).toMatch(/You have asked Rewari to send the grain train by the older line.*No answer yet/);
    p.press('takeback');
    expect(p.text).toMatch(/your request is withdrawn/);
    p.model = { ...p.model, panels: [] };
    p.adopt().forEach((c) => p.sent.push(c));
    expect(p.play()).toEqual([]);
    expect(p.state!.services[grain]!.asks).toBeUndefined();
  });
  it('leaves nothing on the desk when a control comes back to where it was', () => {
    const p = train().press('window:2');
    expect(p.model.desks[0].commands.length).toBe(1);
    expect(p.press('window:1').model.desks[0].commands).toEqual([]);
    // One ask holds everything that is wished.
    p.press('first:1').press('way:0');
    expect(p.model.desks[0].commands).toMatchObject([{ wish: { priority: false, route: round } }]);
  });
  it('is made on the map too, one line after the other', () => {
    const p = train().press('route');
    expect(p.model.mode.kind).toBe('route');
    for (const path of round) { p.model = { ...p.model, selection: { kind: 'path', path } }; p.give({ type: 'confirm' }); }
    expect(p.text).toMatch(/Confirm to ask Rewari for it/);
    p.give({ type: 'confirm' });
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'askForTrain', wish: { route: round } }]);
    expect(p.model.panels).toEqual([{ kind: 'thing' }]);
  });
  it('is offered from a forecast and from the stretch it is about', () => {
    const p = new MapPlayer('opening', SEAT.plain).sheet('plan').press('forecasts');
    expect(p.text).toMatch(/Ask Rewari to send the grain train by the older line/);
    p.press(`by:${grain}`);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'askForTrain', wish: { route: round } }]);
    expect(p.model).toMatchObject({ selection: { kind: 'service', service: grain }, panels: [{ kind: 'thing' }] });
    const q = seen(new MapPlayer('washout', SEAT.junction), { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur }).press(`by:${grain}`);
    expect(q.model.desks[0].commands).toMatchObject([{ type: 'setRoute', service: grain, route: round }]);
  });
  it('says beforehand what the simulation will say of a train that has left, and keeps the ask on the desk', () => {
    for (const { key } of GROUNDS) for (const s of [grain, SERVICE.worksNorth, SERVICE.migrantsTrain]) {
      const p = new MapPlayer(key, SEAT.harbour);
      const gone = hasLeft(game(p), s);
      const now = p.state!.services[s]!;
      const e = say(p, SEAT.harbour, { type: 'askForTrain', service: s, wish: { runs: now.runs, window: now.window, priority: !now.priority, route: null } });
      expect([key, s, e.some((x) => x.type === 'commandRefused' && x.reason === 'trainGone')]).toEqual([key, s, gone]);
    }
    // The alert of a held train opens the train, and there the ask can be made.
    const p = new MapPlayer('water', SEAT.plain);
    const held = alertsOf(game(p)).find((a) => a.kind === 'trainHeld')!;
    expect(held.at).toEqual({ kind: 'service', service: grain });
    seen(p, held.at).press('way:0');
    expect(p.text).toMatch(/It has left this round\. A change stays in your draft/);
    expect(p.text).toMatch(/can only be worked out when the next round opens/);
    p.model = { ...p.model, panels: [] };
    expect(p.adopt()).toEqual([]);
    expect(p.model.desks[0].commands.length).toBe(1);
    expect(p.model.notice).toMatch(/The grain train has left\. That change stays in your draft/);
    expect(ready(p.model, game(p)).commands).toMatchObject([{ type: 'ready' }]);
  });
  it('knows each way there is, and calls a train by its name', () => {
    const e = game(new MapPlayer('opening', SEAT.plain));
    expect(waysOf(e, grain)).toEqual([round, [PATH.singleLine, PATH.trunkNorth, PATH.trunkSouth]]);
    expect([grain, SERVICE.worksNorth, SERVICE.junctionLocal].map((s) => theTrain(e, s))).toEqual(['the grain train', 'the Faridabad freight to Punjab', 'the Rewari local']);
  });
  it('is nothing for those who only watch', () => {
    const p = new MapPlayer('opening', SEAT.plain, GROUNDS, { seat: null });
    seen(p, { kind: 'service', service: grain });
    expect(p.page.foci.map((f) => f.id)).not.toContain('window:0');
    expect(p.text).toMatch(/Rewari sets when it runs/);
  });
});

describe('Rewari answers', () => {
  const asked = (): MapPlayer => { const p = new MapPlayer('opening', SEAT.junction); say(p, SEAT.harbour, { type: 'askForTrain', service: grain, wish: { ...wish, window: 2 } }); return p; };
  it('from the pin at the train: who asks, what changes against now, and what it does to others', () => {
    const p = asked();
    const pin = alertsOf(game(p)).find((a) => a.key === `asked:train:${grain}:${SEAT.harbour}`)!;
    expect(pin).toMatchObject({ at: { kind: 'service', service: grain }, words: 'Mumbai asks you to change the grain train' });
    seen(p, pin.at);
    expect(p.text).toMatch(/Leaves in the Morning Afternoon Route The single line, Ludhiana to Dadri The older line, Bathinda to Rewari/);
    expect(p.text).toMatch(/If you agree The older line, Bathinda to Rewari: up to 3 loads booked .*and only 2 can pass/);
    p.press(`agree:${SEAT.harbour}`);
    expect(p.text).toMatch(/In your draft: you agree/);
    p.model = { ...p.model, panels: [] };
    p.adopt().forEach((c) => p.sent.push(c));
    expect(p.play()).toEqual([]);
    expect(p.state!.services[grain]).toMatchObject({ window: 2, route: round });
    expect(alertsOf(game(p)).some((a) => a.key.startsWith('asked:train'))).toBe(false);
  });
  it('can refuse, and take an answer off the desk', () => {
    const p = seen(asked(), { kind: 'service', service: grain }).press(`refuse:${SEAT.harbour}`);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'answerTrain', agree: false }]);
    expect(p.press(`undo:${SEAT.harbour}`).model.desks[0].commands).toEqual([]);
  });
  it('does not promise one train to two councils', () => {
    const p = asked();
    say(p, SEAT.plain, { type: 'askForTrain', service: grain, wish: { ...wish, route: null, priority: false } });
    seen(p, { kind: 'service', service: grain }).press(`agree:${SEAT.harbour}`).press(`agree:${SEAT.plain}`);
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'answerTrain', from: SEAT.plain, agree: true }]);
  });
  it('is news for the one who asked, and stands in the timetable', () => {
    const p = new MapPlayer('opening', SEAT.harbour);
    led(p, SEAT.junction);
    say(p, SEAT.harbour, { type: 'askForTrain', service: grain, wish });
    const events = say(p, SEAT.junction, { type: 'answerTrain', service: grain, from: SEAT.harbour, agree: false });
    expect(newsOf(game(p), p.model, events)).toMatchObject([{ words: 'Rewari refuses to send the grain train by the older line, Bathinda to Rewari.', at: { kind: 'service', service: grain } }]);
    expect(seen(p, { kind: 'service', service: grain }).text).toMatch(/Rewari refuses to send the grain train by the older line/);
    p.model = { ...p.model, panels: [] };
    expect(p.sheet('timetable').text).toMatch(/Grain train .{0,40}refused/);
  });
  it('has the same effects before it agrees as the plan has afterwards', () => {
    const p = asked();
    const said = effectsOf(game(p), p.model, grain, { ...wish, window: 2 });
    const before = new Map(p.state!.shortages.map((c) => [`${c.region}:${c.good}`, c.shortInAll]));
    say(p, SEAT.junction, { type: 'answerTrain', service: grain, from: SEAT.harbour, agree: true });
    const after = game(p).sim.previewPlan(p.state!, p.scenario!, { seat: SEAT.junction, name: '', commands: [] });
    const moved = new Set([...before.keys(), ...after.map((c) => `${c.region}:${c.good}`)].filter((k) => (before.get(k) ?? 0) !== (after.find((c) => `${c.region}:${c.good}` === k)?.shortInAll ?? 0)));
    expect(said.short!.length).toBe(moved.size);
  });
});

it('opens every forecast from the cell beside them, whatever fits', () => {
  const p = new MapPlayer('opening', SEAT.plain);
  const all = outlooks(game(p));
  expect(all.length).toBeGreaterThan(1);
  p.under = { cell: 'forecasts', step: 0 };
  p.give({ type: 'pointerDown', at: { x: 9, y: 9 }, button: 'primary' });
  expect(p.page.foci.filter((f) => f.id.startsWith('other:')).length).toBe(all.length - 1);
});

describe('an answer', () => {
  /** What the page does with the events of a turn. */
  const hear = (p: MapPlayer, events: ReturnType<typeof say>): MapPlayer => { p.model = { ...p.model, news: addNews(p.model.news, newsOf(game(p), p.model, events)) }; return p; };
  const slip = (p: MapPlayer): string | undefined => slipOf(game(p), p.model)?.words;
  /** Punjab asks by the desk, and Rewari answers. */
  const answered = (agree: boolean): MapPlayer => {
    const p = train();
    led(p, SEAT.junction);
    p.press('way:0');
    p.model = { ...p.model, panels: [] };
    p.adopt().forEach((c) => p.sent.push(c));
    expect(p.play()).toEqual([]);
    return hear(p, say(p, SEAT.junction, { type: 'answerTrain', service: grain, from: SEAT.plain, agree }));
  };
  const agrees = 'Rewari agrees: the grain train goes by the older line, Bathinda to Rewari.';
  it('lies on the page beside the line that says what was adopted, and stays in the panel', () => {
    for (const [agree, words] of [[true, agrees], [false, 'Rewari refuses to send the grain train by the older line, Bathinda to Rewari.']] as const) {
      const p = answered(agree);
      expect(p.model.notice).toBe('Sent: 1 change.');
      expect(p.text).toContain('Sent: 1 change.');
      expect(p.text).toContain(words);
      p.give({ type: 'confirm' });
      expect(p.model).toMatchObject({ selection: { kind: 'service', service: grain }, panels: [{ kind: 'thing' }], news: [] });
      expect(p.text).toContain(words);
      p.sim!.step([]); p.changed(p.sim!.state);
      expect(p.text).toContain(words);
    }
  });
  it('is put away with back, or with a click beside an open paper, and is still told when the words of the ask are lost', () => {
    const p = answered(true);
    expect(p.give({ type: 'back' }).model.news).toEqual([]);
    const q = answered(true);
    seen(q, { kind: 'service', service: SERVICE.worksNorth });
    q.under = { cell: 'slip:away', step: 0 };
    q.give({ type: 'pointerDown', at: { x: 9, y: 9 }, button: 'primary' });
    expect(q.model).toMatchObject({ news: [], panels: [{ kind: 'thing' }] });
    q.model = { ...q.model, asked: {}, selection: { kind: 'service', service: grain } };
    expect(q.text).toContain(agrees);
  });
  it('of Rewari is awaited: a new ask shows by itself, and goes when it is answered or taken back', () => {
    const p = new MapPlayer('opening', SEAT.junction);
    hear(p, say(p, SEAT.harbour, { type: 'askForTrain', service: grain, wish }));
    hear(p, say(p, SEAT.plain, { type: 'askForTrain', service: SERVICE.worksNorth, wish: { runs: true, window: 1, priority: false, route: null } }));
    expect(slip(p)).toBe('Punjab asks you to move the Faridabad freight to Punjab to the morning.');
    expect(p.text).toContain('Answer');
    say(p, SEAT.plain, { type: 'askForTrain', service: SERVICE.worksNorth, wish: null });
    expect(slip(p)).toBe('Mumbai asks you to send the grain train by the older line, Bathinda to Rewari.');
    p.give({ type: 'confirm' }).press(`agree:${SEAT.harbour}`);
    p.model = { ...p.model, panels: [] };
    p.adopt().forEach((c) => p.sent.push(c));
    p.play();
    expect(slip(p)).toBeUndefined();
  });
  it('is not dropped for the weather', () => {
    const p = answered(false);
    const news = addNews(p.model.news, ['a', 'b', 'c', 'd'].map((words) => ({ kind: 'weather' as const, words, at: null, panel: null })));
    expect(news.map((n) => n.words.slice(0, 6))).toEqual(['Rewari', 'a', 'b', 'c']);
  });
});

describe('settings on this machine', () => {
  afterEach(() => vi.unstubAllGlobals());
  const disk = (text: string | null): Map<string, string> => {
    const all = new Map<string, string>(text === null ? [] : [['higher-phase:settings', text]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => { all.set(k, v); } });
    return all;
  };
  it('are read as they were written', () => {
    disk(null);
    const settings = { master: 3, score: 0, effects: 10, size: 1.3, shadows: false, fps: 30, stillness: true, hush: true, keys: { ...FIRST_KEYS, pause: 'KeyZ' }, buzz: false, panSpeed: 1.6, edge: true, tipWait: 1, quality: 'low' as const, autosave: 'year' as const, keepSaves: 5, tell: { line: 'pause' as const, weather: 'off' as const, harvest: 'show' as const, request: 'show' as const, forecast: 'off' as const }, adviser: { done: true, heard: ['figures' as const] } };
    writeSettings(settings, 'Asha');
    expect(readSettings()).toEqual({ settings, name: 'Asha' });
  });
  it('fall back one by one when missing, broken or out of range', () => {
    for (const text of [null, '', '{', 'null', '[]', '7', '"low"']) { disk(text); expect(readSettings()).toEqual({ settings: {}, name: null }); }
    disk('{"master":99,"score":4,"effects":"8","largeText":1,"stillness":true,"quality":"ultra","name":"  "}');
    expect(readSettings()).toEqual({ settings: { score: 4, stillness: true }, name: null });
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('shut'); }, setItem: () => { throw new Error('full'); } });
    expect(readSettings()).toEqual({ settings: {}, name: null });
    expect(() => writeSettings(DEFAULTS, 'x')).not.toThrow();
  });
});
