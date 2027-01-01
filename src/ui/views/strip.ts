// What never leaves the screen: one strip of numbers along the top and one bar
// along the bottom, with the clock, the build menu, the desk and one sentence.
import { SPEEDS } from '../../shared/constants';
import { roundOfYear, yearOf } from '../../shared/calendar';
import { add, sum, type Fixed } from '../../shared/fixed';
import type { GoodDef } from '../../shared/scenario';
import { booked, cards, cardsFor, deskOf, inStore, keeper, localRegions, openKitsLeft, planned, seed, skilled, thisRound, unpaid } from '../look';
import { command, go, looking, MENUS, openPanel, refuse, type Game, type Menu, type Model, type Result, type Screen } from '../model';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import { cap, fig, goodsList, list, plural, roman, seatName, serviceName, siteName, theSeat, unitOf } from '../words';
import { alertsOf } from '../alerts';
import { asksTrains, theTrain, waitsFor } from '../asks';
import { firstReason, plotUnder } from '../ground';
import { enterDemolish, openNews, select } from '../modes';
import { slipHasKeys, slipOf } from '../news';
import { outlook, rounds } from './forecast';
import { adopt } from './panels';
import { away, figure as drawn, goal, press, task } from '../controls';
import { giftsOf, goodSign, MENU_SIGNS, sign, type Sign } from '../pictograms';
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

/** What a box of the strip says of one good: the figure, what it is counted in, and in a stamp what falls short and when. */
interface Figure { value: string; unit: string; table: Screen; short: string | null }

/** When a shortage comes, as it follows "short": "now", "in round IV". */
function when(env: Game, round: number): string {
  const l = env.scenario.length;
  const now = env.state.clock.round;
  return round <= now ? 'now' : yearOf(l, round) === yearOf(l, now) ? `in round ${roman(roundOfYear(l, round))}` : `in year ${yearOf(l, round)}`;
}

