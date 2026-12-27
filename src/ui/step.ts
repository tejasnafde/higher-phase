// From intents to commands, with no document and no clock: the part of the
// interface that tests can hold.
import type { Command } from '../shared/commands';
import type { UiSound } from '../shared/audio';
import { SPEEDS } from '../shared/constants';
import type { Intent } from '../shared/input';
import type { ScreenPoint, Target } from '../shared/view';
import { command, go, inGame, openPanel, SHEETS, type Effect, type Env, type Game, type Model, type Result } from './model';
import { aimedAt, buildPage, isSheet, radialItems, ready } from './page';
import { moveFocus } from './vnode';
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
  /** Something to pin for the table, or null. */
  pin: Target | null;
}

/** Where a click on the map leads. */
function openTarget(m: Model, env: Game, t: Target): Result {
  const model = { ...m, selection: t };
  switch (t.kind) {
    case 'site': {
      const s = env.scenario.sites[t.site]!;
      if (s.kitSlots > 0) return go(model, { screen: 'kits' }, 'paper');
      return go(model, { screen: 'plan' }, 'paper');
    }
    case 'region': return go(model, { screen: 'plan' }, 'paper');
    case 'path': case 'service': return go(model, { screen: 'timetable' }, 'paper');
    case 'wagon': return openPanel(go(model, { screen: 'timetable' }).model, { kind: 'receipt', receipt: t.receipt, group: 0 });
    case 'order': return openPanel(model, { kind: 'order', order: t.order });
    case 'kit': return go(model, { screen: 'kits' }, 'paper');
    case 'group': return openPanel(go(model, { screen: 'weeks' }).model, { kind: 'rota', group: t.group });
    case 'band': case 'column': return { model };
    // Selected only: their panels are job 4b of docs/BUILD_PLAN.md.
    case 'plot': case 'building': case 'project': case 'track': case 'stretch': return { model };
  }
}

function back(m: Model): Result {
  if (m.held) return go(m, { held: null }, 'back');
  if (m.panels.length > 0) return go(m, { panels: m.panels.slice(0, -1) }, 'back');
  if (isSheet(m.screen)) return go(m, { screen: 'map' }, 'back');
  if (m.screen === 'solo' || m.screen === 'saves' || m.screen === 'settings') return go(m, { screen: 'title' }, 'back');
  if (m.screen === 'map') return go(m, { selection: null }, 'back');
  return { model: m };
}

