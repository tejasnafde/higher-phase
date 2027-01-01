// The whole page: the strip and the bar, the map or a full table between them,
// and whatever paper lies on top.
import type { Target } from '../shared/view';
import { alertsOf, pins } from './alerts';
import { buildRows, groundUnder, type BuildRow } from './ground';
import { deskOf, planned } from './look';
import { go, inGame, MENUS, openPanel, placeOf, refuse, SHEETS, type Env, type Game, type Menu, type Model, type Result, type Sheet } from './model';
import { openAlarm, take } from './modes';
import { fociOf, h, type Focus, type VNode } from './vnode';
import { cap, groupName, orderTitle, pathName, plotName, projectName, regionName, serviceName, siteName, standingName, stretchName } from './words';
import { buildPanel, costLine, ghostCard, placePanel } from './views/build';
import { amendPanel, congressSheet, draftPanel, linePanel, thesisPanel } from './views/congress';
import { kitsSheet, techniquePanel } from './views/kits';
import { legend } from './views/legend';
import { endScreen, lobbyScreen, menuPanel, newScreen, savesScreen, scenariosScreen, SHEET_NAMES, soloScreen, surePanel, titleScreen } from './views/menus';
import { keyPanel, settingsScreen } from './views/settings';
import { minutesSheet } from './views/minutes';
import { adopt, deskPanel, offerPanel, orderPanel, powerPanel, receiptPanel, shortagePanel, typingPanel } from './views/panels';
import { cell } from './views/parts';
import { planSheet } from './views/plan';
import { forecastPanel } from './views/forecast';
import { bar, MENU_NAMES, open, slip, strip } from './views/strip';
import { alarmSign, attention, marked, todo } from './guide';
import { sign } from './pictograms';
import { loadingPanel, thingPanel } from './views/things';
import { BESIDE, tabs } from './views/tabs';
import { timetableSheet } from './views/timetable';
import { recordPanel } from './views/record';
import { secretary } from './adviser';
import { rotaPanel, weeksSheet } from './views/weeks';

export interface Page {
  root: VNode;
  /** What can be reached now: the paper on top if there is one, else the page. */
  foci: Focus[];
  /** The name the focus of this page is remembered by. */
  place: string;
  /** Everything a pointer can press: on the map the strips stay live beside an open panel. */
  all: Focus[];
  /** The cell in focus, or null when the page has none. */
  on: Focus | null;
}

export { placeOf };
export const isSheet = (s: Model['screen']): s is Sheet => (SHEETS as readonly string[]).includes(s);

/** What the radial menu shows: the build menu on the map, and the full tables where there is nothing to build. */
export function radialItems(env: Env, m: Model): { word: string; note?: string; /** Nothing under it can be used here. */ none?: boolean; act: (m: Model) => Result }[] {
  if (!inGame(env)) return [];
  const game = env;
  const desk = { word: deskOf(m).commands.length > 0 ? 'Send draft' : 'Your draft', act: (mm: Model): Result => (deskOf(mm).commands.length > 0 ? adopt(mm, game) : openPanel(mm, { kind: 'desk' })) };
  if (m.screen !== 'map' || !env.scenario.map || !env.state.works) {
    return [
      { word: 'Map', act: (mm) => go(mm, { screen: 'map', panels: [], held: null }) },
      ...SHEETS.map((s) => ({ word: SHEET_NAMES[s], act: (mm: Model): Result => open(mm, s) })), desk,
    ];
  }
  const plot = m.radial?.plot ?? null;
  const ground = plot === null ? groundUnder(game, env.cursor) : env.scenario.map.plots[plot]!.ground;
  const rows = (menu: Menu): BuildRow[] => buildRows(game, m, menu, plot, ground);
  const menu = m.radial?.menu;
  if (menu) return rows(menu).map((r) => ({ word: r.name, none: r.against !== null, note: r.against ?? costLine(game, r.cost), act: (mm) => take(mm, game, r.what, env.cursor, plot) }));
  return [...MENUS.map((x) => {
    const all = rows(x);
    const fit = all.filter((r) => r.against === null).length;
    // One thing under an entry needs no second ring.
    const act = (mm: Model): Result => (all.length === 1 ? take(mm, game, all[0]!.what, env.cursor, plot) : all.length === 0 ? refuse(mm, 'Nothing of this kind fits here.') : { model: { ...mm, radial: { ...m.radial, aim: null, menu: x } }, sound: 'paper' as const });
    return { word: MENU_NAMES[x], note: fit === 0 ? 'nothing fits here' : `${fit} ${fit === 1 ? 'fits' : 'fit'}`, none: fit === 0, act };
  }), { word: 'Tables', note: 'plan, trains, weeks', act: (mm) => open(mm, 'plan') }, desk];
}
/** The entry a direction points at. */
export const aimedAt = (count: number, degrees: number): number => Math.round((((degrees % 360) + 360) % 360) / (360 / count)) % count;

