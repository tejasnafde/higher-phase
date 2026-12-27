// The whole page: the head with the clock, the sheet, what is always in sight,
// the desk, and whatever paper lies on top.
import { SPEEDS, TURNS_PER_ROUND } from '../shared/constants';
import { roundOfYear, yearOf } from '../shared/calendar';
import { cardsFor, deskOf, roundsOfYear } from './look';
import { command, go, inGame, openPanel, refuse, SHEETS, type Env, type Game, type Model, type Result, type Sheet } from './model';
import { fociOf, h, type Focus, type VNode } from './vnode';
import { fig, plural, roman, seatName, siteName } from './words';
import { amendPanel, congressSheet, draftPanel, linePanel, thesisPanel } from './views/congress';
import { kitsSheet, techniquePanel } from './views/kits';
import { endScreen, lobbyScreen, menuPanel, minutesSheet, savesScreen, settingsScreen, soloScreen, titleScreen } from './views/menus';
import { adopt, deskPanel, offerPanel, orderPanel, powerPanel, receiptPanel, shortagePanel, typingPanel } from './views/panels';
import { button, cell } from './views/parts';
import { alwaysInSight, planSheet } from './views/plan';
import { timetableSheet } from './views/timetable';
import { rotaPanel, weeksSheet } from './views/weeks';
import type { Fixed } from '../shared/fixed';

export interface Page {
  root: VNode;
  /** What can be reached now: the paper on top if there is one, else the page. */
  foci: Focus[];
  /** The name the focus of this page is remembered by. */
  place: string;
  /** The cell in focus, or null when the page has none. */
  on: Focus | null;
}

export const SHEET_NAMES: Record<Sheet, string> = { plan: 'Plan', timetable: 'Timetable', weeks: 'Weeks', kits: 'Kits', congress: 'Congress', minutes: 'Minutes' };
export const isSheet = (s: Model['screen']): s is Sheet => (SHEETS as readonly string[]).includes(s);

export const placeOf = (m: Model): string => { const p = m.panels[m.panels.length - 1]; return p ? `${m.screen}/${m.panels.length}:${p.kind}` : m.screen; };

/** Entries of the radial menu, the first at the top and the rest clockwise. */
export function radialItems(env: Env, m: Model): { word: string; act: (m: Model) => Result }[] {
  if (!inGame(env)) return [];
  const game = env;
  return [
    { word: 'Map', act: (mm) => go(mm, { screen: 'map', panels: [], held: null }) },
    ...SHEETS.map((s) => ({ word: SHEET_NAMES[s], act: (mm: Model): Result => go(mm, { screen: s, panels: [], held: null }, 'paper') })),
    { word: m.desks[m.desk].commands.length > 0 ? 'Adopt the plan' : 'The desk', act: (mm) => (deskOf(mm).commands.length > 0 ? adopt(mm, game) : openPanel(mm, { kind: 'desk' })) },
  ];
}
/** The entry a direction points at. */
export const aimedAt = (count: number, degrees: number): number => Math.round((((degrees % 360) + 360) % 360) / (360 / count)) % count;

/** Ready, or not after all. Changes left on the desk are named once before the seat commits. */
export function ready(m: Model, env: Game): Result {
  if (env.seat === null) return refuse(m, 'You are watching. A seat acts for itself.');
  if (env.state.clock.phase === 'ended') return { model: m };
  const stage = env.state.clock.stage;
  if (env.state.seats[env.seat]!.readyStage === stage) return { model: { ...m, notice: 'Not ready after all.' }, commands: [command(env, { type: 'notReady', stage })], sound: 'back' };
  const left = deskOf(m).commands.length;
  if (left > 0 && m.warnedStage !== stage) return refuse({ ...m, warnedStage: stage }, `${plural(left, 'change')} on the desk ${left === 1 ? 'has' : 'have'} not been adopted. Press again to go without.`);
  return { model: { ...m, notice: null, warnedStage: null }, commands: [command(env, { type: 'ready', stage })], sound: 'ready' };
}

