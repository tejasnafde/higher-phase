// Why a thing stands where it does now, read off the state and off what the
// game already works out: the planner's cards, the forecasts, the alerts and
// the books. No cause is guessed. Where none is known, a figure is only counted.
import { roundOfYear, yearOf } from '../shared/calendar';
import { div, sum, type Fixed } from '../shared/fixed';
import { spareOutlook } from '../shared/forecast';
import { tightestStretch } from '../shared/ground';
import type { RegionId, ServiceId, SiteId } from '../shared/ids';
import { averageOpeningWeek, nobodyWorse, relievedTo, weekPerCrew } from '../shared/opening';
import type { Quantity } from '../shared/terms';
import type { ShortageCard, WorldState } from '../shared/state';
import type { StageDef } from '../shared/works';
import { alertsOf, loadingAt } from './alerts';
import { theTrain } from './asks';
import { buildRows, groundUnder } from './ground';
import { booked, cards, cardsFor, compare, deskOf, holds, inStore, kitValues, loadIn, localRegions, longestWeek, openKitsLeft, planned, receiptIn, routeOf, seed, serviceOf, shownTrain, skilled, stalls, thisRound, unpaid, voteIf, waitsBehind, yearStart } from './look';
import { inGame, MENUS, type Env, type Game, type Menu, type Model } from './model';
import { doesOf, outlooks, sayOf, spanOf, whenOf, type Outlook } from './outlook';
import { mark, TERMS, type TermKey } from './terms';
import { effectLine } from './views/things';
import { statusLine } from './views/legend';
import { conditionLine } from './views/menus';
import { basisWord, forced } from './views/plan';
import { MENU_NAMES } from './views/strip';
import type { Focus } from './vnode';
import {
  cap, count, fallbackLine, fig, goodName, goods, goodsList, groupName, holderLine, kitOrCropReason, linkLine, list, orderTitle, pathName, peopleFed, plotName, plural, projectName, reasonLine, regionName, roman, roundName, serviceName,
  siteName, stallLine, standingName, STAGES, stretchName, techniqueName, termsLine, theSeat, thingLine, uncap,
} from './words';

/** One tooltip in words, with its marks still in them. */
export interface Told { title: string; what: string; now: string[]; then: string | null; press: string | null }
type Part = Partial<Pick<Told, 'title' | 'what' | 'then'>> & { now?: (string | null | false | undefined)[] };

interface Ctx { env: Game; m: Model; w: WorldState; own: readonly RegionId[]; i: number; start: number }
/** As many reasons as can be read at one look. */
const MOST = 3;

const stop = (s: string): string => (/[.?!]$/.test(s) ? s : `${s}.`);
const at = (c: Ctx, round: number): string => (round <= c.env.state.clock.round ? 'now' : `in ${yearOf(c.env.scenario.length, round) === yearOf(c.env.scenario.length, c.env.state.clock.round) ? `round ${roman(roundOfYear(c.env.scenario.length, round))}` : roundName(c.env.scenario.length, round)}`);

/** The planner's own chain for a shortage, from the need to where it starts. */
function cardLines(c: Ctx, card: ShortageCard | undefined): string[] {
  if (!card) return [];
  const names = { ...c.env, state: c.w };
  const last = card.chain.length - 1;
  const rests = (card.restsOn ?? []).flatMap((r) => outlooks(c.env).filter((o) => o.now.condition === r.condition && o.now.round === r.round));
  return [
    `${cap(goods(c.env, card.short, card.good))} ${mark('short', 'short')} in ${regionName(c.env, card.region)} ${at(c, card.round)}.`,
    ...card.chain.map((l, n) => { const x = linkLine(names, l); return `${n === last ? 'It starts here: ' : ''}${n === last ? uncap(x.what) : x.what}${x.figure ? `, ${x.figure}` : ''}.`; }).slice(-3),
    ...rests.slice(0, 1).map((o) => `This counts on the ${mark(`forecast:${o.key}`, 'forecast')} for ${whenOf(c.env, o.now.round)}: ${uncap(sayOf(o))}.`),
  ];
}
const firstCard = (c: Ctx, good: number): ShortageCard | undefined => cards(c.env, c.m).find((x) => x.good === good && c.own.includes(x.region));

function pathLines(c: Ctx, paths: readonly number[], what: 'slots' | 'seats', i = c.i): string[] {
  return paths.map((p) => {
    const b = booked(c.env, c.w, p as never, c.start, i);
    const [used, open] = what === 'slots' ? [b.slots, b.openSlots] : [b.seats, b.openSeats];
    const tight = what === 'slots' && c.w.works ? tightestStretch(c.env.scenario, c.w.works.stretches, p as never) : null;
    const broken = tight && c.w.works!.stretches[tight.stretch]!.damage;
    return `${pathName(c.env, p)}: ${fig(used)} of ${fig(open)} booked${tight ? `, narrowest at ${stretchName(c.env, tight.stretch)}` : ''}${broken ? `, where the line is damaged and ${fig(broken)} fewer can pass` : ''}.`;
  });
}

/** What one of a unit is, where the scenario's words for it say more than the name of the unit. A unit with an entry of its own is told there. */
function unitLine(g: { name: string; unit: string; short?: string }, named = false): string | null {
  if (!g.short || (!named && isTerm(g.short))) return null;
  const one = named ? `A ${g.short} of ${uncap(g.name)}` : `One ${g.short}`;
  if (g.unit.startsWith(`${g.short} of `)) return `${one} is ${g.unit.slice(g.short.length + 4)}.`;
  return !named && /^(a|an|the) /.test(g.unit) ? `${one} is ${g.unit}.` : null;
}

