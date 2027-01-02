// Practice: the acts a plan is made of. A draft on the desk and an adopted plan
// run through the same function, so a preview and an adoption cannot differ.
import { isBuildAct, type PlanningAct, type RefusalReason } from '../shared/commands';
import type { GroupId, RegionId, SeatId, ServiceId } from '../shared/ids';
import { id, type OrderId } from '../shared/ids';
import type { OrderState, ServiceState, TrainAsk, TrainWish } from '../shared/state';
import type { OrderTerms, RotaLine } from '../shared/terms';
import { at, F, leads, longestWeek, minute, ONE, recipesAt, routeOf, stopsOf, type Ctx } from './base';
import { applyBuild, badRoute } from './build';
import { homeOwed, isOpenBuilding, needsBuilding, projectOf, railGangs, typeOf } from './buildings';
import { textOf } from './codec';
import { bindsAll, checkCut, checkKit, checkTerms, isAmount, isRound, isText, known, oneOf, refused } from './check';
import { setWeek, useTechnique } from './close';
import { staffRegion } from './rota';
import { gone, hasWindowPassed, loadedOn } from './trains';

/** Whether new terms ask more of the giver than the old. */
export function raises(old: OrderTerms | null, next: OrderTerms): boolean {
  if (old === null || old.kind !== next.kind) return true;
  if ((old.kind === 'delivery' && next.kind === 'delivery') || (old.kind === 'travel' && next.kind === 'travel')) {
    const same = old.from === next.from && old.to === next.to && old.service === next.service
      && (old.kind !== 'delivery' || next.kind !== 'delivery' || old.good === next.good);
    return !same || next.byRound.some((n, i) => n > (old.byRound[i] ?? 0));
  }
  if (old.kind === 'crewLoan' && next.kind === 'crewLoan') return old.group !== next.group || old.to !== next.to || old.skill !== next.skill || next.crews > old.crews;
  return textOf(old) !== textOf(next);
}

const sameDelivery = (a: OrderTerms, b: OrderTerms): boolean => a.kind === 'delivery' && b.kind === 'delivery' && a.good === b.good && a.from === b.from && a.to === b.to && a.service === b.service;

const putAsks = (row: ServiceState, asks: TrainAsk[]): void => {
  if (asks.length > 0) row.asks = asks.sort((a, b) => a.seat - b.seat); else delete row.asks;
};
/** Whether a service already runs as wished. */
function grants(c: Ctx, service: ServiceId, wish: TrainWish): boolean {
  const now = at(c.w.services, service);
  return now.runs === wish.runs && now.window === wish.window && now.priority === wish.priority && (wish.route === null || textOf(wish.route) === textOf(routeOf(c, service)));
}

/** Enters a signature. The giver's ends compulsion; both make the order adopted between them. */
export function sign(c: Ctx, o: OrderState, seat: SeatId): void {
  if (!o.signedBy.includes(seat)) o.signedBy = [...o.signedBy, seat].sort((a, b) => a - b);
  if (seat === o.giver && (o.basis === 'compulsory' || o.basis === 'emergency')) o.basis = 'voluntary';
  if (o.basis !== 'adopted' && o.recipient !== null && o.signedBy.includes(o.giver) && o.signedBy.includes(o.recipient)) {
    c.ev.push({ type: 'orderAdopted', order: o.id });
    minute(c, o.giver, { kind: 'orderAdopted', order: o.id });
  }
}

function changed(c: Ctx, o: OrderState, seat: SeatId): void {
  o.author = { seat, round: c.w.clock.round };
  o.signedBy = [];
  c.ev.push({ type: 'orderChanged', order: o.id, by: seat });
  minute(c, seat, { kind: 'orderChanged', order: o.id });
}

/** Why a week is longer than it may be, or null. */
export function tooLong(c: Ctx, group: GroupId, week: readonly RotaLine[]): RefusalReason | null {
  const { crews } = at(c.s.groups, group);
  const { workingDay } = c.w.commonRules;
  for (const sex of ['women', 'men'] as const) {
    const all = week.reduce((n, l) => n + (l.sex === sex ? l.shifts : 0), 0);
    const paid = week.reduce((n, l) => n + (l.sex === sex && l.kind === 'assigned' ? l.shifts : 0), 0);
    // A week has 168 hours.
    if (all * c.s.rules.shiftHours > 168 * ONE * crews[sex]) return 'badAmount';
    if (workingDay !== null && paid * ONE > workingDay * crews[sex]) return 'limitReached';
  }
  return null;
}

