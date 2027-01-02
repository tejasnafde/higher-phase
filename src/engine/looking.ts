// Who works, who is blocked and by what, and who is not looking (docs/WORK.md, ENGINE.md section 9.1). Every grown person is in exactly one of these, and
// no act puts anybody there: it all follows from ages, trades, posts, ways and places for children. Hours of care stay where they are, in the table `use`;
// here persons are counted, because a child without a place keeps somebody at home however few minutes it takes.
import { BUILDING, children, FIELD, menOf, staffOf } from './asks';
import { at, put } from './block';
import { BUILDERS, DAY, FARMING, KINDS, LEARN, LOOK, NEED, SCHOOLS } from './data';
import { aged, crewOf, linesOf, ROUND_DAYS, spread } from './life';
import type { Done } from './systems';
import { A, C, CREW, crewRow, isWoman, LOOKING, MOVE, W } from './tables';
import { Stop } from './whole';
import type { Game } from './world';

const added = (many: ArrayLike<number>): number => { let n = 0; for (let i = 0; i < many.length; i++) n += many[i]!; return n; };

/** Fills the table of a region at a closing, and gives those who are blocked. */
export function lookingOf({ block }: Game, done: Done, r: number): number {
  const groups = Array.from({ length: C }, (_, g) => g), asks = done.closing.asks.filter((a) => a.r === r), crew = (k: number): number[] => groups.map((g) => [0, 1, 2, 3].reduce((n, band) => n + at(block, CREW, crewRow(r, k, g, band)), 0));
  const write = (what: number, n: ArrayLike<number>): void => { for (const g of groups) put(block, LOOKING[what]!, r * C + g, n[g]!); };

  // Who has a trade: no way to a post, or no post that runs, or works.
  const trades = groups.map(() => 0), placed = groups.map(() => 0), postless = groups.map(() => 0);
  for (let k = 0; k < W; k++) crew(k).forEach((n, g) => { trades[g]! += n; if (k !== FARMING && k !== BUILDERS) placed[g]! += n; });
  const lose = (n: number, from: number[], fixed: boolean): void => spread(Math.min(n, added(from)), from).forEach((x, g) => { postless[g]! += x; if (fixed) placed[g]! -= x; });
  for (const { hands, row } of asks) if (hands) lose(hands.there - hands.posts, crew(row), true);
  const built = asks.reduce((n, a) => n + (a.use === BUILDING ? a.got * added(a.work ?? []) : 0), 0), builders = crew(BUILDERS);
  lose(Math.max(0, added(builders) - Math.floor((built + DAY.paid * ROUND_DAYS - 1) / (DAY.paid * ROUND_DAYS))), builders, false);
  // Of the farm hands the fields call for so many in this season as its work fills. The others have a trade and wait, and are told apart: neither at work nor blocked.
  const inField = asks.reduce((n, a) => n + (a.use === FIELD ? a.got * added(a.work ?? []) : 0), 0), farmers = crew(FARMING), called = Math.floor((inField + DAY.paid * LEARN.season - 1) / (DAY.paid * LEARN.season));
  const waiting = spread(Math.max(0, added(farmers) - called), farmers);
  const left = placed.map((n) => Math.max(0, n)), noWay = spread(Math.min(added(done.closing.ways[r]!.idle), added(left)), left);

  // Who has none: too old, studying, ill, with a small child by choice; then kept at home by children without a place; then without a hand's training; then no post.
  const free = groups.map((g) => aged(block, r, g, DAY.grown, A) - trades[g]!);
  const take = (n: ArrayLike<number>): number[] => groups.map((g) => { const x = Math.max(0, Math.min(free[g]!, n[g]!)); free[g]! -= x; return x; });
  /** Care falls on women and men as the housework does. */
  const men = menOf(block, r), carers = (many: number): number[] => {
    const women = take(spread(Math.min(many - Math.floor(many * men / 1000), added(free.map((n, g) => (isWoman(g) ? n : 0)))), free.map((n, g) => (isWoman(g) ? n : 0))));
    const others = take(spread(Math.min(many - added(women), added(free.map((n, g) => (isWoman(g) ? 0 : n)))), free.map((n, g) => (isWoman(g) ? 0 : n))));
    return women.map((n, g) => n + others[g]!);
  };
  const old = take(groups.map((g) => aged(block, r, g, DAY.old, A)));
  const study = take(groups.map((g) => (LOOK.study as unknown as readonly (readonly [number, number, number])[]).reduce((n, [from, to, share]) => n + Math.floor(aged(block, r, g, from, to) * share / 1000), 0)));
  const grown = groups.map((g) => aged(block, r, g, DAY.grown, DAY.old)), ill = take(spread(Math.min(at(block, MOVE[9]!, r), added(grown)), grown));
  let small = 0, lines = 0;
  for (const g of groups) small += aged(block, r, g, 0, NEED.childFrom);
  const choice = carers(Math.floor(small * LOOK.choose / 1000));
  for (const a of asks) if (a.hands && a.row === SCHOOLS) lines = a.got;
  const care = carers(Math.floor(Math.max(0, children(block, r) - Math.floor(lines * KINDS[SCHOOLS]!.serves! / ROUND_DAYS)) / LOOK.keeps));
  const lacking = KINDS.reduce((n, kind, k) => n + (kind.learn === 0 ? 0 : Math.max(0, linesOf(block, r, k).run * staffOf(block, r, k, kind.staff) - crewOf(block, r, k))), 0);
  const untaught = take(spread(Math.min(lacking, added(free)), free));
  const all = [trades.map((n, g) => n - postless[g]! - noWay[g]! - waiting[g]!), noWay, care, untaught, postless, free, old, study, ill, choice, waiting];
  // Nobody is counted away and nobody twice (ENGINE.md section 9.2).
  for (const g of groups) {
    const counted = all.reduce((n, by) => n + by[g]!, 0), adults = aged(block, r, g, DAY.grown, A);
    if (counted !== adults || all.some((by) => by[g]! < 0)) throw new Stop(`Hours: ${counted} grown persons of group ${g} in region ${r} are at work, waiting, blocked or not looking, and ${adults} live there`);
  }
  all.forEach((n, what) => write(what, n));
  return added(noWay) + added(care) + added(untaught) + added(postless) + added(free);
}
