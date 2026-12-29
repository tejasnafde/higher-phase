// Who wins the grain line, over many seeds. The whole sweep takes a quarter of an
// hour, so it runs only when asked for:
//   SWEEP=1-30 corepack pnpm exec vitest run tests/sim/grain-line-sweep.test.ts --maxWorkers=2 --silent=false
// SWEEP is the first seed and the last. The suite plays the few games in grain-line-seats.test.ts.
import { describe, expect, it } from 'vitest';
import { GOOD, grainLine as s, SEAT, SITE } from './ground';
import { follow } from './grain-routes';
import { play } from './helpers';
import { asItStands, byRailhead, careful, game, HELD, railheadRound, sowing, teams } from './people';
import { STOCK } from '../../src/shared/scenarios/grain-line-ids';
import { weekPerCrew } from '../../src/shared/opening';
import { longestWeek, ONE } from '../../src/sim/base';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const [from = 1, to = 0] = (env['SWEEP'] ?? '').split('-').filter(Boolean).map(Number);
const seeds = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const hour = 3600000;
const need = s.spare!.need;
/** Which condition is the need of other cities. Every other one is judged beside it. */
const OTHERS = s.win.conditions.findIndex((x) => x.kind === 'othersFed');
/** Rounds in the years that count. */
const JUDGED = s.win.through.kind === 'years' ? s.win.through.years.length * s.length.roundsPerYear : 0;

type Played = Pick<ReturnType<typeof game>, 'sim' | 'events'>;
const wins = (x: Played) => x.sim.state.end?.outcome === 'won';
const sent = (x: Played) => (x.sim.state.sentOn ?? []).reduce((n, q) => n + q.amount, 0);
/** Everything but the need of other cities held to the end. */
const besidesNeed = (x: Played) => x.sim.state.verdict.win.every((v, i) => i === OTHERS || (v.holds && v.rounds >= JUDGED));
/** One game in short lines for scripts/: weeks at the start and now, unpaid work at home, meals missed by year, water, loads sent on and loads left lying. */
const lives = (name: string, seed: number, x: Played) => {
  const w = x.sim.state;
  const home = (sex: string) => w.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (l.sex === sex && l.kind !== 'assigned' ? l.shifts : 0), 0), 0);
  const homeThen = (sex: string) => s.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (l.sex === sex && l.kind !== 'assigned' ? l.shifts : 0), 0), 0);
  const row = { won: wins(x), but: besidesNeed(x), fails: w.verdict.win.flatMap((v, i) => (v.holds && v.rounds >= JUDGED ? [] : [i])), sent: sent(x), left: w.actual.stock[SITE.mandi]!.find((q) => q.good === GOOD.grain)?.amount ?? 0,
    water: w.stocks[STOCK.groundwater]!.level, missed: w.missedByYear, home: [homeThen('women'), home('women'), homeThen('men'), home('men')],
    weeks: s.groups.map((g) => { const then = weekPerCrew(g.week, g.crews); const now = w.groups[g.id]!.weekPerCrew; return [then.women, now.women, then.men, now.men]; }) };
  const text = JSON.stringify(row);
  for (let i = 0; i * 110 < text.length; i += 1) console.log(`SWEEP lives|${name}|${seed}|${i}|${text.slice(i * 110, i * 110 + 110)}|`);
};