function good(c: Ctx, id: number): Part {
  const { env, w, own, i, start } = c;
  const g = env.scenario.goods[id];
  if (!g) return {};
  const card = cardLines(c, firstCard(c, id));
  const now: string[] = [];
  if (g.source === 'freightSlots' || g.source === 'passengerSeats') {
    now.push(...pathLines(c, env.scenario.paths.filter((p) => p.ends.some((e) => own.includes(e))).map((p) => p.id), g.source === 'freightSlots' ? 'slots' : 'seats'));
  } else if (g.source === 'trainedShifts') {
    for (const r of own) {
      const k = skilled(env, w, r, g.id, i);
      now.push(`${regionName(env, r)}: ${fig(k.asked)} asked for, ${fig(k.have)} to give.`);
      const skills = env.scenario.skills.filter((s) => s.good === g.id).map((s) => s.id);
      const users = w.planned.runs.filter((x) => env.scenario.sites[x.site]!.region === r && (x.byRound[i] ?? 0) > 0 && env.scenario.processes[x.process]!.shifts.some((s) => s.skill !== null && skills.includes(s.skill)));
      if (users.length > 0) now.push(`They are needed for: ${list([...new Set(users.map((x) => uncap(env.scenario.processes[x.process]!.name)))])}.`);
    }
  } else if (g.meansOfProduction && g.onSheet) {
    now.push(`${plural(openKitsLeft(env, w), 'kit')} still to come.`);
    for (const o of w.orders) if (o.terms.kind === 'kit' && o.status !== 'ended' && (o.lastRound === null || o.lastRound >= env.state.clock.round)) now.push(`${o.title}, ready ${at(c, o.firstRound)}: ${o.terms.site === null ? 'nobody has decided where it goes' : `goes to ${siteName(env, o.terms.site)}`}.`);
  } else if (g.lasts === 'stored') {
    for (const r of own) {
      const s = inStore(env, w, r, g.id);
      now.push(`${regionName(env, r)}: ${fig(s.stock)} in store${s.held > 0 ? `, ${fig(s.held)} of it held in ${mark('reserve', 'reserve')}` : ''}.`);
    }
    for (const o of w.orders) {
      const t = o.terms;
      if (t.kind !== 'delivery' || t.good !== g.id || !holds(o, start + i) || (t.byRound[i] ?? 0) === 0) continue;
      if (own.includes(t.from) !== own.includes(t.to)) now.push(`This round ${goods(env, t.byRound[i]!, g.id)} ${t.byRound[i] === 1000 ? 'is' : 'are'} to ${own.includes(t.from) ? `leave for ${regionName(env, t.to)}` : `come from ${regionName(env, t.from)}`}: ${mark(`order:${o.id}`, o.title)}.`);
    }
  } else {
    for (const u of w.planned.finalUses.filter((x) => x.good === g.id && own.includes(x.region))) now.push(`${regionName(env, u.region)}: the plan gives ${goods(env, u.perRound, g.id)} a round.`);
    const made = w.planned.runs.filter((r) => own.includes(env.scenario.sites[r.site]!.region)).flatMap((r) => { const p = env.scenario.processes[r.process]!; const out = p.outputs.find((q) => q.good === g.id); const v = out ? Math.round(((r.byRound[i] ?? 0) * out.amount) / 1000) : 0; return v > 0 ? [`${uncap(p.name)} ${fig(v as Fixed)}`] : []; });
    if (made.length > 0) now.push(`Planned this round: ${list(made)}.`);
  }
  return { title: g.name, now: [g.source === 'freightSlots' || g.source === 'passengerSeats' || g.source === 'trainedShifts' ? null : unitLine(g), ...(card.length > 0 ? card : now)] };
}

function stock(c: Ctx, id: number): Part {
  const { env, w } = c;
  const s = env.scenario.stocks[id];
  const x = env.state.stocks[id];
  if (!s || !x) return {};
  const toWin = env.scenario.win.conditions.some((k) => k.kind === 'insideLimits' && k.stocks.includes(s.id));
  const limit = toWin ? `${TERMS[s.counts === 'level' ? 'groundwater' : 'carbon'].then} ${mark('win', 'To win')}, ${s.counts === 'level' ? `it may fall ${fig(s.limit)} m at most` : `no more than ${fig(s.limit)} may be used in a year`}.` : null;
  if (s.counts !== 'level') return { title: s.name, now: [`${fig(x.level)} of ${fig(s.limit)} used this year.`], ...(limit ? { then: limit } : {}) };
  const draws = w.planned.runs.map((r) => ({ p: env.scenario.processes[r.process]!, v: r.byRound.reduce((a, b) => a + b, 0) })).flatMap(({ p, v }) => p.ecology.filter((e) => e.stock === s.id).map((e) => ({ name: p.name, v: Math.round((v * e.amount) / 1000) }))).filter((d) => d.v !== 0).sort((a, b) => b.v - a.v);
  return {
    now: [`It has fallen ${fig(x.level)} m. The limit is ${fig(s.limit)} m.`, ...draws.slice(0, 3).map((d) => `${d.name}: ${d.v > 0 ? 'takes' : 'gives back'} ${fig(Math.abs(d.v) as Fixed)} m a year as planned.`),
      ...outlooks(env).filter((o) => o.worst.effects.some((e) => (e.kind === 'draw' || e.kind === 'recharge') && e.stock === s.id)).slice(0, 1).map((o) => `${mark(`forecast:${o.key}`, 'Forecast')} for ${whenOf(env, o.now.round)}: ${uncap(sayOf(o))}.`),
      s.before ? `Before the start it fell about ${fig(s.before.perYear)} m a year.` : null],
    ...(limit ? { then: limit } : {}),
  };
}

function week(c: Ctx, id: number): Part {
  const { env, w } = c;
  const g = env.scenario.groups[id];
  if (!g) {
    const x = longestWeek(w);
    return { now: x ? [`The longest is ${fig(x.shifts)} shifts: ${groupName(env, x.group)}, ${x.sex}.`] : [], ...(nobodyWorse(env.scenario) ? { then: `${TERMS.week.then} ${mark('win', 'To win')}, nobody may work more at the end than at the start.` } : {}) };
  }
  const opened = weekPerCrew(g.week, g.crews);
  const now: string[] = [];
  for (const sex of ['women', 'men'] as const) {
    if (g.crews[sex] === 0) continue;
    const week = w.groups[g.id]!.week.filter((l) => l.sex === sex);
    const each = (kinds: (l: (typeof week)[number]) => boolean): string => fig(div(sum(week.filter(kinds).map((l) => l.shifts)), g.crews[sex]));
    now.push(`${cap(sex)}: ${fig(w.groups[g.id]!.weekPerCrew[sex])} shifts for each crew, ${each((l) => l.kind === 'assigned')} ${mark('paid', 'paid')} and ${each((l) => l.kind !== 'assigned')} ${mark('unpaid', 'unpaid')}. At the start it was ${fig(opened[sex])}.`);
    const places = week.filter((l) => l.kind === 'assigned' && l.shifts > 0).sort((a, b) => b.shifts - a.shifts).slice(0, 2).map((l) => `${fig(l.shifts)} ${l.project !== undefined ? `on ${projectName({ ...env, state: w }, l.project)}` : `at ${siteName(env, l.site ?? -1)}`}`);
    if (places.length > 0) now.push(`Their paid shifts, largest first: ${list(places)}.`);
  }
  const aims = (['women', 'men'] as const).flatMap((sex) => { const to = relievedTo(env.scenario, g.id, sex); return to === null ? [] : [`${mark('win', 'To win')}, the week of the ${sex} here can be ${fig(to)} at most.`]; });
  return { title: `${g.name}: the week`, now, then: `${TERMS.week.then} ${aims.join(' ') || (nobodyWorse(env.scenario) ? `${mark('win', 'To win')}, nobody may work more at the end than at the start.` : `${mark('win', 'To win')}, a week may grow to ${fig(averageOpeningWeek(env.scenario))} at most, or stay as long as it was.`)}` };
}

const cost = (env: Game, stages: readonly StageDef[], each = ''): string[] => stages.map((s) => `${s.name}: ${[...s.goods.map((q) => goods(env, q.amount, q.good) + each), s.shifts.length > 0 ? `${fig(sum(s.shifts.map((x) => x.shifts)))} ${mark('shift', 'shifts')} a week` : '', plural(s.rounds, 'round')].filter(Boolean).join(', ')}.`);
const flow = (env: Game, all: readonly Quantity[]): string => list(all.map((q) => goods(env, q.amount, q.good)));

