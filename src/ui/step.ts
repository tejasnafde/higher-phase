// From intents to commands, with no document and no clock: the part of the
// interface that tests can hold.
import type { Command } from '../shared/commands';
import type { UiSound } from '../shared/audio';
import { SPEEDS } from '../shared/constants';
import type { Intent } from '../shared/input';
import type { CameraScale, ScreenPoint, Target } from '../shared/view';
import type { BuildingSpot } from '../shared/works';
import { plotAt } from '../shared/ground';
import { plotUnder } from './ground';
import { command, go, inGame, looking, openPanel, OVER_GAME, SHEETS, type Effect, type Env, type Game, type Model, type Result } from './model';
import { onMap, openNews, select, showOnMap } from './modes';
import { slipHasKeys, slipOf } from './news';
import { aimedAt, buildPage, isSheet, placeOf, radialItems } from './page';
import { answer, noticed } from './adviser';
import { passes, tipStep } from './tips';
import { moveFocus } from './vnode';
import { overlaysOf } from './views/legend';
import { oneStepBack } from './views/menus';
import { turnSettings } from './views/settings';
import { SETTINGS_TABS } from './settings';
import { ready } from './views/strip';
import { BESIDE, turnTo } from './views/tabs';
import { carry, putDown } from './views/timetable';

/** Less reach than this points at nothing. The input branch names it RADIAL_REACH in src/shared/input.ts. */
const REACH = 0.5;

export interface StepResult {
  model: Model;
  commands: Command[];
  effects: Effect[];
  sounds: UiSound[];
  /** Camera movement asked for in these intents. */
  nudge: { x: number; y: number; zoom: number; turn: number };
  /** Steps of scale asked for: in is 1, out is -1. */
  scale: number;
  cursor: ScreenPoint;
  /** Where the camera should go, or null when it stays. */
  look: { target: Target; scale: CameraScale } | null;
  /** Something to pin for the table, or null. */
  pin: Target | null;
}

/** A full table takes the whole window; the paper on it, and then the table, are put away one by one. */
function back(m: Model, env: Env): Result {
  if (m.held) return go(m, { held: null }, 'back');
  if (m.panels.length > 0) return go(m, { panels: m.panels.slice(0, -1) }, 'back');
  if (isSheet(m.screen)) return go(m, { screen: env.state?.end ? 'end' : 'map' }, 'back');
  return oneStepBack(env, m);
}

/** Papers that belong to what lies on the map: a click elsewhere on it goes on to the next thing. */
const ofTheMap = (m: Model): boolean => m.panels.every((p) => ['thing', 'shortage', 'loading', 'build', 'order', 'receipt', 'rota', 'technique', 'forecast'].includes(p.kind));

const plotTarget = (env: Game, s: BuildingSpot): Target | null => { const p = plotAt(env.scenario, s.ground, s.x, s.y); return p ? { kind: 'plot', plot: p.id } : null; };

