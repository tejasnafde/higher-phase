// Outside a game and at its end: the title, a solo game, the room, saves,
// settings, the minutes and the last page.
import { GAME_NAME } from '../../shared/constants';
import { type Fixed } from '../../shared/fixed';
import { averageOpeningWeek, nobodyWorse } from '../../shared/opening';
import type { LineId } from '../../shared/ids';
import type { MinuteEntry, WorldState } from '../../shared/state';
import type { Scenario, SeatDef, WinCondition } from '../../shared/scenario';
import { deskOf } from '../look';
import { closePanel, go, inGame, looking, openPanel, refuse, SHEETS, type Sheet, type Env, type Game, type Model, type Result, type Settings } from '../model';
import { away, figure, goal, picks, press, tag } from '../controls';
import { giftsOf, sign, SIGN_NAMES } from '../pictograms';
import { factsOf, pictureOf } from '../scenario-facts';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import { cap, fig, goodName, goods, groupName, list, orderTitle, peopleFed, plural, regionName, roundName, seatName, siteName, uncap, workName } from '../words';
import { button, caption, cell, choice, setting } from './parts';
import { openForecast } from './forecast';
import { adopt, proposalLines } from './panels';
import { thenAndNow } from './record';

export const SHEET_NAMES: Record<Sheet, string> = { plan: 'The plan', timetable: 'Timetable', weeks: 'Weeks', kits: 'Kits', congress: 'Congress', minutes: 'Minutes' };

const scenarioOf = (env: Env, m: Model): Scenario | null => env.findScenario(env.scenarioKeys[m.setup.scenario] ?? '');

// The way to a game: title, new game, scenario, place. Each step keeps what was chosen on it.

/** What lies one step back from a screen outside a game. Leaving a room closes its door; changing its scenario does not. */
export function oneStepBack(env: Env, m: Model): Result {
  const to = (screen: Model['screen']): Result => go(m, { screen }, 'back');
  switch (m.screen) {
    case 'lobby': {
      const { door } = m.setup;
      // Who took another place in the room finds it again on the setup screen.
      const mine = door === 'solo' ? env.lobby?.seats.find((x) => x.peer === env.lobby!.selfId) : undefined;
      const setup = mine ? { ...m.setup, seat: mine.seat as number, line: mine.line } : m.setup;
      return { model: { ...m, screen: door, setup }, effects: [{ type: 'leaveLobby' }], sound: 'back' };
    }
    case 'scenarios': return to(env.lobby ? 'lobby' : 'new');
    case 'solo': return to('scenarios');
    case 'new': case 'saves': case 'settings': return to('title');
    default: return { model: m };
  }
}
const back = (env: Env, y: number, on: string | null): VNode => away('Back', { id: 'back', x: 0, y, confirm: (m) => oneStepBack(env, m) }, on);

export function titleScreen(env: Env, _m: Model, on: string | null): VNode {
  const last = env.saves.findIndex((s) => !s.old);
  const item = (word: string, id: string, y: number, confirm: (m: Model) => Result, hint?: string): VNode => button(word, { id, x: 0, y, confirm, ...(hint ? { hint } : {}) }, on);
  const open = (screen: Model['screen']) => (m: Model): Result => go(m, { screen }, 'paper');
  return h('section.title', { key: 'title' },
    h('div.name', null, h('h1', null, GAME_NAME)),
    h('nav', null,
      env.update ? item(env.update, 'update', -1, (m) => ({ model: m, effects: [{ type: 'update' }], sound: 'confirm' })) : null,
      last >= 0 ? item('Continue', 'continue', 0, (m) => ({ model: m, effects: [{ type: 'resume', save: last }], sound: 'confirm' }), env.saves[last]!.name) : null,
      // Of its two plates the one that can be used is lit first.
      item('New game', 'new', 1, (m) => go(m, { screen: 'new', focus: { ...m.focus, new: 'scenarios' } }, 'paper')),
      item('Join a game', 'join', 2, (m) => openPanel(m, { kind: 'typing', field: 'code', value: m.setup.code }), 'Enter the room code a friend gave you.'),
      env.saves.length > 0 ? item('Load', 'saves', 3, open('saves')) : null,
      item('Settings', 'settings', 4, open('settings')),
      // A web page is left by closing its tab. The packaged game has the whole screen.
      /Electron/.test(globalThis.navigator?.userAgent ?? '') ? item('Quit', 'shut', 5, (m) => ({ model: m, effects: [{ type: 'shut' }] })) : null));
}

const BUILDING = 'The campaign is still being built.';
export function newScreen(env: Env, _m: Model, on: string | null): VNode {
  const first = env.scenarioKeys.map(env.findScenario).find((s) => s !== null);
  const plate = (name: string, where: string, time: [string, string], picture: Kid, focus: Focus, off: string | null): VNode =>
    press([picture, h('span.says', null, h('b', null, name), h('span.where', null, where), h('span.figure', null, sign('time'), h('b', null, time[0]), h('span.small', null, time[1]))), off ? tag(null, 'Still being built', 'plain') : null],
      focus, on, { kind: 'mode', goes: off === null, off });
  return h('section.sheet.choose', { key: 'new' },
    h('header', null, h('h2', null, 'New game')),
    h('div.modes', null,
      plate('Campaign', 'The whole world', ['6 to 12 hours', 'over several days'], h('span.view', null, sign('globe')), { id: 'campaign', x: 0, y: 1, confirm: (m) => refuse(m, BUILDING) }, BUILDING),
      plate('Scenarios', 'One place', ['30 to 90 minutes', 'in one sitting'], h('span.view', null, first ? whereOf(first) : sign('rail')), { id: 'scenarios', x: 10, y: 1, confirm: (m) => toList(m, m.setup.scenario) }, null)),
    h('div.band', null, h('div.acts', null, back(env, 101, on))));
}