/** One good for one's own regions, with its unit, the table that opens on it, and whether somebody goes without. */
function figure(env: Game, m: Model, g: GoodDef): Figure {
  const w = planned(env, m);
  const own = localRegions(env);
  const i = thisRound(env);
  const start = env.state.clock.round - i;
  const missing = cards(env, m).filter((c) => c.good === g.id && own.includes(c.region));
  const first = Math.min(...missing.map((c) => c.round));
  const lacking = missing.length === 0 ? null : `${fig(sum(missing.filter((c) => c.round === first).map((c) => c.short)))} short ${when(env, first)}`;
  const past = (x: number): string | null => (x > 0 ? `${fig(x as Fixed)} too many` : null);
  if (g.source === 'freightSlots' || g.source === 'passengerSeats') {
    const freight = g.source === 'freightSlots';
    const b = env.scenario.paths.filter((p) => p.ends.some((e) => own.includes(e))).map((p) => booked(env, w, p.id, start, i)).map((x) => (freight ? [x.slots, x.openSlots] : [x.seats, x.openSeats]) as [Fixed, Fixed]);
    return { value: `${fig(sum(b.map((x) => x[0])))} of ${fig(sum(b.map((x) => x[1])))}`, unit: 'used this round', table: 'timetable', short: past(b.reduce((n, x) => n + Math.max(0, x[0] - x[1]), 0)) ?? lacking };
  }
  if (g.source === 'trainedShifts') {
    const k = own.map((r) => skilled(env, w, r, g.id, i));
    return { value: `${fig(sum(k.map((x) => x.asked)))} of ${fig(sum(k.map((x) => x.have)))}`, unit: 'used each week', table: 'weeks', short: past(k.reduce((n, x) => n + Math.max(0, x.asked - x.have), 0)) ?? lacking };
  }
  if (g.meansOfProduction) return { value: String(openKitsLeft(env, w)), unit: 'still to come', table: 'kits', short: lacking };
  if (g.lasts === 'stored') {
    const free = sum(own.map((r) => { const s = inStore(env, w, r, g.id); return (s.stock - s.held) as Fixed; }));
    return { value: fig(free), unit: `${unitOf(env, g.id, free)} available`.trim(), table: 'plan', short: lacking };
  }
  const use = sum(w.planned.finalUses.filter((u) => u.good === g.id && own.includes(u.region)).map((u) => u.perRound));
  return { value: fig(use), unit: `${unitOf(env, g.id, use)} a round`.trim(), table: 'plan', short: lacking };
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
  // A symbol, its number and its name. What the number is counted in is said when it is pointed at.
  const box = (id: string, table: Screen, what: Sign, label: Kid, value: Kid, unit: string, hint: string, kind = '', short: string | null = null): VNode => cell(`div.press.fig${kind}`, { class: m.screen === table ? 'here' : '' }, { id, x: (x += 5), y: 0, hint: `${unit ? `${cap(unit)}. ` : ''}${hint}`, confirm: (mm) => open(mm, table) }, on, drawn(what, value, label, short));
  // What an alert is about stands forward; the other figures are there to be looked up.
  const alarms = alertsOf(env);
  const loud = (yes: boolean): string => (yes ? '.loud' : '');
  const water = env.scenario.stocks.filter((s) => s.counts === 'level');
  const good = (g: GoodDef): VNode => {
    const f = figure(env, m, g);
    return box(`row:${g.id}`, f.table, goodSign(env.scenario, g.id), g.name, f.value, f.unit, `${g.name}${g.short && g.unit.startsWith(`${g.short} of `) ? `: one ${g.short} is ${g.unit.slice(g.short.length + 4)}` : ''}.${g.lasts === 'stored' && !g.meansOfProduction ? ' Reserves are not in this figure.' : ''} Opens the full table.`, `${f.short ? '.lacks' : ''}${loud(f.short !== null || alarms.some((a) => a.about.goods.includes(g.id)))}`, f.short);
  };
  const shown = env.scenario.goods.filter((g) => g.onSheet).slice(0, 12);
  const moves = (g: GoodDef): boolean => g.source === 'freightSlots' || g.source === 'passengerSeats';
  const sown = sum(all.map((s) => s.sown));
  // Three groups with a heavier rule between them: what is in store, the trains, the work.
  return h('header.head', null,
    cell('div.press.who', { class: m.screen === 'minutes' ? 'here' : '' }, { id: 'open:minutes', x: (x += 5), y: 0, hint: 'Open the minutes: every decision, and who made it.', confirm: (mm) => open(mm, 'minutes') }, on,
      sign((env.seat === null ? undefined : giftsOf(env.scenario, env.scenario.seats[env.seat]!)[0]) ?? 'people'), h('span', null, h('b', null, env.seat === null ? 'Watching' : seatName(env, env.seat)), h('span.small', null, `Year ${yearOf(l, clock.round)}, round ${roman(roundOfYear(l, clock.round))}`))),
    h('div.set', null, ...shown.filter((g) => g.source === 'process').map(good),
      all.length === 0 ? null : box('open:plan', 'plan', 'seed', 'Seed', `${fig(sum(all.map((s) => Math.min(s.whole, add(s.held, s.sown)) as Fixed)))} of ${fig(sum(all.map((s) => s.whole)))}`, sown > 0 ? `${unitOf(env, all[0]!.good, 0 as Fixed)}, ${fig(sown)} in the ground` : `${unitOf(env, all[0]!.good, 0 as Fixed)} kept`,
        `Seed grain for the next sowing, at ${list(all.map((s) => siteName(env, s.site)))}. Opens the plan.`, `.seed${loud(all.some((s) => s.held + s.sown < s.whole))}`, all.some((s) => s.held + s.sown < s.whole) ? 'part used' : null),
      ...water.map((s) => {
        const level = env.state.stocks[s.id]!;
        return cell(`div.press.fig${level.insideLimit ? '' : '.lacks'}${loud(!level.insideLimit || alarms.some((a) => a.about.stock === s.id))}`, { class: m.overlay === 'water' && m.screen === 'map' ? 'here' : '' }, { id: `water:${s.id}`, x: (x += 5), y: 0, hint: `${s.name}: fallen ${fig(level.level)} m. The limit is ${fig(s.limit)} m. Shows it on the map.`, confirm: (mm) => go({ ...mm, panels: [] }, { screen: 'map', overlay: mm.overlay === 'water' ? 'none' : 'water' }, 'paper') }, on,
          drawn('water', `${fig(level.level)} m`, 'Groundwater', level.insideLimit ? null : 'over the limit'));
      })),
    h('div.set', null, ...shown.filter(moves).map(good)),
    h('div.set', null, ...shown.filter((g) => g.source === 'trainedShifts').map(good),
      box('open:weeks', 'weeks', 'home', 'Unpaid work at home', [sign('women'), fig(now.women), sign('men'), fig(now.men)], 'shifts a week', `Cooking, housework and care. Nobody is paid for it.${change === 0 ? '' : ` It is ${fig(Math.abs(change) as Fixed)} shifts a week ${change < 0 ? 'less' : 'more'} than at the start.`} Opens the weeks.`, '.home')),
    cell('div.press.fig', { class: m.screen === 'congress' ? 'here' : '' }, { id: 'open:congress', x: (x += 5), y: 0, hint: `${readyLine(env)} Opens promises, appeals and the Congress.`, confirm: (mm) => open(mm, 'congress') }, on,
      drawn('people', `${env.state.seats.filter((s) => s.readyStage === clock.stage).length} of ${env.state.seats.length}`, 'ready')));
}
/** Who the table waits for, by name. */
function readyLine(env: Game): string {
  const late = env.state.seats.filter((s) => s.readyStage !== env.state.clock.stage);
  return late.length === 0 ? 'Every delegation is ready.' : late.length > 4 ? `${late.length} delegations are not ready.` : `Not ready yet: ${list(late.map((s) => theSeat(env, s.id)))}.`;
}

