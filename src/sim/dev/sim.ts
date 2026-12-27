// dev/sim.html: lay out a plan, see where it does not close, and work it round by round.
import type { Command, PlanningAct, PlanningCommand } from '../../shared/commands';
import type { SimEvent } from '../../shared/events';
import { fromRaw, fx } from '../../shared/fixed';
import type { SeatId, ServiceId } from '../../shared/ids';
import { corridor as scenario } from '../../shared/scenarios/corridor';
import type { OrderState, ShortageCard } from '../../shared/state';
import type { KitTerms, OrderTerms } from '../../shared/terms';
import { at } from '../base';
import { createSim } from '../clock';
import { openings, previewPlan } from '../planner';
import { h, num, PHASE, STAGE, table, words } from './words';

const say = words(scenario);
const page = document.getElementById('page') as HTMLElement;
let sim = createSim(scenario, 1);
let log: { head: string; lines: string[] }[] = [];
/** What stands on the desk, one act for each thing changed. */
let desk = new Map<string, PlanningCommand>();

const everyone = (act: { type: 'ready'; stage: number }): Command[] => scenario.seats.map((x) => ({ seat: x.id, round: sim.state.clock.round, ...act }));
const lay = (key: string, seat: SeatId, act: PlanningAct): void => {
  desk.set(key, { seat, round: sim.state.clock.round, ...act });
  draw();
};

function step(commands: Command[], head: string): void {
  const events: SimEvent[] = sim.step(commands);
  const lines = events.map((e) => say.event(e, sim.state)).filter((x) => x !== null);
  log.unshift({ head, lines: lines.length > 0 ? lines : ['Nothing to report.'] });
  draw();
}

/** Sends the desk, and the other party's signature under each order on it. */
function adopt(): void {
  const { round } = sim.state.clock;
  const signed = [...desk.values()].flatMap((c): Command[] => {
    if (c.type !== 'setOrder') return [];
    const o = sim.state.orders.find((x) => x.id === c.order);
    return o && o.recipient !== null && o.recipient !== c.seat ? [{ seat: o.recipient, round, type: 'signOrder', order: o.id }] : [];
  });
  const plan = [...desk.values()];
  desk = new Map();
  // The signature must follow the terms, whatever the seat order, so it goes in the next turn.
  const events = sim.step(plan);
  events.push(...sim.step(signed));
  log.unshift({ head: 'The plan is adopted', lines: events.map((e) => say.event(e, sim.state)).filter((x) => x !== null) });
  draw();
}

const input = (label: string, value: number, change: (v: number) => void, max?: number): HTMLElement => h('input', {
  type: 'number', min: 0, step: 1, value: num(value), 'aria-label': label, ...(max === undefined ? {} : { max: num(max) }),
  onchange: (e) => { const v = Number((e.target as HTMLInputElement).value); change(Number.isFinite(v) && v >= 0 ? fx(Math.round(v * 1000) / 1000) : 0); },
});

function orderRow(o: OrderState): (string | Node)[] {
  const held = desk.get(`order${o.id}`);
  const t = held?.type === 'setOrder' ? held.terms : o.terms;
  if (!('byRound' in t)) return [];
  const cells = t.byRound.map((n, i) => input(`${o.title}, round ${i + 1}`, n, (v) => {
    lay(`order${o.id}`, o.giver, { type: 'setOrder', order: o.id, terms: { ...t, byRound: t.byRound.map((x, k) => (k === i ? fromRaw(v) : x)) } as OrderTerms });
  }));
  return [o.title, ...cells, o.signedBy.includes(o.giver) && (o.recipient === null || o.signedBy.includes(o.recipient)) ? 'signed' : 'not signed by both'];
}

function kitRow(o: OrderState): (string | Node)[] {
  const held = desk.get(`order${o.id}`);
  const t = (held?.type === 'setKit' ? held : o.terms) as Pick<KitTerms, 'site' | 'technique' | 'service'>;
  const places = openings(sim.state, scenario);
  const send = (site: number, technique: number, service: ServiceId | null) => {
    const place = places.find((x) => x.site === site && x.technique === technique);
    if (place) lay(`order${o.id}`, o.giver, { type: 'setKit', order: o.id, site: place.site, technique: place.technique, way: 'fitter', custody: 'commonPlan', service });
  };
  const own = (site: number) => at(scenario.seats, o.giver).regions.includes(at(scenario.sites, site).region);
  const trains = scenario.services.filter((v) => v.freightSlots > 0);
  return [
    `${o.title}, due ${say.when(o.firstRound)}`,
    h('select', {
      'aria-label': `Place for ${o.title}`,
      onchange: (e) => { const [site, technique] = (e.target as HTMLSelectElement).value.split(':').map(Number); if (site !== undefined && technique !== undefined) send(site, technique, own(site) ? null : t.service ?? trains[0]?.id ?? null); },
    }, h('option', { value: '' }, 'Not placed'), places.map((x) => h('option', { value: `${x.site}:${x.technique}`, selected: t.site === x.site && t.technique === x.technique }, `${say.site(x.site)}: ${say.technique(x.technique)}`))),
    h('select', {
      'aria-label': `Train for ${o.title}`, disabled: t.site === null || own(t.site),
      onchange: (e) => { if (t.site !== null && t.technique !== null) send(t.site, t.technique, Number((e.target as HTMLSelectElement).value) as ServiceId); },
    }, trains.map((v) => h('option', { value: v.id, selected: t.service === v.id }, v.name))),
  ];
}