/** Opens the list with one of them chosen, and the keys on it. */
const toList = (m: Model, scenario: number): Result => go(m, { screen: 'scenarios', setup: { ...m.setup, scenario }, focus: { ...m.focus, scenarios: `scenario:${scenario}` } }, 'paper');

/** Where a scenario is: its picture, or its railway drawn from the definition until it has one. */
function whereOf(s: Scenario): VNode {
  const url = pictureOf(s.key);
  if (url) return h('img', { src: url, alt: '', draggable: 'false' });
  const rail = railwayOf(s);
  return h('svg.smallmap', { viewBox: '60 120 1160 300', 'aria-hidden': 'true' }, ...rail.lines.map((l) => h('path', { d: `M${l.map((p) => p.join(' ')).join('L')}` })), ...rail.stops.map((x) => h('rect', { x: x.x - 52, y: x.y - 52, width: 104, height: 104 })));
}

/** The list of scenarios, and the one that is chosen. A host comes here too, with the room still open, to take another. */
export function scenariosScreen(env: Env, m: Model, on: string | null): VNode {
  const s = scenarioOf(env, m);
  const { lobby } = env;
  const out = h('div', null, back(env, 101, on));
  if (!s) return h('section.sheet.choose', { key: 'scenarios' }, h('header', null, h('h2', null, 'No scenario is installed')), h('div.band', null, h('div.acts', null, out)));
  // Pressing the one that is chosen already leads on to the goal.
  const take = (mm: Model, n: number): Result => (n === mm.setup.scenario ? go(mm, { focus: { ...mm.focus, scenarios: 'place' } }, 'move') : go(mm, { setup: { ...mm.setup, scenario: n, seat: 0, line: null } }, 'move'));
  return h('section.sheet.choose', { key: 'scenarios' },
    h('header', null, h('h2', null, 'Scenarios')),
    // One alone needs no list beside it.
    h('div.chooser', { class: env.scenarioKeys.length > 1 ? null : 'alone' },
      env.scenarioKeys.length < 2 ? null : h('div.scenarios', { role: 'radiogroup', 'aria-label': 'Scenarios' }, ...env.scenarioKeys.flatMap((key, n) => {
        const x = env.findScenario(key);
        return x ? [press([h('span.view', null, whereOf(x)), h('span.says', null, x.title)], { id: `scenario:${n}`, x: 0, y: n / 100, confirm: (mm) => take(mm, n) }, on, { kind: 'listed', chosen: n === m.setup.scenario })] : [];
      })),
      h('article', { key: s.key }, h('div.top', null, h('div.view', null, whereOf(s)), h('div.facts', null, ...factsOf(s).map((f) => figure(f.sign, f.number, f.word)))), h('h3', null, s.title), h('p', null, s.premise))),
    h('div.band', null, h('div.acts', null, out,
      lobby ? goal('Play this one', { id: 'place', x: 100, y: 100, confirm: (mm) => ({ model: { ...mm, screen: 'lobby' }, effects: [{ type: 'lobby', act: (l) => {
          if (l.scenarioKey === s.key) return;
          // Another scenario empties every place. The host sits down again, and is not left to watch.
          l.setScenario(s.key);
          l.takeSeat(s.seats[0]!.id);
        } }], sound: 'confirm' }) }, on)
        : goal('Choose your place', { id: 'place', x: 100, y: 100, confirm: (mm) => go(mm, { screen: 'solo' }, 'paper') }, on))));
}

// Choosing a delegation: the railway with its places, and below it what can be done. All measures are on a sheet of 1280 by 720.

interface Stop { seat: SeatDef; x: number; y: number; /** Off the main line: its name stands beside it. */ aside: boolean }
interface Railway { stops: Stop[]; /** Each line as the points it bends at, the main one first. */ lines: [number, number][][]; pitch: number }
const SLOPE = 0.0524;
const FIRST = 150, LAST = 1130;
const trackAt = (x: number): number => 362 - (x - FIRST) * SLOPE;

