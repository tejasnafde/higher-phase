// What never leaves the screen: one strip of numbers along the top and one bar
// along the bottom, with the clock, the build menu, the desk and one sentence.
import { SPEEDS } from '../../shared/constants';
import { roundOfYear, yearOf } from '../../shared/calendar';
import { add, sum, type Fixed } from '../../shared/fixed';
import type { GoodDef } from '../../shared/scenario';
import { booked, cards, cardsFor, deskOf, inStore, keeper, localRegions, openKitsLeft, planned, seed, skilled, thisRound, unpaid } from '../look';
import { command, go, looking, MENUS, openPanel, refuse, type Game, type Menu, type Model, type Result, type Screen } from '../model';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import { fig, plural, roman, seatName, serviceName, siteName, theSeat } from '../words';
import { alertsOf } from '../alerts';
import { asksTrains, theTrain, waitsFor } from '../asks';
import { firstReason, plotUnder } from '../ground';
import { enterDemolish, openNews } from '../modes';
import { slipHasKeys, slipOf } from '../news';
import { outlook, rounds } from './forecast';
import { adopt } from './panels';
import { button, cell } from './parts';

export const MENU_NAMES: Record<Menu, string> = { rail: 'Rail', stores: 'Stores', kitchens: 'Kitchens', care: 'Care', homes: 'Homes', water: 'Water', works: 'Works' };
/** Opens a full table. What was in the hand is put away. */
export const open = (m: Model, screen: Screen): Result => go({ ...looking(m), panels: [], held: null }, { screen }, 'paper');

/** Ready, or not after all. Changes left on the desk are named once before the seat commits. */
export function ready(m: Model, env: Game): Result {
  if (env.seat === null) return refuse(m, 'You are watching. Only a delegation can change things.');
  if (env.state.clock.phase === 'ended') return { model: m };
  const stage = env.state.clock.stage;
  if (env.state.seats[env.seat]!.readyStage === stage) return { model: { ...m, notice: 'You are no longer marked ready.' }, commands: [command(env, { type: 'notReady', stage })], sound: 'back' };
  // What can only be sent when the next round opens is not forgotten: it stays there.
  const left = deskOf(m).commands.filter((c) => waitsFor(env, c) === null).length;
  if (left > 0 && m.warnedStage !== stage) return refuse({ ...m, warnedStage: stage }, `${plural(left, 'change')} in your draft ${left === 1 ? 'is' : 'are'} not sent. Press Ready again to go on without ${left === 1 ? 'it' : 'them'}.`);
  return { model: { ...m, notice: null, warnedStage: null }, commands: [command(env, { type: 'ready', stage })], sound: 'ready' };
}

/** One good for one's own regions in a few signs, the table that opens on it, and whether somebody goes without. */
function figure(env: Game, m: Model, g: GoodDef): { value: string; table: Screen; short: boolean; later?: boolean } {
  const w = planned(env, m);
  const own = localRegions(env);
  const i = thisRound(env);
  const start = env.state.clock.round - i;
  const missing = cards(env, m).filter((c) => c.good === g.id && own.includes(c.region));
  const short = missing.length > 0;
  if (g.source === 'freightSlots' || g.source === 'passengerSeats') {
    const freight = g.source === 'freightSlots';
    const b = env.scenario.paths.filter((p) => p.ends.some((e) => own.includes(e))).map((p) => booked(env, w, p.id, start, i));
    const [used, all] = [sum(b.map((x) => (freight ? x.slots : x.seats))), sum(b.map((x) => (freight ? x.openSlots : x.openSeats)))];
    return { value: `${fig(used)} of ${fig(all)}`, table: 'timetable', short: short || b.some((x) => (freight ? x.slots > x.openSlots : x.seats > x.openSeats)) };
  }
  if (g.source === 'trainedShifts') {
    const k = own.map((r) => skilled(env, w, r, g.id, i));
    return { value: `${fig(sum(k.map((x) => x.asked)))} of ${fig(sum(k.map((x) => x.have)))}`, table: 'weeks', short: short || k.some((x) => x.asked > x.have) };
  }
  if (g.meansOfProduction) return { value: `${openKitsLeft(env, w)} to come`, table: 'kits', short };
  if (g.lasts === 'stored') return { value: fig(sum(own.map((r) => { const s = inStore(env, w, r, g.id); return (s.stock - s.held) as Fixed; }))), table: 'plan', short };
  const use = sum(w.planned.finalUses.filter((u) => u.good === g.id && own.includes(u.region)).map((u) => u.perRound));
  const now = sum(missing.filter((c) => c.round === env.state.clock.round).map((c) => c.short));
  return { value: now > 0 ? `${fig((use - now) as Fixed)} of ${fig(use)}` : fig(use), table: 'plan', short, later: now === 0 };
}