/** What the ui draws on the open map: the cursor, the pins, the legend and the card beside the ghost. */
function onMap(env: Game, m: Model, on: string | null): VNode {
  const all = pins(env, alertsOf(env));
  const top = m.panels.length === 0 ? m.selection : null;
  const name = top === null || m.alert !== null ? '' : targetName(env, m, top);
  // The most urgent says what it is about; the others say it when the cursor is on them.
  return h('section.onmap', { key: 'map' }, legend(env, m),
    ...all.map((p, n) => cell('div.pin', { key: p.alarm.key, 'data-pin': p.alarm.key, class: `${p.alarm.urgency}${p.edge === null ? '' : ' edge'}${(n === 0 && m.mode.kind === 'inspect') || m.alert === p.alarm.key || on === `alert:${p.alarm.key}` ? ' says' : ''}${m.alert === p.alarm.key ? ' chosen' : ''}${n === 0 ? ' first' : ''}` },
      { id: `alert:${p.alarm.key}`, x: 10 + n * 5, y: 50, hint: p.alarm.words, confirm: (mm) => openAlarm(mm, p.alarm) }, on,
      h('i.mark', null, sign(alarmSign(p.alarm))), h('span.what', null, p.alarm.words, p.alarm.under ? h('small', null, p.alarm.under) : null), p.alarm.where ? h('span.where', null, p.alarm.where) : null)),
    name ? h('p.sign', { 'data-sign': 'true' }, name) : null, ghostCard(env, m), attention(env, m, on, (t) => targetName(env, m, t)), todo(env, m, on),
    h('i.cursor', null));
}
function targetName(env: Game, m: Model, t: Target): string {
  const w = { ...env, state: planned(env, m) };
  switch (t.kind) {
    case 'site': return siteName(env, t.site);
    case 'region': return regionName(env, t.region);
    case 'path': return pathName(env, t.path);
    case 'service': return serviceName(env, t.service);
    case 'group': return groupName(env, t.group);
    case 'order': return orderTitle(env, t.order);
    case 'plot': return plotName(env, t.plot);
    case 'building': return standingName(env, t.building);
    case 'project': return cap(projectName(w, t.project));
    case 'stretch': return stretchName(env, t.stretch);
    case 'track': return 'Siding';
    case 'wagon': return 'A wagon load';
    case 'kit': return 'A machine kit';
    case 'band': return env.state.bands.find((b) => b.id === t.band)?.name ?? '';
    case 'column': return 'A column';
  }
}