/** The main line is the way of the first train. What it does not pass is joined to it by a branch, and a line that leaves a place out goes over it. */
function railwayOf(s: Scenario): Railway {
  const seatAt = (region: number): SeatDef | undefined => s.seats.find((x) => x.regions.some((r) => r === region));
  const main: SeatDef[] = [];
  const train = s.services[0];
  const used = new Set<number>(train?.route);
  if (train) {
    let at = train.from;
    const call = (): void => { const seat = seatAt(at); if (seat && !main.includes(seat)) main.push(seat); };
    call();
    for (const id of train.route) { const [a, b] = s.paths[id]!.ends; at = a === at ? b : a; call(); }
  } else main.push(...s.seats);
  const pitch = (LAST - FIRST) / Math.max(1, main.length - 1);
  const stops: Stop[] = main.map((seat, n) => ({ seat, x: FIRST + n * pitch, y: trackAt(FIRST + n * pitch), aside: false }));
  const lines: [number, number][][] = [[[FIRST, trackAt(FIRST)], [LAST, trackAt(LAST)]]];
  const stopOf = (region: number): Stop | undefined => stops.find((x) => x.seat.regions.some((r) => r === region));
  for (const p of s.paths) {
    if (used.has(p.id)) continue;
    const [a, b] = p.ends.map(stopOf);
    if (a && b) {
      const [l, r] = a.x < b.x ? [a, b] : [b, a];
      const over = (x: number): number => trackAt(x) - 190;
      lines.push([[l.x, l.y - 60], [l.x + 130, over(l.x + 130)], [r.x - 130, over(r.x - 130)], [r.x, r.y - 60]]);
      continue;
    }
    const joined = a ?? b;
    const seat = seatAt(a ? p.ends[1] : p.ends[0]);
    if (!joined || !seat || stops.some((x) => x.seat === seat)) continue;
    const x = joined.x + pitch / 2 > LAST ? joined.x - pitch / 2 : joined.x + pitch / 2;
    const y = trackAt(x) - 134;
    stops.push({ seat, x, y, aside: true });
    const toward = Math.sign(x - joined.x);
    lines.push([[x, y], [joined.x + toward * 88, trackAt(joined.x + toward * 88) - 134], [joined.x, joined.y - 46]]);
  }
  // A place no line reaches is still a place that can be chosen.
  for (const seat of s.seats) if (!stops.some((x) => x.seat === seat)) stops.push({ seat, x: FIRST + pitch * (stops.length - main.length + 0.5), y: 190, aside: true });
  return { stops, lines, pitch };
}

/** Trains with what a delegation gives, one on every stretch, rolling away from it. They pass under the places. */
function trains(s: Scenario, rail: Railway, from: Stop): VNode[] {
  const gifts = giftsOf(s, from.seat);
  if (gifts.length === 0) return [];
  const loads = gifts.length === 1 ? [gifts[0]!, gifts[0]!] : gifts;
  const roots = from.aside ? rail.stops.filter((x) => !x.aside).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x)) : [from];
  // A branch has its bend 88 from the main line, and its trains keep to the straight part.
  const start = from.aside ? rail.lines.find((l) => l[0]![0] === from.x && l[0]![1] === from.y)?.at(-1)?.[0] ?? roots[0]!.x : from.x;
  const wagon = 54, gap = 5, long = (loads.length + 1) * (wagon + gap) - gap;
  return [1, -1].filter((way) => (way > 0 ? LAST - start : start - FIRST) > 1).map((way) => {
    const run = way > 0 ? LAST - start : start - FIRST;
    const clip = `way${way > 0 ? 'on' : 'back'}`;
    const rake = (n: number): VNode => {
      // Measured along the way: the engine is in front.
      const tail = n * rail.pitch + (rail.pitch - long) / 2;
      const left = (at: number): number => (way > 0 ? at : -at - wagon);
      return h('g', null,
        ...loads.map((what, k) => h('g', null, h('rect', { x: left(tail + k * (wagon + gap)), y: -52, width: wagon, height: 44 }), sign(what, { x: left(tail + k * (wagon + gap)) + 8, y: -49, size: 38 }))),
        h('path', { class: 'engine', transform: `translate(${way > 0 ? tail + loads.length * (wagon + gap) : -tail - loads.length * (wagon + gap)} 0) scale(${way} 1)`, d: 'M0 -8V-58H24V-38H38V-50H46V-38H54V-8Z' }),
        ...Array.from({ length: loads.length + 1 }, (_, k) => [10, wagon - 10].map((w) => h('circle', { cx: left(tail + k * (wagon + gap)) + w, cy: -8, r: 6 }))));
    };
    return h('g', { key: `${from.seat.id}${way}`, class: 'train', transform: `translate(${start} ${trackAt(start) - 7}) rotate(-3)` },
      h('clipPath', { id: clip }, h('rect', { x: way > 0 ? 0 : -run, y: -80, width: run, height: 100 })),
      h('g', { 'clip-path': `url(#${clip})` }, h('g.rolls', { style: `--pitch: ${way * rail.pitch}px` }, ...Array.from({ length: Math.ceil(run / rail.pitch) + 1 }, (_, n) => rake(n - 1)))));
  });
}

interface Place { focus: Focus; /** What stands under the name. */ under: Kid }
/** The railway. `mine` stands tallest; the trains are those of `seen`. */
function railway(s: Scenario, mine: SeatDef | undefined, seen: SeatDef, on: string | null, place: (stop: Stop) => Place): VNode {
  const rail = railwayOf(s);
  const way = (l: [number, number][]): string => `M${l.map(([x, y]) => `${x} ${y.toFixed(1)}`).join('L')}`;
  const from = rail.stops.find((x) => x.seat === seen)!;
  return h('div.railway', { key: s.key },
    h('svg.tracks', { viewBox: '0 0 1280 480', 'aria-hidden': 'true' },
      ...rail.lines.map((l, n) => h('g', { class: n === 0 ? 'main' : 'other' }, h('path', { d: way(l) }), h('path', { class: 'bed', d: way(l) }))).reverse(), h('g', { key: `t${seen.id}` }, ...trains(s, rail, from))),
    ...rail.stops.map((stop) => {
      const { focus, under } = place(stop);
      const gifts = giftsOf(s, stop.seat);
      const own = stop.seat === mine;
      return h('div', { class: `stop${stop.aside ? ' aside' : ''}${own ? ' mine' : ''}`, style: `--x: ${stop.x.toFixed(1)}; --y: ${stop.y.toFixed(1)}` },
        cell('div.place', { role: 'button', class: own ? 'chosen' : null, 'aria-label': `${stop.seat.name}. ${stop.seat.gives}` }, focus, on, h('span.plate', null, ...gifts.slice(0, 1).map((g) => sign(g)), own ? h('em', null, 'You') : null), h('span.name', null, h('b', null, stop.seat.name), under)));
    }));
}
const marks = (s: Scenario, seat: SeatDef): VNode => h('span.gifts', null, ...giftsOf(s, seat).map((g, n) => h('span', null, n > 0 ? sign(g) : null, SIGN_NAMES[g])));