/** Writes a new week, if it keeps to the working day and does not make housework or care vanish. */
export function setRota(c: Ctx, seat: SeatId, a: Extract<PlanningAct, { type: 'setRota' }>): RefusalReason | null {
  const { s, w } = c;
  if (!known(s.groups, a.group)) return 'unknownId';
  const def = at(s.groups, a.group);
  if (!leads(w, seat, def.region)) return 'notYourSeat';
  if (a.week.length > 60) return 'limitReached';
  const week: RotaLine[] = [];
  for (const l of a.week) {
    if (!oneOf(l.sex, 'women', 'men') || !oneOf(l.kind, 'assigned', 'household', 'care')) return 'notPossible';
    if (!isAmount(l.shifts) || (l.shifts > 0 && def.crews[l.sex] === 0)) return 'badAmount';
    if (l.kind === 'assigned') {
      if (!known(s.sites, l.site)) return 'unknownId';
      const lent = projectOf(c, l.project);
      if ((at(s.sites, l.site as number).region !== def.region && !(lent && railGangs(c, a.group, lent))) || l.process !== null) return 'notPossible';
      if (l.project !== undefined && projectOf(c, l.project)?.site !== l.site) return 'unknownId';
    } else if (l.site !== null || l.project !== undefined) return 'notPossible';
    if (l.process !== null && (!known(s.processes, l.process) || at(s.processes, l.process).kind !== 'household' || l.kind !== 'household')) return 'notPossible';
    if (l.shifts > 0) {
      week.push({ sex: l.sex, kind: l.kind, site: l.site, process: l.process, shifts: F(l.shifts + 0), ...(l.project === undefined ? {} : { project: l.project }) });
    }
  }
  const total = (list: readonly RotaLine[], kind: RotaLine['kind']) => list.reduce((n, l) => n + (l.kind === kind && l.process === null ? l.shifts : 0), 0);
  // Cooking can move into a common kitchen. The rest of the housework, and care, only change hands.
  if (w.works) {
    // On a map a building nearby takes some of it over, and only that much may leave the week.
    if (homeOwed(c, (g) => (g === a.group ? week : at(w.groups, g).week), a.group, false, def.region).some((x) => x.group === a.group)) return 'badAmount';
  } else if (total(week, 'household') < total(def.week, 'household') || total(week, 'care') < total(def.week, 'care')) return 'badAmount';
  const long = tooLong(c, a.group, week);
  if (long) return long;
  const before = longestWeek(w);
  setWeek(c, a.group, week);
  const after = longestWeek(w);
  if (after.perCrew !== before.perCrew) {
    c.ev.push({ type: 'longestWeekChanged', group: after.group, sex: after.sex, perCrew: after.perCrew, before: before.perCrew });
  }
  return null;
}

/** After a choice that changes the work of a region. A bot sees to its weeks itself. */
export function restaff(c: Ctx, region: RegionId): void {
  if (c.w.works && at(c.w.seats, at(c.w.regions, region).seat).control !== 'bot') staffRegion(c, region);
}