function order(c: Ctx, id: number, i: number | null = null): Part {
  const { env, w, start } = c;
  const o = w.orders.find((x) => x.id === id);
  if (!o) return {};
  const t = o.terms;
  if (i !== null && (t.kind === 'delivery' || t.kind === 'travel')) {
    const was = env.state.orders.find((x) => x.id === o.id)?.terms;
    const before = was && 'byRound' in was ? was.byRound[i] ?? 0 : null;
    const r = receiptIn(env.state, o.id, start + i);
    const l = loadIn(env, o, start, i);
    const behind = waitsBehind(env, w, t.service, start, i);
    return {
      title: `${o.title}, round ${roman(i + 1)}`, what: `${TERMS.amount.what} ${cap(regionName(env, t.from))} sends it to ${regionName(env, t.to)} by ${theTrain(env, t.service)}.`, now: [
        r ? `${fig(r.sent)} sent, ${fig(r.received)} received${r.receivedLate > 0 ? `, ${fig(r.receivedLate)} late` : ''}.` : `${fig(t.byRound[i] ?? (0 as Fixed))} planned${before !== null && before !== t.byRound[i] ? `. It is ${fig(before as Fixed)} until you send your ${mark('draft', 'draft')}` : ''}.`,
        `It is ${mark(forced(o) ? 'compulsory' : 'signature', uncap(basisWord(o)))}.`,
        ...(r || l.slots === 0 ? [] : pathLines(c, routeOf(env, w, t.service), 'slots', i)), !r && behind ? `The train ${mark('goes-first', 'gives way')} to ${theTrain(env, behind.behind)}, so its last load comes a round late.` : null,
      ],
    };
  }
  const signed = [o.giver, ...(o.recipient !== null && o.recipient !== o.giver ? [o.recipient] : [])];
  return { title: o.title, now: [stop(termsLine(env, t)), `It is ${mark(forced(o) ? 'compulsory' : 'signature', uncap(basisWord(o)))}. ${signed.map((s) => `${cap(theSeat(env, s))} ${o.signedBy.includes(s) ? 'has signed' : 'has not signed'}`).join('. ')}.`, o.why ? kitOrCropReason(env, o.why) : null] };
}

function train(c: Ctx, id: number): Part {
  const { env, w, i, start } = c;
  const s = env.scenario.services[id];
  if (!s) return {};
  const now = w.services[id]!;
  const loads = w.orders.filter((o) => serviceOf(o) === s.id).map((o) => loadIn(env, o, start, i));
  const live = env.state.works?.trains.find((t) => t.service === s.id);
  const behind = live?.status === 'held' && live.behind !== null ? { behind: live.behind } : waitsBehind(env, w, s.id, start, i);
  return { title: s.name, now: [
    `${cap(regionName(env, s.from))} to ${regionName(env, s.to)}, by ${list(routeOf(env, w, s.id).map((p) => pathName(env, p)))}.`,
    now.runs ? `It leaves in the ${mark(`departure:${id}`, uncap(env.scenario.rules.windows[now.window] ?? ''))} and ${mark(`goes-first:${id}`, now.priority ? 'goes first' : 'gives way')} on a shared line.` : 'It does not run this year.',
    s.freightSlots > 0 ? `This round: ${fig(sum(loads.map((l) => l.slots)))} of ${fig(s.freightSlots)} loads booked.` : null, s.passengerSeats > 0 ? `This round: ${fig(sum(loads.map((l) => l.seats)))} of ${fig(s.passengerSeats)} seats booked.` : null,
    behind ? `It waits behind ${theTrain(env, behind.behind)}.` : null,
  ] };
}
/** The trains that share a line and an hour with one. */
function rivals(c: Ctx, id: number): string[] {
  const { env, w } = c;
  const mine = w.services[id];
  if (!mine) return [];
  const way = routeOf(env, w, id as ServiceId);
  const same = env.scenario.services.filter((s) => s.id !== id && w.services[s.id]!.runs && w.services[s.id]!.window === mine.window && routeOf(env, w, s.id).some((p) => way.includes(p)));
  return [`${cap(theTrain(env, id as ServiceId))} leaves in the ${uncap(env.scenario.rules.windows[mine.window] ?? '')}.`, same.length === 0 ? 'No other train on its lines leaves then.' : `${same.length === 1 ? 'Another train leaves' : 'Other trains leave'} then on the same line: ${list(same.map((s) => `${uncap(s.name)}, which ${w.services[s.id]!.priority ? 'goes first' : 'gives way'}`))}.`];
}

const forecastPart = (c: Ctx, o: Outlook): Part => ({
  title: `${o.def.name}, ${whenOf(c.env, o.now.round)}`,
  now: [spanOf(o), o.now.step === null ? `The worst is ${sayOf(o).split(', ').pop()}.` : 'It has come.', ...doesOf(c.env, o.worst).map(stop), o.mine ? 'It would touch your district or your trains.' : o.at ? 'It would not touch your district or your trains.' : null],
});

function compared(c: Ctx, row: 'needsMissed' | 'longestWeek' | 'reserves' | 'losesShift'): (string | null)[] {
  const x = compare(c.env, null);
  if (!x) return ['The figures are still being worked out.'];
  const { env } = c;
  if (row === 'needsMissed') return [`With no change: ${fig(x.needsMissed)}.`, ...cardLines(c, env.state.shortages[0])];
  if (row === 'reserves') return [`With no change: ${goodsList(env, x.reserves) || 'nothing'}.`];
  if (row === 'losesShift') return x.losesShift.length === 0 ? ['With no change nobody works more.'] : x.losesShift.map((l) => `With no change: ${groupName(env, l.group)}, ${l.sex}, ${fig(l.shifts)} more.`);
  const top = longestWeek(env.state);
  return [`With no change: ${fig(x.longestWeek)}.`, top ? `Now it is ${mark(`week:${top.group}`, groupName(env, top.group))}, ${top.sex}, with ${fig(top.shifts)}.` : null];
}