/** The delegation under the cursor, so that it can be looked at before it is chosen. */
const aimed = (s: Scenario, on: string | null): SeatDef | undefined => { const n = /^(?:seat|show|close):(\d+)$/.exec(on ?? '')?.[1]; return n === undefined ? undefined : s.seats[Number(n)]; };
const ROMAN = ['I', 'II', 'III', 'IV'];
/** The four rounds of the first year, one wagon each, with what every round holds for this delegation. */
function firstYear(seat: SeatDef): VNode | null {
  if (!seat.firstYear) return null;
  return h('section.firstyear', { key: 'firstyear' },
    h('header', null, h('h3', null, 'Your first year'), h('p', null, h('b', null, `${seat.name}, year 1.`), ' The clock is stopped while you plan. A round is three months and takes two minutes.')),
    h('div.rake', { 'aria-hidden': 'true' }, ...seat.firstYear.map((_, n) => h('b', null, ROMAN[n] ?? String(n + 1))), h('svg.engine', { viewBox: '0 0 300 100', preserveAspectRatio: 'xMinYMax meet' }, h('path', { d: 'M0 100 V0 H78 V26 H300 V100 Z' }))),
    h('ol', null, ...seat.firstYear.map(([fact, detail]) => h('li', null, h('b', null, fact), h('p', null, detail)))));
}

/**
 * All there is to read before a game. It lies on the screen as a panel, so that "back" closes it. Outside a game the page has
 * nothing of its own to draw for a record, and the screen draws this in its place.
 */
const more = (x: number, y: number, n: number, on: string | null): VNode => press('Details', { id: 'show', x, y, confirm: (m) => openPanel({ ...m, focus: { ...m.focus, [`${m.screen}/1:record`]: `show:${n}` } }, { kind: 'record' }) }, on, { goes: true });
const reads = (m: Model): boolean => m.panels[m.panels.length - 1]?.kind === 'record';
function reading(s: Scenario, on: string | null, mine: SeatDef, pick: ((m: Model, seat: SeatDef) => Result) | null, lineOf: (seat: SeatDef) => number, setLine: ((m: Model, line: number) => Result) | null): VNode {
  const seat = aimed(s, on) ?? mine;
  const line = s.lines[lineOf(seat)]!;
  const n = s.seats.indexOf(seat);
  return h('section.sheet.page.footed.reading', { key: 'reading' }, h('div.main', null,
    h('div.picks', { role: 'radiogroup' }, h('div', null, ...s.seats.map((x, k) => press(x.name, { id: `show:${k}`, x: k * 10, y: 100, confirm: (m) => pick?.(m, x) ?? { model: m } }, on, { sign: giftsOf(s, x)[0] ?? null, chosen: x === seat })))),
    h('div.facts', null, h('div', null, h('h3', null, seat.name), h('p', null, `${seat.gives} ${seat.contradiction}`)), h('div', null, h('h3', null, s.title), h('p', null, s.premise))),
    seat === mine && setLine ? picks('Your line', s.lines.map((l) => ({ value: l.id as number, word: l.name, hint: LINE_HINT })), line.id, { id: 'line', x: 0, y: 101 }, setLine, on) : h('p', null, h('span.small', null, 'Its line '), h('b', null, line.name)),
    h('p.argument', null, line.argument)), firstYear(seat),
  h('div.acts', null, away('Close', { id: `close:${n}`, x: 0, y: 102, confirm: closePanel }, on)));
}
const LINE_HINT = 'A line is a public argument about what to do first. It gives no bonus. You can change it at a Congress.';

/** The foot: who is looked at, in a sentence. Under it the way out on the left and the way on at the right. */
const band = (head: Kid, text: Kid, out: Kid, on: Kid): VNode => h('div.band', null, h('div.about', null, h('h3', null, head), h('p', null, text)), h('div.acts', null, h('div', null, out), h('div', null, on)));
const saysOf = (s: Scenario, seat: SeatDef, on: string | null): [string, string] => (on?.startsWith('scenario') ? [s.title, s.premise] : [seat.name, seat.contradiction]);