const setSpeed = (m: Model, env: Game, speed: number): Result => (env.seat === null ? refuse(m, 'You are watching. Only a delegation can change things.') : env.state.clock.speed === speed ? { model: m } : { model: m, commands: [command(env, { type: 'setSpeed', speed })], sound: 'confirm' });

function clock(env: Game, on: string | null): VNode {
  const { clock: c } = env.state;
  const phase = { revision: 'Planning. The clock is stopped', dispatch: c.speed === 0 ? 'Paused' : 'Trains are running', congress: 'The Congress is in session', ended: 'The game is over' }[c.phase];
  return h('div.clock', null,
    c.phase === 'ended' ? null : h('div.speeds', null, ...SPEEDS.map((s, n) => cell('span.press', { class: c.speed === n ? 'chosen' : '', 'aria-label': n === 0 ? 'Pause' : `Speed ${s}` }, { id: `speed:${n}`, x: n * 2, y: 900, hint: n === 0 ? 'Pauses the game for every player.' : 'Sets the speed for every player.', confirm: (mm) => setSpeed(mm, env, n) }, on, n === 0 ? h('svg', { width: 11, height: 12, 'aria-hidden': 'true' }, h('path', { d: 'M1 0h3v12h-3zM7 0h3v12h-3z', fill: 'currentColor' })) : String(s)))),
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
    case 'inspect': return '';
  }
}

/**
 * PLACEHOLDER WORDS. The first thing each delegation does on the grain line, and the symbol for it. The real ones come from
 * docs/FIRST-GAME.md on the copy branch and belong in the scenario.
 */
const FIRST_TASKS: Record<string, readonly [Sign, string]> = {
  plain: ['rail', 'Lay a side track here, so that a whole train can stop and be loaded'],
  harbour: ['care', 'Open a place here where children are looked after'],
  works: ['steel', 'Send steel to a place that is waiting to build'],
  junction: ['rail', 'Lay a second track here, so that two trains can pass'],
};
/** What to do now, over the map. First the one thing to do, and once it is begun, to say that one is ready. */
export function todo(env: Game, m: Model, on: string | null): VNode | null {
  const { clock: c } = env.state;
  if (env.seat === null || m.screen !== 'map' || m.mode.kind !== 'inspect' || m.overlay !== 'none' || m.panels.length > 0 || m.shown || c.round > 0 || c.phase !== 'revision' || !env.scenario.map || env.state.seats[env.seat]!.readyStage === c.stage) return null;
  const seat = env.scenario.seats[env.seat]!;
  const first = FIRST_TASKS[seat.key];
  if (!first) return null;
  if (deskOf(m).commands.length > 0) return task('out', 'Send your changes. Then they begin', null, null);
  if (planned(env, m).works?.projects.some((p) => p.seat === env.seat)) return task('people', 'Press Ready. The trains leave when all are ready', null, null);
  const at = { kind: 'site', site: seat.firstSite } as const;
  return task(first[0], first[1], siteName(env, seat.firstSite), press('Show me', { id: 'where', x: 0, y: 880, target: at, confirm: (mm) => ({ ...select(mm, at), look: { target: at, scale: 'district' } }) }, on));
}