export function strip(env: Game, m: Model, on: string | null): VNode {
  const l = env.scenario.length;
  const { clock } = env.state;
  const w = planned(env, m);
  const own = localRegions(env);
  const mine = seed(env, w, own);
  const all = mine.length > 0 ? mine : seed(env, w, env.scenario.regions.map((r) => r.id));
  const now = { women: unpaid(env, 'now', w, own, 'women'), men: unpaid(env, 'now', w, own, 'men') };
  const was = { women: unpaid(env, 'opening', w, own, 'women'), men: unpaid(env, 'opening', w, own, 'men') };
  const change = now.women + now.men - was.women - was.men;
  let x = 0;
  const box = (id: string, table: Screen, label: Kid, value: Kid, hint: string, kind = ''): VNode => cell(`div.fig${kind}`, { class: m.screen === table ? 'here' : '' }, { id, x: (x += 5), y: 0, hint, confirm: (mm) => open(mm, table) }, on, h('span.label', null, label), h('span.value', null, value));
  // What an alert is about stands forward; the other figures are there to be looked up.
  const alarms = alertsOf(env);
  const loud = (yes: boolean): string => (yes ? '.loud' : '');
  const water = env.scenario.stocks.filter((s) => s.counts === 'level');
  return h('header.head', null,
    box('open:minutes', 'minutes', env.seat === null ? 'Watching' : seatName(env, env.seat), `Year ${yearOf(l, clock.round)}, round ${roman(roundOfYear(l, clock.round))}`, 'Open the minutes: every decision, and who made it.', '.who'),
    ...env.scenario.goods.filter((g) => g.onSheet).slice(0, 12).map((g) => {
      const f = figure(env, m, g);
      return box(`row:${g.id}`, f.table, g.name, [h('b', null, f.value), f.short ? h('em.short', null, f.later ? ', short later' : ' short') : null], `${g.name}, counted in: ${g.unit}. Opens the full table.`, `${f.short ? '.lacks' : ''}${loud(f.short || alarms.some((a) => a.about.goods.includes(g.id)))}`);
    }),
    box('open:plan', 'plan', 'Seed', all.map((s) => h('span', null, h('b', null, `${fig(Math.min(s.whole, add(s.held, s.sown)) as Fixed)} of ${fig(s.whole)}`), h('small', null, ` ${siteName(env, s.site)}`, s.sown > 0 ? `, ${fig(s.sown)} in the ground` : null), s.held + s.sown < s.whole ? h('em.short', null, ' part used') : null)),
      'Seed grain kept for the next sowing. Opens the plan.', `.seed${loud(all.some((s) => s.held + s.sown < s.whole))}`),
    ...water.map((s) => {
      const level = env.state.stocks[s.id]!;
      return cell(`div.fig${loud(alarms.some((a) => a.about.stock === s.id))}`, { class: m.overlay === 'water' && m.screen === 'map' ? 'here' : '' }, { id: `water:${s.id}`, x: (x += 5), y: 0, hint: `${s.name}. The limit is ${fig(s.limit)}. Shows it on the map.`, confirm: (mm) => go({ ...mm, panels: [] }, { screen: 'map', overlay: mm.overlay === 'water' ? 'none' : 'water' }, 'paper') }, on,
        h('span.label', null, 'Groundwater'), h('span.value', null, h('b', null, `${fig(level.level)} of ${fig(s.limit)}`), level.insideLimit ? null : h('em.short', null, ' over')));
    }),
    box('open:weeks', 'weeks', 'Unpaid work at home', ['women ', h('b', null, fig(now.women)), ', men ', h('b', null, fig(now.men)), change === 0 ? null : h('small', null, `, ${fig(Math.abs(change) as Fixed)} ${change < 0 ? 'fewer' : 'more'} than at the start`)], 'Cooking, housework and care, in shifts a week. Nobody is paid for it. Opens the weeks.', '.home'),
    cell('ul.seats', { class: m.screen === 'congress' ? 'here' : '' }, { id: 'open:congress', x: (x += 5), y: 0, hint: 'The delegations and who is ready. Opens promises, appeals and the Congress.', confirm: (mm) => open(mm, 'congress') }, on, ...env.state.seats.map((s) => {
      const done = s.readyStage === clock.stage;
      return h('li', { class: `${done ? 'ready' : ''} ${s.id === env.seat ? 'mine' : ''}` }, h('b', null, seatName(env, s.id)), h('small', null, env.waitingFor.includes(s.id) ? 'disconnected' : done ? 'ready' : s.control === 'botHolding' ? 'a bot is filling in' : s.control === 'bot' ? 'bot' : 'planning'));
    })));
}