export function soloScreen(env: Env, m: Model, on: string | null): VNode {
  const s = scenarioOf(env, m);
  if (!s) return h('section.sheet.page', { key: 'solo' }, caption('No scenario is installed'), back(env, 0, on));
  const seat = s.seats[m.setup.seat % s.seats.length]!;
  const set = (mm: Model, setup: Partial<Model['setup']>): Result => go(mm, { setup: { ...mm.setup, ...setup } }, 'move');
  const pick = (mm: Model, x: SeatDef): Result => set(mm, { seat: s.seats.indexOf(x), line: x === seat ? mm.setup.line : null });
  const lineOf = (x: SeatDef): number => (x === seat ? m.setup.line : null) ?? x.openingLine;
  if (reads(m)) return reading(s, on, seat, pick, lineOf, (mm, l) => set(mm, { line: l as LineId }));
  const seen = aimed(s, on) ?? seat;
  const { friends } = m.setup;
  return h('section.sheet.setup', { key: 'solo' },
    h('header', null, h('h2', null, 'Choose your place'),
      picks(null, [{ value: false, word: 'With bots', hint: 'You play one delegation. Bots play the others.' }, { value: true, word: 'With friends', hint: 'You get a code to share. Bots play the rest.' }], friends, { id: 'company', x: 90, y: 0 }, (mm, v) => set(mm, { friends: v }), on)),
    railway(s, seat, seen, on, (stop) => ({ focus: { id: `seat:${s.seats.indexOf(stop.seat)}`, x: stop.x / 10, y: 1, confirm: (mm) => pick(mm, stop.seat) }, under: marks(s, stop.seat) })),
    band(...saysOf(s, seen, on), [back(env, 101, on), more(10, 101, s.seats.indexOf(seat), on)],
      friends ? goal('Open a room', { id: 'host', x: 100, y: 100, confirm: (mm) => ({ model: { ...mm, notice: 'Opening a room.' }, effects: [{ type: 'host', name: mm.setup.name, scenarioKey: s.key, save: null, seat: seat.id, line: mm.setup.line }], sound: 'confirm' }) }, on)
        : goal('Start', { id: 'begin', x: 100, y: 100, confirm: (mm) => ({ model: mm, effects: [{ type: 'playOffline', scenarioKey: s.key, seat: seat.id, line: mm.setup.line }], sound: 'stamp' }) }, on)));
}

export function lobbyScreen(env: Env, m: Model, on: string | null): VNode {
  const l = env.lobby;
  if (!l) return h('section.sheet.page', { key: 'lobby' }, h('div.main', null, caption('No room is open', env.problem ?? undefined), back(env, 0, on)));
  const s = env.findScenario(l.scenarioKey);
  const mine = l.seats.find((x) => x.peer === l.selfId);
  const host = l.selfId === l.hostId;
  const act = (run: (lobby: NonNullable<Env['lobby']>) => void, sound: Result['sound'] = 'confirm') => (mm: Model): Result => ({ model: mm, effects: [{ type: 'lobby', act: run }], sound });
  const leave = away('Leave the room', { id: 'leave', x: 0, y: 101, confirm: (mm) => oneStepBack(env, mm) }, on);
  if (!s) return h('section.sheet.page', { key: 'lobby' }, h('div.main', null, caption(l.scenarioKey, env.problem ?? undefined), leave));
  const waiting = l.seats.filter((x) => x.peer !== null && !x.ready);
  const own = mine ? s.seats[mine.seat] : undefined;
  const first = own ?? s.seats[(l.seats.find((x) => x.peer === null) ?? l.seats[0]!).seat]!;
  const sat = (x: SeatDef) => l.seats.find((q) => q.seat === x.id);
  const lineOf = (x: SeatDef): number => sat(x)?.line ?? x.openingLine;
  if (reads(m)) return reading(s, on, first, null, lineOf, mine ? (mm, l) => act((y) => y.setLine(l as LineId), 'move')(mm) : null);
  const seen = aimed(s, on) ?? first;
  const waits = mine !== undefined && !mine.ready;
  const ready = mine ? (waits ? goal : press)(waits ? 'Ready' : 'Not ready', { id: 'ready', x: 90, y: 100, confirm: act((y) => y.setReady(!mine.ready), 'ready') }, on) : null;
  const start = host ? (waits ? press : goal)('Start', { id: 'begin', x: 80, y: 100, hint: 'Bots play the delegations nobody took.', confirm: (mm) => (waiting.length > 0 ? refuse(mm, `Waiting for ${list(waiting.map((w) => w.name))}.`) : act((y) => y.start(), 'stamp')(mm)) }, on) : null;
  // A saved game is tied to its scenario.
  const other = host && m.setup.door !== 'saves' && env.scenarioKeys.length > 1
    ? press('Other scenario', { id: 'scenario', x: 90, y: 0, confirm: (mm) => toList(mm, Math.max(0, env.scenarioKeys.indexOf(l.scenarioKey))) }, on, { goes: true }) : null;
  return h('section.sheet.setup.lobby', { key: 'lobby' },
    h('header', null, h('h2', null, 'Choose your place'), h('p.code', null, 'Room ', h('b', null, l.code)), other),
    railway(s, own, seen, on, (stop) => {
      const x = sat(stop.seat);
      const free = x?.peer == null;
      const isMine = x !== undefined && x === mine;
      return {
        focus: { id: `seat:${s.seats.indexOf(stop.seat)}`, x: stop.x / 10, y: 1, hint: isMine ? 'You play this delegation. Press to leave it to a bot.' : free ? 'A bot plays this delegation. Press to play it yourself.' : `${x.name} plays this delegation.`, ...(free || isMine ? { confirm: act((y) => y.takeSeat(isMine ? null : stop.seat.id)) } : {}) },
        under: h('span.who', null, free ? 'Bot' : [`${x.name} `, tag(x.ready ? 'tick' : null, x.ready ? 'Ready' : 'Not ready', x.ready ? 'sound' : 'plain')]),
      };
    }),
    band(...saysOf(s, seen, on), [leave, more(10, 101, s.seats.indexOf(first), on)], waits ? [start, ready] : [ready, start ?? h('p', null, 'The host starts the game.')]),
    l.watching.length > 0 || env.problem ? h('p.aside', null, l.watching.length > 0 ? `Watching: ${list(l.watching.map((w) => w.name))}.` : null, env.problem ? h('span.warn', null, env.problem) : null) : null);
}