function head(env: Game, m: Model, on: string | null): VNode {
  const l = env.scenario.length;
  const { clock } = env.state;
  const year = yearOf(l, clock.round);
  const now = roundOfYear(l, clock.round) - 1;
  const phase = { revision: 'Annual revision. The clock stands.', dispatch: clock.speed === 0 ? 'Dispatch, paused' : `Dispatch, speed ${SPEEDS[clock.speed] ?? clock.speed}`, congress: 'The Congress sits. The clock stands.', ended: 'The plan is closed.' }[clock.phase];
  return h('header.head', null,
    h('div.who', null, h('b', null, env.seat === null ? 'Watching' : seatName(env, env.seat)), h('span', null, env.scenario.title)),
    h('div.clock', null, h('span.yearno', null, `Year ${year}`),
      h('ol', null, ...roundsOfYear(env).map((i) => h('li', { class: i < now ? 'past' : i === now ? 'now' : '', style: i === now ? `--done:${Math.floor((clock.progress / TURNS_PER_ROUND) * 100)}%` : null }, roman(i + 1)))),
      h('span.phase', null, phase)),
    h('ul.seats', null, ...env.state.seats.map((s) => {
      const done = s.readyStage === clock.stage;
      return h('li', { class: `${done ? 'ready' : ''} ${s.id === env.seat ? 'mine' : ''}` }, h('b', null, seatName(env, s.id)), h('small', null, env.waitingFor.includes(s.id) ? 'line lost' : done ? 'ready' : s.control === 'botHolding' ? 'held by a bot' : s.control === 'bot' ? 'bot' : 'at work'));
    })),
    h('nav.tabs', null, cell('span', { class: m.screen === 'map' ? 'here' : '' }, { id: 'tab:map', x: 0, y: 0, confirm: (mm) => go(mm, { screen: 'map', held: null }) }, on, 'Map'),
      ...SHEETS.map((s, n) => cell('span', { class: m.screen === s ? 'here' : '' }, { id: `tab:${s}`, x: 10 + n * 10, y: 0, confirm: (mm) => go(mm, { screen: s, held: null }, 'paper') }, on, SHEET_NAMES[s]))));
}

