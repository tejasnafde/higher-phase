// dev/build.html: the grain line in text. Place something, see on the desk when it will be ready, staff it, work the
// rounds, watch it stall and finish; or let four bots build.
import type { Act, BuildAct, Command, ProjectCrew } from '../../shared/commands';
import { fx } from '../../shared/fixed';
import { checkLineWork, loadingOf, plotAt, tightestStretch, validSpots } from '../../shared/ground';
import type { SeatId, StretchId } from '../../shared/ids';
import { grainLine as scenario } from '../../shared/scenarios/grain-line';
import type { Comparison, ShortageCard } from '../../shared/state';
import type { LinePlace, ProjectState } from '../../shared/works';
import { at, indexOf } from '../base';
import { stagesOf } from '../buildings';
import { createSim } from '../clock';
import { trainFor } from '../desk';
import { compareDraft, openings, previewWorks } from '../planner';
import { h, num, PHASE, table, words } from './words';

const say = words(scenario);
const map = scenario.map!;
const page = document.getElementById('page') as HTMLElement;
let sim = createSim(scenario, 1);
let bots = false;
let log: { head: string; lines: string[] }[] = [];
/** What is being chosen, before it is marked out. */
let pick = { seat: 1 as SeatId, what: 'b4', spot: 0, group: 3, sex: 'men' as 'women' | 'men', shifts: 5 };

const context = () => ({ s: scenario, ix: indexOf(scenario), w: sim.state, ev: [], trace: null, bump: null });
const leader = (p: ProjectState): SeatId => at(sim.state.regions, at(scenario.sites, p.site).region).seat;

function run(commands: Command[], head: string): void {
  const events = sim.step(commands);
  // A ledger line for every process would hide the building. dev/sim.html shows them.
  const lines = events.map((e) => (e.type === 'worked' ? null : say.event(e, sim.state))).filter((x) => x !== null);
  if (lines.length > 0 || !bots) log.unshift({ head, lines: lines.length > 0 ? lines : ['Nothing to report.'] });
}
const send = (seat: SeatId, ...acts: Act[]) => { run(acts.map((a) => ({ seat, round: sim.state.clock.round, ...a })), say.seat(seat)); draw(); };
function workRound(): void {
  const { round, phase } = sim.state.clock;
  const head = phase === 'congress' ? 'The Congress' : `Worked: ${say.when(round)}`;
  for (let i = 0; i < 60 && sim.state.clock.phase !== 'ended' && sim.state.clock.round === round; i += 1) {
    const { stage } = sim.state.clock;
    run(bots ? [] : scenario.seats.map((x) => ({ seat: x.id, round, type: 'ready' as const, stage })), head);
    if (sim.state.clock.phase === 'congress' && phase !== 'congress' && !bots) break;
  }
}
function restart(withBots: boolean): void {
  sim = createSim(scenario, 1);
  bots = withBots;
  log = [];
  if (bots) sim.step(scenario.seats.map((x) => ({ seat: scenario.seats[0]!.id, round: 0, type: 'setControl' as const, target: x.id, control: 'bot' as const })));
  draw();
}

/** Places the thing chosen may go, in the words of the map. */
function places(): { name: string; act: BuildAct }[] {
  const { state } = sim;
  const { seat } = pick;
  const n = Number(pick.what.slice(1));
  const crew = pick.shifts > 0 ? [{ group: pick.group as ProjectCrew['group'], sex: pick.sex, shifts: fx(pick.shifts) }] : [];
  const grounds = map.grounds.filter((g) => at(state.regions, g.region).seat === seat);
  const on = (g: { id: number }, x: number, y: number) => `${plotAt(scenario, g.id as never, x, y)?.name ?? ''}, ${x} across and ${y} down`;
  if (pick.what.startsWith('b')) {
    const type = at(map.buildingTypes, n).id;
    return grounds.flatMap((g) => validSpots(scenario, state, seat, type, g.id).map((spot) => ({ name: `${on(g, spot.x, spot.y)}${spot.turn ? ', turned' : ''}`, act: { type: 'placeBuilding', building: type, spot, start: true, crews: crew } as BuildAct })));
  }
  const def = at(map.lineWorks, n);
  const spots: { name: string; place: LinePlace }[] = def.kind !== 'siding' ? map.stretches.map((x) => ({ name: x.name, place: { kind: 'stretch', stretch: x.id as StretchId } }))
    : grounds.flatMap((g) => g.rows.flatMap((row, y) => [...row].flatMap((_, x) => ([0, 1] as const).map((turn) => ({ name: on(g, x, y), place: { kind: 'ground' as const, spot: { ground: g.id, x, y, turn, length: def.minCells } } })))));
  return spots.filter((x) => checkLineWork(scenario, state, seat, def.id, x.place).length === 0).map((x) => ({ name: x.name, act: { type: 'placeLineWork', work: def.id, place: x.place, start: true, crews: crew } }));
}