function one(m: Model, env: Env, i: Intent, out: StepResult): Result {
  const page = buildPage(env, m);
  const focusOn = (id: string | null): Model => (id === null || id === page.on?.id ? m : { ...m, focus: { ...m.focus, [page.place]: id }, notice: null });
  const map = m.screen === 'map' && m.panels.length === 0;
  const reach = (at: ScreenPoint): string | null => { const hit = env.hit(at); return hit && 'cell' in hit && page.all.some((f) => f.id === hit.cell) ? hit.cell : null; };

  const asked = m.radial ? null : answer(env, m, i) ?? tipStep(env, m, i, page);
  if (asked) return asked;
  // Whatever else is pressed puts the tooltips away first, and then does what it does.
  if (m.tips.length > 0 && !passes(i)) m = { ...m, tips: [] };

  // The hall is put aside to look at a place. Looking around keeps it aside; any press brings it back.
  if (m.shown) {
    if (['pan', 'changeScale', 'pointerMove', 'pointerUp', 'adjust'].includes(i.type)) {
      if (i.type === 'pan') out.nudge = { x: i.x, y: i.y, zoom: i.zoom, turn: i.turn };
      if (i.type === 'changeScale') out.scale += i.by;
      if (i.type === 'pointerMove') out.cursor = i.at;
      return { model: m };
    }
    return go(m, { shown: null, notice: null }, 'back');
  }

  if (m.radial && inGame(env)) {
    const items = radialItems(env, m);
    if (i.type === 'radialAim') {
      const aim = i.reach < REACH ? null : aimedAt(items.length, i.degrees);
      return aim === m.radial.aim ? { model: m } : go(m, { radial: { ...m.radial, aim } }, 'move');
    }
    if (i.type === 'radialClose') {
      const chosen = i.choose && m.radial.aim !== null ? items[m.radial.aim] : undefined;
      const shut = { ...m, radial: null };
      return chosen ? chosen.act(shut) : { model: shut, sound: 'back' };
    }
    if (i.type === 'back') return go(m, { radial: null }, 'back');
    return { model: m };
  }

  if (map && inGame(env)) {
    const slip = i.type === 'confirm' && slipHasKeys(m) ? slipOf(env, m) : undefined;
    if (slip) return openNews(m, slip);
    // A cell of the strip or a pin wins over the ground under it; everything else is the map's.
    const overCell = (i.type === 'pointerMove' || i.type === 'pointerDown') && (env.hit(i.at) !== null || (i.type === 'pointerDown' && i.button === 'secondary'));
    if (!overCell) {
      if (i.type === 'pointerMove' || i.type === 'pointerDown' || i.type === 'pointerUp') out.cursor = i.at;
      const clear = i.type === 'pointerMove' && page.on ? { ...m, focus: { ...m.focus, [page.place]: '' } } : m;
      const r = onMap(clear, env, i, out.cursor);
      if (r) return r;
      if (i.type === 'pointerMove') return { model: clear };
    }
  }

  switch (i.type) {
    case 'navigate': {
      if (m.held && inGame(env)) return carry(m, env, i.direction);
      if (map) return { model: m };
      // The bar can hide draft buttons and wrap forecasts out of sight.
      const visible = page.foci.filter((f) => f.y !== 900 || (env.seen?.(`f:${f.id}`) ?? true));
      const id = moveFocus(visible, page.on?.id ?? null, i.direction);
      return id === page.on?.id ? { model: m } : { model: focusOn(id), sound: 'move' };
    }
    case 'confirm':
      if (m.held && inGame(env)) return putDown(m, env, m.held);
      return page.on?.confirm?.(m) ?? page.on?.inspect?.(m) ?? { model: m };
    case 'back': return back(m, env);
    case 'inspect':
      if (m.screen === 'congress' && m.panels.length === 0 && page.on?.target && inGame(env)) {
        return showOnMap(m, env, page.on.target);
      }
      return page.on?.inspect?.(m) ?? page.on?.confirm?.(m) ?? { model: m };
    case 'adjust': return i.steps === 0 ? { model: m } : page.on?.adjust?.(m, i.steps, i.large) ?? { model: m };
    case 'page': {
      if (m.screen === 'settings') return m.panels.length > 0 ? { model: m } : turnSettings(m, SETTINGS_TABS[(SETTINGS_TABS.indexOf(m.tab) + i.by + SETTINGS_TABS.length) % SETTINGS_TABS.length]!);
      if (!inGame(env) || m.held) return { model: m };
      // On the map the overlays turn, on a full table the tables do.
      if (m.screen === 'map') {
        const all = overlaysOf(env);
        const overlay = all[(all.indexOf(m.overlay) + i.by + all.length) % all.length]!;
        return go(m, { overlay }, 'paper');
      }
      if (!isSheet(m.screen) || m.panels.length > 0) return { model: m };
      return go(m, { screen: SHEETS[(SHEETS.indexOf(m.screen) + i.by + SHEETS.length) % SHEETS.length]! }, 'paper');
    }
    case 'sheet': {
      if (m.screen === 'settings') { const t = SETTINGS_TABS[i.number - 1]; return t && m.panels.length === 0 ? turnSettings(m, t) : { model: m }; }
      const tab = SHEETS[i.number - 1];
      return !inGame(env) || OVER_GAME.includes(m.screen) || m.held || !tab ? { model: m } : turnTo(env, m, tab);
    }
    case 'changeScale': out.scale += i.by; return { model: m };
    case 'pan':
      if (m.screen === 'map') { out.nudge = { x: i.x, y: i.y, zoom: i.zoom, turn: i.turn }; }
      return { model: m };
    case 'radialOpen': return inGame(env) && m.screen !== 'end' && !OVER_GAME.includes(m.screen) && !m.held && m.panels.every((p) => p.kind !== 'typing') ? go(m, { radial: { aim: null, ...(m.screen === 'map' && env.scenario.map ? { plot: m.selection?.kind === 'plot' ? m.selection.plot : plotUnder(env, out.cursor) } : {}) } }, 'paper') : { model: m };
    case 'radialAim': case 'radialClose': return { model: m };
    case 'pointerMove': {
      out.cursor = i.at;
      const id = reach(i.at);
      if (m.held && inGame(env)) {
        // Over anything but a round of its own order it goes back to where it came from. Only the cell for it leaves it off.
        const to = id?.startsWith(`load:${m.held.order}:`) ? id.split(':')[2] : undefined;
        const over = to === 'off' ? null : to === undefined ? m.held.from : Number(to);
        return over === m.held.over ? { model: m } : go(m, { held: { ...m.held, over } }, 'move');
      }
      return id !== null && !page.foci.some((f) => f.id === id) ? { model: m } : { model: focusOn(id) };
    }
    case 'pointerDown': {
      out.cursor = i.at;
      // A right click opens the radial menu by an intent of its own. It never selects.
      if (i.button === 'secondary') return { model: m };
      if (m.held && inGame(env)) return putDown(m, env, m.held);
      const id = reach(i.at);
      if (id === null) {
        const bare = env.hit(i.at);
        if (bare && 'paper' in bare && bare.paper === 'panel') return { model: m };
        if (m.panels.length > 0 && m.screen === 'map' && inGame(env) && bare === null && ofTheMap(m) && m.mode.kind === 'inspect') {
          const t = env.pick(i.at).target;
          return t ? select(m, t) : go(m, { panels: [], selection: null, alert: null }, 'back');
        }
        // The map that shows beside a table: a click goes to what lies there.
        if (m.panels.length === 0 && bare === null && isSheet(m.screen) && BESIDE.includes(m.screen) && inGame(env)) {
          const t = env.pick(i.at).target;
          return t ? select(m, t) : back(m, env);
        }
        return m.panels.length > 0 ? back(m, env) : { model: m };
      }
      const f = page.all.find((x) => x.id === id)!;
      const at = focusOn(id);
      const hit = env.hit(i.at);
      if (hit && 'cell' in hit && hit.step !== 0 && f.adjust) return f.adjust(at, hit.step, false);
      if (f.confirm) return f.confirm(at);
      return f.adjust ? { model: at, sound: 'move' } : f.inspect?.(at) ?? { model: at };
    }
    case 'pointerUp': {
      out.cursor = i.at;
      if (i.button !== 'primary' || !m.held || !inGame(env)) return { model: m };
      // Let go where it was picked up: a click, and the wagon stays in the hand.
      return m.held.over === m.held.from ? { model: m } : putDown(m, env, m.held);
    }
    case 'snapCursor': {
      // With a paper open the stick walks its cells.
      if (m.panels.length === 0) return { model: m };
      const id = moveFocus(page.foci, page.on?.id ?? null, (['up', 'right', 'down', 'left'] as const)[Math.round((((i.degrees % 360) + 360) % 360) / 90) % 4]!);
      return id === page.on?.id ? { model: m } : { model: focusOn(id), sound: 'move' };
    }
    case 'speed': {
      if (!inGame(env) || env.seat === null) return { model: m };
      const now = env.state.clock.speed;
      const speed = Math.max(0, Math.min(SPEEDS.length - 1, now + i.by));
      return speed === now ? { model: m } : { model: m, commands: [command(env, { type: 'setSpeed', speed })], sound: 'confirm' };
    }
    case 'pause':
      if (!inGame(env) || env.seat === null) return { model: m };
      return { model: m, commands: [command(env, { type: 'setSpeed', speed: env.state.clock.speed === 0 ? 1 : 0 })], sound: 'confirm' };
    case 'ready': return inGame(env) ? ready(m, env) : { model: m };
    case 'pin': {
      const { mode } = m;
      const t = !map ? page.on?.target ?? null : mode.kind === 'build' && mode.spot && inGame(env) ? plotTarget(env, mode.spot) : m.selection ?? env.pick(out.cursor).target;
      out.pin = t;
      return t ? { model: { ...m, notice: 'Pinned here. Only you can see the pin so far.' }, sound: 'confirm' } : { model: m };
    }
    case 'explain': case 'advise': return { model: m };
    case 'menu':
      // A room is left properly, and not with its door open behind the title.
      if (m.screen === 'lobby' || (m.screen === 'scenarios' && env.lobby)) return back(m, env);
      if (inGame(env) && OVER_GAME.includes(m.screen)) return back(m, env);
      if (!inGame(env)) return m.screen === 'title' ? { model: m } : go(m, { screen: 'title', panels: [] }, 'back');
      return m.panels.some((p) => p.kind === 'menu') ? go(m, { panels: [] }, 'back') : openPanel({ ...m, panels: [], held: null }, { kind: 'menu' });
  }
}

