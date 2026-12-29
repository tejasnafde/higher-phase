// The world as a scenario opens it. src/sim starts from this, and ui, render,
// net and audio can build against a real WorldState before the sim exists. It
// only copies and adds up what the scenario says; no rule is worked here.
import { inSeason } from './calendar';
import { div, FIXED_ONE, FIXED_ZERO, maxFixed, mul, sub, sum, type Fixed } from './fixed';
import { openingWorks } from './ground';
import type { GoodId, GroupId, RegionId, SeatId } from './ids';
import type { ProcessDef, Scenario, SiteDef } from './scenario';
import type { DistrictState, GroupState, SiteReport, WorldState } from './state';
import type { BySex, Quantity, RotaLine } from './terms';

/** Combined week per crew of each sex, unpaid work included, in shifts. A sex with no crews has no week. */
export function weekPerCrew(week: readonly RotaLine[], crews: BySex<Fixed>): BySex<Fixed> {
  const of = (sex: 'women' | 'men'): Fixed =>
    crews[sex] === 0 ? FIXED_ZERO : div(sum(week.filter((l) => l.sex === sex).map((l) => l.shifts)), crews[sex]);
  return { women: of('women'), men: of('men') };
}

/** The average week of all crews at the opening, women's and men's, paid and unpaid work together. */
export function averageOpeningWeek(scenario: Scenario): Fixed {
  const all = scenario.groups.flatMap((g) => g.week.map((l) => l.shifts));
  return div(sum(all), sum(scenario.groups.flatMap((g) => [g.crews.women, g.crews.men])));
}

/** The longest week, per crew, that a group may have if it is to be counted as relieved; null for those whom no winning condition names. */
export function relievedTo(scenario: Scenario, group: GroupId, sex: 'women' | 'men'): Fixed | null {
  const g = scenario.groups[group];
  for (const k of scenario.win.conditions) {
    if (g && k.kind === 'groupWeekCut' && k.groups.some((x) => x.group === group && x.sex === sex)) return sub(weekPerCrew(g.week, g.crews)[sex], k.shifts);
  }
  return null;
}

/** Whether the scenario asks that nobody at all works more at the end than at the opening. */
export const nobodyWorse = (scenario: Scenario): boolean => scenario.win.conditions.some((k) => k.kind === 'groupWeekCut' && k.nobodyWorse === true);

/** A week that has grown further than it may: the group, the week now, the most it may be, and the difference. */
export interface WeekOver { group: GroupId; sex: 'women' | 'men'; opening: Fixed; now: Fixed; most: Fixed; over: Fixed }

/**
 * The weeks that are too long for the end of a game. A shorter week may grow to relieve a longer one, up to the average of
 * the opening weeks; one that opened above that average may not be longer than it was.
 */
export function weeksOver(scenario: Scenario, groups: readonly Pick<GroupState, 'id' | 'weekPerCrew'>[]): WeekOver[] {
  const average = averageOpeningWeek(scenario);
  const strict = nobodyWorse(scenario);
  return groups.flatMap((g) => {
    const def = scenario.groups[g.id];
    if (!def) return [];
    const opened = weekPerCrew(def.week, def.crews);
    return (['women', 'men'] as const).flatMap((sex): WeekOver[] => {
      const most = strict ? opened[sex] : maxFixed(opened[sex], average);
      const now = g.weekPerCrew[sex];
      return now > most ? [{ group: g.id, sex, opening: opened[sex], now, most, over: sub(now, most) }] : [];
    });
  });
}

/** What a site can run with its opening technique, with runs a round. */
function openingRuns(scenario: Scenario, site: SiteDef) {
  const technique = site.openingTechnique === null ? undefined : scenario.techniques[site.openingTechnique];
  const own = site.capacity.map(({ process, runs, idleAtStart }) => ({ process, runs, idle: idleAtStart === true }));
  return [...own, ...(technique?.processes ?? []).map((r) => ({ ...r, idle: false }))].map((r) => ({ ...r, def: scenario.processes[r.process] as ProcessDef }));
}

/** Adds up amounts by good, sorted by good. */
function addUp(rows: readonly Quantity[]): Quantity[] {
  const goods = [...new Set(rows.map((r) => r.good))].sort((a: GoodId, b: GoodId) => a - b);
  return goods.map((good) => ({ good, amount: sum(rows.filter((r) => r.good === good).map((r) => r.amount)) }));
}