const choose = (label: string, options: { value: string; name: string }[], value: string, change: (v: string) => void): HTMLElement => h('p', {}, h('label', {}, `${label} `,
  h('select', { 'aria-label': label, onchange: (e) => { change((e.target as HTMLSelectElement).value); draw(); } }, options.map((x) => h('option', { value: x.value, selected: x.value === value }, x.name)))));

const ROWS: [string, (c: Comparison) => string][] = [
  ['Needs missed', (c) => num(c.needsMissed)], ['Longest week, in shifts', (c) => num(c.longestWeek)], ['Reserves at the end', (c) => say.goods(c.reserves)],
  [scenario.stocks[0]!.name, (c) => num(c.carbon)], ['Whose week grows', (c) => c.losesShift.map((x) => `${say.group(x.group)}, ${x.sex}: ${num(x.shifts)}`).join('; ') || 'nobody'],
];

function deskView(): HTMLElement {
  const { state } = sim;
  const { seat } = pick;
  const region = at(scenario.seats, seat).regions[0]!;
  const groups = scenario.groups.filter((g) => g.region === region);
  if (!groups.some((g) => g.id === pick.group)) pick.group = groups[0]!.id;
  const list = places();
  if (pick.spot >= list.length) pick.spot = 0;
  const chosen = list[pick.spot];
  const seen = chosen ? previewWorks(state, scenario, { seat, name: 'desk', commands: [{ seat, round: state.clock.round, ...chosen.act }] }) : null;
  const mine = seen && seen.projects.length > (state.works?.projects.length ?? 0) ? seen.projects.at(-1) : null;
  const what = [...map.buildingTypes.filter((t) => t.buildable).map((t) => ({ value: `b${t.id}`, name: t.name })), ...map.lineWorks.map((x) => ({ value: `l${x.id}`, name: x.name }))];
  const note = pick.what.startsWith('b') ? at(map.buildingTypes, Number(pick.what.slice(1))).note : at(map.lineWorks, Number(pick.what.slice(1))).note;
  return h('section', { class: 'wide' }, h('h2', {}, 'Mark out something new'),
    choose('Delegation', scenario.seats.map((x) => ({ value: String(x.id), name: x.name })), String(seat), (v) => { pick = { ...pick, seat: Number(v) as SeatId, spot: 0 }; }),
    choose('What', what, pick.what, (v) => { pick = { ...pick, what: v, spot: 0 }; }), h('p', { class: 'quiet' }, note),
    list.length === 0 ? h('p', { class: 'bad' }, 'There is no ground for it here. A railhead needs a siding first; a loop is the Junction\'s to lay.')
      : choose('Where', list.map((x, i) => ({ value: String(i), name: x.name })), String(pick.spot), (v) => { pick = { ...pick, spot: Number(v) }; }),
    choose('Crews from', groups.flatMap((g) => (['women', 'men'] as const).filter((x) => g.crews[x] > 0).map((x) => ({ value: `${g.id}:${x}`, name: `${g.name}, ${x}: ${num(at(state.groups, g.id).weekPerCrew[x])} shifts a week now` }))), `${pick.group}:${pick.sex}`,
      (v) => { const [g, x] = v.split(':'); pick = { ...pick, group: Number(g), sex: x as 'women' | 'men' }; }),
    h('p', {}, h('label', {}, 'Shifts a week ', h('input', { type: 'number', min: 0, max: 40, value: pick.shifts, 'aria-label': 'Shifts a week', onchange: (e) => { pick.shifts = Math.max(0, Number((e.target as HTMLInputElement).value) || 0); draw(); } }))),
    chosen && seen ? h('div', {}, h('h3', {}, 'On the desk'),
      h('p', { class: mine?.readyRound === null ? 'bad' : '' }, !mine ? 'It would be refused as it stands.' : mine.readyRound === null ? 'It would not be ready in the rounds ahead.' : `It would be in use from ${say.when(mine.readyRound)}.`),
      mine?.card ? cardView(mine.card) : null,
      table(['', 'As now', 'With it'], ROWS.map(([name, read]) => [name, read(seen.asNow), read(seen.withDraft)]), true),
      h('p', {}, h('button', { class: 'main', disabled: !mine, onclick: () => send(seat, chosen.act) }, 'Mark it out and begin'))) : null);
}

