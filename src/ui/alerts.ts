// What needs the player, read off the state alone and pinned to where it is.
// Nothing here is remembered: when the trouble goes, the alert goes.
import { roundOfYear, yearOf } from '../shared/calendar';
import { fx, mul, sum, type Fixed } from '../shared/fixed';
import { buildingCells, loadingOf, tightestStretch, trackCells } from '../shared/ground';
import type { GoodId, GroundId, OrderId, RegionId, StockId } from '../shared/ids';
import type { GoodDef } from '../shared/scenario';
import type { OrderState, TrainRefusal } from '../shared/state';
import type { MapAlert, ScreenPoint, Target } from '../shared/view';
import { crosses, hurts, isOver, outlooks, sayOf, shutFor, whenOf } from './outlook';
import { booked, gapOf, holds, loadIn, localRegions, serviceOf } from './look';
import type { Cell, StallReason, WorkWhat } from '../shared/works';
import { theTrain } from './asks';
import type { Env, Game, Panel } from './model';
import { cap, count, fig, goods, pathName, plural, projectName, roman, roundName, seatName, serviceName, siteName, stallLine, standingName, stretchName, uncap } from './words';

export const MOST_ALERTS = 8;
export interface Alarm extends MapAlert {
  /** What the pin says. */
  words: string;
  /** A remedy that is being built already, and when it is due; null when there is none. */
  under: string | null;
  /** Whose place it is, for a pin at the edge that points out of sight. */
  where: string;
  /** The letter on the pin, where the kind has none of its own. */
  letter: string | null;
  /** The card it opens; without one, the panel of its place. */
  card: Panel | null;
  /** Goods and stocks of one's own that it is about, so that the strip can bring them forward. */
  about: { goods: readonly GoodId[]; stock: StockId | null };
}

/** Loads a district puts on trains and takes off them in each round of the year that begins at `start`, and what it can handle. */
export function loadingAt(env: Game, region: RegionId, start: number, state = env.state): { ground: GroundId; can: Fixed; rounds: Fixed[]; out: boolean } | null {
  const ground = env.scenario.map?.grounds.find((g) => g.region === region);
  if (!ground || !state.works) return null;
  const mine = state.orders.filter((o) => {
    const s = serviceOf(o);
    const def = s === null ? undefined : env.scenario.services[s];
    return s !== null && state.services[s]?.runs && (def?.from === region || def?.to === region);
  });
  const rounds = Array.from({ length: env.scenario.length.roundsPerYear }, (_, i) => sum(mine.map((o) => loadIn(env, o, start, i).slots)));
  return { ground: ground.id, can: loadingOf(env.scenario, state.works, ground.id), rounds, out: mine.filter((o) => rounds.some((_, i) => loadIn(env, o, start, i).slots > 0)).every((o) => env.scenario.services[serviceOf(o)!]!.from === region) };
}

/** What is being built on a ground that will let it load more, or that such a thing must stand beside, and the round it is due. */
function underWay(env: Game, ground: GroundId): string | null {
  const map = env.scenario.map!;
  const loads = map.buildingTypes.filter((t) => t.buildable && t.uses.some((u) => u.effects.some((e) => e.kind === 'loading')));
  const helps = (w: WorkWhat): boolean => {
    if (w.kind === 'building') return w.spot.ground === ground && loads.some((t) => t.id === w.type || t.touches.some((r) => r.what === 'building' && r.type === w.type));
    if (w.kind !== 'line' || w.place.kind !== 'ground' || w.place.spot.ground !== ground) return false;
    const { length } = w.place.spot;
    return map.lineWorks[w.work]!.loading > 0 || loads.some((t) => t.touches.some((r) => r.what === 'track' && length >= r.length));
  };
  const p = env.state.works?.projects.filter((x) => (x.status === 'building' || x.status === 'stalled') && helps(x.what)).sort((a, b) => (a.readyRound ?? Infinity) - (b.readyRound ?? Infinity) || a.id - b.id)[0];
  if (!p) return null;
  const { length, map: { buildingTypes, lineWorks } } = { ...env.scenario, map };
  const name = p.what.kind === 'building' ? buildingTypes[p.what.type]!.name : p.what.kind === 'line' ? lineWorks[p.what.work]!.name : '';
  if (p.status === 'stalled') return `${name} begun, and stopped`;
  if (p.readyRound === null) return `${name} under way`;
  return `${name} under way, due in ${yearOf(length, p.readyRound) === yearOf(length, env.state.clock.round) ? `round ${roman(roundOfYear(length, p.readyRound))}` : roundName(length, p.readyRound)}`;
}

