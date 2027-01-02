// What councils do by themselves at an opening, in the phases Choose and Settle (ENGINE.md section 6, in its plain form). Each ranks its own sites by the hours
// they save for an hour of building, from its books. Then all wishes are settled together: a site begins only when its goods are in the yard, or on offer.
// What a council leaves to the seats: ways, better tools, extra shifts, training ahead, and where homes would shorten a journey.
import { children, paidIn, shiftOf, sitesOf, staffOf, takesOf } from './asks';
import { at, attempt, type Block } from './block';
import { BUILD, CLINICS, COUNCIL, HOMES, KINDS, KITCHENS, NEED, SCHOOLS, WATERWORKS } from './data';
import { linesOf, regionsOf } from './life';
import { kind } from './post';
import { beginSite, quartersOf } from './sites';
import * as t from './tables';
import { BOOKS, COUNCILS, G, LIVING, PROJECT, Q, QUARTER, STANDING, standRow } from './tables';
import { keyOf, mix } from './throws';
import { type Game, peopleOf, PARTS, SITE_GOODS } from './world';

const BEGIN = kind('C', 'B', 'plan', 'sites begun'), FOR_SITES = 5;
/** Kinds a council builds by itself. */
const MINE = [KITCHENS, WATERWORKS, CLINICS, SCHOOLS, HOMES] as const;

/** Persons who would be better off for each line of a kind, what they lack, and the minutes a day it saves one of them. */
function lackOf(game: Game, r: number, k: number, coming: number): { lack: number; serves: number; minutes: number } {
  const { block } = game, people = peopleOf(block, r), { worth } = COUNCIL;
  if (k === HOMES) {
    let danger = 0, poor = 0;
    for (const q of quartersOf(block, r)) { const [a, b] = badly(block, r, q); danger += a; poor += b; }
    const left = Math.max(0, danger + poor - coming * BUILD.flats);
    return { lack: left, serves: BUILD.flats, minutes: danger > coming * BUILD.flats ? worth.danger : worth.poor };
  }
  const who = k === SCHOOLS ? children(block, r) : people, serves = KINDS[k]!.serves!;
  const minutes = k === KITCHENS ? NEED.cook - NEED.cookLeft : k === WATERWORKS ? NEED.carry + worth.water : k === CLINICS ? worth.care : NEED.mind - NEED.childAt + worth.school;
  return { lack: Math.max(0, who - (linesOf(block, r, k).run + coming) * serves), serves, minutes };
}
const badly = (block: Block, r: number, q: number): [danger: number, poor: number] => {
  const row = r * Q + q, people = at(block, LIVING, row), sound = at(block, QUARTER.places[0]!, row), poor = at(block, QUARTER.places[1]!, row);
  return [Math.max(0, people - sound - poor), Math.min(poor, Math.max(0, people - sound))];
};
/** The quarter that has least of a kind for its people, or the worst homes. */
export function quarterFor(block: Block, r: number, k: number, begun: ReadonlyMap<number, number>): number {
  let best = -1, most = -1;
  for (const q of quartersOf(block, r)) {
    const people = at(block, LIVING, r * Q + q), more = begun.get(q) ?? 0;
    const need = k === HOMES ? badly(block, r, q)[0] * 4 + badly(block, r, q)[1] - more * BUILD.flats : people - (at(block, STANDING, standRow(r, q, k)) + more) * KINDS[k]!.serves!;
    if (best < 0 || need > most) { best = q; most = need; }
  }
  return best;
}

/** Choose: each council for itself, the best site first. */
export function wishes(game: Game): void {
  const { block, mail } = game;
  for (const r of regionsOf(game.world)) {
    const live = sitesOf(block, r), mine = live.filter((row) => at(block, PROJECT.by, row) === 0).length, room = Math.max(1, Math.floor(peopleOf(block, r) / COUNCIL.sitesPer)) - mine;
    // A council that leaves most of its matters to an office begins nothing new.
    if (room <= 0 || at(block, COUNCILS.people, r) * 2 < at(block, COUNCILS.tasks, r)) continue;
    const ranked = MINE.map((k, i) => {
      const coming = live.reduce((n, row) => n + (at(block, PROJECT.kind, row) === k ? at(block, PROJECT.lines, row) : 0), 0), { lack, serves, minutes } = lackOf(game, r, k, coming);
      const lines = Math.min(COUNCIL.atOnce, Math.floor((lack + serves - 1) / serves)), hands = k === HOMES ? 0 : staffOf(block, r, k, KINDS[k]!.staff) * paidIn(shiftOf(block, r, k));
      const saved = lines === 0 ? 0 : Math.min(lack, lines * serves) * minutes - lines * hands, work = takesOf(k, Math.max(1, lines), 0).minutes;
      return { k, i, lines, worth: saved <= 0 ? 0 : Math.floor(saved * 1000 / Math.floor(work / 1000)) };
    }).filter((w) => w.worth > 0).sort((a, b) => b.worth - a.worth || a.i - b.i);
    ranked.slice(0, room).forEach((w) => mail.send(BEGIN, r * 100 + w.k, w.lines));
  }
}

