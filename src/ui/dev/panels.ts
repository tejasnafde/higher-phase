// Every side panel and every full table, each on a state of a real game. The
// address names one: dev/panels.html?p=order. Page Down goes to the next. The
// mouse points and presses; nothing is sent anywhere.
import { firstAmendment, firstDraft, firstThesis } from '../views/congress';
import type { SeatId } from '../../shared/ids';
import { patch } from '../dom';
import { openingModel, type Game, type Model, type Panel, type Screen } from '../model';
import { buildPage } from '../page';
import { outlooks } from '../outlook';
import { moveFocus, type VNode } from '../vnode';
import type { Target } from '../../shared/view';
import { offer } from '../views/panels';
import { CONGRESS, PLANNER, type Condition } from './conditions';
import { fakeSim } from './fake';
import { GROUNDS } from './grounds';
import { simApi } from './world';
import '../ui.css';

interface Case { key: string; world: string; seat: number; set(m: Model, env: Game): Partial<Model> }
const over = (...panels: Panel[]): Partial<Model> => ({ screen: 'map', panels });
const thing = (selection: Target, details = false): Partial<Model> => ({ screen: 'map', selection, panels: details ? [{ kind: 'thing' }, { kind: 'thing' }] : [{ kind: 'thing' }] });
const site = (env: Game, key: string): number => env.scenario.sites.find((s) => s.key === key)?.id ?? 0;
const plot = (env: Game, seat: number): number => env.scenario.map!.plots.find((p) => env.state.regions[env.scenario.map!.grounds[p.ground]!.region]!.seat === seat)!.id;
const sheet = (key: Screen, world = 'opening', seat = 0): Case => ({ key, world, seat, set: () => ({ screen: key }) });
const t = (x: unknown): Target => x as Target;