/** What is known of each entry. The numbers are those that follow its key. */
const NOW: Partial<Record<TermKey, (c: Ctx, a: number, b: number, d: number, rest: string[]) => Part>> = {
  carbon: (c) => { const s = c.env.scenario.stocks.find((x) => x.counts === 'yearlyBudget'); return s ? { ...stock(c, s.id), title: TERMS.carbon.title } : {}; },
  seed: (c) => {
    const own = seed(c.env, c.w, c.own);
    const all = own.length > 0 ? own : seed(c.env, c.w, c.env.scenario.regions.map((r) => r.id));
    return { now: all.map((s) => `${siteName(c.env, s.site)}: ${fig(s.held)} kept, ${fig(s.sown)} in the ground, of ${fig(s.whole)}.`) };
  },
  unpaid: (c) => {
    const { env, w, own } = c;
    const of = (g: number, state: WorldState['groups'][number]['week']): Fixed => sum(state.filter((l) => l.kind !== 'assigned').map((l) => l.shifts));
    const total = (when: 'now' | 'opening', sex: 'women' | 'men'): Fixed => unpaid(env, when, w, own, sex);
    return { now: [`Women ${fig(total('now', 'women'))} shifts a week, men ${fig(total('now', 'men'))}. At the start: ${fig(total('opening', 'women'))} and ${fig(total('opening', 'men'))}.`,
      ...env.scenario.groups.filter((g) => own.includes(g.region)).map((g) => ({ g, now: of(g.id, w.groups[g.id]!.week), was: of(g.id, g.week) })).filter((x) => x.now > 0 || x.was > 0).sort((a, b) => b.now - a.now).slice(0, 4).map(({ g, now, was }) => `${mark(`week:${g.id}`, g.name)}: ${fig(now)}${now === was ? '' : `, ${fig(Math.abs(now - was) as Fixed)} ${now < was ? 'fewer' : 'more'} than at the start`}.`)] };
  },
  round: (c) => ({ now: [`This is ${roundName(c.env.scenario.length, c.env.state.clock.round)}${c.env.scenario.length.years === null ? '' : `, of ${plural(c.env.scenario.length.years, 'year')}`}.`,
    ...outlooks(c.env).filter((o) => o.now.round === c.env.state.clock.round).slice(0, 3).map((o) => `${mark(`forecast:${o.key}`, o.def.name)}: ${uncap(sayOf(o))}.`)] }),
  load: (c) => ({ now: c.env.scenario.goods.filter((g) => g.onSheet && g.short === 'load').map((g) => unitLine(g, true)) }),
  crew: (c) => ({ now: [`One crew is ${c.env.scenario.rules.crewSize} people.`] }),
  shift: (c) => ({ now: [`One shift is ${fig(c.env.scenario.rules.shiftHours)} hours.`] }),
  week: (c, g) => week(c, g),
  paid: (c) => ({ now: c.env.scenario.groups.filter((g) => c.own.includes(g.region)).slice(0, 5).map((g) => `${g.name}: ${fig(sum(c.w.groups[g.id]!.week.filter((l) => l.kind === 'assigned').map((l) => l.shifts)))} ${mark('shift', 'shifts')} a week.`) }),
  'week-limit': (c, g) => { const l = c.w.planned.limits.find((x) => x.kind === 'week' && x.group === g); return { now: [l?.kind === 'week' ? `${groupName(c.env, g)}: ${fig(l.shifts)} for each crew.` : 'No limit is set.'] }; },
  win: (c) => ({ now: c.env.scenario.win.conditions.map((k) => stop(conditionLine(c.env, k))) }),
  delegation: (c, id) => { const s = c.env.scenario.seats[id]; const x = c.env.state.seats[id]; return s && x ? { title: s.name, now: [s.gives, s.contradiction, x.control === 'player' ? 'A player leads it.' : 'A bot leads it.'] } : {}; },

  reserve: (c, site, g, _, [purpose]) => {
    const all = c.env.scenario.sites.filter((s) => (Number.isNaN(site) ? c.own.includes(s.region) : s.id === site)).flatMap((s) => c.w.sites[s.id]!.reserves.filter((r) => (Number.isNaN(g) || r.good === g) && (!purpose || r.purpose === purpose)).map((r) => ({ s, r, was: s.reserves.find((x) => x.good === r.good && x.purpose === r.purpose)?.amount ?? r.amount })));
    return { now: all.length === 0 ? ['Nothing is held back here now.'] : all.map(({ s, r, was }) => `${s.name}: ${goods(c.env, r.amount, r.good)}${was > r.amount ? `, ${fig(was)} at the start` : ''}, kept ${{ seed: `as ${mark('seed', 'seed')}`, emergency: 'for an emergency', working: 'to keep the work going' }[r.purpose]}.`) };
  },
  stored: (c) => ({ now: c.env.scenario.goods.filter((g) => g.lasts === 'stored' && g.onSheet && !g.meansOfProduction).flatMap((g) => c.own.map((r) => `${regionName(c.env, r)}: ${goods(c.env, inStore(c.env, c.w, r, g.id).stock, g.id)}.`)) }),
  used: (c, region, g) => ({ now: needsLines(c, region, g, 'perRound', c.w.planned.finalUses.find((u) => u.region === region && u.good === g)?.perRound) }),
  floor: (c, region, g) => ({ now: needsLines(c, region, g, 'floor', c.w.planned.floors.find((u) => u.region === region && u.good === g)?.perRound) }),
  free: (c, region, g) => (Number.isNaN(g) ? {} : { title: goodName(c.env, g), now: [c.w.goods[g]?.freeIn.includes(region as RegionId) ? `Free to all in ${regionName(c.env, region)}.` : `${mark('work-done', 'Shared by work done')} in ${regionName(c.env, region)}.`] }),
  short: (c, region, g, i) => {
    const all = cards(c.env, c.m);
    const card = Number.isNaN(region) ? all[0] : all.find((x) => x.region === region && x.good === g && x.round === yearStart(c.env, c.m) + i);
    const over = `the next ${plural(c.env.scenario.rules.previewRounds, 'round')}`;
    return { now: card ? cardLines(c, card) : [`Nobody goes without in ${over}.`] };
  },
  work: (c, site, process, i) => {
    const { env, w } = c;
    const p = env.scenario.processes[process];
    if (!p || !env.scenario.sites[site]) return { now: [] };
    const each = sum(p.shifts.map((s) => s.shifts));
    const runs = (n: number): Fixed => (w.planned.runs.find((r) => r.site === site && r.process === n)?.byRound[i] ?? 0) as Fixed;
    const asked = Math.round(w.planned.runs.filter((r) => r.site === site).reduce((a, r) => a + (sum(env.scenario.processes[r.process]!.shifts.map((s) => s.shifts)) * (r.byRound[i] ?? 0)) / 1000, 0)) as Fixed;
    const given = sum(w.groups.flatMap((g) => g.week.filter((l) => l.kind === 'assigned' && l.site === site).map((l) => l.shifts)));
    return { title: p.name, what: `${TERMS.work.what} This is done at ${siteName(env, site)}.`, now: [
      `Round ${roman(i + 1)}: ${fig(runs(process))} times.`, p.inputs.length > 0 ? `Doing it once takes ${flow(env, p.inputs)}.` : null, p.outputs.length > 0 ? `Doing it once gives ${flow(env, p.outputs)}.` : null,
      each > 0 ? `Doing it once takes ${fig(each)} ${mark('shift', 'shifts')} a week. All the work here asks for ${fig(asked)}, and ${fig(given)} are assigned.` : null,
      ...p.ecology.map((e) => { const s = env.scenario.stocks[e.stock]!; return `${s.counts === 'level' ? mark('groundwater', 'Groundwater') : s.name}: once ${e.amount > 0 ? 'takes' : 'gives back'} ${fig(Math.abs(e.amount) as Fixed)}${s.counts === 'level' ? ' m' : ''}.`; }),
    ] };
  },
  'one-more': (c) => { const x = cards(c.env, c.m)[0]; return { now: x ? [`One more would give ${goods(c.env, x.oneMore.worth, x.oneMore.good)}.`] : [] }; },
  forecast: (c, condition, round) => {
    const all = outlooks(c.env);
    const o = all.find((x) => x.now.condition === condition && x.now.round === round);
    if (o) return forecastPart(c, o);
    return { now: all.length === 0 ? ['Nothing is forecast now.'] : all.slice(0, 4).map((x) => `${mark(`forecast:${x.key}`, cap(whenOf(c.env, x.now.round)))}: ${uncap(sayOf(x))}.`) };
  },
  draft: (c, d) => {
    const desk = c.m.desks[d as 0 | 1] ?? deskOf(c.m);
    const missing = goodsList(c.env, cardsFor(c.env, desk).map((x) => ({ good: x.good, amount: x.shortInAll })));
    return { title: `Draft ${desk.name}`, now: [desk.commands.length === 0 ? 'It has no changes.' : `It has ${plural(desk.commands.length, 'change')}.`, `With it, ${missing === '' ? 'nothing' : missing} would be ${mark('short', 'short')} over the next ${plural(c.env.scenario.rules.previewRounds, 'round')}.`] };
  },
  send: (c) => ({ now: [`${plural(deskOf(c.m).commands.length, 'change')} to send.`] }),
  ready: (c) => { const late = c.env.state.seats.filter((s) => s.readyStage !== c.env.state.clock.stage); return { now: [late.length === 0 ? 'Every delegation is ready.' : `Not ready yet: ${list(late.slice(0, 5).map((s) => theSeat(c.env, s.id)))}${late.length > 5 ? ` and ${late.length - 5} more` : ''}.`] }; },
  speed: (c) => ({ now: [c.env.state.clock.phase === 'dispatch' ? c.env.state.clock.speed === 0 ? 'The game is paused.' : 'The trains are running.' : 'The clock is stopped.'] }),
  emergency: (c, p) => { const d = c.env.scenario.powers[p]; const s = c.env.state.powers[p]; return d && s ? { title: d.name, now: [s.status === 'inForce' ? 'It is in force.' : s.status === 'expired' ? 'Its time is over, and it has not been ended.' : 'It is not in use.'], then: d.delayedCost || TERMS.emergency.then } : {}; },
  alert: (c, _a, _b, _d, rest) => {
    const a = alertsOf(c.env).find((x) => x.key === rest.join(':'));
    if (!a) return { now: [] };
    const { card, about } = a;
    const lines = card?.kind === 'shortage' ? cardLines(c, card.of === 'stalls' ? stalls(c.env, c.m).find((x) => x.project === card.index || x.chain.some((l) => l.kind === 'project' && l.project === card.index)) : c.env.state.shortages[card.index])
      : card?.kind === 'forecast' ? forecastPart(c, outlooks(c.env).find((o) => o.now.condition === card.condition && o.now.round === card.round)!).now
        : card?.kind === 'order' ? order(c, card.order).now : card?.kind === 'receipt' ? NOW.receipt!(c, card.receipt, NaN, NaN, []).now
          : card?.kind === 'loading' ? NOW.loading!(c, card.ground, NaN, NaN, []).now : about.stock !== null ? stock(c, about.stock).now : a.at.kind === 'service' ? train(c, a.at.service).now : [];
    return { title: a.words.replace(/\.$/, ''), now: [a.under ? stop(a.under) : null, ...(lines ?? [])] };
  },

  order: (c, o) => order(c, o),
  amount: (c, o, i) => order(c, o, Number.isNaN(i) ? null : i),
  signature: (c, o) => { const { title, now } = order(c, o); return title ? { now: [title + '.', ...(now ?? []).slice(1, 2)] } : {}; },
  compulsory: (c) => { const all = c.w.orders.filter((o) => forced(o) && o.status !== 'ended'); return { now: [all.length === 0 ? 'No order is compulsory now.' : `Compulsory now: ${list(all.slice(0, 4).map((o) => mark(`order:${o.id}`, o.title)))}.`], ...(c.env.scenario.win.conditions.some((k) => k.kind === 'deliveriesVoluntary') ? { then: `${TERMS.compulsory.then} ${mark('win', 'To win')}, none may be left.` } : {}) }; },
  receipt: (c, id) => {
    const r = c.env.state.receipts.find((x) => x.id === id);
    return r ? { now: [`${goodName(c.env, r.good)}, ${roundName(c.env.scenario.length, r.round)}: ${fig(r.ordered)} ordered, ${fig(r.sent)} sent, ${fig(r.received)} received${r.receivedLate > 0 ? `, ${fig(r.receivedLate)} late` : ''}.`,
      r.sent > r.received + r.receivedLate ? `${fig((r.sent - r.received - r.receivedLate) as Fixed)} not accounted for. ${r.finding ? '' : r.teamSent ? 'A work team is on its way.' : 'Nobody knows yet where it went.'}`.trim() : null] } : {};
  },
  train: (c, s) => train(c, s),
  departure: (c, s) => ({ now: rivals(c, s) }),
  'goes-first': (c, s) => ({ now: rivals(c, s) }),
  runs: (c, s) => ({ now: c.w.services[s] ? [`${serviceName(c.env, s)}: ${c.w.services[s]!.runs ? 'runs' : 'does not run'}.`] : [] }),
  route: (c, s) => ({ now: c.w.services[s] ? pathLines(c, routeOf(c.env, c.w, s as ServiceId), 'slots') : [] }),
  line: (c) => ({ now: pathLines(c, c.env.scenario.paths.filter((p) => p.ends.some((e) => c.own.includes(e))).map((p) => p.id), 'slots') }),
  loading: (c, ground) => {
    const region = c.env.scenario.map?.grounds[ground]?.region ?? c.own[0];
    const l = region === undefined ? null : loadingAt(c.env, region, c.start, c.w);
    return { now: l ? [`${regionName(c.env, region!)} can load and unload ${fig(l.can)} loads a round.`, `Booked this year: ${l.rounds.map((v, i) => `${fig(v)} in round ${roman(i + 1)}`).join(', ')}.`] : [] };
  },
  request: (c) => {
    const n = c.env.state.services.reduce((a, s) => a + (s.asks ?? []).filter((x) => x.answer === undefined).length, 0) + (c.env.state.works?.projects.reduce((a, p) => a + p.asks.length, 0) ?? 0);
    return { now: [n === 0 ? 'No request is waiting for an answer.' : `${cap(plural(n, 'request'))} ${n === 1 ? 'is' : 'are'} waiting for an answer.`] };
  },
  spare: (c) => {
    const x = spareOutlook(c.env.scenario, c.w);
    return { now: x ? [`Other cities need food for ${peopleFed(c.env, x.need)} for a year. ${cap(peopleFed(c.env, x.sent))} so far, ${peopleFed(c.env, (x.sent + x.planned) as Fixed)} by the end as planned.`, `The store has ${fig(x.held)} loads.`] : [], ...(c.env.scenario.win.conditions.some((k) => k.kind === 'othersFed') ? { then: `${TERMS.spare.then} ${mark('win', 'To win')}, the other cities must have had what they need.` } : {}) };
  },

  build: (c, _a, _b, _d, [menu]) => {
    const all = MENUS.includes(menu as Menu) && c.env.scenario.map && c.w.works ? buildRows(c.env, c.m, menu as Menu, null, groundUnder(c.env, c.env.cursor)) : [];
    return { ...(menu !== undefined && menu in MENU_NAMES ? { title: MENU_NAMES[menu as Menu] } : {}), now: all.map((r) => `${r.name}: ${r.against === null ? 'it can be built here' : uncap(r.against)}.`) };
  },
  building: (c, id, _b, _d, [, type]) => {
    const { env, w } = c;
    const b = w.works?.buildings.find((x) => x.id === id);
    const def = env.scenario.map?.buildingTypes[b ? b.type : Number(type)];
    if (!def) return {};
    if (!b) return { title: def.name, what: def.note, now: [...cost(env, def.stages), def.kit ? `It needs a ${mark('kits', 'machine kit')} for its last stage.` : null, ...def.uses[0]!.effects.map((e) => stop(effectLine(env, e)))], then: null };
    return { title: standingName(env, b.id), what: def.note, now: [b.idle ? { shut: 'It is shut.', noCrew: 'It is idle: no crew is assigned to it.', noInputs: 'It is idle: the goods it works with have not come.', comingDown: 'It is being taken down.' }[b.idle] : b.use === null ? 'It is shut.' : `It is in use: ${uncap(def.uses[b.use]!.name)}.`, ...(b.use === null ? [] : def.uses[b.use]!.effects.map((e) => stop(effectLine(env, e))))], then: TERMS.building.what + ' ' + TERMS.building.then };
  },
  project: (c, id) => {
    const { env, w } = c;
    const p = w.works?.projects.find((x) => x.id === id);
    if (!p) return {};
    const card = stalls(env, c.m).find((x) => x.project === p.id || x.chain.some((l) => l.kind === 'project' && l.project === p.id));
    const given = sum(w.groups.flatMap((g) => g.week.filter((l) => l.project === p.id).map((l) => l.shifts)));
    return { title: cap(projectName({ ...env, state: w }, p.id)), now: [stop(cap(statusLine(env, p))), `${fig(given)} ${mark('shift', 'shifts')} a week are assigned to it.`, p.stalled && p.status !== 'stalled' ? stop(cap(stallLine(env, p.stalled))) : null, ...cardLines(c, card)] };
  },
  plot: (c, id) => {
    const p = c.env.scenario.map?.plots[id];
    return p ? { title: plotName(c.env, p.id), now: [`${holderLine(c.env, p.holder)}.`, p.serves.length === 0 ? 'Nobody lives near enough to use a building here.' : `Near enough to use a building here: ${list(p.serves.map((g) => uncap(groupName(c.env, g))))}.`, ...p.yields.map((x) => `Each square now gives ${fig(x.runs)} of "${uncap(c.env.scenario.processes[x.process]!.name)}" a round.`)] } : {};
  },
  site: (c, id) => {
    const s = c.env.scenario.sites[id];
    if (!s) return {};
    const stockHere = (c.w.reported.stock[id] ?? []).filter((q) => q.amount > 0);
    const runs = c.w.planned.runs.filter((r) => r.site === id && (r.byRound[c.i] ?? 0) > 0);
    const crews = c.w.groups.flatMap((g) => { const v = sum(g.week.filter((l) => l.kind === 'assigned' && l.site === id).map((l) => l.shifts)); return v > 0 ? [`${mark(`week:${g.id}`, groupName(c.env, g.id))} ${fig(v)}`] : []; });
    return { title: s.name, now: [`In store: ${stockHere.length === 0 ? 'nothing' : list(stockHere.map((q) => goods(c.env, q.amount, q.good)))}.`, runs.length > 0 ? `This round: ${list(runs.map((r) => uncap(c.env.scenario.processes[r.process]!.name)))}.` : null, crews.length > 0 ? `Shifts a week: ${list(crews)}.` : 'Nobody is assigned here.'] };
  },
  'line-work': (c, id) => { const x = c.env.scenario.map?.lineWorks[id]; return x ? { title: x.name, what: x.note, now: [...cost(c.env, x.stages, x.kind === 'siding' ? ` for each ${c.env.scenario.map!.grounds[0]?.cell ?? 100} m` : ''), x.loading > 0 ? `${fig(x.loading)} more loads a round can be ${mark('loading', 'loaded')}.` : null] } : {}; },

  technique: (c, site, id) => technique(c, site, id),
  'kit-place': (c, site, id) => {
    const x = technique(c, site, id);
    const v = kitValues(c.env)?.find((k) => k.site === site && k.technique === id);
    return { ...x, title: siteName(c.env, site), what: TERMS['kit-place'].what, now: [...(x.now ?? []), v ? `${mark('kit-worth', 'One more kit')} here: ${fig(v.needsMet)} needs met, ${fig(v.shifts)} shifts a week.` : null], then: TERMS['kit-place'].then };
  },
  congress: (c) => { const x = c.env.state.congress; return { now: x ? [`Session ${x.session} is meeting: ${uncap(STAGES[x.stage].name)}.`] : [c.env.state.pledges.length === 0 ? 'No promise has been made yet.' : `${plural(c.env.state.pledges.filter((p) => p.status === 'open').length, 'promise')} still to be kept.`] }; },
  stages: (c) => { const x = c.env.state.congress; return x ? { now: [`Now: ${uncap(STAGES[x.stage].name)}. ${STAGES[x.stage].task}`] } : {}; },
  dispute: (c) => { const d = c.env.state.congress?.dispute; return { now: d ? [`${mark(`order:${d.order}`, orderTitle(c.env, d.order))}.`, d.region !== null && d.dueRound !== null ? `${regionName(c.env, d.region)} may go short ${at(c, d.dueRound)}.` : 'Nobody goes short yet. This order is due soonest.', `${cap(theSeat(c.env, d.affected))} writes the first proposal.`] : [] }; },
  burden: (c, id) => { const d = c.env.state.congress?.drafts.find((x) => x.id === id); return d ? { now: d.terms.burdens.map((b) => `${cap(theSeat(c.env, b.seat))}: ${b.shifts > 0 ? `${fig(b.shifts)} shifts a week` : ''}${b.shifts > 0 && b.goods.length > 0 ? ' and ' : ''}${b.goods.length > 0 ? flow(c.env, b.goods) : ''}${b.shifts === 0 && b.goods.length === 0 ? 'no new shifts' : ''}, ${d.signedBy.includes(b.seat) ? 'signed' : 'not signed'}.`) } : {}; },
  vote: (c) => { const n = c.env.state.seats.filter((s) => s.votes).length; return { now: [`${n} delegations have a vote. ${cap(count(((Math.floor(n / 2) + 1) * 1000) as Fixed))} votes adopt a proposal.`] }; },
  'bot-vote': (c, seat) => {
    const x = c.env.state.congress;
    if (!x || Number.isNaN(seat)) return {};
    const which = x.stage === 'finalVote' || x.drafts.length < 2 ? 'finalVote' : 'draftVote';
    const v = voteIf(c.env, seat as never, which, null, null);
    return { title: `How ${theSeat(c.env, seat)} votes`, now: [`Its line: ${c.env.scenario.lines[c.env.state.seats[seat]!.line]!.name}.`, v ? `${reasonLine(v.reason)}.` : null] };
  },
  appeal: (c) => { const n = c.env.state.congress?.appeals.length ?? 0; return { now: [n === 0 ? 'No appeal is waiting.' : `${plural(n, 'appeal')} ${n === 1 ? 'is' : 'are'} waiting.`] }; },
  promise: (c, id) => { const p = c.env.state.pledges.find((x) => x.id === id); return { now: p ? [`${cap(theSeat(c.env, p.terms.giver))} to ${theSeat(c.env, p.terms.recipient)}: ${uncap(thingLine(c.env, p.terms.thing))}, by ${roundName(c.env.scenario.length, p.terms.dueRound)}.`, `${fig(p.received)} received so far.`, `If it is missed: ${uncap(fallbackLine(c.env, p.terms.fallback))}.`] : [c.env.state.pledges.length === 0 ? 'No promise has been made.' : `${plural(c.env.state.pledges.length, 'promise')} made so far.`] }; },
  prediction: (c) => ({ now: [c.env.state.theses.length === 0 ? 'No prediction is registered.' : `${plural(c.env.state.theses.length, 'prediction')} registered.`] }),
  'your-line': (c) => { const l = c.env.seat === null ? undefined : c.env.scenario.lines[c.env.state.seats[c.env.seat]!.line]; return { now: l ? [`${l.name}: ${l.argument}`, `Bots with this line change their mind when: ${uncap(l.changesMindWhen)}`] : [] }; },
  'needs-missed': (c) => ({ now: compared(c, 'needsMissed') }),
  'longest-week': (c) => ({ now: compared(c, 'longestWeek') }),
  reserves: (c) => ({ now: compared(c, 'reserves') }),
  longer: (c) => ({ now: compared(c, 'losesShift') }),
};