/** The state before the first revision. Seats in `players` are played by people; bots hold the others. */
export function openingState(scenario: Scenario, seed: number, players: readonly SeatId[]): WorldState {
  const { roundsPerYear } = scenario.length;
  const yearRounds = Array.from({ length: roundsPerYear }, (_, i) => i);
  const seatIds = scenario.seats.map((s) => s.id);

  const groups: GroupState[] = scenario.groups.map((g) => ({
    id: g.id, week: g.week, weekPerCrew: weekPerCrew(g.week, g.crews), skills: g.skills, away: [], served: [], missed: [],
    certificates: FIXED_ZERO, access: g.access, freeTime: { women: FIXED_ZERO, men: FIXED_ZERO }, goodwill: FIXED_ONE,
  }));
  const stock = scenario.sites.map((s) => addUp(s.stock));
  const reports: SiteReport[] = scenario.sites.map((s) => {
    const runs = openingRuns(scenario, s).filter((r) => r.def.kind !== 'loss');
    return {
      site: s.id,
      canRun: runs.map((r) => ({ process: r.process, runs: r.runs })),
      needs: addUp(runs.flatMap((r) => r.def.inputs.map((q) => ({ good: q.good, amount: mul(q.amount, r.runs) })))),
      shifts: sum(scenario.groups.flatMap((g) => g.week).filter((l) => l.site === s.id).map((l) => l.shifts)),
      counteroffer: null,
    };
  });

  /** A district is only spoken of where a band is or a cause is open. */
  const district = (region: RegionId): DistrictState | null => {
    const bands = scenario.bands.filter((b) => b.region === region && b.firstRound === 0);
    if (bands.length === 0 && !scenario.causes.some((c) => c.region === region)) return null;
    return {
      state: bands.some((b) => b.holds !== null) ? 'held' : bands.length > 0 ? 'contested' : 'cleared',
      roundsWinning: 0, mealsAtFloor: false, councilSits: false, nothingTaken: false, outsideColumnGone: true,
    };
  };

  const state: WorldState = {
    scenario: { key: scenario.key, version: scenario.version },
    clock: { turn: 0, round: 0, progress: 0, speed: 1, phase: 'revision', stage: 0 },
    rng: seed >>> 0,
    nextIds: {
      order: scenario.orders.length, pledge: 0, thesis: 0, draft: 0, amendment: 0, appeal: 0, receipt: 0, kit: 0, run: 0,
      office: scenario.offices.length, power: scenario.powers.length, band: scenario.bands.length, cause: scenario.causes.length,
      force: scenario.forces.length, column: 0, accused: 0, crisis: 0, proposal: 0,
    },
    seats: scenario.seats.map((s) => ({
      id: s.id, control: players.includes(s.id) ? 'player' : 'bot', line: s.openingLine, lineHistory: [{ line: s.openingLine, round: 0 }],
      readyStage: -1, standing: 'member', votes: true,
      record: { confirmed: [], refuted: [], void: [], corrected: [], replicated: [] },
      trust: seatIds.map((by) => ({ by, kept: 0, broken: 0, madeGood: 0 })),
    })),
    actual: { stock, runs: [], transit: [], remainders: [] },
    reported: { asOfRound: 0, stock, sites: reports, served: scenario.groups.map(() => []) },
    planned: {
      finalUses: scenario.regions.flatMap((r) => needsOf(scenario, r.id, 'perRound')),
      floors: scenario.regions.flatMap((r) => needsOf(scenario, r.id, 'floor')),
      limits: [],
      runs: scenario.sites.flatMap((s) => openingRuns(scenario, s).filter((r) => r.def.kind === 'work').map((r) => ({
        site: s.id, process: r.process, byRound: yearRounds.map((i) => (!r.idle && inSeason(scenario.length, r.def.season, i) ? r.runs : FIXED_ZERO)),
      }))),
      socialProduct: scenario.socialProduct,
      ...(scenario.spare ? { spare: { ...scenario.spare.opening } } : {}),
    },
    regions: scenario.regions.map((r) => ({
      id: r.id, seat: r.seat, standing: 'member', popularAuthority: FIXED_ZERO,
      coerciveReach: sum([
        ...scenario.powers.filter((p) => p.openingMandate?.region === r.id).map((p) => p.coerciveReach),
        ...scenario.forces.filter((f) => f.instrument === 'standing' && f.mandate.region === r.id).map(() => scenario.rules.standingForceReach),
      ]),
      control: { disposesOfSurplus: FIXED_ZERO, dismissesLabour: false, controlsSuccession: false, tradesMeansOfProduction: FIXED_ZERO },
      district: district(r.id), roundsBelowFloor: 0, amnestyClosedUntil: null,
      dead: { hunger: 0, fighting: 0, disease: 0, accident: 0 }, tenure: r.tenure,
    })),
    sites: scenario.sites.map((s) => ({
      id: s.id, technique: s.openingTechnique, mastery: { roundsWorked: 0, rate: FIXED_ONE }, reserves: s.reserves,
      governance: s.governance, trouble: null,
    })),
    groups,
    paths: scenario.paths.map((p) => {
      const band = scenario.bands.find((b) => b.holds === p.id && b.firstRound === 0);
      return {
        id: p.id, freightSlots: band ? maxFixed(FIXED_ZERO, sub(p.freightSlots, band.slotsClosed)) : p.freightSlots,
        passengerSeats: p.passengerSeats, reserved: [], closedBy: band ? { kind: 'band', band: band.id } : null,
      };
    }),
    services: scenario.services.map((s) => ({ id: s.id, runs: s.idleAtStart !== true, window: s.window, priority: s.priority })),
    stocks: scenario.stocks.map((s) => ({
      id: s.id, level: s.opening, byRegion: scenario.regions.map(() => FIXED_ZERO),
      insideLimit: s.dangerIs === 'above' ? s.opening <= s.limit : s.opening >= s.limit, crossed: false,
    })),
    goods: scenario.goods.map((g) => ({
      id: g.id, freeIn: g.freeAtStart ? scenario.regions.map((r) => r.id) : [], traded: g.tradedAtStart, tokenPrice: null,
      uptake: { attended: FIXED_ZERO, unmet: FIXED_ZERO, leftOver: FIXED_ZERO },
    })),
    orders: scenario.orders.map((o) => ({
      id: o.id, title: o.title, giver: o.giver, recipient: o.recipient, terms: o.terms, basis: o.basis,
      // Nobody has signed what is compulsory.
      signedBy: o.basis === 'compulsory' || o.basis === 'emergency' ? []
        : seatIds.filter((s) => s === o.giver || s === o.recipient),
      firstRound: o.firstRound, lastRound: o.lastRound,
      status: o.terms.kind === 'kit' && o.terms.site === null ? 'unsettled' : 'running', claim: o.claim, author: null,
    })),
    pledges: [], receipts: [], shortages: [], theses: [], kits: [],
    claims: scenario.claims.map((c) => ({ id: c.id, ended: c.endedAtStart, drawn: [] })),
    planning: {
      reach: scenario.planning.reach, access: scenario.planning.access, readersTrained: scenario.regions.map(() => FIXED_ZERO), handover: [],
    },
    proposals: [], congress: null,
    commonRules: {
      votingRule: scenario.congress.votingRule, workingDay: null, custody: 'commonPlan', noCollectionIn: [], startsSuspended: false,
    },
    powers: scenario.powers.map((p) => ({
      id: p.id, mandate: p.openingMandate, invokedBy: null, since: p.openingMandate ? 0 : null,
      status: p.openingMandate ? 'inForce' : 'unused', uses: 0,
    })),
    offices: scenario.offices.map((o) => ({
      id: o.id, name: o.name, region: o.region, purpose: o.purpose, functions: o.functions, recallable: o.recallable,
      crews: o.crews, solved: false, open: true, shelters: o.shelters,
    })),
    forces: scenario.forces.map((f) => ({
      id: f.id, name: f.name, instrument: f.instrument, commandedBy: f.commandedBy, mandate: f.mandate, drawnFrom: [],
      commanders: 'fromTheRanks', status: 'serving',
    })),
    columns: [],
    bands: scenario.bands.filter((b) => b.firstRound === 0).map((b) => ({
      id: b.id, name: b.name, wave: b.wave, region: b.region, holds: b.holds, slotsClosed: b.slotsClosed, core: b.core,
      followers: scenario.causes.filter((c) => c.band === b.id).map((c) => ({ cause: c.id, count: c.followers })), status: 'active',
    })),
    causes: scenario.causes.map((c) => ({
      id: c.id, kind: c.kind, region: c.region, text: c.text, openedBy: null, openedRound: 0, settledRound: null,
    })),
    accused: [], crises: [],
    verdict: {
      win: scenario.win.conditions.map(() => ({ holds: false, rounds: 0 })), defeat: scenario.defeat.map(() => ({ planPeriods: 0 })),
      openingLongestWeek: groups.flatMap((g) => [g.weekPerCrew.women, g.weekPerCrew.men]).reduce(maxFixed, FIXED_ZERO),
      reconveneOffered: false,
    },
    minutes: [], end: null,
    // Left out, and so out of the bytes and the hash, in a scenario without a map.
    ...(scenario.map ? { works: openingWorks(scenario), missedByYear: [] } : {}),
    ...(scenario.spare ? { sentOn: [] } : {}),
  };
  // A deep copy with nothing shared: a step changes the state in place, and must reach neither the
  // scenario nor, through a common array, the reported state. structuredClone would keep such sharing.
  return JSON.parse(JSON.stringify(state)) as WorldState;
}

/** What the groups of a region need of each good in a round, or the floor below which they go without. */
function needsOf(scenario: Scenario, region: RegionId, which: 'perRound' | 'floor') {
  const here = scenario.groups.filter((g) => g.region === region)
    .flatMap((g) => g.needs.map((n) => ({ good: n.good, amount: n[which] })));
  return addUp(here).map((q) => ({ region, good: q.good, perRound: q.amount }));
}