/** What a region can give to new sites, kg of the four goods: what its books show, less what is spoken for, what its live sites still take, and a part that it keeps. */
function spare(game: Game, r: number): number[] {
  const { block } = game, left = SITE_GOODS.map((g) => at(block, BOOKS.stock[g]!, r) - at(block, t.STOCK.promised, r * G + g) - at(block, t.STOCK.reserve, r * G + g));
  for (const row of sitesOf(block, r)) takesOf(at(block, PROJECT.kind, row), at(block, PROJECT.lines, row), at(block, PROJECT.due, row)).kg.forEach((kg, i) => { left[i]! -= Math.floor(kg / 100) * (100 - at(block, PROJECT.stage, row)); });
  return left.map((kg) => Math.floor(Math.max(0, kg) * (1000 - COUNCIL.ahead) / 1000));
}

/** Settle: who has the greater need per head goes first, then a throw on the place's name. Parts that one yard lacks may come from what others have to spare. */
export function settleWishes(game: Game): void {
  const { block, world, mail } = game, seed = at(block, t.HEAD.seed, 0), round = at(block, t.HEAD.round, 0), yards = regionsOf(world).map((r) => spare(game, r));
  const parts = SITE_GOODS.indexOf(PARTS as never), begun = new Map<number, Map<number, number>>();
  const list = mail.waiting(BEGIN).map((m, i) => { const { row, amount: lines } = mail.use(m), r = Math.floor(row / 100), k = row % 100; return { r, k, i, lines, need: Math.floor(lackOf(game, r, k, 0).lack * 1000 / Math.max(1, peopleOf(block, r))), luck: mix(seed, FOR_SITES, keyOf(world.places[r]!), round) }; });
  // Each council's first wish before anybody's second.
  const nth = new Map<number, number>(), order = list.map((w) => { const n = nth.get(w.r) ?? 0; nth.set(w.r, n + 1); return { ...w, n }; });
  order.sort((a, b) => a.n - b.n || b.need - a.need || a.luck - b.luck || a.i - b.i);
  for (const w of order) {
    const mine = yards[w.r]!, fits = (lines: number): boolean => takesOf(w.k, lines, 0).kg.every((kg, i) => kg <= mine[i]! + (i === parts ? yards.reduce((n, y, o) => n + (o === w.r ? 0 : y[i]!), 0) : 0));
    let { lines } = w;
    while (lines > 0 && !fits(lines)) lines--;
    if (lines === 0) continue;
    const here = begun.get(w.r * 100 + w.k) ?? new Map<number, number>();
    for (const row of sitesOf(block, w.r)) if (at(block, PROJECT.kind, row) === w.k && !begun.has(w.r * 100 + w.k)) here.set(at(block, PROJECT.quarter, row), (here.get(at(block, PROJECT.quarter, row)) ?? 0) + at(block, PROJECT.lines, row));
    const quarter = quarterFor(block, w.r, w.k, here);
    if (quarter < 0 || attempt(block, () => beginSite(game, { r: w.r, kind: w.k, lines, quarter, by: 0 })) !== null) continue;
    here.set(quarter, (here.get(quarter) ?? 0) + lines);
    begun.set(w.r * 100 + w.k, here);
    takesOf(w.k, lines, 0).kg.forEach((kg, i) => {
      let left = kg - Math.min(kg, mine[i]!);
      mine[i]! -= kg - left;
      // The rest comes from whoever has most of it.
      while (left > 0) { const from = yards.reduce((best, y, o) => (y[i]! > yards[best]![i]! ? o : best), 0), n = Math.min(left, yards[from]![i]!); if (n <= 0) break; yards[from]![i]! -= n; left -= n; }
    });
  }
}