function needsLines(c: Ctx, region: number, g: number, what: 'perRound' | 'floor', value: Fixed | undefined): string[] {
  if (value === undefined) return [];
  return [`${regionName(c.env, region)}: ${goods(c.env, value, g)} a round.`, ...c.env.scenario.groups.filter((x) => x.region === region).flatMap((x) => x.needs.filter((n) => n.good === g && n[what] > 0).map((n) => `${x.name} ${what === 'floor' ? 'need at least' : 'need'} ${fig(n[what])}.`))];
}
function technique(c: Ctx, site: number, id: number): Part {
  const { env } = c;
  const t = env.scenario.techniques[id];
  if (!t) return {};
  const here = env.state.kits.find((k) => k.site === site && k.technique === id && k.status === 'inUse');
  return { title: techniqueName(env, id), now: [
    t.makes.need, ...t.weeks.filter((x) => x.change !== 0).slice(0, 3).map((x) => `${mark(`week:${x.group}`, groupName(env, x.group))}, ${x.sex}: ${fig(Math.abs(x.change) as Fixed)} shifts a week ${x.change < 0 ? 'fewer' : 'more'}.`),
    here ? `It gives ${Math.round(env.state.sites[site as SiteId]!.mastery.rate / 10)}% of its full output now.` : t.mastery.rounds > 0 ? `It gives ${Math.round(t.mastery.startRate / 10)}% of its full output at first, and all of it after ${plural(t.mastery.rounds, 'round')} with ${mark('training', 'trained')} crews.` : null,
  ] };
}