function cardView(c: ShortageCard): HTMLElement {
  return h('div', { class: 'card' }, h('ol', {}, c.chain.map((l) => h('li', {}, say.link(l)))),
    c.remedies.length === 0 ? null : h('ul', {}, c.remedies.map((r) => h('li', {}, say.remedy(r)))));
}

function projectView(p: ProjectState): HTMLElement {
  const { state } = sim;
  const seat = leader(p);
  const stages = stagesOf(context(), p.what);
  const stage = at(stages, p.stage);
  const lines = state.groups.flatMap((g) => g.week.filter((l) => l.project === p.id).map((l) => `${say.group(g.id)}, ${l.sex}: ${num(l.shifts)}`));
  const need = stage.shifts.reduce((n, x) => n + x.shifts, 0);
  const card = state.works?.stalls.find((x) => x.project === p.id);
  const technique = p.what.kind === 'building' ? at(map.buildingTypes, p.what.type).technique : null;
  const order = technique === null || p.kit !== null ? undefined : state.orders.find((o) => o.terms.kind === 'kit' && o.status === 'unsettled');
  const canFit = openings(state, scenario).find((x) => x.site === p.site && x.technique === technique);
  const crew = (shifts: number) => send(seat, { type: 'assignCrews', project: p.id, group: (scenario.groups.find((g) => g.id === pick.group && g.region === at(scenario.sites, p.site).region) ?? scenario.groups.find((g) => g.region === at(scenario.sites, p.site).region)!).id, sex: pick.sex, shifts: fx(shifts) });
  return h('div', { class: 'card' }, h('h3', {}, `${p.id}. ${say.work(p.what)}, ${say.site(p.site)}`),
    h('p', {}, `Stage ${p.stage + 1} of ${stages.length}, ${stage.name.toLowerCase()}: ${num(p.done)} of ${stage.rounds} rounds done. ${p.status === 'paused' ? 'Paused.' : p.readyRound === null ? 'No date in the rounds ahead.' : `In use from ${say.when(p.readyRound)}.`}`),
    h('p', {}, `Brought here: ${say.goods(p.delivered)}. Built in: ${say.goods(p.used)}. Crews: ${lines.join('; ') || 'nobody'}. This stage takes ${num(need)} shifts.`),
    p.stalled ? h('p', { class: 'bad' }, `It stands still. It waits for ${say.stall(p.stalled)}.`) : null,
    card ? cardView(card) : null,
    bots ? null : h('p', {},
      h('button', { onclick: () => crew(need / 1000) }, 'Staff this stage'), h('button', { onclick: () => crew(0) }, 'Send the crew home'),
      p.status === 'paused' ? h('button', { onclick: () => send(seat, { type: 'startProject', project: p.id }) }, 'Go on') : h('button', { onclick: () => send(seat, { type: 'pauseProject', project: p.id }) }, 'Pause'),
      h('button', { onclick: () => send(seat, { type: 'cancelProject', project: p.id }) }, 'Give it up'),
      order && canFit ? h('button', { onclick: () => send(order.giver, { type: 'setKit', order: order.id, site: p.site, technique: canFit.technique, way: 'fitter', custody: 'commonPlan', service: trainFor(context(), order.giver, p.site, order.firstRound)?.service ?? null }) }, `Send it the kit of ${say.when(order.firstRound)}`) : null));
}