function foot(env: Game, m: Model, on: string | null, focus: Focus | null): VNode {
  const desk = deskOf(m);
  const mine = env.seat !== null && env.state.seats[env.seat]!.readyStage === env.state.clock.stage;
  const voting = env.state.congress !== null && (env.state.congress.stage === 'draftVote' || env.state.congress.stage === 'finalVote');
  const say = m.notice ?? env.problem ?? focus?.hint ?? '';
  const missed = (d: 0 | 1): string => { const s = cardsFor(env, m.desks[d]).reduce((a, c) => a + c.shortInAll, 0) as Fixed; return s === 0 ? 'no one goes without' : `${fig(s)} needs missed`; };
  const key = (i: Parameters<Env['label']>[0], word: string): VNode | null => { const k = env.label(i); return k ? h('span', null, h('kbd', null, k), word) : null; };
  const turn = m.held ? [key('navigate', 'carry'), key('confirm', 'put down'), key('back', 'put back')]
    : [key('confirm', 'choose'), focus?.adjust ? key('adjust', 'change') : null, focus?.inspect ? key('inspect', 'open') : null, key('page', 'sheets'), key('radialOpen', 'all sheets'), key('back', m.panels.length > 0 ? 'close' : 'map'), key('ready', 'ready')];
  return h('footer.foot', null, alwaysInSight(env, m),
    h('div.desk', null,
      cell('span.draft', { class: m.desk === 0 ? 'here' : '' }, { id: 'desk:0', x: 0, y: 900, hint: 'Two plans can lie on the desk. Neither is sent before you adopt it.', confirm: (mm) => go(mm, { desk: 0 }, 'paper') }, on, `Draft ${m.desks[0].name}`, h('small', null, `${plural(m.desks[0].commands.length, 'change')}, ${missed(0)}`)),
      cell('span.draft', { class: m.desk === 1 ? 'here' : '' }, { id: 'desk:1', x: 15, y: 900, hint: 'Two plans can lie on the desk. Neither is sent before you adopt it.', confirm: (mm) => go(mm, { desk: 1 }, 'paper') }, on, `Draft ${m.desks[1].name}`, h('small', null, `${plural(m.desks[1].commands.length, 'change')}, ${missed(1)}`)),
      button('What is on it', { id: 'desk', x: 30, y: 900, confirm: (mm) => openPanel(mm, { kind: 'desk' }) }, on),
      button(desk.commands.length === 0 ? 'Nothing to adopt' : `Adopt ${plural(desk.commands.length, 'change')}`, { id: 'adopt', x: 45, y: 900, hint: 'Sends the changes. From then on they bind.', confirm: (mm) => adopt(mm, env) }, on, desk.commands.length === 0 ? 'faint' : 'strong'),
      voting ? null : button(mine ? 'Ready. Take it back' : 'Ready', { id: 'ready', x: 60, y: 900, hint: 'When every seat is ready the game moves on.', confirm: (mm) => ready(mm, env) }, on, mine ? 'done' : ''),
      button('Menu', { id: 'menu', x: 75, y: 900, confirm: (mm) => openPanel(mm, { kind: 'menu' }) }, on)),
    h('div.say', { role: 'status' }, h('p', { class: m.notice ? 'notice' : '' }, say), h('div.keys', null, ...turn)));
}

function mapSheet(env: Game, m: Model): VNode {
  const t = m.selection;
  const seat = env.seat === null ? null : env.scenario.seats[env.seat]!;
  const name = !t ? seat ? `${siteName(env, seat.firstSite)}. ${seat.earlySuccess}` : '' : t.kind === 'site' ? siteName(env, t.site) : t.kind === 'region' ? env.scenario.regions[t.region]!.name
    : t.kind === 'service' ? env.scenario.services[t.service]!.name : t.kind === 'group' ? env.scenario.groups[t.group]!.name : t.kind === 'order' ? env.state.orders.find((o) => o.id === t.order)?.title ?? '' : t.kind === 'path' ? env.scenario.paths[t.path]!.name : '';
  return h('section.onmap', { key: 'map' }, name ? h('p.sign', null, name) : null, h('i.cursor', { style: `left:${env.cursor.x}px;top:${env.cursor.y}px` }));
}

function sheet(env: Env, m: Model, on: string | null): VNode {
  if (m.screen === 'title') return titleScreen(env, m, on);
  if (m.screen === 'solo') return soloScreen(env, m, on);
  if (m.screen === 'lobby') return lobbyScreen(env, m, on);
  if (m.screen === 'saves') return savesScreen(env, m, on);
  if (m.screen === 'settings') return settingsScreen(env, m, on);
  if (!inGame(env)) return h('section.sheet.page', { key: 'wait' }, h('p.plain', null, 'The game is being opened.'));
  switch (m.screen) {
    case 'map': return mapSheet(env, m);
    case 'plan': return planSheet(env, m, on);
    case 'timetable': return timetableSheet(env, m, on);
    case 'weeks': return weeksSheet(env, m, on);
    case 'kits': return kitsSheet(env, m, on);
    case 'congress': return congressSheet(env, m, on);
    case 'minutes': return minutesSheet(env, m, on);
    case 'end': return endScreen(env, m, on);
  }
}