/** Entries whose cell says something more about pressing it than the entry does. */
const PRESS: ReadonlySet<TermKey> = new Set(['used', 'floor', 'reserve', 'seed', 'work', 'order', 'amount', 'kits', 'remedy', 'crop-choice', 'fitting', 'custody', 'spare', 'project', 'loading', 'technique', 'kit-place', 'emergency', 'promise', 'prediction', 'request', 'signature', 'receipt', 'site', 'delegation'] as TermKey[]);
export const isTerm = (key: string): key is TermKey => Object.hasOwn(TERMS, key);

/** Everything a tooltip says of what it was opened on, or null when it is about nothing the game knows. */
export function explain(env: Env, m: Model, ref: string, focus?: Focus): Told | null {
  const [key, ...rest] = ref.split(':') as [string, ...string[]];
  const [a, b, d] = [0, 1, 2].map((n) => (rest[n] === undefined || rest[n] === '' ? NaN : Number(rest[n]))) as [number, number, number];
  if (!isTerm(key)) return null;
  const term: { title: string; what: string; then?: string } = TERMS[key];
  let part: Part = {};
  if (inGame(env)) {
    const i = thisRound(env);
    const c: Ctx = { env, m, w: planned(env, m), own: localRegions(env), i, start: env.state.clock.round - i };
    const goodId = env.scenario.goods.find((g) => g.key === key)?.id;
    const stockId = env.scenario.stocks.find((s) => s.key === key)?.id;
    // Of the rest only words are left: which menu, which purpose.
    part = goodId !== undefined ? good(c, goodId) : stockId !== undefined ? stock(c, stockId) : NOW[key]?.(c, a, b, d, key === 'reserve' ? rest.slice(2) : rest) ?? {};
  } else if (key === 'delegation' && !Number.isNaN(a)) {
    const s = env.findScenario(env.scenarioKeys[m.setup.scenario] ?? '')?.seats[a];
    if (s) part = { title: s.name, now: [s.gives, s.contradiction] };
  }
  const press = focus && (focus.confirm || focus.adjust) && PRESS.has(key) ? focus.hint ?? null : null;
  const then = 'then' in part ? part.then ?? null : term.then ?? null;
  return { title: part.title ?? term.title, what: part.what ?? term.what, now: (part.now ?? []).filter((x): x is string => typeof x === 'string' && x !== '').slice(0, MOST), then, press: press === then ? null : press };
}