/** The council a thing belongs to, or the name of the line it lies on. */
function whereOf(env: Game, t: Target): string {
  const { scenario, state } = env;
  const of = (region: RegionId | undefined): string => (region === undefined ? '' : seatName(env, state.regions[region]!.seat));
  switch (t.kind) {
    case 'region': return of(t.region);
    case 'site': return of(scenario.sites[t.site]!.region);
    case 'group': return of(scenario.groups[t.group]!.region);
    case 'project': { const p = state.works?.projects.find((x) => x.id === t.project); return p ? of(scenario.sites[p.site]!.region) : ''; }
    case 'building': { const b = state.works?.buildings.find((x) => x.id === t.building); return b ? of(scenario.sites[b.site]!.region) : ''; }
    case 'stretch': return stretchName(env, t.stretch);
    case 'path': return pathName(env, t.path);
    case 'service': return serviceName(env, t.service);
    case 'band': return of(state.bands.find((b) => b.id === t.band)?.region);
    case 'wagon': return of(state.receipts.find((r) => r.id === t.receipt)?.to);
    case 'order': { const o = state.orders.find((x) => x.id === t.order); return o ? seatName(env, o.giver) : ''; }
    default: return '';
  }
}

const REFUSED: Record<TrainRefusal, string> = {
  hunger: 'people would go short', late: 'a train that matters more would be late', other: 'another request was agreed', gone: 'it has left', holds: 'nobody is playing there now',
};

/** The kits this seat sends: one that nobody has sent, one that waits for its fitter, and who gives up a seat for him. */
function kitAlerts(env: Game, now: number, when: (round: number) => string): { place: string; at: Target; words: string; order: OrderId }[] {
  const { state, scenario } = env;
  const own = localRegions(env);
  const orders = state.orders.filter((o) => o.giver === env.seat && o.terms.kind === 'kit');
  const lies = state.kits.find((k) => k.status === 'inStore' && own.includes(scenario.sites[k.site]!.region) && !orders.some((o) => o.status === 'running' && !state.kits.some((x) => x.status !== 'inStore' && o.terms.kind === 'kit' && x.site === o.terms.site && x.technique === o.terms.technique)));
  const open = orders.find((o) => o.status === 'unsettled');
  // A machine can only go to a building that was begun for one and has none.
  const wanted = state.works?.projects.some((p) => p.what.kind === 'building' && p.kit === null && scenario.map!.buildingTypes[p.what.type]!.kit !== null
    && !state.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.project === p.id));
  const out = lies && open ? [{ place: `kit:${open.id}`, at: { kind: 'site' as const, site: lies.site }, words: `A kit lies at ${siteName(env, lies.site)}. ${wanted ? 'Choose where it goes' : 'No building is waiting for it yet'}.`, order: open.id }] : [];
  return [...out, ...orders.flatMap((o) => {
    const t = o.terms;
    if (t.kind !== 'kit' || o.status !== 'running' || t.site === null || t.technique === null || t.way !== 'fitter') return [];
    const { site, technique } = t;
    const kit = state.kits.find((k) => k.site === site && k.technique === technique);
    if (kit && kit.status !== 'moving' && kit.status !== 'waitingForCrew') return [];
    const season = scenario.map?.buildingTypes.find((b) => b.technique === technique)?.stages.at(-1)?.season ?? [];
    let round = Math.max(now, o.firstRound);
    while (season.length > 0 && !season.includes(roundOfYear(scenario.length, round))) round += 1;
    const place = roundOfYear(scenario.length, round) - 1;
    const seats = scenario.techniques[technique]!.fitting?.seats ?? 0;
    const trains = scenario.services.filter((s) => s.passengerSeats > 0 && state.services[s.id]!.runs && own.includes(s.from) && s.to === scenario.sites[site]!.region);
    const riders = (id: number) => state.orders.filter((x) => x.terms.kind === 'travel' && x.giver === env.seat && x.terms.service === id && loadIn(env, x, round - place, place).seats > 0);
    const full = trains.length > 0 && trains.every((s) => sum(riders(s.id).map((x) => loadIn(env, x, round - place, place).seats)) + seats > s.passengerSeats);
    const stays = full ? riders(trains[0]!.id).at(-1) : undefined;
    const waits = kit?.status === 'waitingForCrew' ? `The kit at ${siteName(env, site)} waits for its fitter. It can be fitted ${when(round)}.` : '';
    const gives = stays ? `The kit's fitter takes the seat of "${stays.title}" ${when(round)}.` : '';
    return waits || gives ? [{ place: `fitter:${o.id}`, at: { kind: 'site' as const, site }, words: [waits, gives].filter(Boolean).join(' '), order: o.id }] : [];
  })];
}

