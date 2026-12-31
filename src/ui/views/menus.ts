// Outside a game and at its end: the title, a solo game, the room, saves,
// settings, the minutes and the last page.
import { GAME_NAME } from '../../shared/constants';
import { sum, type Fixed } from '../../shared/fixed';
import { averageOpeningWeek, nobodyWorse } from '../../shared/opening';
import type { MinuteEntry, WorldState } from '../../shared/state';
import type { Scenario, SeatDef, WinCondition } from '../../shared/scenario';
import { deskOf } from '../look';
import { go, inGame, looking, openPanel, refuse, SHEETS, type Sheet, type Env, type Game, type Model, type Result, type Settings } from '../model';
import { h, type VNode } from '../vnode';
import { cap, fig, goodName, goods, groupName, list, orderTitle, peopleFed, plural, regionName, roundName, seatName, siteName, uncap, workName } from '../words';
import { button, caption, cell, choice, setting } from './parts';
import { openForecast } from './forecast';
import { adopt, proposalLines } from './panels';
import { thenAndNow } from './record';

export const SHEET_NAMES: Record<Sheet, string> = { plan: 'The plan', timetable: 'Timetable', weeks: 'Weeks', kits: 'Kits', congress: 'Congress', minutes: 'Minutes' };

const back = (y: number, on: string | null): VNode => button('Back', { id: 'back', x: 0, y, confirm: (m) => go(m, { screen: 'title' }, 'back') }, on);
const scenarioOf = (env: Env, m: Model): Scenario | null => env.findScenario(env.scenarioKeys[m.setup.scenario] ?? '');

/** The compulsory train of the scenario on offer: as many wagons as the schedule asks for in a year. */
function poster(s: Scenario | null): VNode {
  const order = s?.orders.find((o) => o.basis === 'compulsory' && o.terms.kind === 'delivery');
  const count = order?.terms.kind === 'delivery' ? Math.min(16, Math.ceil(sum(order.terms.byRound) / 1000)) : 8;
  const wagon = 640 / count;
  return h('svg.poster', { viewBox: '0 0 1280 800', preserveAspectRatio: 'xMaxYMid slice', 'aria-hidden': 'true' },
    h('g', { transform: 'translate(575 742) rotate(-42)' },
      h('rect.bed', { x: -400, y: -6, width: 1900, height: 5 }), h('rect.bed', { x: -400, y: 6, width: 1900, height: 5 }),
      ...Array.from({ length: 48 }, (_, i) => h('rect.sleeper', { x: -400 + i * 40, y: -16, width: 9, height: 36 })),
      ...Array.from({ length: count }, (_, i) => {
        // The last one has been uncoupled.
        const x = i === count - 1 ? -70 : 70 + (count - 2 - i) * wagon;
        return h('g', null, h('rect', { class: i === count - 1 ? 'wagon last' : 'wagon', x, y: -92, width: wagon - 10, height: 76 }), h('rect.floor', { x, y: -26, width: wagon - 10, height: 6 }));
      }),
      h('path.engine', { d: `M${70 + (count - 1) * wagon} -16 V-122 H${150 + (count - 1) * wagon} V-92 H${330 + (count - 1) * wagon} L${380 + (count - 1) * wagon} -16 Z` })));
}

export function titleScreen(env: Env, m: Model, on: string | null): VNode {
  const s = scenarioOf(env, m);
  return h('section.title', { key: 'title' }, poster(s),
    h('div.name', null, h('h1', null, GAME_NAME), s ? h('p', null, s.title) : null),
    h('nav', null,
      env.update ? button(env.update, { id: 'update', x: 0, y: -1, confirm: (mm) => ({ model: mm, effects: [{ type: 'update' }], sound: 'confirm' }) }, on) : null,
      button('Play with bots', { id: 'solo', x: 0, y: 0, hint: 'You play one delegation. Bots play the others.', confirm: (mm) => go(mm, { screen: 'solo' }, 'paper') }, on),
      button('Host a game', { id: 'host', x: 0, y: 1, hint: 'You get a room code. Friends join with it.', confirm: (mm) => ({ model: { ...mm, notice: 'Opening a room.' }, effects: [{ type: 'host', name: mm.setup.name, scenarioKey: env.scenarioKeys[mm.setup.scenario] ?? '', save: null }], sound: 'confirm' }) }, on),
      button('Join a game', { id: 'join', x: 0, y: 2, hint: 'Enter the room code the host gave you.', confirm: (mm) => openPanel(mm, { kind: 'typing', field: 'code', value: mm.setup.code }) }, on),
      button('Saved games', { id: 'saves', x: 0, y: 3, confirm: (mm) => go(mm, { screen: 'saves' }, 'paper') }, on),
      button('Settings', { id: 'settings', x: 0, y: 4, confirm: (mm) => go(mm, { screen: 'settings' }, 'paper') }, on),
      // A web page is left by closing its tab. The packaged game has the whole screen.
      /Electron/.test(globalThis.navigator?.userAgent ?? '') ? button('Quit', { id: 'shut', x: 0, y: 5, confirm: (mm) => ({ model: mm, effects: [{ type: 'shut' }] }) }, on) : null));
}