function planSection(): HTMLElement {
  const { state } = sim;
  const place = state.clock.round % scenario.length.roundsPerYear;
  const rounds = Array.from({ length: scenario.length.roundsPerYear }, (_, i) => (i === place ? `Round ${i + 1}, now` : `Round ${i + 1}`));
  const running = state.orders.filter((o) => o.status === 'running' && 'byRound' in o.terms);
  const kits = state.orders.filter((o) => o.status === 'unsettled');
  const reserves = state.sites.flatMap((x) => x.reserves.map((r) => ({ ...r, site: x.id })));
  const setService = (id: ServiceId, change: Partial<{ runs: boolean; window: number; priority: boolean }>) => {
    const held = desk.get(`service${id}`);
    const now = held?.type === 'setService' ? held : at(state.services, id);
    const def = at(scenario.services, id);
    // Any council on its route may change a service.
    const giver = at(state.regions, def.from).seat;
    lay(`service${id}`, giver, { type: 'setService', service: id, runs: now.runs, window: now.window, priority: now.priority, ...change });
  };
  return h('section', { class: 'wide' },
    h('h2', {}, 'The plan on the desk'),
    h('p', { class: 'quiet' }, 'Change a figure and the cards beside it are worked out again. Nothing moves until the plan is adopted.'),
    table(['Standing order', ...rounds, ''], running.map(orderRow)),
    kits.length === 0 ? null : h('h3', {}, 'Kits to place'),
    kits.length === 0 ? null : table(['Order', 'Site and technique', 'Train'], kits.map(kitRow), true),
    h('h3', {}, 'Held back'),
    table(['Site', 'Good', 'For', 'Amount'], reserves.map((r) => {
      const key = `reserve${r.site}:${r.good}:${r.purpose}`;
      const held = desk.get(key);
      const owner = at(state.regions, at(scenario.sites, r.site).region).seat;
      return [say.site(r.site), say.good(r.good), r.purpose === 'seed' ? 'the next sowing' : r.purpose === 'emergency' ? 'an emergency' : 'work',
        input(`Held at ${say.site(r.site)}`, held?.type === 'setReserve' ? held.amount : r.amount, (v) => lay(key, owner, { type: 'setReserve', site: r.site, good: r.good, amount: fromRaw(v), purpose: r.purpose }))];
    }), true),
    h('h3', {}, 'Timetable'),
    table(['Service', 'Runs', 'Window', 'Goes first in its window'], scenario.services.map((v) => {
      const held = desk.get(`service${v.id}`);
      const now = held?.type === 'setService' ? held : at(state.services, v.id);
      return [v.name,
        h('input', { type: 'checkbox', checked: now.runs, 'aria-label': `${v.name} runs`, onchange: (e) => setService(v.id, { runs: (e.target as HTMLInputElement).checked }) }),
h('select', { 'aria-label': `Window of ${v.name}`, onchange: (e) => setService(v.id, { window: Number((e.target as HTMLSelectElement).value) }) },
          scenario.rules.windows.map((x, i) => h('option', { value: i, selected: now.window === i }, x))),
        h('input', { type: 'checkbox', checked: now.priority, 'aria-label': `${v.name} goes first`, onchange: (e) => setService(v.id, { priority: (e.target as HTMLInputElement).checked }) })];
    }), true));
}

function cardView(c: ShortageCard): HTMLElement {
  return h('div', { class: 'card' },
    h('h3', {}, `${say.region(c.region)}, ${say.when(c.round)}: ${num(c.short)} ${say.good(c.good)} missing`),
    h('p', {}, `${num(c.shortInAll)} in all over the rounds ahead. One more unit of the last link below is worth ${num(c.oneMore.worth)} ${say.good(c.oneMore.good)}.`),
    h('ol', {}, c.chain.map((l) => h('li', {}, say.link(l)))),
    h('p', {}, h('b', {}, 'What can be done')),
    h('ul', {}, c.remedies.map((r) => h('li', {}, say.remedy(r)))));
}