export const CASES: Case[] = [
  { key: 'shortage', world: 'opening', seat: 0, set: () => over({ kind: 'shortage', index: 0 }) },
  { key: 'stall', world: 'stalled', seat: 0, set: (_, env) => over({ kind: 'shortage', index: env.state.works!.projects.find((p) => p.stalled)?.id ?? 0, of: 'stalls' }) },
  { key: 'order', world: 'opening', seat: 0, set: () => over({ kind: 'order', order: 0 as never }) },
  { key: 'kitorder', world: 'opening', seat: 2, set: (_, env) => over({ kind: 'order', order: env.state.orders.find((o) => o.terms.kind === 'kit')!.id }) },
  { key: 'offer', world: 'opening', seat: 0, set: (m, env) => ({ screen: 'map', panels: offer(m, env).model.panels }) },
  { key: 'receipt', world: 'p:waiting', seat: 1, set: (_, env) => ({ screen: 'plan', panels: [{ kind: 'receipt', receipt: env.state.receipts.find((r) => r.sent > r.received + r.receivedLate && !r.finding)?.id ?? env.state.receipts[0]!.id, group: 0 }] }) },
  { key: 'power', world: 'opening', seat: 0, set: (_, env) => over({ kind: 'power', power: 0 as never, mandate: { region: 0 as never, size: 1000 as never, endRound: env.state.clock.round, successor: 0 as never, functions: [] } }) },
  { key: 'plot', world: 'opening', seat: 0, set: (_, env) => thing(t({ kind: 'plot', plot: plot(env, 0) })) },
  { key: 'plot-details', world: 'opening', seat: 0, set: (_, env) => thing(t({ kind: 'plot', plot: plot(env, 0) }), true) },
  { key: 'mandi', world: 'opening', seat: 0, set: (_, env) => thing(t({ kind: 'site', site: site(env, 'mandi') })) },
  { key: 'fields', world: 'opening', seat: 0, set: (_, env) => thing(t({ kind: 'site', site: env.scenario.sites.find((s) => s.kind === 'farm')!.id })) },
  { key: 'building', world: 'secondYear', seat: 0, set: (_, env) => thing(t({ kind: 'building', building: env.state.works!.buildings[env.state.works!.buildings.length - 1]!.id })) },
  { key: 'building-details', world: 'secondYear', seat: 0, set: (_, env) => thing(t({ kind: 'building', building: env.state.works!.buildings[env.state.works!.buildings.length - 1]!.id }), true) },
  { key: 'track', world: 'siding', seat: 0, set: (_, env) => thing(t({ kind: 'track', track: env.state.works!.tracks[0]!.id })) },
  { key: 'project', world: 'stalled', seat: 0, set: (_, env) => thing(t({ kind: 'project', project: env.state.works!.projects.find((p) => p.stalled)?.id ?? env.state.works!.projects[0]!.id })) },
  { key: 'train', world: 'opening', seat: 0, set: (_, env) => thing(t({ kind: 'service', service: env.scenario.services.find((s) => s.freightSlots > 0)!.id })) },
  { key: 'train-asked', world: 'asked', seat: 3, set: (_, env) => thing(t({ kind: 'service', service: env.state.services.findIndex((s) => (s.asks ?? []).length > 0) })) },
  { key: 'stretch', world: 'washout', seat: 3, set: (_, env) => thing(t({ kind: 'stretch', stretch: Math.max(0, env.state.works!.stretches.findIndex((s) => (s.damage ?? 0) > 0)) })) },
  { key: 'loading', world: 'opening', seat: 0, set: () => over({ kind: 'loading', ground: 0 as never }) },
  { key: 'rota', world: 'opening', seat: 0, set: (_, env) => over({ kind: 'rota', group: env.scenario.groups.find((g) => g.crews.women > 0 && g.crews.men > 0)!.id }) },
  { key: 'technique', world: 'opening', seat: 2, set: (_, env) => { const s = env.scenario.sites.find((x) => x.kitSlots > 0 && x.techniques.some((k) => env.scenario.techniques[k]!.kits.count > 0))!; return over({ kind: 'technique', order: env.state.orders.find((o) => o.terms.kind === 'kit')!.id, site: s.id, technique: s.techniques.find((k) => env.scenario.techniques[k]!.kits.count > 0)! }); } },
  { key: 'forecast', world: 'opening', seat: 0, set: (_, env) => { const o = outlooks(env)[0]!; return over({ kind: 'forecast', condition: o.now.condition, round: o.now.round }); } },
  { key: 'desk', world: 'opening', seat: 0, set: (m) => ({ ...over({ kind: 'desk' }), desks: [{ ...m.desks[0], commands: [{ type: 'signOrder', order: 0, seat: 0, round: 0 } as never, { type: 'setSpare', to: 'cities', amount: 1000, seat: 0, round: 0 } as never] }, m.desks[1]] }) },
  { key: 'record', world: 'secondYear', seat: 0, set: () => over({ kind: 'record' }) },
  { key: 'place', world: 'siding', seat: 0, set: () => over({ kind: 'place', what: { kind: 'building', building: 0 as never, spot: { ground: 0 as never, x: 12, y: 11, turn: 0 } }, start: true, crews: [] }) },
  { key: 'region', world: 'opening', seat: 0, set: () => thing(t({ kind: 'region', region: 1 })) },
  { key: 'path', world: 'opening', seat: 0, set: () => thing(t({ kind: 'path', path: 0 })) },
  sheet('plan'), sheet('timetable'), sheet('weeks'), sheet('kits', 'opening', 2), sheet('congress', 'c:compared', 0),
  ...CONGRESS.filter((c) => c.key !== 'won' && c.key !== 'lost').map((c): Case => ({ key: `c-${c.key}`, world: `c:${c.key}`, seat: 0, set: () => ({ screen: 'congress' }) })),
  { key: 'draft', world: 'c:drafts', seat: 2, set: (_, env) => ({ screen: 'congress', panels: [{ kind: 'draft', role: 'repair', terms: firstDraft(env, env.state.congress!) }] }) },
  { key: 'amend', world: 'c:amendments', seat: 1, set: (_, env) => { const d = env.state.congress!.drafts[0]!; return { screen: 'congress', panels: [{ kind: 'amend', draft: d.id, version: d.version, terms: firstAmendment(env, d) }] }; } },
  { key: 'yourline', world: 'c:dispute', seat: 1, set: (_, env) => ({ screen: 'congress', panels: [{ kind: 'line', line: env.state.seats[1]!.line }] }) },
  { key: 'thesis', world: 'c:after', seat: 1, set: (_, env) => { const o = env.state.orders.find((x) => x.basis === 'adopted')!; return { screen: 'congress', panels: [{ kind: 'thesis', order: o.id, terms: firstThesis(env, o) }] }; } }, sheet('minutes', 'secondYear'),
];

