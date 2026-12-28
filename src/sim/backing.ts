// Backing what another delegation proposes. A railhead that is marked out, begun,
// or shown by the siding laid for it is a proposal to the whole line: it wants a
// kit, steel and masonry that others have. The bots put their weight behind it
// after judging it, and can say what decided them.
import type { BuildingTypeId, ProjectId } from '../shared/ids';
import { validSpots } from '../shared/ground';
import { weeksOver } from '../shared/opening';
import type { BotReason, DraftTerms } from '../shared/state';
import type { BuildingTypeDef, ProjectState, StageDef } from '../shared/works';
import { addStock, at, depotOf, F, ONE, stockAt, type Ctx } from './base';
import { sendHome } from './build';
import { crewOf, goesUp, groundIn, mapOf, regionOf, stagesOf } from './buildings';
import { crewFor, lacking, makes, promise, sender } from './builders';
import type { Desk } from './desk';
import { missedIn, type Replay } from './planner';
import { applyPlanning } from './planning';

/** What a delegation thinks of a proposal, and the first thing that decided it. */
export interface Backing { backs: boolean; reason: BotReason }

/** A building that lets more be loaded and takes a kit: a railhead. */
const loadsTrains = (t: BuildingTypeDef): boolean => t.technique !== null && t.uses.some((u) => u.effects.some((e) => e.kind === 'loading'));

/** The railhead a project is, or the one a siding is laid for. Null for everything else, and where one stands already. */
export function proposedBy(c: Ctx, p: ProjectState): BuildingTypeDef | null {
  const { works } = c.w;
  const map = mapOf(c);
  if (p.what.kind === 'building') {
    const type = at(map.buildingTypes, p.what.type);
    return loadsTrains(type) ? type : null;
  }
  if (!works || p.what.kind !== 'line' || p.what.place.kind !== 'ground') return null;
  const type = map.buildingTypes.find((t) => loadsTrains(t) && t.touches.some((x) => x.what === 'track'));
  const there = (id: BuildingTypeId) => works.buildings.some((b) => b.type === id && regionOf(c, b.site) === regionOf(c, p.site))
    || works.projects.some((x) => x.what.kind === 'building' && x.what.type === id && regionOf(c, x.site) === regionOf(c, p.site));
  return type && !there(type.id) ? type : null;
}

/** What a project will still be built of: for a siding, the railhead it is laid for as well. */
export const stagesAhead = (c: Ctx, p: ProjectState): StageDef[] => [...stagesOf(c, p.what).slice(p.stage), ...(p.what.kind === 'line' ? proposedBy(c, p)?.stages ?? [] : [])];

/** Puts the proposal into a world played ahead: begun, staffed, with the next kit. Returns the project and the round of its kit. */
function carryOut(c: Ctx, p: ProjectState): { id: ProjectId; kit: number } | null {
  const { s, w } = c;
  const { works } = w;
  const type = proposedBy(c, p);
  if (!works || !type) return null;
  let own = works.projects.find((x) => x.id === p.id);
  if (own?.what.kind === 'line' && own.what.place.kind === 'ground') {
    // The siding is taken to be there, and what it is built of and cannot be made at home to be gone from the store.
    const region = regionOf(c, p.site);
    for (const q of stagesOf(c, own.what).slice(own.stage).flatMap((x) => x.goods)) {
      let wants = q.amount - (own.delivered.find((x) => x.good === q.good)?.amount ?? 0);
      if (makes(c, region, q.good)) continue;
      for (const site of at(c.ix.sitesOf, region)) {
        const take = Math.min(Math.max(0, wants), stockAt(w, site, q.good));
        addStock(w, site, q.good, -take);
        wants -= take;
      }
    }
    works.tracks.push({ id: works.nextIds.track as never, work: own.what.work, spot: own.what.place.spot, builtRound: w.clock.round });
    works.nextIds.track += 1;
    sendHome(c, own);
    works.projects = works.projects.filter((x) => x.id !== p.id);
    const spot = validSpots(s, w, p.seat, type.id, groundIn(c, regionOf(c, p.site)) as never)[0];
    if (!spot || applyPlanning(c, p.seat, { type: 'placeBuilding', building: type.id, spot, start: true, crews: [] }) !== null) return null;
    own = works.projects.at(-1);
  }
  if (!own) return null;
  if (own.status === 'surveyed' || own.status === 'paused') own.status = 'building';
  const stages = stagesOf(c, own.what).slice(own.stage);
  const most = [...stages].sort((a, b) => crewOf(c, b.shifts).any - crewOf(c, a.shifts).any).find((x) => x.key !== 'fitting');
  // The later stages take more hands than the first; its council will find them, so the forecast does.
  const sent = w.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (l.project === own.id ? l.shifts : 0), 0), 0);
  const short = most ? crewOf(c, most.shifts).any - sent : 0;
  for (const x of (short > 0 && crewFor({ c, s, w }, regionOf(c, own.site), [{ kind: 'assigned', skill: null, shifts: F(short) }])) || []) {
    const has = at(w.groups, x.group).week.reduce((n, l) => n + (l.project === own.id && l.sex === x.sex ? l.shifts : 0), 0);
    applyPlanning(c, p.seat, { type: 'assignCrews', project: own.id, ...x, shifts: F(has + x.shifts) });
  }
  const { id } = own;
  const coming = own.kit !== null ? w.clock.round : w.orders.find((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === own.site)?.firstRound;
  const kit = coming ?? (goesUp(c, own)?.kit ? promise(c, own, true) : null);
  return kit === null ? null : { id, kit };
}