/** The delegation under the cursor, so that its year can be read before it is chosen. */
const aimed = (s: Scenario, on: string | null): SeatDef | undefined => (on?.startsWith('seat:') ? s.seats[Number(on.slice(5))] : undefined);
const ROMAN = ['I', 'II', 'III', 'IV'];
/** The foot of the page: the four rounds of the first year, one wagon each, with what every round holds for this delegation. */
function firstYear(s: Scenario, seat: SeatDef): VNode | null {
  if (!seat.firstYear) return null;
  return h('section.firstyear', { key: 'firstyear' },
    h('header', null, h('h3', null, 'The first ten minutes'), h('p', null, h('b', null, `${seat.name}, year 1.`), ' The clock stands still while you plan. Each round then takes two minutes.')),
    h('div.rake', { 'aria-hidden': 'true' }, ...seat.firstYear.map((_, n) => h('b', null, ROMAN[n] ?? String(n + 1))), h('svg.engine', { viewBox: '0 0 300 100', preserveAspectRatio: 'xMinYMax meet' }, h('path', { d: 'M0 100 V0 H78 V26 H300 V100 Z' }))),
    h('ol', null, ...seat.firstYear.map(([fact, detail]) => h('li', null, h('b', null, fact), h('p', null, detail)))));
}

export function soloScreen(env: Env, m: Model, on: string | null): VNode {
  const s = scenarioOf(env, m);
  if (!s) return h('section.sheet.page', { key: 'solo' }, caption('No scenario is installed'), back(0, on));
  const seat = s.seats[m.setup.seat % s.seats.length]!;
  const line = s.lines[m.setup.line ?? seat.openingLine]!;
  const set = (mm: Model, setup: Partial<Model['setup']>): Result => go(mm, { setup: { ...mm.setup, ...setup } }, 'move');
  return h('section.sheet.page.solo.footed', { key: 'solo' }, h('div.main', null, caption(s.title, s.premise),
    env.scenarioKeys.length > 1 ? setting('Scenario', `${s.title}, ${m.setup.scenario + 1} of ${env.scenarioKeys.length}`, { id: 'scenario', x: 0, y: 0, ...choice(env.scenarioKeys.map((_, i) => i), m.setup.scenario, (mm, scenario) => set(mm, { scenario, seat: 0, line: null })) }, on) : null,
    h('div.seats', null, ...s.seats.map((x, n) => {
      const chosen = x === seat;
      const f = { id: `seat:${n}`, x: (n % 5) * 20, y: 1 + Math.floor(n / 5), hint: x.earlySuccess, confirm: (mm: Model) => set(mm, { seat: n, line: null }) };
      return button([h('b', null, x.name), h('span', null, x.gives), h('small', null, x.contradiction), chosen ? h('em', null, 'You play this') : null], f, on, chosen ? 'seat.chosen' : 'seat');
    })),
    h('div.last', null, h('div', null, setting('Your line', line.name, { id: 'line', x: 0, y: 10, hint: 'The argument your delegation makes in public about what to do first. It gives no bonus. You can change it at a Congress.', ...choice(s.lines.map((l) => l.id), line.id, (mm, l) => set(mm, { line: l })) }, on),
    h('p.argument', null, line.argument)),
    h('div.row', null, button('Start', { id: 'begin', x: 0, y: 11, confirm: (mm) => ({ model: mm, effects: [{ type: 'playOffline', scenarioKey: s.key, seat: seat.id, line: mm.setup.line }], sound: 'stamp' }) }, on, 'strong'), button('Back', { id: 'back', x: 20, y: 11, confirm: (mm) => go(mm, { screen: 'title' }, 'back') }, on)))), firstYear(s, aimed(s, on) ?? seat));
}