function sheet(env: Env, m: Model, on: string | null): VNode {
  if (m.screen === 'title') return titleScreen(env, m, on);
  if (m.screen === 'new') return newScreen(env, m, on);
  if (m.screen === 'scenarios') return scenariosScreen(env, m, on);
  if (m.screen === 'solo') return soloScreen(env, m, on);
  if (m.screen === 'lobby') return lobbyScreen(env, m, on);
  if (m.screen === 'saves') return savesScreen(env, m, on);
  if (m.screen === 'settings') return settingsScreen(env, m, on);
  if (!inGame(env)) return h('section.sheet.page', { key: 'wait' }, h('p.plain', null, 'Loading the game.'));
  switch (m.screen) {
    case 'map': return onMap(env, m, on);
    case 'plan': return planSheet(env, m, on);
    case 'timetable': return timetableSheet(env, m, on);
    case 'weeks': return weeksSheet(env, m, on);
    case 'kits': return kitsSheet(env, m, on);
    case 'congress': return congressSheet(env, m, on);
    case 'minutes': return minutesSheet(env, on);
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
  if (p.kind === 'key') return keyPanel(m, p, on);
  if (p.kind === 'sure') return surePanel(env, m, p, on);
  // The details of the setup screens lie in the place of the screen itself.
  if (p.kind === 'record' && (m.screen === 'solo' || m.screen === 'lobby')) return null;
  if (!inGame(env)) return null;
  switch (p.kind) {
    case 'shortage': return shortagePanel(env, m, p.index, on, p.of);
    case 'thing': return thingPanel(env, m, on);
    case 'build': return buildPanel(env, m, p, on);
    case 'place': return placePanel(env, m, p, on);
    case 'loading': return loadingPanel(env, m, p.ground, on);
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
    case 'forecast': return forecastPanel(env, m, p, on);
    case 'desk': return deskPanel(env, m, on);
    case 'record': return recordPanel(env, on);
  }
}

function radial(env: Env, m: Model): VNode | null {
  if (!m.radial) return null;
  const items = radialItems(env, m);
  const build = inGame(env) && m.screen === 'map' && env.scenario.map && env.state.works;
  const about = m.radial.menu ? MENU_NAMES[m.radial.menu] : build ? 'Build' : 'Full tables';
  const where = build && m.radial.plot != null ? plotName(env, m.radial.plot) : build ? 'on open ground' : '';
  return h('div.radial', null, h('div.middle', null, h('b', null, about), where ? h('small', null, where) : null), h('ol', null, ...items.map((it, n) => {
    const a = (n / items.length) * 2 * Math.PI;
    return h('li', { class: `${m.radial?.aim === n ? 'on' : ''} ${it.none ? 'none' : ''}`, style: `left:${(50 + Math.sin(a) * 37).toFixed(2)}%;top:${(50 - Math.cos(a) * 44).toFixed(2)}%;transform:translateY(${(Math.cos(a) * 50 - 50).toFixed(1)}%)` }, h('small.key', null, String(n + 1)), it.word, it.note ? h('small', null, it.note) : null);
  })), m.radial.aim === null ? null : h('i.hand', { style: `transform:rotate(${(m.radial.aim / items.length) * 360}deg)` }));
}

/** First where a sheet is most often worked, so that a controller starts on the matter and not on a tab. */
function opening(all: readonly Focus[], underStrip: boolean): string | null {
  const foci = all.some((f) => !f.later && f.y >= 100 && f.y < 900) ? all.filter((f) => !f.later) : all;
  return (foci.find((f) => f.y >= 100 && f.y < 900) ?? foci.find((f) => f.id !== 'close' && f.y >= 0 && f.y < 900 && !(underStrip && f.y === 0)) ?? foci.find((f) => f.id !== 'close') ?? foci[0])?.id ?? null;
}

/** Hangs the pointer of "Show me how" on one cell, wherever on the page it is. */
function mark(n: VNode, id: string): boolean {
  if (n.focus?.id === id) { n.attrs['class'] = `${n.attrs['class'] ?? ''} shown-how`; n.kids.push(h('i.hand-mark', { 'aria-hidden': 'true' })); return true; }
  return n.kids.some((k) => typeof k !== 'string' && mark(k, id));
}

export function buildPage(env: Env, m: Model): Page {
  const place = placeOf(m);
  const wanted = m.focus[place] ?? null;
  const map = m.screen === 'map' && inGame(env);
  const make = (on: string | null): { root: VNode; foci: Focus[]; all: Focus[] } => {
    const top = paper(env, m, on);
    const under = top ? null : on;
    const main = sheet(env, m, under);
    const framed = inGame(env) && (isSheet(m.screen) || m.screen === 'map');
    const parts = (focus: Focus | null): VNode[] => (framed ? [strip(env as Game, m, under), tabs(env as Game, m, under), main, bar(env as Game, m, under, focus)] : [main]);
    const first = parts(null);
    // Last on the page, so that its coming and going leaves the paper beside it alone.
    const note = framed ? slip(env as Game, m, top ? wanted : under) : null;
    const below = [...first, ...note ? [note] : []].flatMap((p) => fociOf(p)).sort((a, b) => a.y - b.y || a.x - b.x);
    const foci = top ? fociOf(top) : below;
    const focus = foci.find((f) => f.id === on) ?? null;
    const say = framed ? null : m.notice ?? env.problem ?? focus?.hint ?? null;
    const list = m.panels[m.panels.length - 1]?.kind === 'build';
    const root = h('div.ui', { style: `--size:${m.settings.size}`, class: `${m.settings.size > 1 ? 'large' : ''} ${m.settings.stillness ? 'still' : ''} ${m.held ? 'carrying' : ''} ${framed ? 'framed' : ''} ${map || m.shown ? 'over' : ''} ${framed && m.screen !== 'map' && (BESIDE as readonly string[]).includes(m.screen) ? 'beside' : ''} ${m.shown ? 'peek' : ''}` },
      ...(framed ? parts(focus) : first), top ? h(list ? 'div.leaf.low' : 'div.leaf', null, top) : null, say ? h('p.word', { role: 'status' }, say) : null, radial(env, m), note);
    const at = map ? marked(env as Game, m) : null;
    if (at !== null) mark(root, at);
    return { root, foci, all: top && map ? [...foci, ...below.filter((f) => !foci.some((x) => x.id === f.id))] : top && note ? [...foci, ...fociOf(note)] : foci };
  };
  let made = make(wanted);
  let on = made.foci.find((f) => f.id === wanted) ?? null;
  // The open map has its own cursor. No cell is lit there until a pointer is on one.
  if (!on && !(map && m.panels.length === 0)) {
    const id = opening(made.foci, m.panels.length === 0 && isSheet(m.screen));
    if (id !== null) { made = make(id); on = made.foci.find((f) => f.id === id) ?? null; }
  }
  const card = secretary(env, m, true);
  return { ...made, ...(card ? { all: [...made.all, ...card.foci] } : {}), place, on };
}