const setSpeed = (m: Model, env: Game, speed: number): Result => (env.seat === null ? refuse(m, 'You are watching. Only a delegation can change things.') : env.state.clock.speed === speed ? { model: m } : { model: m, commands: [command(env, { type: 'setSpeed', speed })], sound: 'confirm' });

function clock(env: Game, on: string | null): VNode {
  const { clock: c } = env.state;
  const phase = { revision: 'Planning. The clock is stopped', dispatch: c.speed === 0 ? 'Paused' : 'Trains are running', congress: 'The Congress is in session', ended: 'The game is over' }[c.phase];
  return h('div.clock', null,
    h('div.speeds', null, ...SPEEDS.map((s, n) => cell('span', { class: c.speed === n ? 'here' : '', 'aria-label': n === 0 ? 'Pause' : `Speed ${s}` }, { id: `speed:${n}`, x: n * 2, y: 900, hint: n === 0 ? 'Pauses the game for every player.' : 'Sets the speed for every player.', confirm: (mm) => setSpeed(mm, env, n) }, on, n === 0 ? h('svg', { width: 11, height: 12, 'aria-hidden': 'true' }, h('path', { d: 'M1 0h3v12h-3zM7 0h3v12h-3z', fill: 'currentColor' })) : String(s)))),
    rounds(env, on, phase),
    h('span.phase', null, phase));
}

/** One short sentence: what the hand is doing, else the first thing the seat could do. */
function guidance(env: Game, m: Model): string {
  const mode = m.mode;
  if (m.screen !== 'map') return '';
  switch (mode.kind) {
    case 'build': return mode.spot === null ? 'Move over the ground to place it.' : mode.reasons.length === 0 ? 'It fits here.' : `${firstReason(env, m, mode.spot.ground, mode.reasons)}.`;
    case 'line': {
      const siding = env.scenario.map!.lineWorks[mode.work]!.kind === 'siding';
      if (mode.place === null) return siding ? 'Move over the ground to place it.' : 'Point at a stretch of railway line.';
      return mode.reasons.length === 0 ? siding ? 'A whole train fits.' : 'It fits on this stretch.' : `${firstReason(env, m, mode.place?.kind === 'ground' ? mode.place.spot.ground : null, mode.reasons)}.`;
    }
    case 'route': return mode.joins ? asksTrains(env) ? `The route is complete. Confirm to ask ${theSeat(env, keeper(env))} for it.` : 'The route is complete. Confirm to use it.' : `Choose the railway lines ${theTrain(env, mode.service)} ${asksTrains(env) ? 'should take' : 'takes'}, one after the other.`;
    case 'kit': return mode.allowed ? 'The kit can go here.' : 'Choose a building site that needs a kit.';
    case 'demolish': return mode.allowed ? 'This can be taken down.' : 'Choose a building or a siding to take down.';
    case 'inspect': return env.seat !== null && env.state.clock.phase === 'revision' && env.state.seats[env.seat]!.readyStage !== env.state.clock.stage ? env.scenario.seats[env.seat]!.earlySuccess : '';
  }
}