function modeBar(env: Game, m: Model, on: string | null): VNode {
  const { mode } = m;
  const map = env.scenario.map!;
  const name = mode.kind === 'build' ? map.buildingTypes[mode.building]!.name : mode.kind === 'line' ? map.lineWorks[mode.work]!.name : mode.kind === 'route' ? serviceName(env, mode.service)
    : mode.kind === 'kit' ? env.state.orders.find((o) => o.id === mode.order)?.title ?? 'A kit' : 'Take down';
  return h('div.builds.held', null, h('b.what', null, name),
    mode.kind === 'build' ? press('Turn', { id: 'turn', x: 20, y: 900, hint: 'Turns it a quarter turn.', confirm: (mm) => ({ model: { ...mm, mode: { ...mode, turn: ((mode.turn + 1) % 4) as 0 | 1 | 2 | 3, spot: null, reasons: [] } }, sound: 'move' }) }, on) : null,
    press('Cancel', { id: 'leave', x: 26, y: 900, hint: 'Stops placing. Nothing was built or sent.', confirm: (mm) => ({ model: { ...looking(mm), notice: null }, sound: 'back' }) }, on));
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
  const ended = env.state.clock.phase === 'ended';
  const voting = env.state.congress !== null && (env.state.congress.stage === 'draftVote' || env.state.congress.stage === 'finalVote');
  // What will be short is said once, for the draft that is open. A draft says it for itself only where it differs from the plan that runs.
  const missed = (list: ReturnType<typeof cardsFor>): string => goodsList(env, list.map((c) => ({ good: c.good, amount: c.shortInAll })));
  const [standing, lacking] = [missed(env.state.shortages), missed(cardsFor(env, desk))];
  const key = (i: Parameters<Game['label']>[0], word: string): VNode | null => { const k = env.label(i); return k ? h('span', null, h('kbd', null, k), word) : null; };
  const map = m.screen === 'map';
  const hold = map && m.panels.length === 0 ? m.mode.kind : null;
  const keys = m.radial ? [key('radialAim', 'aim'), key('radialClose', 'choose'), key('back', 'close')] : m.held ? [key('navigate', 'carry'), key('confirm', 'put down'), key('back', 'put back')]
    : hold === 'build' ? [key('confirm', 'place'), key('inspect', 'turn'), key('back', 'leave')]
      : hold === 'line' ? [key('confirm', 'place'), env.scenario.map!.lineWorks[(m.mode as { work: number }).work]!.kind === 'siding' ? key('inspect', 'longer') : null, key('back', 'leave')]
        : hold !== null && hold !== 'inspect' ? [key('confirm', 'choose'), key('back', 'leave')]
          : hold === 'inspect' ? [key('confirm', 'open'), key('radialOpen', env.scenario.map ? 'build' : 'tables'), key('page', 'overlay'), ended ? null : key('ready', 'ready')]
            : [key('confirm', 'choose'), focus?.adjust ? key('adjust', 'change') : null, focus?.inspect ? key('inspect', 'open') : null, map ? null : key('page', 'tables'), key('back', m.panels.length > 0 ? 'close' : ended ? 'result' : 'map')];
  const say = m.shown ? 'Press any button to go back to the Congress.' : m.notice ?? env.problem ?? (hold !== null && hold !== 'inspect' ? null : focus?.hint) ?? guidance(env, m);
  const first = m.shown || m.notice !== null || env.problem !== null || (hold !== null && hold !== 'inspect') || (focus?.hint && focus.id !== 'news') ? undefined : m.news.find((n) => !n.slip);
  const told = (d: 0 | 1): string => { const now = missed(cardsFor(env, m.desks[d])); return now === standing || d === m.desk ? '' : now === '' ? ', nothing short' : `, ${now} short`; };
  const some = m.desks.some((d) => d.commands.length > 0);
  // The drafts are in the way until there is something in one. Then they lie above the bar, and sending is what the screen is for.
  const tray = some ? 899 : 900;
  const hidden = some ? '' : 'faint';
  const draft = (d: 0 | 1, x: number): VNode => press([`Draft ${m.desks[d].name}`, h('small', null, m.desks[d].commands.length === 0 ? 'No changes' : `${plural(m.desks[d].commands.length, 'change')}${map ? '' : told(d)}`)], { id: `desk:${d}`, x, y: tray, hint: 'You can keep two drafts and compare them. Nothing takes effect until you send one.', confirm: (mm) => go(mm, { desk: d }, 'paper') }, on, { chosen: m.desk === d, kind: hidden });
  const sends = desk.commands.length > 0;
  const top = m.panels[m.panels.length - 1];
  const menuKey = press('Menu', { id: 'menu', x: -5, y: 900, confirm: (mm) => openPanel(mm, { kind: 'menu' }) }, on);
  return h('footer.foot', { class: some ? 'drafting' : '' },
    h('div.say', { role: 'status' }, first ? cell('p.news', null, { id: 'news', x: 0, y: 890, target: first.at ?? undefined, confirm: (mm) => openNews(mm, first) }, on, first.words, first.at ? h('b', null, 'Show it') : null) : say ? h('p', { class: m.notice ? 'notice' : hold !== null && hold !== 'inspect' ? 'guide' : '' }, say) : null, h('div.keys', null, ...keys),
      h('div.tray', null, draft(0, 30), draft(1, 34), press('See changes', { id: 'desk', x: 38, y: tray, hint: 'Lists the changes in this draft.', confirm: (mm) => openPanel(mm, { kind: 'desk' }) }, on, { kind: sends ? '' : 'faint' }))),
    h('div.bar', null,
      map ? menuKey : [away(ended ? 'Back to the result' : 'Back to the map', { id: 'map', x: -10, y: 900, confirm: (mm) => go(mm, { screen: ended ? 'end' : 'map', held: null, panels: [] }, 'back') }, on), menuKey],
      clock(env, on), outlook(env, on),
      !map ? null
        : m.mode.kind !== 'inspect' ? modeBar(env, m, on)
          : env.scenario.map && env.state.works ? h('div.builds', null, ...MENUS.map((menu, n) => {
            const open = top?.kind === 'build' && top.menu === menu;
            return press(h('span.small', null, MENU_NAMES[menu]), {
              id: `menu:${menu}`, x: 12 + n * 2, y: 900, hint: 'What you can build here, and what each thing costs.',
              confirm: (mm) => (open ? go(mm, { panels: [] }, 'back') : go(mm, { panels: [{ kind: 'build', menu, plot: mm.selection?.kind === 'plot' ? mm.selection.plot : plotUnder(env, env.cursor) }], notice: null }, 'paper')),
            }, on, { sign: MENU_SIGNS[menu], chosen: open, kind: 'entry' });
          }), press(h('span.small', null, 'Take down'), { id: 'menu:down', x: 28, y: 900, hint: 'Remove a building or a siding. It takes crews for a round.', confirm: (mm) => enterDemolish(mm, env) }, on, { sign: 'down', kind: 'entry' })) : null,
      map || lacking === '' ? null : press([h('b', null, `${lacking} short`), h('span.small', null, `over the next ${plural(env.scenario.rules.previewRounds, 'round')}`)], { id: 'missing', x: 28, y: 900, hint: `Added up for every delegation over the next ${plural(env.scenario.rules.previewRounds, 'round')}. Opens the first shortage.`, confirm: (mm) => openPanel(mm, { kind: 'shortage', index: 0 }) }, on, { sign: 'warn', kind: 'missing' }),
      h('div.desk', null,
        ended || voting ? null : (mine || sends ? press : goal)(mine ? 'Ready. Undo' : 'Ready', { id: 'ready', x: 60, y: 900, hint: 'When every delegation is ready, the game moves to the next stage.', confirm: (mm) => ready(mm, env) }, on),
        (sends ? goal : press)(sends ? `Send ${plural(desk.commands.length, 'change')}` : 'Nothing to send', { id: 'adopt', x: sends ? 75 : 45, y: 900, hint: 'Sends this draft. The changes take effect and every delegation sees them.', confirm: (mm) => adopt(mm, env) }, on, sends ? undefined : { kind: 'faint' }))));
}