export function savesScreen(env: Env, m: Model, on: string | null): VNode {
  return h('section.sheet.page', { key: 'saves' }, h('div.main', null, caption('Load a game', 'A save holds the whole game. Any player can make one.'),
    env.saves.length === 0 ? h('p.plain', null, 'No games are saved on this computer yet.') : h('table.lobbyseats', null, h('tbody', null, ...env.saves.map((s, n) => h('tr', null, h('th', null, s.name), h('td', null, s.scenario), h('td', null, s.seats),
      ...(s.old ? [h('td', { colspan: 2 }, 'No longer playable')] : [
        h('td', null, button('Play alone', { id: `resume:${n}`, x: 40, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'resume', save: n }], sound: 'confirm' }) }, on)),
        h('td', null, button('Host it', { id: `host:${n}`, x: 60, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'host', name: mm.setup.name, scenarioKey: '', save: n }], sound: 'confirm' }) }, on))]),
      h('td', null, button('Delete', { id: `erase:${n}`, x: 80, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'eraseSave', save: n }], sound: 'back' }) }, on)))))),
    env.problem ? h('p.warn', null, env.problem) : null, back(env, 90, on)));
}

export function settingsLines(m: Model, on: string | null, y = 0): VNode[] {
  const set = (mm: Model, change: Partial<Settings>): Result => { const settings = { ...mm.settings, ...change }; return { model: { ...mm, settings }, effects: [{ type: 'settings', settings }], sound: 'move' }; };
  const volume = (label: string, key: 'master' | 'score' | 'effects', at: number): VNode => setting(label, `${m.settings[key]} of 10`, { id: key, x: 0, y: y + at, adjust: (mm, n) => set(mm, { [key]: Math.max(0, Math.min(10, mm.settings[key] + n)) }) }, on);
  return [volume('Volume', 'master', 0), volume('Music', 'score', 1), volume('Sound effects', 'effects', 2),
    setting('Text size', m.settings.largeText ? 'Large' : 'Normal', { id: 'text', x: 0, y: y + 3, ...choice([false, true], m.settings.largeText, (mm, largeText) => set(mm, { largeText })) }, on),
    setting('Animation', m.settings.stillness ? 'Off' : 'On', { id: 'still', x: 0, y: y + 4, ...choice([false, true], m.settings.stillness, (mm, stillness) => set(mm, { stillness })) }, on),
    ...(m.settings.quality === null ? [] : [setting('Map quality', cap(m.settings.quality), { id: 'quality', x: 0, y: y + 5, hint: 'Lower it if the map stutters.', ...choice(['low', 'medium', 'high'] as const, m.settings.quality, (mm, quality) => set(mm, { quality })) }, on)]),
    setting('Adviser', m.settings.adviser.done ? 'Off' : 'On', { id: 'adviser', x: 0, y: y + 6, hint: 'Turn it on to have your delegation\'s secretary explain the screen again.', ...choice([false, true], m.settings.adviser.done, (mm, done) => set(mm, { adviser: { done, heard: [] } })) }, on)];
}
export const settingsScreen = (env: Env, m: Model, on: string | null): VNode => h('section.sheet.page', { key: 'settings' }, h('div.main.narrow', null, caption('Settings'),
  setting('Your name', m.setup.name, { id: 'name', x: 0, y: -1, confirm: (mm) => openPanel(mm, { kind: 'typing', field: 'name', value: mm.setup.name }) }, on), ...settingsLines(m, on), back(env, 10, on)));

export function menuPanel(env: Env, m: Model, on: string | null): VNode {
  const top = (y: number, word: string, id: string, confirm: (mm: Model) => Result): VNode => button(word, { id, x: 0, y, confirm }, on);
  return h('div.panel', { key: 'menu' }, caption('Menu', 'The game does not pause while this is open.'),
    top(0, 'Back to the game', 'close', (mm) => ({ model: { ...mm, panels: mm.panels.slice(0, -1) }, sound: 'back' })),
    top(1, 'Save this game', 'save', (mm) => openPanel(mm, { kind: 'typing', field: 'save', value: env.scenario && env.state ? cap(roundName(env.scenario.length, env.state.clock.round)).replace(/,/g, '') : '' })),
    top(1.5, 'Leave the game', 'quit', (mm) => ({ model: { ...mm, panels: [], screen: 'title' }, effects: [{ type: 'quit' }], sound: 'back' })),
    ...(inGame(env) ? [
      h('h4', null, 'Full tables'),
      h('div.row', null, ...SHEETS.map((s, n) => button(SHEET_NAMES[s], { id: `table:${s}`, x: (n % 3) * 10, y: 2 + Math.floor(n / 3), confirm: (mm) => go({ ...looking(mm), panels: [], held: null }, { screen: s }, 'paper') }, on))),
      h('h4', null, 'Your draft'),
      h('div.row', null, button('See changes', { id: 'desk', x: 0, y: 4, confirm: (mm) => openPanel({ ...mm, panels: [] }, { kind: 'desk' }) }, on),
        deskOf(m).commands.length > 0 ? button(`Send ${plural(deskOf(m).commands.length, 'change')}`, { id: 'adopt', x: 10, y: 4, hint: 'The changes take effect and every delegation sees them.', confirm: (mm) => adopt(mm, env) }, on, 'strong') : null,
        (env.state.conditions?.length ?? 0) > 0 ? button('Forecast', { id: 'forecast', x: 20, y: 4, hint: 'What the weather may do in this round and the next two.', confirm: (mm) => openForecast(mm, env) }, on) : null),
    ] : []),
    h('h4', null, 'Settings'), ...settingsLines(m, on, 5));
}