/** Ranked, at most eight, each with a key that lasts as long as its trouble. */
export function alertsOf(env: Game): Alarm[] {
  const { state, scenario } = env;
  if (state.clock.phase === 'ended') return [];
  const own = localRegions(env);
  const now = state.clock.round;
  const inYear = roundOfYear(scenario.length, now) - 1;
  const start = now - inYear;
  const left = Array.from({ length: scenario.length.roundsPerYear - inYear }, (_, i) => inYear + i);
  const out: (Alarm & { own: boolean })[] = [];
  const add = (a: Omit<Alarm, 'key' | 'card' | 'about' | 'under' | 'where' | 'letter'> & { under?: string | null; letter?: string; card?: Panel; own: boolean; place: string | number; goods?: readonly GoodId[]; stock?: StockId }): void => {
    const key = `${a.kind}:${a.place}`;
    if (!out.some((x) => x.key === key)) out.push({ key, kind: a.kind, at: a.at, urgency: a.urgency, words: a.words, under: a.under ?? null, where: whereOf(env, a.at), letter: a.letter ?? null, card: a.card ?? null, own: a.own, about: { goods: a.own ? a.goods ?? [] : [], stock: a.own ? a.stock ?? null : null } });
  };
  const from = (...sources: GoodDef['source'][]): GoodId[] => scenario.goods.filter((g) => sources.includes(g.source)).map((g) => g.id);
  /** The goods a stopped project waits for. */
  const waitsFor = (r: StallReason): GoodId[] => {
    if (r.kind === 'goods') return [r.good];
    if (r.kind === 'kit') return scenario.goods.filter((g) => g.meansOfProduction).map((g) => g.id);
    return r.kind === 'crew' && r.skill !== null ? scenario.skills.flatMap((x) => (x.id === r.skill && x.good !== null ? [x.good] : [])) : [];
  };
  const at = (round: number): string => (round === now ? 'now' : `in ${yearOf(scenario.length, round) === yearOf(scenario.length, now) ? `round ${roman(roundOfYear(scenario.length, round))}` : roundName(scenario.length, round)}`);

  /** Whether a load of this seat's own is still to go this year. */
  const sends = (o: OrderState): boolean => o.giver === env.seat && left.some((i) => loadIn(env, o, start, i).slots > 0);

  for (const b of state.bands) if (b.status !== 'dissolved') {
    add({ kind: 'band', place: b.id, at: { kind: 'band', band: b.id }, urgency: 'now', own: own.includes(b.region), words: b.holds === null ? `${b.name} are armed` : `${b.name} are blocking the line` });
  }
  state.shortages.forEach((c, index) => {
    const first = c.goesWithout[0];
    add({
      kind: 'needMissed', place: `${c.region}:${c.good}`, at: first ? { kind: 'group', group: first.group } : { kind: 'region', region: c.region }, urgency: c.round <= now ? 'now' : 'soon',
      own: own.includes(c.region), words: `${own.includes(c.region) ? cap(goods(env, c.short, c.good)) : `${seatName(env, state.regions[c.region]!.seat)}: ${goods(env, c.short, c.good)}`} short ${at(c.round)}`, card: { kind: 'shortage', index }, goods: [c.good],
    });
  });
  const works = state.works;
  if (works) {
    const cardOf = (project: number): number => works.stalls.findIndex((c) => c.project === project || c.chain.some((l) => l.kind === 'project' && l.project === project));
    for (const p of works.projects) {
      const index = cardOf(p.id);
      const mine = p.seat === env.seat;
      const card: Panel | undefined = index < 0 ? undefined : { kind: 'shortage', index: p.id, of: 'stalls' };
      const place = { kind: 'project', project: p.id } as const;
      if (p.status === 'stalled' && p.stalled) add({ kind: 'projectStalled', place: p.id, at: place, urgency: 'now', own: mine, words: `${cap(projectName(env, p.id))} has stopped: ${stallLine(env, p.stalled)}`, goods: waitsFor(p.stalled), ...(card ? { card } : {}) });
      // What another council will wait for is its own to see to, until it asks.
      else if (mine && card && p.status !== 'paused' && p.status !== 'surveyed') {
        const c = works.stalls[index]!;
        const link = c.chain.find((l) => l.kind === 'project');
        add({ kind: 'projectStalled', place: p.id, at: place, urgency: 'soon', own: mine, words: `${cap(projectName(env, p.id))} will stop ${at(c.round)}: ${link?.kind === 'project' ? stallLine(env, link.reason) : `${goods(env, c.short, c.good)} short`}`, card, goods: link?.kind === 'project' ? waitsFor(link.reason) : [c.good] });
      }
      for (const a of p.asks) if (a.seat === env.seat) add({ kind: 'asked', place: `project:${p.id}:${a.good}`, at: place, urgency: 'soon', own: true, words: `${seatName(env, p.seat)} asks you for ${goods(env, a.amount, a.good)}`, goods: [a.good] });
    }
    for (const t of works.trains) if (t.status === 'held') {
      const def = scenario.services[t.service]!;
      const shut = t.behind === null ? shutFor(env, t.service)?.by : undefined;
      add({
        kind: 'trainHeld', place: `service:${t.service}`, goods: from('freightSlots', 'passengerSeats'), at: { kind: 'service', service: t.service }, urgency: 'now', own: own.includes(def.from) || own.includes(def.to),
        words: t.behind === null ? `${def.name} waits for the line to open${shut ? `: ${uncap(shut)}` : ''}` : `${def.name} waits behind ${serviceName(env, t.behind)}`,
      });
    }
    for (const s of works.stretches) if (s.damage) {
      const mending = works.projects.find((p) => p.what.kind === 'line' && p.what.place.kind === 'stretch' && p.what.place.stretch === s.id && scenario.map!.lineWorks[p.what.work]!.kind === 'repair');
      add({
        kind: 'full', place: `damage:${s.id}`, at: { kind: 'stretch', stretch: s.id }, urgency: 'now', own: left.some((i) => crosses(env, s.id, start + i)), goods: from('freightSlots'),
        words: `The line is damaged between ${stretchName(env, s.id)}. ${fig(s.damage)} fewer loads a round can pass.`,
        under: !mending ? null : mending.readyRound === null || mending.status === 'stalled' ? 'Track crews are repairing it' : `Track crews are repairing it, done ${at(mending.readyRound)}`,
      });
    }
    for (const b of works.buildings) if (b.idle === 'noCrew' || b.idle === 'noInputs') {
      add({ kind: 'idle', place: `building:${b.id}`, at: { kind: 'building', building: b.id }, urgency: 'soon', own: own.includes(scenario.sites[b.site]!.region), words: `${standingName(env, b.id)} is idle: ${b.idle !== 'noCrew' ? 'the goods it works with have not come' : own.includes(scenario.sites[b.site]!.region) ? 'it has no crew. Assign shifts to it under Tables, Weeks' : 'no crew is assigned to it'}` });
    }
    for (const region of scenario.regions) {
      const l = loadingAt(env, region.id, start);
      if (!l) continue;
      const total = sum(left.map((i) => l.rounds[i]!));
      const can = sum(left.map((i) => Math.min(l.can, l.rounds[i]!) as Fixed));
      if (total <= can) continue;
      const site = scenario.seats.find((s) => s.regions.includes(region.id))?.firstSite;
      add({
        kind: 'full', place: `ground:${l.ground}`, at: site !== undefined && scenario.sites[site]!.region === region.id ? { kind: 'site', site } : { kind: 'region', region: region.id },
        urgency: 'now', own: own.includes(region.id) || state.orders.some((o) => sends(o) && o.terms.kind === 'delivery' && (o.terms.from === region.id || o.terms.to === region.id)), goods: from('freightSlots'), card: { kind: 'loading', ground: l.ground },
        under: underWay(env, l.ground),
        words: `${cap(count(total))} loads are scheduled. ${cap(count(can))} can ${l.out ? 'leave' : 'be handled'}.`,
      });
    }
  }
  // What a round may bring, where it would hurt. What broke a line is told by the line.
  for (const o of outlooks(env)) if (o.at && hurts(o) && !isOver(env, o) && !(o.now.step !== null && o.worst.effects.some((e) => e.kind === 'damages'))) {
    add({ kind: 'limit', letter: 'W', place: `may:${o.key}`, at: o.at, urgency: o.now.step === null ? 'soon' : 'now', own: true, words: `${cap(whenOf(env, o.now.round))}: ${uncap(sayOf(o))}`, card: { kind: 'forecast', condition: o.now.condition, round: o.now.round } });
  }
  for (const p of scenario.paths) {
    if (state.paths[p.id]!.closedBy) {
      add({ kind: 'band', place: `path:${p.id}`, at: { kind: 'path', path: p.id }, urgency: 'now', own: true, words: `${p.name} is closed` });
      continue;
    }
    const over = left.map((i) => ({ i, b: booked(env, state, p.id, start, i) })).find(({ b }) => b.slots > b.openSlots || b.seats > b.openSeats);
    if (!over) continue;
    const { b, i } = over;
    const tight = works ? tightestStretch(scenario, works.stretches, p.id) : null;
    // Where the narrow place is a broken one, its own pin says so already.
    if (tight && works?.stretches[tight.stretch]!.damage && b.seats <= b.openSeats) continue;
    const freight = b.slots > b.openSlots;
    add({
      kind: 'full', place: `path:${p.id}`, goods: from(freight ? 'freightSlots' : 'passengerSeats'), at: tight ? { kind: 'stretch', stretch: tight.stretch } : { kind: 'path', path: p.id }, urgency: i === inYear ? 'now' : 'soon',
      own: scenario.services.some((s) => (own.includes(s.from) || own.includes(s.to)) && (state.services[s.id]!.route ?? s.route).includes(p.id)),
      words: `${fig(freight ? b.slots : b.seats)} ${freight ? 'loads' : 'seats'} booked ${at(start + i)}${tight && freight ? ` between ${stretchName(env, tight.stretch)}` : ` on ${p.name}`}. ${fig(freight ? b.openSlots : b.openSeats)} can pass.`,
    });
  }
  // More of one's own on a train than it takes: the rest stays behind, round after round.
  for (const def of scenario.services) if (state.services[def.id]!.runs && state.orders.some((o) => serviceOf(o) === def.id && sends(o))) {
    const on = left.map((i) => ({ i, n: sum(state.orders.map((o) => (serviceOf(o) === def.id ? loadIn(env, o, start, i).slots : fx(0)))) })).find((x) => x.n > def.freightSlots);
    if (on) add({ kind: 'full', place: `service:${def.id}`, at: { kind: 'service', service: def.id }, urgency: on.i === inYear ? 'now' : 'soon', own: true, goods: from('freightSlots'), words: `${cap(count(on.n))} loads are booked on ${theTrain(env, def.id)} ${at(start + on.i)}. It takes ${count(def.freightSlots)}.` });
  }
  kitAlerts(env, now, at).forEach((x) => add({ ...x, kind: 'idle', urgency: 'now', own: true, card: { kind: 'order', order: x.order } }));
  for (const s of state.services) for (const a of s.asks ?? []) if (a.answer === 'refused' && a.seat === env.seat) {
    add({ kind: 'asked', place: `answer:${s.id}`, at: { kind: 'service', service: s.id }, urgency: 'now', own: true, words: `${seatName(env, scenario.timetable ?? null)} refuses to change ${theTrain(env, s.id)}${a.why ? `: ${REFUSED[a.why]}` : ''}` });
  }
  // What the keeper of the timetable is asked, at the train it is about.
  if (env.seat !== null && scenario.timetable === env.seat) for (const s of state.services) for (const a of s.asks ?? []) if (a.answer === undefined) {
    add({ kind: 'asked', place: `train:${s.id}:${a.seat}`, at: { kind: 'service', service: s.id }, urgency: 'soon', own: true, words: `${seatName(env, a.seat)} asks you to change ${theTrain(env, s.id)}` });
  }
  for (const r of state.receipts) if (gapOf(r) > 0) {
    add({
      kind: 'trainHeld', place: `receipt:${r.id}`, goods: [r.good], at: { kind: 'wagon', receipt: r.id, index: Math.max(0, Math.ceil(r.sent / 1000) - 1) }, urgency: 'soon', own: own.includes(r.from) || own.includes(r.to),
      words: `${cap(goods(env, gapOf(r), r.good))} sent and not received`, card: { kind: 'receipt', receipt: r.id, group: 0 },
    });
  }
  for (const o of state.orders) {
    const party = o.giver === env.seat || o.recipient === env.seat;
    if (!party || o.recipient === null || o.status === 'ended' || o.basis === 'compulsory' || o.basis === 'emergency' || o.signedBy.includes(env.seat!) || o.signedBy.length === 0 || !left.some((i) => holds(o, start + i))) continue;
    add({ kind: 'asked', place: `order:${o.id}`, at: { kind: 'order', order: o.id }, urgency: 'soon', own: true, words: `"${o.title}" needs your signature`, card: { kind: 'order', order: o.id } });
  }
  for (const s of scenario.stocks) {
    const level = state.stocks[s.id]!.level;
    const near = s.dangerIs === 'above' ? level >= mul(s.limit, fx(0.8)) : level <= mul(s.limit, fx(1.2));
    if (!near) continue;
    const home = scenario.sites.find((x) => x.kind === 'waterworks' && s.regions.includes(x.region));
    add({
      kind: 'limit', place: s.id, stock: s.id, at: home ? { kind: 'site', site: home.id } : { kind: 'region', region: s.regions[0] ?? own[0] ?? scenario.regions[0]!.id }, urgency: state.stocks[s.id]!.insideLimit ? 'note' : 'now',
      own: s.regions.length === 0 || s.regions.some((r) => own.includes(r)), words: `${s.name.split(',')[0]}: ${fig(level)} of ${fig(s.limit)} ${plural(2, s.unit).slice(2)}`,
    });
  }

  const urgency = { now: 0, soon: 1, note: 2 };
  const kinds: MapAlert['kind'][] = ['band', 'needMissed', 'projectStalled', 'trainHeld', 'full', 'asked', 'limit', 'idle'];
  return out.map((a, n) => ({ a, n })).sort((x, y) => Number(y.a.own) - Number(x.a.own) || urgency[x.a.urgency] - urgency[y.a.urgency] || kinds.indexOf(x.a.kind) - kinds.indexOf(y.a.kind) || x.n - y.n)
    .slice(0, MOST_ALERTS).map(({ a: { own: _, ...a } }) => a);
}

