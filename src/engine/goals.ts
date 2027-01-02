// Winning and losing, from the evidence and from nothing else (ENGINE.md section 9.1). Two worlds with the same evidence get the same verdict.

/** What a quarter showed of one group in one region. An empty group is a row of nothing, and passes. */
export interface GroupRow {
  /** Minutes of the day, paid and unpaid. A mean over all adults, so it falls when people lose their work, and no day is judged by it: it only measures the gap between groups. */
  minutes: number;
  adultDays: number;
  /** Minutes by which the longest trade is over its four hours, from `overLimit`, for those of it who really worked; or the work at home of a grown person, if that alone is over. */
  overLongest: number;
  /** Persons without food in month 1, 2 and 3, and without a home, water, light and heat, care, school in the quarter. */
  unserved: number[];
  adults: number;
  /** Everybody of the group, of any age. */
  people: number;
  /** Different people who took a turn with a vote this year. */
  hadTurn: number;
  /** Proposals of theirs decided this year, yes or no. */
  decided: number;
  /** Rounds in which recall was shut at any tick. */
  recallShut: number;
}

/** What a quarter showed of one region. */
export interface PlaceRow {
  charged: number;
  endangered: number;
  poor: number;
  living: number;
  waitingOverYear: number;
  /** Persons whose way to work is longer than the mark of this game, one way. */
  longWay: number;
  /** Persons who want work and reach none. */
  noWork: number;
  forced: number;
  held: number;
  arms: number;
  force: number;
  ground: number;
  officeTasks: number;
  compelled: number;
  powersOpen: number;
  /** This year. */
  endedWrongly: number;
}

/** Soil, wells or cover of one region, in millionths. */
export interface PastRow {
  opening: number;
  /** The last six year ends, this one first. */
  ends: number[];
  /** Marked in the opening data, not worked out here. */
  damaged: boolean;
}

export interface WorldRow {
  heat: number;
  /** Twenty rounds ago. */
  heatBefore: number;
  veil: number;
  /** A bit for each of the six needs that the rule says are free. */
  free: number;
  /** Seats at the founding, and of these: taking part, captured. */
  founding: number;
  takingPart: number;
  captured: number;
  /** An offer to return stands. */
  offer: boolean;
  /** Carbon of the year, kg, given off less taken out. */
  net: number;
  living: number;
  /** People at the opening, and how many of them lived where restoration now holds. */
  openingPeople: number;
  captive: number;
}

/** What was chosen for this game: the day and the gap in minutes, and how many of a thousand may be missed. */
export interface Marks { day: number; gap: number; missed: number }

export interface Evidence {
  marks: Marks;
  /** 0 to 3 in the year, and years since the opening from 0. */
  quarter: number;
  year: number;
  groups: GroupRow[];
  places: PlaceRow[];
  past: PastRow[];
  world: WorldRow;
}

/** What must be remembered from one closing to the next. */
export interface Standing {
  /** For each goal, a bit for each quarter of this year that passed. */
  passed: number[];
  /** Closings in a row. */
  hungry: number;
  restored: number;
  apart: number;
}

/** A goal that was not met, and the row of its table where the breach is largest. */
export interface Breach { goal: number; row: number }
export interface Verdict { standing: Standing; breaches: Breach[]; won: boolean; lost: 'heat' | 'hunger' | 'restoration' | 'no common plan' | null }

export const GOALS = ['The short day', 'Needs are free', 'The planet is healing', 'Good places everywhere', 'The old powers are gone', 'Peace', 'People govern'] as const;

const FREE_ALL = 63;
/** Food by month, and five needs by the quarter. */
const NEEDS = 8;
const TOO_HOT = 2_500_000;

/**
 * Minutes by which a trade is over the day of this game: paid minutes for each of its crew and the group's unpaid minutes for each adult.
 * Rounded up, so that nothing over the limit is ever nought. The products pass 2^53, so they are worked in BigInt.
 */
export function overLimit(paid: number, crewDays: number, unpaid: number, adultDays: number, day: number): number {
  if (crewDays === 0 || adultDays === 0) return 0;
  const over = BigInt(paid) * BigInt(adultDays) + BigInt(unpaid) * BigInt(crewDays) - BigInt(day) * BigInt(crewDays) * BigInt(adultDays);
  return over <= 0n ? 0 : Number((over + BigInt(adultDays) - 1n) / BigInt(adultDays));
}

const known = (n: number | undefined): n is number => Number.isSafeInteger(n) && n! >= 0;

/** Whether the day of a is longer than the day of b, exactly. */
const longer = (a: GroupRow, b: GroupRow): boolean => BigInt(a.minutes) * BigInt(b.adultDays) > BigInt(b.minutes) * BigInt(a.adultDays);