// The minutes and the end.

export function minuteLine(env: Game, e: MinuteEntry): string {
  const w = e.what;
  const pledge = (id: number): string => { const p = env.state.pledges.find((x) => x.id === id)?.terms; return p ? `${seatName(env, p.giver)} to ${seatName(env, p.recipient)}` : 'a promise'; };
  switch (w.kind) {
    case 'orderAdopted': return `Adopted: ${orderTitle(env, w.order)}.`;
    case 'orderChanged': return `Changed: ${orderTitle(env, w.order)}.`;
    case 'orderEnded': return `Ended: ${orderTitle(env, w.order)}.`;
    case 'draftAdopted': case 'draftFell': return `"${w.title}" ${w.kind === 'draftAdopted' ? 'was adopted' : 'fell'}. For it: ${list(w.votes.filter((v) => v.choice === w.draft).map((v) => seatName(env, v.seat))) || 'no one'}.`;
    case 'pledgeMade': return `Promised, ${pledge(w.pledge)}.`;
    case 'pledgeKept': return `Kept: the promise of ${pledge(w.pledge)}.`;
    case 'pledgeMissed': return `Missed: the promise of ${pledge(w.pledge)}. What was agreed for that case now happens.`;
    case 'pledgeReleased': return `Released: the promise of ${pledge(w.pledge)}.`;
    case 'thesisFrozen': return 'A prediction was registered.';
    case 'thesisJudged': return `A prediction was judged: ${env.state.theses.find((t) => t.id === w.thesis)?.verdict ?? ''}.`;
    case 'thesisCorrected': return 'A prediction was corrected in public. The first verdict stays on record.';
    case 'lineChanged': return `Changed its line from "${env.scenario.lines[w.from]?.name}" to "${env.scenario.lines[w.to]?.name}". ${w.reason}`;
    case 'goodFreed': return `${goodName(env, w.good)} became free to all.`;
    case 'powerInvoked': return `${env.scenario.powers[w.power]?.name} was put in force.`;
    case 'powerRetired': return `${env.scenario.powers[w.power]?.name} was ended. Nothing it did is still being done.`;
    case 'powerNotRetired': return `${env.scenario.powers[w.power]?.name} was ended in name only. What it did is still being done.`;
    case 'forceRaised': return `A force was raised, against State and Revolution, ch. 3, which puts the armed people in the place of a standing army. It disbands after ${roundName(env.scenario.length, w.endRound)}.`;
    case 'forceRetired': return 'A force was disbanded.';
    case 'ruling': return 'A ruling was made on people who were accused.';
    case 'exoneration': return 'People wrongly accused were cleared, as publicly as they had been charged.';
    case 'settlementOffered': return `Terms were offered to the people of ${regionName(env, w.region)}.`;
    case 'settlementBroken': return `The terms offered in ${regionName(env, w.region)} were broken.`;
    case 'withdrew': return `${regionName(env, w.region)} left the common plan.`;
    case 'returned': return `${regionName(env, w.region)} came back to the common plan.`;
    case 'crisisOpened': case 'crisisClosed': { const c = env.state.crises.find((x) => x.id === w.crisis); return `${cap(c?.kind ?? 'A crisis')} ${w.kind === 'crisisOpened' ? 'opened' : 'closed'}${c ? ` in ${regionName(env, c.region)}` : ''}.`; }
    case 'deaths': return `${w.people} people died in ${regionName(env, w.region)}, of ${w.cause}.`;
    case 'workBegun': case 'workFinished': case 'workGivenUp': {
      const land = w.landOf === null ? '' : `, on land held by ${groupName(env, w.landOf)}`;
      return `${{ workBegun: 'Begun', workFinished: 'Finished', workGivenUp: 'Abandoned' }[w.kind]} at ${siteName(env, w.site)}: ${workName(env, w.work)}${land}.`;
    }
  }
}

export function minutesSheet(env: Game, _m: Model, on: string | null): VNode {
  const entries = [...env.state.minutes].reverse();
  const open = env.state.proposals.filter((p) => p.status === 'open');
  let round = -1;
  return h('section.sheet.minutes', { key: 'minutes' }, h('div.main', null, caption('The minutes', 'Every decision, newest first. Entries are never changed.'),
    entries.length === 0 ? h('p.plain', null, 'Nothing has been decided yet.') : h('div.scroll', null, h('dl.entries', null, ...entries.flatMap((e, n) => {
      const head = e.round !== round; round = e.round;
      return [head ? h('dt', null, cap(roundName(env.scenario.length, e.round))) : null, cell('dd', null, { id: `entry:${n}`, x: 0, y: 100 + n }, on, h('b', null, e.seat === null ? 'The Congress' : seatName(env, e.seat)), h('span', null, minuteLine(env, e)))].filter((x) => x !== null);
    })))),
  h('aside.dock', null, h('h3', null, 'Promises, by delegation'), h('table.trust', null, h('thead', null, h('tr', null, h('th', null, ''), h('th.n', null, 'Kept'), h('th.n', null, 'Broken'), h('th.n', null, 'Made good'))),
    h('tbody', null, ...env.state.seats.map((s) => h('tr', null, h('th', null, seatName(env, s.id)), ...(['kept', 'broken', 'madeGood'] as const).map((k) => h('td.n', null, String(s.trust.reduce((a, t) => a + t[k], 0)))))))),
  open.length > 0 ? h('h4', null, 'Proposals waiting for an answer') : null, ...open.flatMap((p, n) => proposalLines(env, p.id, 100 + n, on))));
}