/** Cells a thing covers, as far as it covers any. */
function cellsUnder(env: Env, t: Target): { ground: GroundId; cells: Cell[] } | null {
  const map = env.scenario?.map;
  const works = env.state?.works;
  if (!map || !works) return null;
  const plot = t.kind === 'site' ? map.plots.find((p) => p.site === t.site) : t.kind === 'plot' ? map.plots[t.plot] : undefined;
  if (plot) return { ground: plot.ground, cells: [{ x: plot.x, y: plot.y }, { x: plot.x + plot.w - 1, y: plot.y }, { x: plot.x, y: plot.y + plot.d - 1 }, { x: plot.x + plot.w - 1, y: plot.y + plot.d - 1 }] };
  const project = t.kind === 'project' ? works.projects.find((p) => p.id === t.project)?.what : undefined;
  const building = t.kind === 'building' ? works.buildings.find((b) => b.id === t.building) : project?.kind === 'building' ? project : undefined;
  if (building) return { ground: building.spot.ground, cells: buildingCells(map.buildingTypes[building.type]!, building.spot) };
  const track = t.kind === 'track' ? works.tracks.find((x) => x.id === t.track)?.spot : project?.kind === 'line' && project.place.kind === 'ground' ? project.place.spot : undefined;
  return track ? { ground: track.ground, cells: trackCells(track) } : null;
}