function paper(env: Env, m: Model, on: string | null): VNode | null {
  const p = m.panels[m.panels.length - 1];
  if (!p) return null;
  if (p.kind === 'typing') {
    return typingPanel(m, p, (mm, value) => {
      if (p.field === 'name') return go(mm, { setup: { ...mm.setup, name: value } });
      if (p.field === 'save') return { model: mm, effects: [{ type: 'save', name: value }], sound: 'stamp' };
      return { model: { ...mm, setup: { ...mm.setup, code: value }, notice: 'Looking for the room.' }, effects: [{ type: 'join', code: value, name: mm.setup.name }], sound: 'confirm' };
    }, on);
  }
  if (p.kind === 'menu') return menuPanel(env, m, on);
  if (!inGame(env)) return null;
  switch (p.kind) {
    case 'shortage': return shortagePanel(env, m, p.index, on);
    case 'technique': return techniquePanel(env, m, p.site, p.technique, p.order, on);
    case 'receipt': return receiptPanel(env, m, p.receipt, p.group, on);
    case 'order': return orderPanel(env, m, p.order, on);
    case 'rota': return rotaPanel(env, m, p.group, on);
    case 'offer': return offerPanel(env, m, p, on);
    case 'draft': return draftPanel(env, m, p, on);
    case 'amend': return amendPanel(env, m, p, on);
    case 'thesis': return thesisPanel(env, m, p, on);
    case 'line': return linePanel(env, m, p, on);
    case 'power': return powerPanel(env, m, p, on);
    case 'desk': return deskPanel(env, m, on);
  }
}

function radial(env: Env, m: Model): VNode | null {
  if (!m.radial) return null;
  const items = radialItems(env, m);
  return h('div.radial', null, h('ol', null, ...items.map((it, n) => {
    const a = (n / items.length) * 2 * Math.PI;
    return h('li', { class: m.radial?.aim === n ? 'on' : '', style: `left:${(50 + Math.sin(a) * 38).toFixed(2)}%;top:${(50 - Math.cos(a) * 38).toFixed(2)}%` }, h('small', null, String(n + 1)), it.word);
  })), m.radial.aim === null ? null : h('i.hand', { style: `transform:rotate(${(m.radial.aim / items.length) * 360}deg)` }));
}

/** First where a sheet is most often worked, so that a controller starts on the matter and not on a tab. */
function opening(foci: readonly Focus[]): string | null {
  return (foci.find((f) => f.y >= 100 && f.y < 900) ?? foci.find((f) => f.id !== 'close' && f.y < 900 && !f.id.startsWith('tab:')) ?? foci[0])?.id ?? null;
}

export function buildPage(env: Env, m: Model): Page {
  const place = placeOf(m);
  const wanted = m.focus[place] ?? null;
  const make = (on: string | null): { root: VNode; foci: Focus[] } => {
    const top = paper(env, m, on);
    const under = top ? null : on;
    const main = sheet(env, m, under);
    const framed = inGame(env) && (isSheet(m.screen) || m.screen === 'map');
    const parts = (focus: Focus | null): VNode[] => (framed ? [head(env as Game, m, under), main, foot(env as Game, m, under, focus)] : [main]);
    const first = parts(null);
    const foci = top ? fociOf(top) : first.flatMap((p) => fociOf(p)).sort((a, b) => a.y - b.y || a.x - b.x);
    const focus = foci.find((f) => f.id === on) ?? null;
    const say = framed ? null : m.notice ?? env.problem ?? focus?.hint ?? null;
    const root = h('div.ui', { class: `${m.settings.largeText ? 'large' : ''} ${m.settings.stillness ? 'still' : ''} ${m.held ? 'carrying' : ''} ${framed ? 'framed' : ''}` },
      ...(framed ? parts(focus) : first), top ? h('div.leaf', null, top) : null, say ? h('p.word', { role: 'status' }, say) : null, radial(env, m));
    return { root, foci };
  };
  let made = make(wanted);
  let on = made.foci.find((f) => f.id === wanted) ?? null;
  if (!on) {
    const id = opening(made.foci);
    if (id !== null) { made = make(id); on = made.foci.find((f) => f.id === id) ?? null; }
  }
  return { ...made, place, on };
}