/** Works one planning act. It is refused before anything has changed. */
export function applyPlanning(c: Ctx, seat: SeatId, a: PlanningAct): RefusalReason | null {
  const { s, w } = c;
  // A sitting stops the plan, but the timetable's keeper can still be asked, and answers.
  if (w.clock.phase === 'congress' && a.type !== 'askForTrain' && a.type !== 'answerTrain') return 'wrongPhase';
  const own = (region: number) => leads(w, seat, region as never);
  switch (a.type) {
    case 'setFinalUse': case 'setFloor': {
      if (!known(s.regions, a.region) || !known(s.goods, a.good)) return 'unknownId';
      if (!own(a.region)) return 'notYourSeat';
      if (!isAmount(a.perRound)) return 'badAmount';
      const list = a.type === 'setFloor' ? w.planned.floors : w.planned.finalUses;
      const row = list.find((r) => r.region === a.region && r.good === a.good);
      if (row) row.perRound = a.perRound;
      else {
        list.push({ region: a.region, good: a.good, perRound: a.perRound });
        list.sort((x, y) => x.region - y.region || x.good - y.good);
      }
      return null;
    }
    case 'setLimit': {
      const l = a.limit;
      let clean: typeof l;
      if (l.kind === 'week') {
        if (!known(s.groups, l.group)) return 'unknownId';
        if (!own(at(s.groups, l.group).region)) return 'notYourSeat';
        clean = { kind: 'week', group: l.group, shifts: l.shifts };
      } else if (l.kind === 'ecology') {
        if (!known(s.regions, l.region) || !known(s.stocks, l.stock)) return 'unknownId';
        if (!own(l.region)) return 'notYourSeat';
        clean = { kind: 'ecology', region: l.region, stock: l.stock, perYear: l.perYear };
      } else if (l.kind === 'good') {
        if (!known(s.regions, l.region) || !known(s.goods, l.good)) return 'unknownId';
        if (!own(l.region)) return 'notYourSeat';
        clean = { kind: 'good', region: l.region, good: l.good, perRound: l.perRound };
      } else return 'notPossible';
      const place = (x: typeof l) => (x.kind === 'week' ? `week ${x.group}` : x.kind === 'ecology' ? `ecology ${x.region} ${x.stock}` : `good ${x.region} ${x.good}`);
      if (!a.remove && !isAmount(clean.kind === 'week' ? clean.shifts : clean.kind === 'ecology' ? clean.perYear : clean.perRound)) return 'badAmount';
      w.planned.limits = w.planned.limits.filter((x) => place(x) !== place(clean));
      if (!a.remove) w.planned.limits.push(clean);
      w.planned.limits.sort((x, y) => (place(x) < place(y) ? -1 : 1));
      return null;
    }
    case 'setReserve': {
      if (!known(s.sites, a.site) || !known(s.goods, a.good)) return 'unknownId';
      if (!own(at(s.sites, a.site).region)) return 'notYourSeat';
      if (!oneOf(a.purpose, 'seed', 'emergency', 'working') || at(s.goods, a.good).lasts !== 'stored') return 'notPossible';
      if (!isAmount(a.amount)) return 'badAmount';
      const site = at(w.sites, a.site);
      const before = site.reserves.find((r) => r.good === a.good && r.purpose === a.purpose)?.amount ?? 0;
      site.reserves = site.reserves.filter((r) => r.good !== a.good || r.purpose !== a.purpose);
      if (a.amount > 0) site.reserves.push({ good: a.good, amount: a.amount, purpose: a.purpose });
      site.reserves.sort((x, y) => x.good - y.good || (x.purpose < y.purpose ? -1 : 1));
      if (a.amount < before) c.ev.push({ type: 'reserveOpened', site: a.site, good: a.good, amount: F(before - a.amount), purpose: a.purpose });
      return null;
    }
    case 'setRuns': {
      if (!known(s.sites, a.site) || !known(s.processes, a.process)) return 'unknownId';
      if (!own(at(s.sites, a.site).region)) return 'notYourSeat';
      const recipe = recipesAt(c, a.site).find((r) => r.process === a.process && r.def.kind === 'work');
      const row = w.planned.runs.find((r) => r.site === a.site && r.process === a.process);
      if (!recipe || !row) return 'notPossible';
      if (a.byRound.length !== s.length.roundsPerYear || !a.byRound.every((n) => isAmount(n) && n <= recipe.cap)) return 'badAmount';
      row.byRound = a.byRound.map((n) => F(n + 0));
      restaff(c, at(s.sites, a.site).region);
      // A reason goes with the choice it was given for.
      delete row.why;
      return null;
    }
    case 'setSpare': {
      const { spare } = w.planned;
      if (!s.spare || !spare || !oneOf(a.to, 'cities', 'store')) return 'notPossible';
      if (!own(at(s.sites, s.spare.from).region)) return 'notYourSeat';
      const most = a.to === 'cities' ? at(s.paths, s.spare.path).freightSlots : s.spare.store.holds;
      if (!isAmount(a.amount) || a.amount > most) return 'badAmount';
      spare[a.to] = a.amount;
      return null;
    }
    case 'setRota': {
      const no = setRota(c, seat, a);
      if (no) return no;
      const g = at(w.groups, a.group);
      if (w.works && at(w.seats, seat).control === 'player') g.byHand = true; else delete g.byHand;
      return null;
    }
    case 'train': {
      if (!known(s.groups, a.group) || !known(s.skills, a.skill) || !known(s.sites, a.site)) return 'unknownId';
      const def = at(s.groups, a.group);
      if (!own(def.region)) return 'notYourSeat';
      const site = at(s.sites, a.site);
      if (!recipesAt(c, a.site).some((r) => r.def.trains.some((t) => t.skill === a.skill))) return 'notPossible';
      if (site.region !== def.region && !s.services.some((v) => {
        const stops = stopsOf(c, v.id);
        return at(w.services, v.id).runs && v.passengerSeats > 0 && stops.includes(def.region) && stops.includes(site.region);
      })) return 'notPossible';
      const group = at(w.groups, a.group);
      const trained = group.skills.reduce((n, k) => n + (k.skill === a.skill ? k.crews : 0), 0);
      const others = group.away.filter((x) => x.where === 'training' && (x.class?.site !== a.site || x.class.skill !== a.skill));
      const learning = others.reduce((n, x) => n + (x.class?.skill === a.skill ? x.crews : 0), 0);
      if (!isAmount(a.crews) || a.crews + trained + learning > def.crews.women + def.crews.men) return 'badAmount';
      group.away = [...group.away.filter((x) => x.where !== 'training'), ...others];
      if (a.crews > 0) group.away.push({ crews: a.crews, where: 'training', until: null, class: { skill: a.skill, site: a.site } });
      return null;
    }
    case 'setOrder': {
      const o = w.orders.find((x) => x.id === a.order);
      if (!o) return 'unknownId';
      if (o.status === 'ended' || o.terms.kind !== a.terms.kind || bindsAll(o.terms)) return 'notPossible';
      if (seat !== o.giver && seat !== o.recipient) return 'notYourSeat';
      if (a.terms.kind === 'kit') return setKit(c, seat, o, a.terms);
      const terms = checkTerms(c, o.giver, a.terms, o.id);
      if (refused(terms)) return terms;
      if (seat !== o.giver && raises(o.terms, terms)) return 'notYourSeat';
      o.terms = terms;
      changed(c, o, seat);
      sign(c, o, seat);
      return null;
    }
    case 'offerOrder': {
      if (bindsAll(a.terms)) return 'needsCongress';
      if (w.commonRules.startsSuspended) return 'startsSuspended';
      if (!isText(a.title, 120) || a.title.length === 0) return 'notPossible';
      if (a.recipient !== null && (!known(s.seats, a.recipient) || a.recipient === seat)) return 'unknownId';
      if (!isRound(a.firstRound) || a.firstRound < w.clock.round || (a.lastRound !== null && (!isRound(a.lastRound) || a.lastRound < a.firstRound))) return 'badAmount';
      if (w.orders.filter((o) => o.status !== 'ended').length >= 200) return 'limitReached';
      const terms = checkTerms(c, seat, a.terms, null);
      if (refused(terms)) return terms;
      // The same offer made again changes the one that stands, in the rounds it names.
      const old = w.works && terms.kind === 'delivery' && a.lastRound === null && a.firstRound === w.clock.round ? w.orders.find((o) => o.status === 'running' && o.basis === 'voluntary'
        && o.claim === null && o.lastRound === null && o.giver === seat && o.recipient === a.recipient && o.title === a.title && sameDelivery(o.terms, terms)) : undefined;
      if (old?.terms.kind === 'delivery' && terms.kind === 'delivery') {
        const { byRound } = terms;
        old.terms = { ...terms, byRound: old.terms.byRound.map((n, i) => (at(byRound, i) > 0 ? at(byRound, i) : n)) };
        changed(c, old, seat);
        sign(c, old, seat);
        return null;
      }
      const order: OrderState = {
        id: id<OrderId>(w.nextIds.order), title: a.title, giver: seat, recipient: a.recipient, terms, basis: 'voluntary', signedBy: [seat],
        firstRound: a.firstRound, lastRound: a.lastRound, status: 'running', claim: null, author: { seat, round: w.clock.round },
      };
      w.nextIds.order += 1;
      w.orders.push(order);
      c.ev.push({ type: 'orderChanged', order: order.id, by: seat });
      return null;
    }
    case 'signOrder': {
      const o = w.orders.find((x) => x.id === a.order);
      if (!o) return 'unknownId';
      if (seat !== o.giver && seat !== o.recipient) return 'notYourSeat';
      if (o.status === 'ended' || o.status === 'unsettled' || o.signedBy.includes(seat)) return 'notPossible';
      sign(c, o, seat);
      return null;
    }
    case 'setService': {
      if (!known(s.services, a.service)) return 'unknownId';
      if (s.timetable === undefined ? !stopsOf(c, a.service).some((r) => own(r)) : seat !== s.timetable) return 'notYourSeat';
      if (!known(s.rules.windows, a.window)) return 'unknownId';
      if (gone(c, a.service) || hasWindowPassed(c, a.service)) return 'trainGone';
      const row = at(w.services, a.service);
      row.runs = a.runs === true;
      row.window = a.window;
      row.priority = a.priority === true;
      return null;
    }
    case 'askForTrain': {
      if (!known(s.services, a.service)) return 'unknownId';
      // Where every council on the way may set a service, there is nobody to ask; the keeper need not ask itself.
      if (s.timetable === undefined || seat === s.timetable) return 'notPossible';
      const row = at(w.services, a.service);
      const others = (row.asks ?? []).filter((x) => x.seat !== seat);
      if (a.wish === null) {
        if (others.length === (row.asks ?? []).length) return 'notPossible';
        putAsks(row, others);
      } else {
        const wish: TrainWish = { runs: a.wish.runs === true, window: a.wish.window, priority: a.wish.priority === true, route: a.wish.route && [...a.wish.route] };
        if (!known(s.rules.windows, wish.window)) return 'unknownId';
        const wrong = wish.route && badRoute(c, a.service, wish.route);
        if (wrong) return wrong;
        if (gone(c, a.service) || hasWindowPassed(c, a.service)) return 'trainGone';
        if (grants(c, a.service, wish)) return 'notPossible';
        putAsks(row, [...others, { seat, wish, round: w.clock.round }]);
      }
      c.ev.push({ type: 'trainAsk', service: a.service, seat, what: a.wish === null ? 'withdrawn' : 'asked' });
      return null;
    }
    case 'answerTrain': {
      if (!known(s.services, a.service)) return 'unknownId';
      if (seat !== s.timetable) return 'notYourSeat';
      const row = at(w.services, a.service);
      const asked = row.asks?.find((x) => x.seat === a.from && x.answer === undefined);
      if (!asked) return 'notPossible';
      if (a.agree === true) {
        if (gone(c, a.service) || hasWindowPassed(c, a.service)) return 'trainGone';
        const { route, ...times } = asked.wish;
        Object.assign(row, times);
        // The way was looked at when it was asked for, and the only thing it can be now is the one the train already takes.
        if (route) applyBuild(c, seat, { type: 'setRoute', service: a.service, route });
      }
      asked.answer = a.agree === true ? 'agreed' : 'refused';
      if (a.agree !== true && oneOf(a.why, 'hunger', 'late', 'other', 'gone', 'holds')) asked.why = a.why;
      c.ev.push({ type: 'trainAsk', service: a.service, seat: a.from, what: asked.answer });
      return null;
    }
    case 'setKit': {
      const o = w.orders.find((x) => x.id === a.order);
      if (!o) return 'unknownId';
      if (seat !== o.giver) return 'notYourSeat';
      if (o.terms.kind !== 'kit' || o.status === 'ended') return 'notPossible';
      // A reason goes with the choice it was given for.
      delete o.why;
      return setKit(c, seat, o, {
        kind: 'kit', kitType: o.terms.kitType, site: a.site, technique: a.technique, way: a.way, custody: a.custody, service: a.service,
        ...(a.project === undefined ? {} : { project: a.project }),
      });
    }
    case 'setTechnique': {
      if (!known(s.sites, a.site) || !known(s.techniques, a.technique)) return 'unknownId';
      const site = at(s.sites, a.site);
      if (!own(site.region)) return 'notYourSeat';
      const card = at(s.techniques, a.technique);
      if (!site.techniques.includes(a.technique) || !card.open || at(w.sites, a.site).technique === a.technique) return 'notPossible';
      if (needsBuilding(c, a.technique) && !w.works?.buildings.some((b) => b.site === a.site && isOpenBuilding(b) && typeOf(c, b).technique === a.technique)) return 'notPossible';
      const kits = w.kits.filter((k) => k.site === a.site && k.technique === a.technique && k.status === 'inUse').length;
      if (card.kits.kitType !== null && kits < card.kits.count) return 'notPossible';
      useTechnique(c, a.site, a.technique);
      restaff(c, site.region);
      return null;
    }
    case 'setGovernance': {
      if (!known(s.sites, a.site)) return 'unknownId';
      if (!own(at(s.sites, a.site).region)) return 'notYourSeat';
      const g = a.governance;
      if (!oneOf(g.direction, 'director', 'directorUnderCommittee', 'jointTeam', 'council') || !oneOf(g.chosenBy, 'appointed', 'elected', 'lot')
        || !oneOf(g.incentive, 'none', 'premium', 'training', 'betterWork', 'collectiveBonus', 'appeal')) return 'notPossible';
      if (!isAmount(g.floorShifts)) return 'badAmount';
      at(w.sites, a.site).governance = {
        direction: g.direction, chosenBy: g.chosenBy, recallable: g.recallable === true, floorShifts: g.floorShifts, incentive: g.incentive,
        pieceRates: g.pieceRates === true,
      };
      return null;
    }
    case 'setSocialProduct': {
      if (s.socialProduct === null) return 'notPossible';
      const cut = checkCut(a.cut);
      if (refused(cut)) return cut;
      w.planned.socialProduct = cut;
      return null;
    }
    case 'freeGood': {
      if (!known(s.regions, a.region) || !known(s.goods, a.good)) return 'unknownId';
      if (!own(a.region)) return 'notYourSeat';
      setFree(c, a.good, a.region, a.free === true);
      return null;
    }
    default: return isBuildAct(a) ? applyBuild(c, seat, a) : 'notPossible';
  }
}

