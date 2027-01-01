// Names and figures as the sheets print them. Every name comes from the
// scenario; the sentences here are the game's own.
import type { RefusalReason } from '../shared/commands';
import { roundOfYear, yearOf, type Length } from '../shared/calendar';
import { FIXED_ONE, formatFixed, type Fixed } from '../shared/fixed';
import type { SessionProblem } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { BotReason, CongressStage, HarvestRecord, KitReason, Remedy, ShortageLink, SowingNeed, SowingReason, WorldState } from '../shared/state';
import type { Holder, PlacementReason, StallReason, Terrain, TouchRule, WorkWhat } from '../shared/works';
import type { ComparisonRow, Fallback, Measure, OrderTerms, PledgeThing, WorkKind } from '../shared/terms';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** A round of the year, the way a printed timetable numbers its columns. */
export const roman = (n: number): string => ROMAN[n] ?? String(n);
export const roundName = (length: Length, round: number): string => `year ${yearOf(length, round)}, round ${roman(roundOfYear(length, round))}`;
/** Two decimals at most: 10.666 prints as 10.67. */
export function fig(v: Fixed): string {
  return formatFixed((Math.round(v / 10) * 10) as Fixed);
}
export const signed = (v: Fixed): string => (v > 0 ? `+${fig(v)}` : fig(v));
export const cap = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);
/** The first letter made small, for a phrase that lands inside a sentence. Names keep theirs. */
export const uncap = (s: string): string => s.charAt(0).toLocaleLowerCase() + s.slice(1);
export function list(words: readonly string[]): string {
  if (words.length < 2) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export const crewCount = (n: Fixed): string => `${fig(n)} ${n === FIXED_ONE ? 'crew' : 'crews'}`;

export const WORK: Record<WorkKind, string> = { assigned: 'Paid work', household: 'Housework', care: 'Care' };
export const ROWS: Record<ComparisonRow, string> = {
  needsMissed: 'Needs missed', longestWeek: 'Longest week', reserves: 'Reserves left', carbon: 'Carbon',
};
export const STAGES: Record<CongressStage, { name: string; task: string }> = {
  readback: { name: 'Promises', task: 'Each promise from the last session: kept or missed.' },
  dispute: { name: 'Dispute', task: 'One order is in dispute this session. The Congress decides whether to change it.' },
  drafts: { name: 'Proposals', task: 'The delegation the order affects writes the first proposal. Each other delegation may write one alternative.' },
  amendments: { name: 'Amendments', task: 'An amendment changes one order in a proposal, and what is given in return. A delegation that is asked for more must sign.' },
  draftVote: { name: 'First vote', task: 'Vote for one proposal. The one with most votes goes to the final vote. If the votes are equal, it is the affected delegation\'s.' },
  finalVote: { name: 'Final vote', task: 'Vote for the proposal, or for no change.' },
};

export const REFUSED: Record<RefusalReason, string> = {
  roundGone: 'That round is over. Its trains have left.', wrongPhase: 'That cannot be done at this stage.', notYourSeat: 'Another delegation decides that.',
  unknownId: 'That no longer exists.', badAmount: 'That amount is not allowed.', notSigned: 'A delegation that is asked for more has not signed yet.',
  oldVersion: 'The proposal has changed since you opened it.', noVote: 'Your delegation has no vote.', limitReached: 'Your delegation has used all it is allowed this session.',
  needsCongress: 'Only a Congress can decide that.', notCreditor: 'Only the delegation a promise is owed to can release it.',
  startsSuspended: 'No new building can start until the next Congress adopts a proposal.', slotTaken: 'That slot on the train is taken.', notPossible: 'That cannot be done here.',
  badGround: 'It cannot be built there.', trainGone: 'That train has left. You can change it when the next round opens.',
};
export const PROBLEM: Record<SessionProblem, string> = {
  roomNotFound: 'No room has that code.', roomFull: 'That room is full.', cannotConnect: 'Could not connect to the host.',
  signallingDown: 'The room service is not answering. A direct address still works.', versionDiffers: 'You and the host have different versions of the game.',
  olderThanHost: 'You have an older version of the game than the host.', newerThanHost: 'The host has an older version of the game than you.',
  saveUnreadable: 'That save cannot be read.', saveOtherVersion: 'That save is from another version of the game. This version cannot open it.', hostLost: 'The connection to the host is lost.', removed: 'The host gave your delegation to someone else.',
};
/** When a newer game can be had, by what the press does. */
export const UPDATE = {
  reload: 'A new version is ready. Restart to play it.', install: 'A new version is ready. Restart to install it.',
  page: 'A new version is out. Open the page to download it.',
};

export interface Names { scenario: Scenario; state?: WorldState }
export const seatName = (n: Names, id: number | null): string => (id === null ? 'everyone' : n.scenario.seats[id]?.name ?? '');
/** A council inside a sentence. Place names need no article; an older scenario's "The ..." loses its capital. */
export const theSeat = (n: Names, id: number | null): string => seatName(n, id).replace(/^The /, 'the ');
export const regionName = (n: Names, id: number): string => n.scenario.regions[id]?.name ?? '';
export const siteName = (n: Names, id: number): string => n.scenario.sites[id]?.name ?? '';
export const goodName = (n: Names, id: number): string => n.scenario.goods[id]?.name ?? '';
export const groupName = (n: Names, id: number): string => n.scenario.groups[id]?.name ?? '';
export const serviceName = (n: Names, id: number | null): string => (id === null ? 'no train' : n.scenario.services[id]?.name ?? '');
export const techniqueName = (n: Names, id: number): string => n.scenario.techniques[id]?.name ?? '';
export const orderTitle = (n: Names & { state: WorldState }, id: number | null): string => n.state.orders.find((o) => o.id === id)?.title ?? 'a new order';
export const buildingName = (n: Names, id: number): string => n.scenario.map?.buildingTypes[id]?.name ?? '';
export const standingName = (n: Names, id: number): string => { const b = n.state?.works?.buildings.find((x) => x.id === id); return b ? buildingName(n, b.type) : 'A building'; };
/** What a project is for, in a few words. */
export function workName(n: Names, w: WorkWhat): string {
  switch (w.kind) {
    case 'building': return uncap(buildingName(n, w.type));
    case 'line': return uncap(n.scenario.map?.lineWorks[w.work]?.name ?? '') + (w.place.kind === 'stretch' ? `, ${n.scenario.map?.stretches[w.place.stretch]?.name ?? ''}` : '');
    case 'demolish': return `taking down ${uncap(standingName(n, w.building))}`;
    case 'lift': return 'lifting a siding';
  }
}
export const projectName = (n: Names, id: number): string => { const p = n.state?.works?.projects.find((x) => x.id === id); return p ? workName(n, p.what) : 'a project'; };
/** The word a good is counted in, for a given amount: "loads", "share". Empty for a good without one. */
export function unitOf(n: Names, good: number, amount: Fixed): string {
  const unit = n.scenario.goods[good]?.short;
  return unit ? amount === FIXED_ONE ? unit : `${unit}s` : '';
}
/** An amount with its counting word: "2 loads of grain", "1 share of meals", "1 machine kit". */
export function goods(n: Names, amount: Fixed, good: number): string {
  const name = goodName(n, good).toLocaleLowerCase();
  const { short } = n.scenario.goods[good] ?? {};
  // A name that ends in its own unit is not told twice.
  if (short && name.endsWith(`${short}s`)) return `${fig(amount)} ${amount === FIXED_ONE ? name.slice(0, -1) : name}`;
  return short ? `${fig(amount)} ${unitOf(n, good, amount)} of ${name}` : `${fig(amount)} ${name}`;
}
/** Several goods in one line, amounts of the same good added up. */
export function goodsList(n: Names, all: readonly { good: number; amount: Fixed }[]): string {
  const by = new Map<number, number>();
  for (const q of all) by.set(q.good, (by.get(q.good) ?? 0) + q.amount);
  return list([...by].filter(([, amount]) => amount > 0).map(([good, amount]) => goods(n, amount as Fixed, good)));
}
/** What the carbon of a comparison is counted in: "loads over one line". */
export function carbonUnit(n: Names): string {
  const unit = n.scenario.stocks.find((s) => s.counts === 'yearlyBudget')?.unit ?? '';
  return unit.replace(/^\S+/, (word) => `${word}s`);
}

/** What an order commits its giver to, in one line. */
export function termsLine(n: Names, t: OrderTerms): string {
  const total = (xs: readonly Fixed[]): Fixed => xs.reduce((a, b) => a + b, 0) as Fixed;
  switch (t.kind) {
    case 'delivery': return `${regionName(n, t.from)} sends ${regionName(n, t.to)} ${goods(n, total(t.byRound), t.good)} a year by ${serviceName(n, t.service)} (${t.byRound.map(fig).join(', ')} by round)`;
    case 'travel': return `${cap(t.who)} from ${regionName(n, t.from)} to ${regionName(n, t.to)} by ${serviceName(n, t.service)} (${t.byRound.map(fig).join(', ')} by round)`;
    case 'kit': return t.site === null || t.technique === null ? 'Nobody has decided where it goes'
      : `${techniqueName(n, t.technique)}, at ${siteName(n, t.site)}. ${t.way === 'fitter' ? 'A fitter comes with it' : 'Drawings are sent and a local crew is trained'}. Held by ${t.custody === 'commonPlan' ? 'the common plan' : 'the local council'}`;
    case 'crewLoan': return `${crewCount(t.crews)} of ${groupName(n, t.group)} at work in ${regionName(n, t.to)}`;
    case 'exchange': return `${t.gives.map((q) => goods(n, q.amount, q.good)).join(', ')} for ${t.receives.map((q) => goods(n, q.amount, q.good)).join(', ')}`;
    case 'freeGood': return `${goodName(n, t.good)} free ${t.regions.length === 0 ? 'everywhere' : `in ${list(t.regions.map((r) => regionName(n, r)))}`}`;
    case 'workingDay': return `Nobody is assigned more than ${fig(t.maxShifts)} shifts a week`;
    case 'custodyRule': return `Kits held by ${t.custody === 'commonPlan' ? 'the common plan' : 'the local council'}`;
    case 'tradeRule': return `${goodName(n, t.good)} ${t.allowed ? 'may' : 'may not'} be traded`;
    case 'cancelClaim': return `${n.scenario.claims[t.claim]?.name ?? 'The claim'} ends`;
    case 'power': return `${n.scenario.powers[t.power]?.name ?? 'A power'}: ${t.action}`;
    case 'collectionBan': return `Nothing is collected in ${regionName(n, t.region)}`;
    case 'relief': return `Relief for ${regionName(n, t.region)}`;
    case 'review': return `A public review of detentions and deaths in ${regionName(n, t.region)}`;
    case 'office': return `${t.action === 'open' ? 'Opens' : 'Closes'} an office in ${regionName(n, t.region)}: ${t.purpose}`;
    case 'ecologyLimit': return `${n.scenario.stocks[t.stock]?.name ?? ''} in ${regionName(n, t.region)}: ${fig(t.perYear)} a year at most`;
    case 'returnTerms': return `Terms on which ${regionName(n, t.region)} rejoins the common plan`;
    case 'force': return `A force in ${regionName(n, t.mandate.region)}: ${t.action}`;
    case 'settlement': return `Terms offered to the people of ${regionName(n, t.region)}`;
    case 'socialProduct': return 'How the social product is divided';
    case 'planning': return 'How the plan is made and who may use it';
    case 'votingRule': return t.rule === 'onePerDelegation' ? 'One vote for each delegation' : 'Votes by population';
  }
}

export function linkLine(n: Names, l: ShortageLink): { what: string; figure: string } {
  switch (l.kind) {
    case 'need': return { what: `${groupName(n, l.group)} go without ${goodName(n, l.good).toLocaleLowerCase()}`, figure: fig(l.short) };
    case 'good': return { what: `${goodName(n, l.good)} short in ${regionName(n, l.region)}`, figure: fig(l.short) };
    case 'process': return { what: `${n.scenario.processes[l.process]?.name ?? ''} runs below plan at ${siteName(n, l.site)}`, figure: fig(l.short) };
    case 'mastery': return { what: `The crew at ${siteName(n, l.site)} is still learning the new machines`, figure: `${Math.round(l.rate / 10)}%` };
    case 'shifts': return { what: `Shifts a week short at ${siteName(n, l.site)}`, figure: fig(l.short) };
    case 'path': return { what: `${l.what === 'freight' ? 'Freight slots' : 'Seats'} short on ${n.scenario.paths[l.path]?.name ?? ''}`, figure: fig(l.short) };
    case 'reserve': return { what: `${goodName(n, l.good)} held back at ${siteName(n, l.site)}`, figure: fig(l.held) };
    case 'ecology': return { what: `${n.scenario.stocks[l.stock]?.name ?? ''} over its limit`, figure: fig(l.over) };
    case 'project': return { what: `${cap(projectName(n, l.project))} has stopped: ${stallLine(n, l.reason)}`, figure: '' };
    case 'stretch': return { what: `Freight slots short between ${n.scenario.map?.stretches[l.stretch]?.name ?? ''}`, figure: fig(l.short) };
    case 'loading': return { what: `${regionName(n, l.region)} cannot load or unload it all`, figure: fig(l.short) };
  }
}

/** Why a project has stopped, to follow a colon. */
export function stallLine(n: Names, r: StallReason): string {
  switch (r.kind) {
    case 'startsSuspended': return 'no new building may start until the Congress adopts a proposal';
    case 'goods': return `${goods(n, r.short, r.good)} short`;
    case 'kit': return 'its machine kit has not come';
    case 'season': return `it waits for ${roundName(n.scenario.length, r.nextRound)}`;
    case 'crew': return `${fig(r.short)} shifts a week short`;
  }
}

/** Kinds of ground, as they stand in a sentence. */
export const GROUND_WORD: Record<Terrain, string> = {
  open: 'open ground', field: 'a field', common: 'common land', yard: 'the yard', road: 'the road', line: 'the railway line', water: 'water', canal: 'the canal', built: 'houses',
};
/** A length along the ground. The grid is the game's own business: a player reads metres. */
export const metres = (n: Names, cells: number, ground = 0): string => `${cells * (n.scenario.map?.grounds[ground]?.cell ?? 100)} m`;
function besideWhat(n: Names, r: TouchRule, ground?: number): string {
  switch (r.what) {
    case 'road': return 'a road';
    case 'line': return 'the line';
    case 'canal': return 'the canal';
    case 'water': return 'the water';
    case 'track': return r.length > 0 ? `a siding of ${metres(n, r.length, ground)} or more` : 'a siding';
    case 'building': return r.type === null ? 'another building' : `a ${uncap(buildingName(n, r.type))}`;
  }
}
/** Why a thing cannot stand where the cursor is. Short enough to read while the ghost moves. `under` names the wrong ground. */
export function placementLine(n: Names, r: PlacementReason, under: readonly Terrain[] = [], ground?: number): string {
  switch (r.kind) {
    case 'unknown': return 'It cannot be built here';
    case 'offTheGround': return 'It runs off the edge of the district';
    case 'notYourRegion': return `${seatName(n, r.seat)} decides here`;
    case 'notYourWork': return 'Another council builds these';
    case 'wrongGround': return under.length > 0 ? `It cannot be built on ${list(under.map((t) => GROUND_WORD[t]))}` : 'It cannot be built on this kind of ground';
    case 'occupied': return 'Something is built here already';
    case 'outsidePlot': return 'It must fit inside one plot';
    case 'wrongSite': return `It does not belong at ${siteName(n, r.site)}`;
    case 'notTouching': return `It must be next to ${besideWhat(n, r.rule, ground)}`;
    case 'wrongLength': return `A siding is ${metres(n, r.least, ground)} to ${metres(n, r.most, ground)} long, so that a whole train fits`;
    case 'notJoined': return 'Neither end joins the railway line';
    case 'tooMany': return 'There is no room for another';
    case 'startsSuspended': return 'No new building can start until the Congress adopts a proposal';
  }
}
/** Who holds a plot, as a sentence without its full stop. */
export function holderLine(n: Names, holder: Holder): string {
  const who = holder.group === null ? '' : groupName(n, holder.group);
  switch (holder.kind) {
    case 'public': return 'Public land';
    case 'commons': return who ? `Common land. ${who} use it` : 'Common land';
    case 'cooperative': return who ? `Held by a cooperative of ${uncap(who)}` : 'Held by a cooperative';
    case 'households': return who ? `Held by ${uncap(who)}` : 'Held by households';
  }
}
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** A small whole number as a word, anything else as a figure. */
export const count = (v: Fixed): string => (v % FIXED_ONE === 0 ? NUMBERS[v / FIXED_ONE] : undefined) ?? fig(v);
export const pathName = (n: Names, id: number): string => n.scenario.paths[id]?.name ?? '';
export const stretchName = (n: Names, id: number): string => n.scenario.map?.stretches[id]?.name ?? '';
export const plotName = (n: Names, id: number): string => n.scenario.map?.plots[id]?.name ?? '';

export function remedyLine(n: Names, r: Remedy): { what: string; cost: string } {
  const by = (round: number): string => `Ready in ${roundName(n.scenario.length, round)}`;
  switch (r.kind) {
    case 'cutUse': return { what: `Ask for ${goods(n, r.by, r.good)} less in ${regionName(n, r.region)}`, cost: 'People there go without, and everyone can see it in the plan' };
    case 'switchTechnique': return { what: `${techniqueName(n, r.technique)} at ${siteName(n, r.site)}`, cost: by(r.readyRound) };
    case 'drawReserve': return {
      what: `Release ${goods(n, r.amount, r.good)} from ${siteName(n, r.site)}`,
      cost: r.costsLater.length === 0 ? 'A reserve can be used once' : `Costs ${r.costsLater.map((q) => goods(n, q.amount, q.good)).join(', ')} later`,
    };
    case 'askSeat': return { what: `Ask ${seatName(n, r.seat)} for ${goods(n, r.amount, r.good)}`, cost: 'Only the delegation that gives can raise an order' };
    case 'lengthenWeek': return { what: `${fig(r.shifts)} more shifts a week from ${groupName(n, r.group)}`, cost: 'Their working week gets longer' };
    case 'fitKit': return { what: `${techniqueName(n, r.technique)}, with a machine kit`, cost: by(r.readyRound) };
    case 'build': return { what: `Build ${uncap(buildingName(n, r.building))} in ${regionName(n, r.region)}`, cost: by(r.readyRound) };
    case 'lineWork': return { what: `${n.scenario.map?.lineWorks[r.work]?.name ?? ''}, ${n.scenario.map?.stretches[r.stretch]?.name ?? ''}`, cost: by(r.readyRound) };
    case 'staffProject': return { what: `${fig(r.shifts)} more shifts a week on ${projectName(n, r.project)}`, cost: 'Those crews leave other work, or their week gets longer' };
  }
}

export function thingLine(n: Names, t: PledgeThing): string {
  switch (t.kind) {
    case 'goods': return `${goods(n, t.amount, t.good)} by ${serviceName(n, t.service)}`;
    case 'shifts': return `${fig(t.shifts)} shifts a week in ${regionName(n, t.to)}`;
    case 'seats': return `${fig(t.seats)} seats on ${serviceName(n, t.service)}`;
    case 'training': return `${crewCount(t.crews)} trained in ${regionName(n, t.region)}`;
    case 'kit': return `The next machine kit, for ${siteName(n, t.site)}`;
    case 'settlement': return `Terms for the people of ${regionName(n, t.region)}`;
  }
}
export function fallbackLine(n: Names, f: Fallback): string {
  switch (f.kind) {
    case 'openReserve': return `${siteName(n, f.site)} gives ${goods(n, f.amount, f.good)} from its reserve`;
    case 'shifts': return `${fig(f.shifts)} shifts are worked in ${regionName(n, f.to)} instead`;
    case 'nextKit': return `The next kit goes to ${siteName(n, f.site)}`;
    case 'firstAppeal': return 'Its appeal is heard first at the next Congress';
  }
}
export function reasonLine(r: BotReason): string {
  const d = r.difference === 0 ? '' : `, by ${fig(Math.abs(r.difference) as Fixed)}`;
  switch (r.decidedBy) {
    case 'unmetNeeds': return `Fewer needs missed${d}`;
    case 'brokenObligations': return `Keeps more signed promises${d}`;
    case 'linePriority': return r.row ? `Chose on ${uncap(ROWS[r.row])}${d ? `: the choices differ${d}` : ''}` : `Its line decided it${d}`;
    case 'draftOrder': return 'No difference, so it chose the first proposal';
  }
}
export function measureLine(n: Names, m: Measure): string {
  switch (m.kind) {
    case 'needsMissed': return `${goodName(n, m.good)} missed in ${regionName(n, m.region)}`;
    case 'longestWeek': return `Longest week in ${regionName(n, m.region)}`;
    case 'stock': return `${goodName(n, m.good)} in store in ${regionName(n, m.region)}`;
    case 'output': return `${goodName(n, m.good)} made at ${siteName(n, m.site)}`;
    case 'shiftsNeeded': return `Shifts needed at ${siteName(n, m.site)}`;
    case 'ecology': return `${n.scenario.stocks[m.stock]?.name ?? ''} used this year`;
  }
}

/** What one harvest gave: what grew, and what the weather took of it. */
export function harvestLine(n: Names, x: HarvestRecord): string {
  const [ordinary, grown] = (['ordinary', 'grown'] as const).map((k) => x.crops.reduce((a, c) => a + c[k], 0)) as [Fixed, Fixed];
  const lost = (ordinary - grown) as Fixed;
  const crops = list(x.crops.map((c) => `"${uncap(n.scenario.processes[c.process]?.name ?? '')}"`));
  return `${cap(roundName(n.scenario.length, x.round))}: ${fig(grown)} loads of ${uncap(goodName(n, x.good))} from ${crops} went into store. The weather took ${lost > 0 ? fig(lost) : 'nothing'}.`;
}
/** The people whom spare grain feeds for a year, in words. */
export function peopleFed(n: Names, loads: Fixed): string {
  const people = (loads / 1000) * (n.scenario.spare?.peoplePerLoad ?? 0);
  return people === 0 ? 'nobody' : people < 950000 ? `${Math.round(people / 10000) * 10},000 people` : `${(people / 1e6).toFixed(1).replace(/\.0$/, '')} million people`;
}
/** Why a bot sowed as it did, or sent a kit where it did, for somebody in a first game. */
export function kitOrCropReason(n: Names, r: SowingReason | SowingNeed | KitReason): string {
  const meals = (x: Fixed): string => (x === 0 ? 'nobody would go without meals' : `${fig(x)} shares of meals would be missing`);
  if (r.decidedBy === 'kit') {
    const by = r.because.difference;
    const to = `the railhead that ${regionName(n, n.scenario.sites[r.railhead]?.region ?? 0)} is building`;
    if (r.sent) return `The kit goes to ${to}. ${by === 0 ? 'Over the rest of the game no more people would go without meals because of it' : `Over the rest of the game ${fig(by)} fewer shares of meals would be missing`}.`;
    if (r.because.decidedBy === 'draftOrder') return `The kit was not sent to ${to}, because the building would not be ready to take it in time.`;
    if (r.because.row === 'longestWeek') return `The kit was not sent to ${to}, because working weeks would go ${fig(by)} shifts over the agreed limit.`;
    return `The kit was not sent to ${to}, because ${fig(by)} more shares of meals would be missing by the end of the game.`;
  }
  const name = (p: number): string => `"${uncap(n.scenario.processes[p]?.name ?? '')}"`;
  const price = r.shifts === 0 ? 'The work in the fields stays the same.' : `It takes ${fig(Math.abs(r.shifts) as Fixed)} shifts a week ${r.shifts > 0 ? 'more' : 'fewer'} in the fields.`;
  const what = `This council chose more of ${name(r.process)} and less of ${name(r.instead)}.`;
  if (r.decidedBy !== 'ecology') {
    return r.decidedBy === 'needs' ? `${what} With this choice ${meals(r.after)} over the next rounds. Without it, ${meals(r.before)}. ${price}`
      : `${what} With this choice other cities would lack ${fig(r.after)} of the loads they need by the end, and ${fig(r.before)} without it. ${price}`;
  }
  const stock = n.scenario.stocks[r.stock];
  return `${what} ${stock?.name.split(',')[0] ?? ''}: ${fig(r.after)} ${stock?.unit ?? ''}s down by the end of the game with this choice, and ${fig(r.before)} without it. To win it may be ${stock ? fig(stock.limit) : ''} at most. ${price}`;
}