function modeBar(env: Game, m: Model, on: string | null): VNode {
  const { mode } = m;
  const map = env.scenario.map!;
  const name = mode.kind === 'build' ? map.buildingTypes[mode.building]!.name : mode.kind === 'line' ? map.lineWorks[mode.work]!.name : mode.kind === 'route' ? serviceName(env, mode.service)
    : mode.kind === 'kit' ? env.state.orders.find((o) => o.id === mode.order)?.title ?? 'A kit' : 'Take down';
  return h('div.builds.held', null, h('b.what', null, name),
    mode.kind === 'build' ? button('Turn', { id: 'turn', x: 20, y: 900, hint: 'Turns it a quarter turn.', confirm: (mm) => ({ model: { ...mm, mode: { ...mode, turn: ((mode.turn + 1) % 4) as 0 | 1 | 2 | 3, spot: null, reasons: [] } }, sound: 'move' }) }, on) : null,
    button('Cancel', { id: 'leave', x: 26, y: 900, hint: 'Stops placing. Nothing was built or sent.', confirm: (mm) => ({ model: { ...looking(mm), notice: null }, sound: 'back' }) }, on));
}

/** An ask or an answer, on a slip under the strip. It lies over map and tables alike until it is opened or put away. */
export function slip(env: Game, m: Model, on: string | null): VNode | null {
  const n = m.shown ? undefined : slipOf(env, m);
  if (!n) return null;
  const keys = slipHasKeys(m);
  const key = (i: Parameters<Game['label']>[0]): VNode | null => (keys && env.label(i) ? h('kbd', null, env.label(i)) : null);
  const ask = env.state.services[n.slip!.service]?.asks?.find((a) => a.seat === n.slip!.seat);
  return h('aside.slip', { key: 'slip', role: 'alert', class: ask?.answer ?? '' }, h('p', null, n.words),
    h('div.row', null, button([key('confirm'), n.slip!.answered ? 'Show the train' : 'Answer'], { id: 'slip', x: 0, y: 2, target: n.at ?? undefined, confirm: (mm) => openNews(mm, n) }, on, 'strong'),
      button([key('back'), 'Dismiss'], { id: 'slip:away', x: 5, y: 2, confirm: (mm) => go(mm, { news: mm.news.filter((x) => x !== n) }, 'back') }, on)));
}