export function judge(e: Evidence, before: Standing): Verdict {
  const last = e.quarter === 3, { world: w, marks } = e;
  // Who may be missed, where the game was set up so. Only among those who lack something or wait for it: compulsion, arms, a turn, and people who want work and reach none are never excused.
  const spared = (n: number, of: number): number => Math.max(0, n - Math.floor(of * marks.missed / 1000));
  // The largest breach of each goal. Nought is no breach.
  const worst = GOALS.map(() => 0), where = GOALS.map(() => -1);
  const breach = (goal: number, row: number, by: number) => { if (by > worst[goal]!) { worst[goal] = by; where[goal] = row; } };

  let longest = -1, shortest = -1;
  e.groups.forEach((g, row) => {
    breach(0, row, g.overLongest);
    // A count that is missing proves nothing, so it counts against the goal.
    for (let i = 0; i < NEEDS; i++) breach(1, row, known(g.unserved[i]) ? spared(g.unserved[i]!, g.people) : 1);
    breach(6, row, g.recallShut);
    if (last) {
      breach(6, row, g.adults - 10 * g.hadTurn);
      if (g.adults > 0 && g.decided === 0) breach(6, row, 1);
    }
    if (g.adultDays === 0) return;
    if (longest < 0 || longer(g, e.groups[longest]!)) longest = row;
    if (shortest < 0 || longer(e.groups[shortest]!, g)) shortest = row;
  });
  if (longest >= 0) {
    const a = e.groups[longest]!, b = e.groups[shortest]!, da = BigInt(a.adultDays), db = BigInt(b.adultDays);
    if (BigInt(a.minutes) * db - BigInt(b.minutes) * da > BigInt(marks.gap) * da * db) breach(3, longest, 1);
  }
  if (w.free !== FREE_ALL) breach(1, 0, 1);

  e.places.forEach((p, row) => {
    breach(1, row, p.charged);
    for (const n of [spared(p.endangered, p.living), 100 * p.poor - p.living, spared(p.waitingOverYear, p.living), spared(p.longWay, p.living), p.noWork, p.forced, p.held]) breach(3, row, n);
    breach(4, row, p.compelled);
    if (last) { breach(4, row, p.powersOpen); breach(4, row, p.endedWrongly); }
    for (const n of [p.arms, p.force, p.ground]) breach(5, row, n);
    breach(6, row, p.officeTasks);
  });

  breach(2, 0, w.veil);
  if (last) {
    // Before the end of the fifth year nobody can show five years of healing.
    if (e.year < 4) breach(2, 0, 1);
    if (w.net >= 0) breach(2, 0, w.net + 1);
    breach(2, 0, w.heat - w.heatBefore + 1);
    let damaged = 0, risen = 0;
    e.past.forEach((p, row) => {
      // Five years ago. At the end of the fifth year that was the opening.
      const then = e.year === 4 ? p.opening : p.ends[5], now = p.ends[0];
      breach(2, row, known(then) && known(now) ? then - now : 1);
      if (p.damaged) { damaged++; if (known(now) && now > p.opening) risen++; }
    });
    breach(2, 0, 2 * damaged - 3 * risen);
  }

  // Only the quarters before this one are remembered: this one is judged here, and the later ones belong to last year.
  const bit = 1 << e.quarter;
  const passed = GOALS.map((_, goal) => (before.passed[goal]! & (bit - 1)) | (worst[goal] === 0 ? bit : 0));
  const breaches = GOALS.flatMap((_, goal) => (worst[goal]! > 0 ? [{ goal, row: where[goal]! }] : []));

  // Hunger is the worst of the three months, over the whole world.
  const months = [0, 1, 2].map((month) => e.groups.reduce((n, g) => n + (known(g.unserved[month]) ? g.unserved[month]! : 0), 0));
  const half = 2 * Math.max(...months) >= w.living, whole = e.groups.every((g) => known(g.unserved[0]) && known(g.unserved[1]) && known(g.unserved[2]));
  const standing: Standing = {
    passed,
    // One month that is known to be so bad is enough. A month nobody counted cannot end the row.
    hungry: w.living > 0 && half ? before.hungry + 1 : whole ? 0 : before.hungry,
    restored: 2 * w.captured > w.founding && 2 * w.captive > w.openingPeople ? before.restored + 1 : 0,
    apart: w.offer && 2 * w.takingPart < w.founding ? before.apart + 1 : 0,
  };
  const lost = w.heat > TOO_HOT ? 'heat' : standing.hungry >= 8 ? 'hunger' : standing.restored >= 40 ? 'restoration' : standing.apart >= 20 ? 'no common plan' : null;
  return { standing, breaches, won: lost === null && passed.every((bits) => bits === 15), lost };
}