/** Cells by the first part of their name, and the entry they open. A name with a sheet or a panel before it goes first. */
const CELLS: Record<string, TermKey | '@good' | '@stock'> = {
  // The strip and the bar.
  row: '@good', 'open:minutes': 'round', 'open:plan': 'seed', 'open:weeks': 'unpaid', 'open:congress': 'ready', water: '@stock',
  speed: 'speed', round: 'round', forecasts: 'forecast', forecast: 'forecast', other: 'forecast', rests: 'forecast', menu: 'build', 'menu:down': 'take-down', missing: 'short', desk: 'draft', drop: 'draft', adopt: 'send', send: 'send', ready: 'ready', alert: 'alert', slip: 'request',
  // The plan and its panels.
  year: 'round', short: 'short', card: 'short', card2: 'short', 'shortage/which': 'short', setFinalUse: 'used', setFloor: 'floor', free: 'free', reserve: 'reserve', order: 'order', amount: 'amount', runs: 'work', power: 'emergency', remedy: 'remedy',
  'order/round': 'amount', 'offer/round': 'amount', 'offer/good': 'order', 'offer/service': 'train', 'offer/lay': 'order', offer: 'order', sign: 'signature', appeal: 'appeal', thesis: 'prediction', putdown: 'kits', kit: 'kits', team: 'receipt', 'receipt/who': 'receipt', receipt: 'receipt',
  'power/region': 'emergency', 'power/size': 'emergency', 'power/due': 'emergency', 'power/amount': 'emergency', 'power/successor': 'emergency', invoke: 'emergency', yes: 'request', no: 'request',
  // Trains.
  load: 'amount', train: 'train', window: 'departure', first: 'goes-first', when: 'round', room: 'freight', 'timetable/way': 'route', 'timetable/route': 'route', 'timetable/runs': 'runs', 'thing/runs': 'runs', 'thing/way': 'route', 'thing/route': 'route', by: 'route', agree: 'request', refuse: 'request', undo: 'request', takeback: 'request', ask: 'request',
  // Weeks.
  group: 'week', crew: 'week', 'rota/line': 'week', add: 'paid', 'rota/train': 'training', limit: 'week-limit', record: 'record',
  // Kits.
  'kits/place': 'kit-place', bare: 'technique', settle: 'kit-place', 'kits/way': 'fitting', 'amend/way': 'fitting', 'draft/way': 'fitting', custody: 'custody', 'kits/service': 'train',
  // The map and building.
  type: 'building', line: 'line-work', loading: 'loading', plot: 'plot', site: 'site', building: 'building', project: 'project', mending: 'repair', mend: 'repair', use: 'building', demolish: 'take-down', start: 'project', rank: 'rank', go: 'project', pause: 'project', cancel: 'project', lay: 'project', plant: 'crop-choice', spare: 'spare',
  // The Congress.
  'congress/line': 'your-line', 'line/line': 'your-line', 'line/which': 'your-line', take: 'your-line', 'solo/line': 'your-line', 'lobby/line': 'your-line', 'congress/table': 'proposal', tabled: 'proposal', amend: 'amendment', endorse: 'support', accept: 'amendment', decline: 'amendment', bot: 'bot-vote', vote: 'vote', release: 'promise', correct: 'prediction',
  'draft/which': 'order', 'amend/which': 'order', end: 'order', 'draft/place': 'kit-place', 'amend/place': 'kit-place', pledge: 'promise', thing: 'promise', giver: 'promise', to: 'promise', 'amend/amount': 'promise', 'draft/amount': 'promise', 'amend/due': 'promise', 'draft/due': 'promise', fallback: 'promise', 'amend/offer': 'amendment', measure: 'prediction', change: 'prediction', 'thesis/due': 'prediction', protects: 'prediction', failure: 'prediction', freeze: 'prediction',
  // Outside a game, and the settings.
  seat: 'delegation', master: 'sound', score: 'sound', effects: 'sound', size: 'text-size', shadows: 'map-quality', fps: 'frames', full: 'window', still: 'animation', hush: 'sound', bind: 'keys', 'pan-speed': 'map-moves', edge: 'map-moves', buzz: 'vibration', 'tip-wait': 'tip-wait', autosave: 'autosave', keep: 'autosave', tell: 'news', quality: 'map-quality', adviser: 'adviser',
};
/** Entries that the cells of a page can open, for the test that no entry is left over. */
export const CELL_TERMS: readonly string[] = [...new Set([...Object.values(CELLS).filter((x) => !x.startsWith('@')), 'burden'])];