function draw(): void {
  const { state } = sim;
  const { clock } = state;
  const works = state.works!;
  const focus = (document.activeElement as HTMLElement | null)?.getAttribute('aria-label');
  const canPlan = !bots && (clock.phase === 'revision' || clock.phase === 'dispatch');
  const now = compareDraft(state, scenario, null);
  const stored = scenario.goods.filter((g) => g.lasts === 'stored' && g.key !== 'crop');
  page.replaceChildren(
    h('header', {}, h('h1', {}, bots ? 'Four bots build the grain line' : 'Building on the grain line'),
      h('div', { class: 'when' }, h('b', {}, PHASE[clock.phase] ?? clock.phase), say.now(clock.round), state.end ? h('div', {}, state.end.outcome === 'won' ? 'The plan is fulfilled' : 'The mandate has failed') : null)),
    h('nav', {},
      h('button', { class: 'main', disabled: state.end !== null, onclick: () => { workRound(); draw(); } }, clock.phase === 'congress' && !bots ? 'Carry on as now' : 'Work this round'),
      h('button', { disabled: state.end !== null, onclick: () => { for (let i = 0; i < 40 && sim.state.clock.phase !== 'ended'; i += 1) workRound(); draw(); } }, 'To the end'),
      h('button', { onclick: () => restart(false) }, 'Start again, by hand'), h('button', { onclick: () => restart(true) }, 'Start again, with four bots'),
      h('p', {}, `turn ${clock.turn}, hash ${sim.hash().toString(16).padStart(8, '0')}`)),
    h('main', {},
      canPlan ? deskView() : h('section', { class: 'wide' }, h('h2', {}, 'The rounds ahead, as things are'), table(['', 'As now'], ROWS.map(([name, read]) => [name, read(now)]), true),
        h('h3', {}, 'What must hold in years 3 and 4'), h('ul', {}, state.verdict.win.map((x, i) => h('li', { class: x.holds ? '' : 'bad' }, `${CONDITION[scenario.win.conditions[i]!.kind] ?? scenario.win.conditions[i]!.kind}: ${x.holds ? 'holds' : 'does not hold'}`)))),
      h('section', { class: 'narrow' }, h('h2', {}, 'At work'), works.projects.length === 0 ? h('p', { class: 'quiet' }, 'Nothing is being built.') : works.projects.map(projectView)),
      h('section', { class: 'half' }, h('h2', {}, 'What stands'),
        table(['Building', 'Site', 'Since', 'State'], works.buildings.map((b) => [at(map.buildingTypes, b.type).name, say.site(b.site), b.builtRound === 0 ? 'the opening' : say.when(b.builtRound), b.idle === null ? 'at work' : IDLE[b.idle] ?? b.idle]), true),
        h('h3', {}, 'What can be moved'),
        table(['Place', 'Loads a round'], [...map.grounds.map((g) => [`Loading, ${say.region(g.region)}`, num(loadingOf(scenario, works, g.id))]),
          ...scenario.paths.map((p) => { const t = tightestStretch(scenario, works.stretches, p.id); return [`${p.name}${t ? `, tightest at ${at(map.stretches, t.stretch).name}` : ''}`, num(t?.slots ?? 0)]; })])),
      h('section', { class: 'half' }, h('h2', {}, 'In store'),
        table(['Region', ...stored.map((g) => g.name)], scenario.regions.map((r) => [r.name, ...stored.map((g) => num(scenario.sites.filter((x) => x.region === r.id).reduce((n, x) => n + (at(state.actual.stock, x.id).find((q) => q.good === g.id)?.amount ?? 0), 0)))])),
        h('p', { class: state.stocks[1]!.insideLimit ? '' : 'bad' }, `${scenario.stocks[1]!.name}: ${num(state.stocks[1]!.level)}, limit ${num(scenario.stocks[1]!.limit)}`),
        h('h3', {}, 'The week'), table(['Group', 'Women, shifts', 'Men, shifts', 'Went without'], state.groups.map((g) => [say.group(g.id), num(g.weekPerCrew.women), num(g.weekPerCrew.men), g.missed.length === 0 ? 'nothing' : h('span', { class: 'bad' }, say.goods(g.missed))]), true),
        h('p', { class: 'quiet' }, 'The grain counted here is this line\'s share. What the Plain owes other cities is invented for the game.')),
      h('section', { class: 'full' }, h('h2', {}, 'What happened'),
        log.length === 0 ? h('p', { class: 'quiet' }, 'Mark something out, then work the round.') : h('ul', { class: 'log' }, log.slice(0, 24).flatMap((x) => [h('li', { class: 'head' }, x.head), ...x.lines.map((l) => h('li', {}, l))])))),
  );
  if (focus) page.querySelector<HTMLElement>(`[aria-label="${CSS.escape(focus)}"]`)?.focus();
}
const IDLE: Record<string, string> = { shut: 'shut', comingDown: 'coming down', noCrew: 'no crew', noInputs: 'nothing to work with' };
const CONDITION: Record<string, string> = {
  needMet: 'Everyone eats', reserveKept: 'The seed is kept', insideLimits: 'The water table is inside its limit', groupWeekCut: 'The labourers\' or the settlement women work a shift less each',
  deliveriesVoluntary: 'Deliveries are signed, not levied', noEmergencyOrders: 'No emergency orders',
};
draw();