/** Takes trains that were sent round a bad stretch to be back on their own way, unless the line there is still down. */
function backOnTheirWay(c: Ctx): void {
  const down = (path: number) => (c.w.works?.stretches ?? []).some((x) => x.damage && at(mapOf(c).stretches, x.id).path === path);
  for (const v of c.w.services) if (v.route && !at(c.s.services, v.id).route.some(down)) delete v.route;
}

const over = (run: Replay): number => weeksOver(run.c.s, run.c.w.groups).reduce((n, x) => n + x.over, 0);

/** What people go without until the game ends: what is played ahead, and the rest at the pace of the last year of it. A railhead stands longer than a forecast looks. */
function missedToTheEnd(run: Replay): number {
  const { length } = run.c.s;
  const year = Math.min(run.rounds, length.roundsPerYear);
  const left = length.years === null || year === 0 ? 0 : length.years * length.roundsPerYear - run.from - run.rounds;
  const lately = run.trace.missed.reduce((n, m) => n + (m.round >= run.from + run.rounds - year ? m.short : 0), 0);
  return missedIn(run.trace) + (left > 0 ? Math.floor((lately * left) / year) : 0);
}

/**
 * Whether a delegation backs a proposed railhead. It is played ahead with what is offered for it, the next kit and the
 * grain that could then be sent, against the plan as it stands. It is refused when people would go without more than they
 * would by the end of the game as things stand, when a week would pass the rule, or when it would not be ready to take its kit.
 */
export function backingOf(d: Desk, p: ProjectState, offer: (c: Ctx) => void = () => {}): Backing {
  const { s } = d;
  const said = (backs: boolean, decidedBy: BotReason['decidedBy'], row: BotReason['row'], difference: number): Backing => ({ backs, reason: { decidedBy, row, difference: F(Math.abs(difference)) } });
  let made = null as ReturnType<typeof carryOut>;
  // Once trains are loaded by machine, more is sent, as far as there is grain and it feeds somebody.
  const extra: number[] = Array.from({ length: s.length.roundsPerYear }, () => 0);
  const play = () => d.play((c) => {
    backOnTheirWay(c);
    offer(c);
    made = carryOut(c, p);
    const o = made && c.w.orders.find((x) => x.status === 'running' && x.terms.kind === 'delivery' && x.terms.from === regionOf(c, p.site));
    if (!made || o?.terms.kind !== 'delivery' || extra.every((n) => n === 0)) return;
    applyPlanning(c, o.giver, { type: 'offerOrder', title: o.title, recipient: o.recipient ?? o.giver, firstRound: made.kit + 1, lastRound: null, terms: { ...o.terms, byRound: extra.map(F) } });
  });
  let then = play();
  for (let i = 0; i < extra.length && made; i += 1) {
    const before = then;
    extra[i] = ONE;
    then = play();
    if (missedIn(then.trace) >= missedIn(before.trace)) { extra[i] = 0; then = before; }
  }
  const now = d.play(backOnTheirWay);
  const id = made?.id;
  if (!made || !then.trace.finished.some((f) => f.project === id && f.round <= made!.kit + 1)) return said(false, 'draftOrder', null, 0);
  const more = over(then) - over(now);
  if (more > 0) return said(false, 'linePriority', 'longestWeek', more);
  const missed = missedToTheEnd(then) - missedToTheEnd(now);
  return said(missed <= 0, 'unmetNeeds', 'needsMissed', missed);
}

/** Brings in from others what the project lacks and somebody can send: the view of one who is asked for hands, not for goods. */
export const asIfSent = (p: ProjectState) => (c: Ctx): void => {
  const region = regionOf(c, p.site);
  for (const x of lacking(c, region, stagesAhead(c, p), p.delivered)) if (sender(c, region, x.good, x.amount)) addStock(c.w, depotOf(c, region, x.good, p.site), x.good, x.amount);
};

/** The view of a draft that sends its kit to a proposed railhead, or null for every other draft. */
export function backingOfDraft(d: Desk, terms: DraftTerms): Backing | null {
  const kit = terms.changes.find((x) => x.terms?.kind === 'kit')?.terms;
  const p = kit?.kind === 'kit' ? d.w.works?.projects.find((x) => x.what.kind === 'building' && x.site === kit.site && x.kit === null && proposedBy(d.c, x)?.technique === kit.technique) : undefined;
  return p ? backingOf(d, p) : null;
}