const HALF = 14; // of a pin
const STEM = 12;
const HIGHEST = 90; // that a pin stands above the middle of a large plot
/** How far above the middle of a thing its upper edge lies on the screen. */
function rise(env: Env, target: Target, at: ScreenPoint): number {
  const under = cellsUnder(env, target);
  if (!under) return 8;
  const { ground, cells } = under;
  const seen = cells.map((c) => env.projectCell(ground, c.x, c.y)).filter((p): p is ScreenPoint => p !== null);
  const [a, b] = [cells[0]!, cells[0]!].map((c, i) => env.projectCell(ground, c.x, c.y + i));
  if (seen.length === 0) return 8;
  const half = a && b ? Math.hypot(a.x - b.x, a.y - b.y) / 2 : 0;
  return Math.max(8, Math.min(HIGHEST, at.y - Math.min(...seen.map((p) => p.y)) + half));
}

interface Anchor { at: ScreenPoint; edge: number | null; stem: number }
export interface Pin extends Anchor { alarm: Alarm; left: number; right: number; facesLeft: boolean }
/** Where a pin hangs: above its place, on a short stem, or at the edge of the clear part with the way to go. */
export function pinAt(env: Env, target: Target, n: number): Anchor {
  const c = env.clear;
  const p = env.project(target);
  if (p && p.x >= c.left && p.x <= c.right && p.y >= c.top && p.y <= c.bottom) {
    const y = Math.max(c.top + HALF + 4, p.y - rise(env, target, p) - STEM - HALF);
    return { at: { x: p.x, y }, edge: null, stem: STEM };
  }
  const mid = { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 };
  const degrees = p ? (Math.atan2(p.x - mid.x, mid.y - p.y) * 180) / Math.PI : env.bearing(target);
  // A map that cannot say where a thing is still gets its alerts: they stand in a column under the strip.
  if (degrees === null) return { at: { x: c.left + 24, y: c.top + 28 + n * 38 }, edge: null, stem: 0 };
  const a = (degrees * Math.PI) / 180;
  const [w, h] = [(c.right - c.left) / 2 - 24, (c.bottom - c.top) / 2 - 24];
  const reach = Math.min(w / Math.max(1e-6, Math.abs(Math.sin(a))), h / Math.max(1e-6, Math.abs(Math.cos(a))));
  return { at: { x: Math.round(mid.x + Math.sin(a) * reach), y: Math.round(mid.y - Math.cos(a) * reach) }, edge: Math.round((degrees + 360) % 360), stem: 0 };
}
/** Pins that would lie on one another are set one above the other, and those at the upper edge one below the other. */
export function pins(env: Env, all: readonly Alarm[]): Pin[] {
  const out: Pin[] = [];
  all.forEach((alarm, n) => {
    const p = pinAt(env, alarm.at, n);
    const width = env.pinWidths?.get(alarm.key) ?? HALF * 2;
    const facesLeft = p.at.x + width > env.clear.right - 8;
    const left = facesLeft ? p.at.x - width + HALF : p.at.x - HALF;
    const right = left + width;
    let { y } = p.at;
    const middle = (env.clear.top + env.clear.bottom) / 2;
    const step = p.stem > 0 ? (y - 32 * all.length > env.clear.top ? -32 : 32) : y > middle ? -32 : 32;
    while (out.some((o) => o.left < right + 4 && o.right > left - 4 && Math.abs(o.at.y - y) < 32)) y += step;
    // One that was moved up keeps its foot where it was; one that was moved down has none.
    out.push({ alarm, left, right, facesLeft, at: { x: p.at.x, y }, edge: p.edge, stem: y > p.at.y ? 0 : p.stem > 0 ? p.stem + p.at.y - y : 0 });
  });
  return out;
}