function draw(): void {
  const { state } = sim;
  const { clock } = state;
  const focus = (document.activeElement as HTMLElement | null)?.getAttribute('aria-label');
  const cards = previewPlan(state, scenario, { seat: scenario.seats[0]!.id, name: 'desk', commands: [...desk.values()] });
  const canPlan = clock.phase === 'revision' || clock.phase === 'dispatch';
  const kept = scenario.goods.filter((g) => g.lasts === 'stored' && state.actual.stock.some((x) => x.some((q) => q.good === g.id && q.amount > 0)));
  const stores = scenario.sites.filter((x) => at(state.actual.stock, x.id).some((q) => q.amount > 0));
  page.replaceChildren(
    h('header', {}, h('h1', {}, scenario.title),
      h('div', { class: 'when' }, h('b', {}, PHASE[clock.phase] ?? clock.phase), say.now(clock.round),
        state.congress ? h('div', {}, STAGE[state.congress.stage] ?? '') : null,
        state.end ? h('div', {}, state.end.outcome === 'won' ? 'The plan is fulfilled' : 'The mandate has failed') : null)),
    h('nav', {},
      h('button', { class: 'main', disabled: state.end !== null, onclick: () => step(everyone({ type: 'ready', stage: clock.stage }), clock.phase === 'dispatch' ? `Worked: ${say.when(clock.round)}` : `${PHASE[clock.phase]} closed`) },
        clock.phase === 'dispatch' ? 'Work this round' : clock.phase === 'revision' ? 'Close the revision' : 'Next stage'),
      h('button', { disabled: desk.size === 0 || !canPlan, onclick: adopt }, 'Adopt the plan'),
      h('button', { disabled: desk.size === 0, onclick: () => { desk = new Map(); draw(); } }, 'Clear the desk'),
      h('button', { onclick: () => { sim = createSim(scenario, 1); desk = new Map(); log = []; draw(); } }, 'Start again'),
      h('p', {}, `turn ${clock.turn}, hash ${sim.hash().toString(16).padStart(8, '0')}`)),
    h('main', {},
      canPlan ? planSection() : h('section', { class: 'wide' }, h('h2', {}, state.end ? 'The game is over' : 'The Congress sits'),
        h('p', {}, state.end ? 'Start again to try another plan.' : 'No drafts are tabled from this page, so the Congress carries on as now. dev/bots.html plays one in full.')),
      h('section', { class: 'narrow' }, h('h2', {}, cards.length === 0 ? 'The plan closes' : cards.length === 1 ? 'One place where it does not close' : `${cards.length} places where it does not close`),
        cards.length === 0 ? h('p', {}, 'Nobody goes without in the rounds ahead.') : cards.map(cardView)),
      h('section', { class: 'half' }, h('h2', {}, 'In store'),
        table(['Site', ...kept.map((g) => g.name)], stores.map((x) => [x.name, ...kept.map((g) => num(at(state.actual.stock, x.id).find((q) => q.good === g.id)?.amount ?? 0))])),
        scenario.stocks.map((x) => { const now = at(state.stocks, x.id); return h('p', { class: now.insideLimit ? '' : 'bad' }, `${x.name}: ${num(now.level)}, limit ${num(x.limit)}`); })),
      h('section', { class: 'half' }, h('h2', {}, 'Who ate, who worked'),
        table(['Group', 'Served', 'Went without', 'Women, shifts', 'Men, shifts'], state.groups.map((g) => [say.group(g.id), say.goods(g.served),
          g.missed.length === 0 ? 'nothing' : h('span', { class: 'bad' }, say.goods(g.missed)), num(g.weekPerCrew.women), num(g.weekPerCrew.men)]), true)),
      h('section', { class: 'half' }, h('h2', {}, 'Receipts'),
        state.receipts.length === 0 ? h('p', { class: 'quiet' }, 'Nothing has been sent yet.')
          : table(['Sent in', 'Good', 'Ordered', 'Sent', 'Received', 'Late'], [...state.receipts].reverse().map((r) => [`${say.when(r.round)}, to ${say.region(r.to)}`, say.good(r.good), num(r.ordered), num(r.sent),
            r.received < r.ordered ? h('span', { class: 'bad' }, num(r.received)) : num(r.received), num(r.receivedLate)]))),
      h('section', { class: 'half' }, h('h2', {}, 'What happened'),
        log.length === 0 ? h('p', { class: 'quiet' }, 'Close the revision, then work the first round.')
          : h('ul', { class: 'log' }, log.slice(0, 5).flatMap((x) => [h('li', { class: 'head' }, x.head), ...x.lines.map((l) => h('li', {}, l))])))),
  );
  if (focus) page.querySelector<HTMLElement>(`[aria-label="${CSS.escape(focus)}"]`)?.focus();
}
draw();