export function lobbyScreen(env: Env, m: Model, on: string | null): VNode {
  const l = env.lobby;
  if (!l) return h('section.sheet.page', { key: 'lobby' }, h('div.main', null, caption('No room is open', env.problem ?? undefined), back(0, on)));
  const s = env.findScenario(l.scenarioKey);
  const mine = l.seats.find((x) => x.peer === l.selfId);
  const host = l.selfId === l.hostId;
  const act = (run: (lobby: NonNullable<Env['lobby']>) => void, sound: Result['sound'] = 'confirm') => (mm: Model): Result => ({ model: mm, effects: [{ type: 'lobby', act: run }], sound });
  const waiting = l.seats.filter((x) => x.peer !== null && !x.ready);
  return h('section.sheet.page.lobby.footed', { key: 'lobby' }, h('div.main', null,
    h('header.caption', null, h('h2', null, s?.title ?? l.scenarioKey), h('p.code', null, 'Room ', h('b', null, l.code))),
    host && env.scenarioKeys.length > 1 ? setting('Scenario', `${s?.title ?? ''}, ${env.scenarioKeys.indexOf(l.scenarioKey) + 1} of ${env.scenarioKeys.length}`, { id: 'scenario', x: 0, y: 0, ...choice(env.scenarioKeys, l.scenarioKey, (mm, key) => act((x) => x.setScenario(key))(mm)) }, on) : null,
    h('table.lobbyseats', null, h('thead', null, h('tr', null, ...['Delegation', 'Played by', 'Its line', ''].map((x) => h('th', null, x)))),
      h('tbody', null, ...l.seats.map((x, n) => {
        const free = x.peer === null;
        const isMine = x === mine;
        return h('tr', { class: isMine ? 'mine' : '' }, h('th', null, s?.seats[x.seat]?.name ?? String(x.seat + 1)),
          h('td', null, free || isMine ? button(isMine ? `${x.name}. Leave it` : 'A bot. Play it yourself', { id: `seat:${x.seat}`, x: 30, y: 10 + n, hint: s?.seats[x.seat]?.gives ?? '', confirm: act((y) => y.takeSeat(isMine ? null : x.seat)) }, on) : x.name),
          h('td', null, isMine && s ? button(s.lines[x.line]?.name ?? '', { id: 'line', x: 60, y: 10 + n, ...choice(s.lines.map((q) => q.id), x.line, (mm, line) => act((y) => y.setLine(line), 'move')(mm)) }, on) : s?.lines[x.line]?.name ?? ''),
          h('td.verdict', null, free ? 'Bot' : x.ready ? 'Ready' : 'Not ready'));
      }))),
    l.watching.length > 0 ? h('p', null, `Watching: ${list(l.watching.map((w) => w.name))}.`) : null,
    env.problem ? h('p.warn', null, env.problem) : null,
    h('div.row', null,
      mine ? button(mine.ready ? 'Not ready' : 'Ready', { id: 'ready', x: 0, y: 60, confirm: act((y) => y.setReady(!mine.ready), 'ready') }, on, 'strong') : null,
      host ? button('Start', { id: 'begin', x: 20, y: 60, hint: 'Bots play the delegations nobody took.', confirm: (mm) => (waiting.length > 0 ? refuse(mm, `Waiting for ${list(waiting.map((w) => w.name))}.`) : act((y) => y.start(), 'stamp')(mm)) }, on, 'strong') : h('p.plain', null, 'The host starts the game when everyone is ready.'),
      button('Leave the room', { id: 'leave', x: 40, y: 60, confirm: (mm) => ({ model: { ...mm, screen: 'title' }, effects: [{ type: 'leaveLobby' }], sound: 'back' }) }, on))),
    s ? firstYear(s, aimed(s, on) ?? s.seats[(mine ?? l.seats.find((x) => x.peer === null) ?? l.seats[0]!).seat]!) : null);
}

export function savesScreen(env: Env, m: Model, on: string | null): VNode {
  return h('section.sheet.page', { key: 'saves' }, h('div.main', null, caption('Saved games', 'A save holds the whole game, for every delegation. Any player can make one.'),
    env.saves.length === 0 ? h('p.plain', null, 'No games are saved on this computer yet.') : h('table.lobbyseats', null, h('tbody', null, ...env.saves.map((s, n) => h('tr', null, h('th', null, s.name), h('td', null, s.scenario), h('td', null, s.seats),
      h('td', null, button('Play alone', { id: `resume:${n}`, x: 40, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'resume', save: n }], sound: 'confirm' }) }, on)),
      h('td', null, button('Host it', { id: `host:${n}`, x: 60, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'host', name: mm.setup.name, scenarioKey: '', save: n }], sound: 'confirm' }) }, on)),
      h('td', null, button('Delete', { id: `erase:${n}`, x: 80, y: n, confirm: (mm) => ({ model: mm, effects: [{ type: 'eraseSave', save: n }], sound: 'back' }) }, on)))))),
    env.problem ? h('p.warn', null, env.problem) : null, back(90, on)));
}