/** Makes a good free in a region, or ends that. */
export function setFree(c: Ctx, good: number, region: number, free: boolean): void {
  const row = at(c.w.goods, good);
  const r = at(c.w.regions, region).id;
  if (row.freeIn.includes(r) === free) return;
  row.freeIn = free ? [...row.freeIn, r].sort((a, b) => a - b) : row.freeIn.filter((x) => x !== r);
  c.ev.push({ type: 'goodFreed', good: row.id, region: r, free });
  if (free) minute(c, at(c.w.regions, r).seat, { kind: 'goodFreed', good: row.id });
}

/** Settles a kit order, while its kit is still in store. */
function setKit(c: Ctx, seat: SeatId, o: OrderState, asked: Extract<OrderTerms, { kind: 'kit' }>): RefusalReason | null {
  const { s, w } = c;
  if (seat !== o.giver) return 'notYourSeat';
  if (w.commonRules.startsSuspended || o.status === 'suspended') return 'startsSuspended';
  if (o.basis === 'adopted') return 'needsCongress';
  const old = o.terms;
  if (old.kind !== 'kit' || w.kits.some((k) => (k.status === 'moving' || k.status === 'waitingForCrew') && k.site === old.site && k.technique === old.technique)) return 'notPossible';
  if (loadedOn(c, o.id)) return 'trainGone';
  const terms = checkKit(c, seat, { ...asked, kitType: old.kitType }, o.id);
  if (refused(terms)) return terms;
  o.terms = terms;
  o.status = 'running';
  const to = at(w.regions, at(s.sites, terms.site as number).region).seat;
  o.recipient = to === seat ? null : to;
  changed(c, o, seat);
  sign(c, o, seat);
  return null;
}