/** A paper that is laid down starts at its first cell, and not where the last one of its sort was left. */
function afresh(before: Model, after: Model): Model {
  const depth = after.panels.length;
  if (depth === 0 || (depth <= before.panels.length && after.selection === before.selection)) return after;
  return { ...after, focus: Object.fromEntries(Object.entries(after.focus).filter(([place]) => !place.startsWith(`${after.screen}/${depth}:`))) };
}

export function step(model: Model, intents: readonly Intent[], env: Env): StepResult {
  const out: StepResult = { model, commands: [], effects: [], sounds: [], nudge: { x: 0, y: 0, zoom: 0, turn: 0 }, scale: 0, cursor: env.cursor, pin: null, look: null };
  for (const i of intents) {
    const r = one(out.model, { ...env, cursor: out.cursor }, i, out);
    const before = out.model.news;
    const quiet = out.model.panels.length === 0 && out.model.mode.kind === 'inspect' && !out.model.held && !out.model.radial;
    const last = out.model;
    out.model = noticed(env, last, afresh(last, r.model), r.commands ?? []);
    // What they hung on is gone with its page.
    if (out.model.tips.length > 0 && (placeOf(last) !== placeOf(out.model) || out.model.radial)) out.model = { ...out.model, tips: [] };
    // A piece of news stands until it is opened, put away with back, or its round is over.
    if (i.type === 'back' && before.length > 0 && quiet && out.model.news === before) {
      const first = (inGame(env) ? slipOf(env, out.model) : undefined) ?? before.find((n) => !n.slip);
      out.model = { ...out.model, news: before.filter((n) => n !== first) };
    }
    if (r.commands) out.commands.push(...r.commands);
    if (r.effects) out.effects.push(...r.effects);
    if (r.sound) out.sounds.push(r.sound);
    if (r.look) out.look = r.look;
    if (r.cursor) out.cursor = r.cursor;
    // Whatever led away from the map, nothing stays in the hand.
    if (out.model.screen !== 'map' && out.model.mode.kind !== 'inspect') out.model = looking(out.model);
  }
  return out;
}