function one(m: Model, env: Env, i: Intent, out: StepResult): Result {
  const page = buildPage(env, m);
  const focusOn = (id: string | null): Model => (id === null || id === page.on?.id ? m : { ...m, focus: { ...m.focus, [page.place]: id }, notice: null });
  const map = m.screen === 'map' && m.panels.length === 0;
  const reach = (at: ScreenPoint): string | null => { const hit = env.hit(at); return hit && 'cell' in hit && page.foci.some((f) => f.id === hit.cell) ? hit.cell : null; };

  if (m.radial && inGame(env)) {
    const items = radialItems(env, m);
    if (i.type === 'radialAim') {
      const aim = i.reach < REACH ? null : aimedAt(items.length, i.degrees);
      return aim === m.radial.aim ? { model: m } : go(m, { radial: { aim } }, 'move');
    }
    if (i.type === 'radialClose') {
      const chosen = i.choose && m.radial.aim !== null ? items[m.radial.aim] : undefined;
      const shut = { ...m, radial: null };
      return chosen ? chosen.act(shut) : { model: shut, sound: 'back' };
    }
    if (i.type === 'back') return go(m, { radial: null }, 'back');
    return { model: m };
  }

  switch (i.type) {
    case 'navigate': {
      if (m.held && inGame(env)) return carry(m, env, i.direction);
      if (map) return { model: m };
      const id = moveFocus(page.foci, page.on?.id ?? null, i.direction);
      return id === page.on?.id ? { model: m } : { model: focusOn(id), sound: 'move' };
    }
    case 'confirm':
      if (m.held && inGame(env)) return putDown(m, env, m.held);
      if (map && inGame(env)) {
        const t = env.pick(out.cursor).target;
        return t ? openTarget(m, env, t) : go(m, { selection: null }, 'back');
      }
      return page.on?.confirm?.(m) ?? page.on?.inspect?.(m) ?? { model: m };
    case 'back': return back(m);
    case 'inspect': return page.on?.inspect?.(m) ?? page.on?.confirm?.(m) ?? { model: m };
    case 'adjust': return i.steps === 0 ? { model: m } : page.on?.adjust?.(m, i.steps, i.large) ?? { model: m };
    case 'page': {
      if (!inGame(env) || !(map || isSheet(m.screen)) || m.panels.length > 0) return { model: m };
      const all = ['map', ...SHEETS] as const;
      const at = all.indexOf(m.screen as typeof all[number]);
      return go(m, { screen: all[(at + i.by + all.length) % all.length]!, held: null }, 'paper');
    }
    case 'changeScale': out.scale += i.by; return { model: m };
    case 'pan':
      if (map) { out.nudge = { x: i.x, y: i.y, zoom: i.zoom, turn: i.turn }; }
      return { model: m };
    case 'radialOpen': return inGame(env) && m.screen !== 'end' && !m.held && m.panels.every((p) => p.kind !== 'typing') ? go(m, { radial: { aim: null } }, 'paper') : { model: m };
    case 'radialAim': case 'radialClose': return { model: m };
    case 'pointerMove': {
      out.cursor = i.at;
      const id = reach(i.at);
      if (m.held && inGame(env)) {
        const over = id?.startsWith(`load:${m.held.order}:`) ? Number(id.split(':')[2]) : null;
        return over === m.held.over ? { model: m } : go(m, { held: { ...m.held, over } }, 'move');
      }
      return { model: focusOn(id) };
    }
    case 'pointerDown': {
      out.cursor = i.at;
      // A right click opens the radial menu by an intent of its own. It never selects.
      if (i.button === 'secondary') return { model: m };
      if (m.held && inGame(env)) return putDown(m, env, m.held);
      const id = reach(i.at);
      if (id === null) {
        const bare = env.hit(i.at);
        if (m.panels.length > 0) return bare && 'paper' in bare && bare.paper === 'panel' ? { model: m } : back(m);
        if (map && inGame(env) && bare === null) { const t = env.pick(i.at).target; return t ? openTarget(m, env, t) : { model: m }; }
        return { model: m };
      }
      const f = page.foci.find((x) => x.id === id)!;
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
      if (!map) return { model: m };
      const hit = env.pickToward(out.cursor, i.degrees);
      out.cursor = hit.snap;
      return go(m, { selection: hit.target }, 'move');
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
      const t = map ? env.pick(out.cursor).target : page.on?.target ?? null;
      out.pin = t;
      return t ? { model: { ...m, notice: 'Pinned here. The others do not see it yet.' }, sound: 'confirm' } : { model: m };
    }
    case 'menu':
      if (!inGame(env)) return m.screen === 'title' ? { model: m } : go(m, { screen: 'title', panels: [] }, 'back');
      return m.panels.some((p) => p.kind === 'menu') ? go(m, { panels: [] }, 'back') : openPanel({ ...m, panels: [], held: null }, { kind: 'menu' });
  }
}

export function step(model: Model, intents: readonly Intent[], env: Env): StepResult {
  const out: StepResult = { model, commands: [], effects: [], sounds: [], nudge: { x: 0, y: 0, zoom: 0, turn: 0 }, scale: 0, cursor: env.cursor, pin: null };
  for (const i of intents) {
    const r = one(out.model, env, i, out);
    out.model = r.model;
    if (r.commands) out.commands.push(...r.commands);
    if (r.effects) out.effects.push(...r.effects);
    if (r.sound) out.sounds.push(r.sound);
  }
  return out;
}