describe.runIf(seeds.length > 0)('the grain line over many seeds', () => {
  const line = (name: string, won: number[]) => console.log(`SWEEP ${name}: ${won.length} of ${seeds.length} won; lost ${seeds.filter((x) => !won.includes(x)).join(' ')}`);
  /** Plays every seed, says how many are won, and how many would be with other needs. */
  const share = (name: string, make: (seed: number) => Played, also: (x: Played) => boolean = () => true) => {
    const all = seeds.map((seed) => { const x = make(seed); lives(name, seed, x); return { seed, won: wins(x) && also(x), but: besidesNeed(x) && also(x), sent: sent(x) }; });
    line(name, all.filter((x) => x.won).map((x) => x.seed));
    for (const n of [10, 11, 12, 13, 14, 15, 16, 17]) line(`${name}, were the need ${n}`, all.filter((x) => x.but && x.sent >= n * ONE).map((x) => x.seed));
    return all.filter((x) => x.won).length / seeds.length;
  };

  it('four bots win between a fifth and two fifths', () => {
    const n = share('four bots', (seed) => game(seed, null));
    expect(n).toBeGreaterThanOrEqual(0.2);
    expect(n).toBeLessThanOrEqual(0.4);
  }, hour);
  it.each(careful)('from %s an idle person wins a quarter at most', (name, seat) => {
    expect(share(`idle, ${name}`, (seed) => game(seed, seat))).toBeLessThanOrEqual(0.25);
  }, hour);
  it.each(careful)('from %s a careful person wins three quarters at least', (name, seat, people) => {
    expect(share(`careful, ${name}`, (seed) => game(seed, seat, ...people()))).toBeGreaterThanOrEqual(0.75);
  }, hour);
  it('a careful Plain with three bots wins by the railhead more than half the time', () => {
    expect(share('careful, the Plain by the railhead', (seed) => game(seed, SEAT.plain, ...byRailhead()), (x) => railheadRound(x.sim) === 4)).toBeGreaterThan(0.5);
  }, hour);
  it.each(teams)('four people win more than half by %s', (name, route, also) => {
    expect(share(`four people, ${name}`, (seed) => play(s, seed, follow(route, also())))).toBeGreaterThan(0.5);
  }, hour);
  // What the need asks: with nothing built and nothing freed, maize every summer is not enough.
  it.each(Object.entries(HELD))('the line as it stands, sown with %s, does not win', (name, part) => {
    const n = share(`nothing built, ${name}`, (seed) => play(s, seed, asItStands(part)));
    if (part === HELD.maize) expect(n).toBeLessThanOrEqual(0.1);
  }, hour);
  // The question put to the summer crop: of the plans that feed the other cities, is one always right? Best is: won, then fewest meals missed, then most water left, then the shorter week.
  it.each(['kitchens', 'railhead'] as const)('no crop held to is best in more than three games of five, by the %s', (route) => {
    const best = new Map<string, number>();
    const rows = Object.entries({ ...HELD, answering: null }).map(([name, part]) => ({ name, part, won: 0, missed: 0, water: 0, games: new Map<number, Played>() }));
    for (const seed of seeds) {
      const seen = rows.map((r) => {
        const x = game(seed, SEAT.plain, ...sowing(route, r.part));
        const missed = x.events.reduce((n, e) => n + (e.type === 'shortage' ? e.short : 0), 0);
        const water = x.sim.state.stocks[STOCK.groundwater]!.level;
        lives(`crops ${route} ${r.name}`, seed, x);
        r.won += Number(wins(x)); r.missed += missed; r.water += water; r.games.set(seed, x);
        return { name: r.name, fed: sent(x) >= need, key: [Number(!wins(x)), missed, water, longestWeek(x.sim.state).perCrew] };
      });
      const by = (a: number[], b: number[]) => a.map((n, i) => n - b[i]!).find((n) => n !== 0) ?? 0;
      const [first] = seen.filter((x) => x.name !== 'answering' && x.fed).sort((a, b) => by(a.key, b.key));
      if (first) best.set(first.name, (best.get(first.name) ?? 0) + 1);
    }
    for (const r of rows) {
      console.log(`SWEEP crops ${route} ${r.name}: won ${r.won} of ${seeds.length}, best ${r.name === 'answering' ? 'not counted' : best.get(r.name) ?? 0}, missed ${(r.missed / seeds.length / 1000).toFixed(1)}, water ${(r.water / seeds.length / 1000).toFixed(2)}`);
      for (const n of [12, 13, 14, 15, 16, 17]) line(`crops ${route} ${r.name}, were the need ${n}`, seeds.filter((seed) => besidesNeed(r.games.get(seed)!) && sent(r.games.get(seed)!) >= n * ONE));
    }
    expect(Math.max(0, ...best.values()) / seeds.length).toBeLessThanOrEqual(0.6);
  }, hour);
});