const host = document.createElement('div');
host.className = 'ui-host';
host.dataset['device'] = 'mouse';
document.querySelector('#ui')!.append(host);

const wanted = new URLSearchParams(location.search).get('p');
let at = Math.max(0, CASES.findIndex((c) => c.key === wanted));
let env: Game;
let model: Model;
let shown: VNode | null = null;

function load(): void {
  const c = CASES[at]!;
  const all: readonly Condition[] = c.world.startsWith('p:') ? PLANNER : c.world.startsWith('c:') ? CONGRESS : GROUNDS;
  const { scenario, state, sim } = all.find((x) => x.key === c.world.replace(/^[pc]:/, ''))!.make(c.seat as SeatId);
  env = {
    scenario, state, seat: c.seat as SeatId, epoch: c.key, calm: true, sim: sim ? simApi : fakeSim, label: () => '', scenarioKeys: [], findScenario: () => scenario, lobby: null, saves: [], problem: null, waitingFor: [],
    hit: () => null, pick: (p) => ({ target: null, snap: p }), pickToward: (p) => ({ target: null, snap: p }), project: () => null, projectCell: () => null, bearing: () => null, ground: 0 as never,
    clear: { left: 0, top: 50, right: 1280, bottom: 726 }, cursor: { x: 640, y: 388 },
  };
  const m: Model = { ...openingModel(c.seat as SeatId), screen: 'map', settings: { ...openingModel().settings, adviser: { done: true, heard: [] } } };
  model = { ...m, ...c.set(m, env) };
  document.title = `${c.key} (${at + 1} of ${CASES.length})`;
  draw();
}
function draw(): void { const next = buildPage(env, model).root; patch(host, 0, shown, next); shown = next; }
const cellAt = (e: Event): string | null => (e.target as Element).closest('[data-f]')?.getAttribute('data-f') ?? null;
const point = (id: string | null): void => { const p = buildPage(env, model); if (id !== null && p.on?.id !== id && p.all.some((f) => f.id === id)) { model = { ...model, focus: { ...model.focus, [p.place]: id } }; draw(); } };
host.addEventListener('pointermove', (e) => point(cellAt(e)));
host.addEventListener('click', (e) => {
  const f = buildPage(env, model).all.find((x) => x.id === cellAt(e));
  const step = Number((e.target as Element).closest('[data-step]')?.getAttribute('data-step') ?? 0);
  const r = step !== 0 && f?.adjust ? f.adjust(model, step, false) : f?.confirm?.(model);
  if (r) { model = r.model; draw(); }
});
addEventListener('keydown', (e) => {
  if (e.key === 'PageDown' || e.key === 'PageUp') { at = (at + (e.key === 'PageDown' ? 1 : CASES.length - 1)) % CASES.length; history.replaceState(null, '', `?p=${CASES[at]!.key}`); load(); return; }
  const p = buildPage(env, model);
  const way = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.key as 'ArrowUp'];
  if (way) { e.preventDefault(); point(moveFocus(p.foci, p.on?.id ?? null, way)); }
  const r = e.key === 'Enter' ? p.on?.confirm?.(model) : e.key === '-' ? p.on?.adjust?.(model, -1, false) : e.key === '=' ? p.on?.adjust?.(model, 1, false) : undefined;
  if (r) { model = r.model; draw(); }
});
load();