export function bar(env: Game, m: Model, on: string | null, focus: Focus | null): VNode {
  const desk = deskOf(m);
  const mine = env.seat !== null && env.state.seats[env.seat]!.readyStage === env.state.clock.stage;
  const voting = env.state.congress !== null && (env.state.congress.stage === 'draftVote' || env.state.congress.stage === 'finalVote');
  const missed = (d: 0 | 1): string => { const s = cardsFor(env, m.desks[d]).reduce((a, c) => a + c.shortInAll, 0) as Fixed; return s === 0 ? 'nobody goes without' : `${fig(s)} needs missed`; };
  const key = (i: Parameters<Game['label']>[0], word: string): VNode | null => { const k = env.label(i); return k ? h('span', null, h('kbd', null, k), word) : null; };
  const map = m.screen === 'map';
  const hold = map && m.panels.length === 0 ? m.mode.kind : null;
  const keys = m.held ? [key('navigate', 'carry'), key('confirm', 'put down'), key('back', 'put back')]
    : hold === 'build' ? [key('confirm', 'place'), key('inspect', 'turn'), key('back', 'leave')]
      : hold === 'line' ? [key('confirm', 'place'), env.scenario.map!.lineWorks[(m.mode as { work: number }).work]!.kind === 'siding' ? key('inspect', 'longer') : null, key('back', 'leave')]
        : hold !== null && hold !== 'inspect' ? [key('confirm', 'choose'), key('back', 'leave')]
          : hold === 'inspect' ? [key('confirm', 'open'), key('radialOpen', env.scenario.map ? 'build' : 'tables'), key('page', 'overlay'), key('ready', 'ready')]
            : [key('confirm', 'choose'), focus?.adjust ? key('adjust', 'change') : null, focus?.inspect ? key('inspect', 'open') : null, map ? null : key('page', 'tables'), key('back', m.panels.length > 0 ? 'close' : 'map')];
  const say = m.shown ? 'Press any button to go back to the Congress.' : m.notice ?? env.problem ?? (hold !== null && hold !== 'inspect' ? null : focus?.hint) ?? guidance(env, m);
  const first = m.shown || m.notice !== null || env.problem !== null || (hold !== null && hold !== 'inspect') || (focus?.hint && focus.id !== 'news') ? undefined : m.news.find((n) => !n.slip);
  const draft = (d: 0 | 1, x: number): VNode => cell('span.draft', { class: m.desk === d ? 'here' : '' }, { id: `desk:${d}`, x, y: 900, hint: 'You can keep two drafts and compare them. Nothing takes effect until you send one.', confirm: (mm) => go(mm, { desk: d }, 'paper') }, on,
    `Draft ${m.desks[d].name}`, h('small', null, plural(m.desks[d].commands.length, 'change'), map ? null : `, ${missed(d)}`));
  return h('footer.foot', null,
    h('div.say', { role: 'status' }, first ? cell('p.news', null, { id: 'news', x: 0, y: 890, target: first.at ?? undefined, confirm: (mm) => openNews(mm, first) }, on, first.words, first.at ? h('b', null, 'Show it') : null) : h('p', { class: m.notice ? 'notice' : hold !== null && hold !== 'inspect' ? 'guide' : '' }, say), h('div.keys', null, ...keys)),
    h('div.bar', null, clock(env, on), outlook(env, on),
      !map ? h('div.builds', null, button('Back to the map', { id: 'map', x: 14, y: 900, confirm: (mm) => go(mm, { screen: 'map', held: null, panels: [] }, 'back') }, on, 'strong'))
        : m.mode.kind !== 'inspect' ? modeBar(env, m, on)
          : env.scenario.map && env.state.works ? h('div.builds', null, ...MENUS.map((menu, n) => {
            const top = m.panels[m.panels.length - 1];
            return cell('span.entry', { class: top?.kind === 'build' && top.menu === menu ? 'here' : '' }, {
              id: `menu:${menu}`, x: 12 + n * 2, y: 900, hint: 'What you can build here, and what each thing costs.',
              confirm: (mm) => (top?.kind === 'build' && top.menu === menu ? go(mm, { panels: [] }, 'back') : go(mm, { panels: [{ kind: 'build', menu, plot: mm.selection?.kind === 'plot' ? mm.selection.plot : plotUnder(env, env.cursor) }], notice: null }, 'paper')),
            }, on, MENU_NAMES[menu]);
          }), cell('span.entry.down', null, { id: 'menu:down', x: 28, y: 900, hint: 'Remove a building or a siding. It takes crews for a round.', confirm: (mm) => enterDemolish(mm, env) }, on, 'Take down')) : h('div.builds', null),
      h('div.desk', null, draft(0, 30), draft(1, 34),
        button('See changes', { id: 'desk', x: 38, y: 900, hint: 'Lists the changes in this draft.', confirm: (mm) => openPanel(mm, { kind: 'desk' }) }, on, desk.commands.length === 0 ? 'faint' : ''),
        button(desk.commands.length === 0 ? 'Nothing to send' : `Send ${plural(desk.commands.length, 'change')}`, { id: 'adopt', x: 45, y: 900, hint: 'Sends this draft. The changes take effect and every delegation sees them.', confirm: (mm) => adopt(mm, env) }, on, desk.commands.length === 0 ? 'faint' : 'strong'),
        voting ? null : button(mine ? 'Ready. Undo' : 'Ready', { id: 'ready', x: 60, y: 900, hint: 'When every delegation is ready, the game moves to the next stage.', confirm: (mm) => ready(mm, env) }, on, mine ? 'done' : ''),
        button('Menu', { id: 'menu', x: 75, y: 900, confirm: (mm) => openPanel(mm, { kind: 'menu' }) }, on))));
}