/** What holds for every other week. */
const rest = (n: { scenario: Scenario }): string => nobodyWorse(n.scenario) ? 'nobody works more than at the start' : `no other week is longer than ${fig(averageOpeningWeek(n.scenario))} shifts, or than it was at the start if that was more`;
export function conditionLine(n: { scenario: Scenario; state?: WorldState }, c: WinCondition): string {
  switch (c.kind) {
    case 'needMet': return `Everyone has their ${goodName(n, c.good).toLocaleLowerCase()}`;
    case 'goodsFree': return `Free everywhere: ${list(c.goods.map((g) => goodName(n, g).toLocaleLowerCase()))}`;
    case 'reserveKept': return `${cap(goods(n, c.amount, c.good))} still in reserve at ${siteName(n, c.site)}`;
    case 'othersFed': return `Other cities have had what they need: food for ${peopleFed(n, n.scenario.spare?.need ?? (0 as Fixed))} for a year`;
    case 'insideLimits': return `Inside its limit: ${list(c.stocks.map((s) => n.scenario.stocks[s]?.name.toLocaleLowerCase() ?? ''))}`;
    case 'longestWeekCut': return `The longest week is ${fig(c.shifts)} shift${c.shifts === 1000 ? '' : 's'} a week shorter, and ${rest(n)}`;
    case 'groupWeekCut': return `The week of ${c.groups.map((g) => `${uncap(groupName(n, g.group))} (${g.sex})`).join(' or ')} is ${fig(c.shifts)} shift${c.shifts === 1000 ? '' : 's'} shorter, and ${rest(n)}`;
    case 'hoursPerDay': return `No more than ${fig(c.hours)} hours of work a day, paid and unpaid`;
    case 'deliveriesVoluntary': return 'Every delivery is signed by the delegation that gives it';
    case 'noEmergencyOrders': return 'No emergency order is used';
    case 'equalAccess': return `Everyone has the same access to ${list(c.goods.map((g) => goodName(n, g).toLocaleLowerCase()))}`;
    case 'noPowerOverPersons': return 'No compulsory power over persons remains';
    case 'noArmedBodyApart': return 'No armed body stands apart from the people';
    case 'administrationInTurn': return 'Everyone takes a turn at administration';
    case 'districtWon': return `${regionName(n, c.region)} is won`;
    case 'neverBelowFloor': return `${regionName(n, c.region)} never goes ${plural(c.rounds, 'round')} below its floor`;
  }
}

export function endScreen(env: Game, _m: Model, on: string | null): VNode {
  const e = env.state.end;
  const won = e?.outcome === 'won';
  const honour = e?.honour;
  return h('section.sheet.end', { key: 'end' }, h('div.main', null,
    h('h1', { class: won ? 'won' : 'lost' }, won ? env.scenario.win.conditions.some((c) => c.kind === 'deliveriesVoluntary') ? 'Nothing here is taken by order' : 'The plan worked' : 'The plan fell short'),
    h('p.lead', null, won ? 'Every condition below was met when the last year ended.' : 'The last year ended with at least one condition below unmet.'),
    env.scenario.spare ? h('p.lead.fed', null, `In other cities ${peopleFed(env, (env.state.sentOn ?? []).reduce((n, x) => n + x.amount, 0) as Fixed)} were fed for a year with grain that nobody here needed.`) : null,
    h('ol.conditions', { 'data-t': 'win' }, ...env.scenario.win.conditions.map((c, n) => { const v = env.state.verdict.win[n]!; return h('li', { class: v.holds ? 'holds' : 'fails' }, h('span', null, conditionLine(env, c)), h('b', null, v.holds ? 'Met' : 'Not met')); })),
    h('div.row', null, button('Read the minutes', { id: 'minutes', x: 0, y: 0, confirm: (mm) => go(mm, { screen: 'minutes' }, 'paper') }, on), button('Play another delegation', { id: 'again', x: 20, y: 0, hint: 'The same start, seen from another district.', confirm: (mm) => ({ model: { ...mm, panels: [], screen: 'solo', setup: { ...mm.setup, scenario: Math.max(0, env.scenarioKeys.indexOf(env.scenario.key)) } }, effects: [{ type: 'quit' }], sound: 'paper' }) }, on, 'strong'),
      button('Leave', { id: 'leave', x: 40, y: 0, confirm: (mm) => ({ model: { ...mm, panels: [], screen: 'title' }, effects: [{ type: 'quit' }], sound: 'back' }) }, on)),
    h('h2', { 'data-t': 'record' }, 'At the start, and now'), ...thenAndNow(env),
    h('div', null,
      h('div', null, h('h3', null, 'Predictions, by delegation'), h('table.trust', null, h('tbody', null, ...env.state.seats.map((s) => h('tr', null, h('th', null, seatName(env, s.id)), h('td', null, `${s.record.confirmed.length} confirmed, ${s.record.refuted.length} refuted, ${s.record.corrected.length} corrected`))))),
        h('p', null, honour ? `Credit for the improvement that spread: ${seatName(env, honour.originator)} began it, ${honour.critic === null ? 'nobody changed it' : `${seatName(env, honour.critic)} improved it`}, and ${seatName(env, honour.replicator)} made it work in a second place.` : 'No improvement was made to work in a second place, so no credit is given for one.')))));
}