/** What a cell of the page is about, as the name of an entry and which one of its kind; null for one that only leads somewhere. */
export function refOf(env: Env, m: Model, id: string): string | null {
  const top = m.panels[m.panels.length - 1];
  const [head = '', ...rest] = id.split(':');
  const under = `${top?.kind ?? m.screen}/${head}`;
  const tail = rest.length > 0 ? `:${rest.join(':')}` : '';
  const { scenario } = env;
  // Names that mean two things are told apart by what follows them.
  if (id === 'card' && top?.kind === 'thing' && m.selection?.kind === 'project') return `project:${m.selection.project}`;
  if (head === 'card' && rest.length > 0) return top?.kind === 'thing' && m.selection?.kind === 'site' ? `technique:${m.selection.site}:${rest[0]}` : null;
  // The page itself says who the place is that is pointed at.
  if (head === 'seat' && (m.screen === 'solo' || m.screen === 'lobby')) return null;
  if (id === 'menu' || m.screen === 'lobby' && id === 'ready') return null;
  if (head === 'need') return `alert${tail}`;
  if (head === 'type') return `building:${tail}`;
  if (head === 'drop') return 'draft';
  if (head === 'runs' && rest.length === 3) return `work${tail}`;
  if (head === 'sign' && rest.length > 0) return `burden${tail}`;
  if (head === 'round' && (top?.kind === 'order' || top?.kind === 'offer')) return top.kind === 'order' ? `amount:${top.order}${tail}` : 'amount';
  if (head === 'plot' || head === 'site' || head === 'building' || head === 'project') {
    if (rest.length > 0) return `${head}${tail}`;
    const s = m.selection;
    const works = env.state?.works;
    if (head === 'site') { const at = s?.kind === 'plot' ? scenario?.map?.plots[s.plot]?.site : s?.kind === 'building' ? works?.buildings.find((b) => b.id === s.building)?.site : undefined; return at === undefined ? 'site' : `site:${at}`; }
    return head;
  }
  if (['start', 'go', 'pause', 'cancel', 'rank'].includes(head)) return `${CELLS[head]}${m.selection?.kind === 'project' ? `:${m.selection.project}` : ''}`;
  if (head === 'use') return `building${m.selection?.kind === 'building' ? `:${m.selection.building}` : ''}`;
  const train = top?.kind === 'thing' && m.selection?.kind === 'service' ? m.selection.service : !top && m.screen === 'timetable' && inGame(env) ? shownTrain(env, m) : null;
  if (train !== null && ['window', 'first', 'runs', 'way', 'route'].includes(head)) return `${CELLS[under] ?? CELLS[head]}:${train}`;
  if (top?.kind === 'rota' && (head === 'line' || head === 'limit')) return `${CELLS[under] ?? CELLS[head]}:${top.group}`;
  if (top?.kind === 'order' && ['sign', 'appeal'].includes(head)) return `${CELLS[head]}:${top.order}`;
  if (top?.kind === 'power') { const k = CELLS[under] ?? CELLS[head]; if (k === 'emergency') return `${k}:${top.power}`; }
  if (head === 'loading') return `loading${m.selection?.kind === 'site' ? `:${scenario?.map?.grounds.find((g) => g.region === scenario.sites[(m.selection as { site: number }).site]?.region)?.id ?? ''}` : ''}`;
  if (head === 'kit' && rest.length > 0) return `order${tail}`;
  const key = CELLS[id] !== undefined ? CELLS[id] : CELLS[under] !== undefined ? CELLS[under] : CELLS[head];
  if (!key) return null;
  if (key === '@good') return scenario?.goods[Number(rest[0])]?.key ?? null;
  if (key === '@stock') return scenario?.stocks[Number(rest[0])]?.key ?? null;
  return CELLS[id] !== undefined ? key : `${key}${tail}`;
}