export function settingsLines(m: Model, on: string | null, y = 0): VNode[] {
  const set = (mm: Model, change: Partial<Settings>): Result => { const settings = { ...mm.settings, ...change }; return { model: { ...mm, settings }, effects: [{ type: 'settings', settings }], sound: 'move' }; };
  const volume = (label: string, key: 'master' | 'score' | 'effects', at: number): VNode => setting(label, `${m.settings[key]} of 10`, { id: key, x: 0, y: y + at, adjust: (mm, n) => set(mm, { [key]: Math.max(0, Math.min(10, mm.settings[key] + n)) }) }, on);
  return [volume('Volume', 'master', 0), volume('Music', 'score', 1), volume('Sound effects', 'effects', 2),
    setting('Text size', m.settings.largeText ? 'Large' : 'Normal', { id: 'text', x: 0, y: y + 3, ...choice([false, true], m.settings.largeText, (mm, largeText) => set(mm, { largeText })) }, on),
    setting('Animation', m.settings.stillness ? 'Off' : 'On', { id: 'still', x: 0, y: y + 4, ...choice([false, true], m.settings.stillness, (mm, stillness) => set(mm, { stillness })) }, on),
    ...(m.settings.quality === null ? [] : [setting('Map quality', cap(m.settings.quality), { id: 'quality', x: 0, y: y + 5, hint: 'Lower it if the map stutters.', ...choice(['low', 'medium', 'high'] as const, m.settings.quality, (mm, quality) => set(mm, { quality })) }, on)]),
    setting('Adviser', m.settings.adviser.done ? 'Off' : 'On', { id: 'adviser', x: 0, y: y + 6, hint: 'Turned on, the secretary of your delegation shows you the screen again.', ...choice([false, true], m.settings.adviser.done, (mm, done) => set(mm, { adviser: { done, heard: [] } })) }, on)];
}
export const settingsScreen = (_env: Env, m: Model, on: string | null): VNode => h('section.sheet.page', { key: 'settings' }, h('div.main.narrow', null, caption('Settings'),
  setting('Your name', m.setup.name, { id: 'name', x: 0, y: -1, confirm: (mm) => openPanel(mm, { kind: 'typing', field: 'name', value: mm.setup.name }) }, on), ...settingsLines(m, on), back(10, on)));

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
    case 'settlementBroken': return `The terms offered at ${regionName(env, w.region)} were broken.`;
    case 'withdrew': return `${regionName(env, w.region)} left the common plan.`;
    case 'returned': return `${regionName(env, w.region)} came back to the common plan.`;
    case 'crisisOpened': case 'crisisClosed': { const c = env.state.crises.find((x) => x.id === w.crisis); return `${cap(c?.kind ?? 'A crisis')} ${w.kind === 'crisisOpened' ? 'opened' : 'closed'}${c ? ` at ${regionName(env, c.region)}` : ''}.`; }
    case 'deaths': return `${w.people} people died at ${regionName(env, w.region)}, of ${w.cause}.`;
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
  return h('section.sheet.minutes', { key: 'minutes' }, h('div.main', null, caption('The minutes', 'Every decision, newest first. An entry is never changed afterwards.'),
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
    h('div.row', null, button('Read the minutes', { id: 'minutes', x: 0, y: 0, confirm: (mm) => go(mm, { screen: 'minutes' }, 'paper') }, on), button('Play another delegation', { id: 'again', x: 20, y: 0, hint: 'The same start, seen from another district.', confirm: (mm) => ({ model: { ...mm, panels: [], screen: 'solo' }, effects: [{ type: 'quit' }], sound: 'paper' }) }, on, 'strong'),
      button('Leave', { id: 'leave', x: 40, y: 0, confirm: (mm) => ({ model: { ...mm, panels: [], screen: 'title' }, effects: [{ type: 'quit' }], sound: 'back' }) }, on)),
    h('h2', { 'data-t': 'record' }, 'At the start, and now'), ...thenAndNow(env),
    h('div', null,
      h('div', null, h('h3', null, 'Predictions, by delegation'), h('table.trust', null, h('tbody', null, ...env.state.seats.map((s) => h('tr', null, h('th', null, seatName(env, s.id)), h('td', null, `${s.record.confirmed.length} confirmed, ${s.record.refuted.length} refuted, ${s.record.corrected.length} corrected`))))),
        h('p', null, honour ? `Credit for the improvement that spread: ${seatName(env, honour.originator)} began it, ${honour.critic === null ? 'nobody changed it' : `${seatName(env, honour.critic)} improved it`}, and ${seatName(env, honour.replicator)} made it work in a second place.` : 'No improvement was made to work in a second place, so no credit is given for one.')))));
}
