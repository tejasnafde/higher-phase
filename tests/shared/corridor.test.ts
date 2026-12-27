import { describe, expect, it } from 'vitest';
import { inSeason, roundAt, roundOfYear, yearOf } from '../../src/shared/calendar';
import { MAX_GOODS_ON_SHEET, MAX_SEATS } from '../../src/shared/constants';
import { add, div, fx, FIXED_ZERO, maxFixed, mul, sub, sum, type Fixed } from '../../src/shared/fixed';
import type { GoodId, GroupId, ProcessId, RegionId, SiteId } from '../../src/shared/ids';
import type { GroupDef, ProcessDef, SiteDef } from '../../src/shared/scenario';
import { corridor, GOOD, GROUP, ORDER, PROCESS, REGION, SITE, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import type { DeliveryTerms, RotaLine, Sex } from '../../src/shared/terms';

const s = corridor;
const years = s.length.roundsPerYear;
const rounds = Array.from({ length: years }, (_, i) => i);
const at = <T>(list: readonly T[], index: number): T => {
  const row = list[index];
  if (row === undefined) throw new Error(`no row ${index}`);
  return row;
};
const proc = (p: ProcessId): ProcessDef => at(s.processes, p);
const amountOf = (list: readonly { good: GoodId; amount: Fixed }[], good: GoodId): Fixed =>
  sum(list.filter((q) => q.good === good).map((q) => q.amount));

/** What a site can run, with the technique given or the opening one. */
function runsAt(site: SiteDef, technique = site.openingTechnique) {
  return [...site.capacity, ...(technique === null ? [] : at(s.techniques, technique).processes)];
}
/** What one process uses of a good in a year at a site. */
function yearlyInput(site: SiteId, process: ProcessId, good: GoodId): Fixed {
  const row = runsAt(at(s.sites, site)).find((r) => r.process === process);
  if (!row) throw new Error('the site does not run this');
  const perRound = mul(row.runs, amountOf(proc(process).inputs, good));
  return sum(rounds.filter((r) => inSeason(s.length, proc(process).season, r)).map(() => perRound));
}
/** Every id in the data, wherever it is, by the name of its field. */
function walk(value: unknown, visit: (key: string, value: unknown) => void): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, inner] of Object.entries(value)) {
    visit(key, inner);
    walk(inner, visit);
  }
}
const perCrew = (group: GroupDef, sex: Sex, week: readonly RotaLine[] = group.week): Fixed =>
  div(sum(week.filter((l) => l.sex === sex).map((l) => l.shifts)), group.crews[sex]);
const longest = (weeks: (g: GroupDef) => readonly RotaLine[]): Fixed =>
  s.groups.flatMap((g) => [perCrew(g, 'women', weeks(g)), perCrew(g, 'men', weeks(g))]).reduce(maxFixed);

describe('the corridor: ids', () => {
  it('uses the index of each static row as its id', () => {
    for (const list of [
      s.seats, s.lines, s.regions, s.sites, s.goods, s.processes, s.skills, s.groups, s.paths, s.services, s.techniques,
      s.kitTypes, s.orders, s.stocks, s.claims, s.offices, s.powers, s.forces, s.bands, s.causes,
    ]) {
      expect(list.map((row) => row.id)).toEqual(list.map((_, i) => i));
    }
  });

  it('resolves every reference', () => {
    const tables: Record<string, readonly unknown[]> = {
      seat: s.seats, giver: s.seats, recipient: s.seats, drawingsHeldBy: s.seats, openingLine: s.lines, region: s.regions,
      from: s.regions, to: s.regions, site: s.sites, firstSite: s.sites, partsAt: s.sites, trainedAt: s.sites, good: s.goods,
      process: s.processes, skill: s.skills, group: s.groups, service: s.services, technique: s.techniques,
      openingTechnique: s.techniques, kitType: s.kitTypes, stock: s.stocks, claim: s.claims,
    };
    const lists: Record<string, readonly unknown[]> = {
      regions: s.regions, forRegions: s.regions, ends: s.regions, route: s.paths, techniques: s.techniques, localStocks: s.stocks,
      canStopIt: s.seats,
    };
    let seen = 0;
    walk(s, (key, value) => {
      if (typeof value === 'number' && tables[key]) {
        seen += 1;
        expect(tables[key][value], `${key} ${value}`).toBeDefined();
      }
      if (Array.isArray(value) && lists[key]) {
        for (const item of value) if (typeof item === 'number') expect(lists[key][item], `${key} ${item}`).toBeDefined();
      }
    });
    expect(seen).toBeGreaterThan(100);
  });

  it('is plain data with whole numbers only', () => {
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    walk(s, (key, value) => {
      if (typeof value === 'number') expect(Number.isSafeInteger(value), key).toBe(true);
    });
  });

  it('has four seats, six rows, four years and one Congress in year two', () => {
    expect(s.seats).toHaveLength(4);
    expect(s.seats.length).toBeLessThanOrEqual(MAX_SEATS);
    const rows = s.goods.filter((g) => g.onSheet);
    expect(rows.map((g) => g.key)).toEqual(['grain', 'meals', 'kits', 'freight', 'seats', 'trained']);
    expect(rows.length).toBeLessThanOrEqual(MAX_GOODS_ON_SHEET);
    expect(s.length).toEqual({ roundsPerYear: 4, years: 4, planPeriodYears: 2 });
    expect(s.congress).toMatchObject({ firstYear: 2, beforeRound: 4, sessions: 1 });
    const sits = roundAt(s.length, s.congress.firstYear, s.congress.beforeRound);
    expect([sits, yearOf(s.length, sits), roundOfYear(s.length, sits)]).toEqual([7, 2, 4]);
  });
});

describe('the corridor: grain', () => {
  const barn = at(s.sites, SITE.barn);
  const inBarn = amountOf(barn.stock, GOOD.grain);
  const damp = yearlyInput(SITE.barn, PROCESS.dampLoss, GOOD.grain);
  const eatenHere = yearlyInput(SITE.plainHomes, PROCESS.cookAtHome, GOOD.grain);
  const seed = yearlyInput(SITE.fields, PROCESS.sow, GOOD.grain);
  const harbourCooks = yearlyInput(SITE.harbourHomes, PROCESS.cookAtHome, GOOD.grain);
  const grainOrder = at(s.orders, ORDER.grain);
  const called = sum((grainOrder.terms as DeliveryTerms).byRound);
  const spare = sub(sub(sub(inBarn, damp), eatenHere), seed);

  it('opens short by exactly two loads: ten are called for and eight can be spared', () => {
    expect(grainOrder.basis).toBe('compulsory');
    expect(called).toBe(fx(10));
    expect(harbourCooks).toBe(fx(10));
    expect(spare).toBe(fx(8));
    expect(sub(called, spare)).toBe(fx(2));
  });

  it('protects as seed just what sowing takes, and reaps next year\'s barn from it', () => {
    expect(barn.reserves).toEqual([{ good: GOOD.grain, amount: seed, purpose: 'seed' }]);
    const perLoad = amountOf(proc(PROCESS.harvest).outputs, GOOD.grain);
    expect(mul(seed, perLoad)).toBe(inBarn);
  });

  it('holds two loads in the emergency store, once', () => {
    expect(amountOf(at(s.sites, SITE.store).stock, GOOD.grain)).toBe(fx(2));
  });

  it('closes by either kit: the shed saves two loads and the kitchen needs two less', () => {
    const repaired = at(s.techniques, TECHNIQUE.repairedShed).processes.map((p) => proc(p.process));
    expect(repaired.some((p) => p.kind === 'loss')).toBe(false);
    expect(add(spare, damp)).toBe(harbourCooks);
    const kitchen = at(at(s.techniques, TECHNIQUE.commonKitchen).processes, 0);
    const perRound = mul(kitchen.runs, amountOf(proc(kitchen.process).inputs, GOOD.grain));
    expect(sum(rounds.map(() => perRound))).toBe(spare);
    const mealsMade = mul(kitchen.runs, amountOf(proc(kitchen.process).outputs, GOOD.meals));
    const mealsNeeded = sum(s.groups.filter((g) => g.region === REGION.harbour).map((g) => amountOf(g.needs.map((n) => ({ good: n.good, amount: n.perRound })), GOOD.meals)));
    expect(mealsMade).toBe(mealsNeeded);
  });

  it('fits the ten loads and a kit into the slots and the freight budget', () => {
    const terms = grainOrder.terms as DeliveryTerms;
    const train = at(s.services, terms.service);
    for (const load of terms.byRound) expect(load).toBeLessThanOrEqual(train.freightSlots);
    const used = (called + fx(1)) * train.route.length;
    expect(used).toBeLessThanOrEqual(at(s.stocks, 0).limit);
  });
});

describe('the corridor: work', () => {
  it('feeds every district from what it can cook', () => {
    for (const region of s.regions) {
      const need = sum(s.groups.filter((g) => g.region === region.id).flatMap((g) => g.needs.map((n) => n.perRound)));
      const made = sum(s.sites.filter((x) => x.region === region.id).flatMap((x) => runsAt(x).map((r) => mul(r.runs, amountOf(proc(r.process).outputs, GOOD.meals)))));
      expect(made, region.name).toBe(need);
    }
  });

  it('staffs every site in every round, and every home', () => {
    const lines = s.groups.flatMap((g) => g.week);
    for (const site of s.sites) {
      const staffed = sum(lines.filter((l) => l.site === site.id).map((l) => l.shifts));
      for (const round of rounds) {
        const needed = sum(runsAt(site)
          .filter((r) => {
            const p = proc(r.process);
            // A run that takes several rounds needs its crew in each of them.
            return p.season.length === 0 || p.season.some((start) => round + 1 >= start && round + 1 < start + p.takes);
          })
          .flatMap((r) => proc(r.process).shifts.filter((n) => n.kind === 'assigned').map((n) => mul(n.shifts, r.runs))));
        expect(needed, `${site.name}, round ${round + 1}`).toBeLessThanOrEqual(staffed);
      }
    }
    const cookingIn = (region: RegionId) => sum(s.groups.filter((g) => g.region === region)
      .flatMap((g) => g.week).filter((l) => l.process === PROCESS.cookAtHome).map((l) => l.shifts));
    expect(cookingIn(REGION.harbour)).toBe(fx(6));
    expect(cookingIn(REGION.plain)).toBe(fx(3.6));
  });

  it('gives the longest combined week to the women of the fish crews', () => {
    expect(longest((g) => g.week)).toBe(fx(12));
    expect(perCrew(at(s.groups, GROUP.fishCrews), 'women')).toBe(fx(12));
  });

  /** The opening week with some lines moved: shifts added to or taken from a group's sex. */
  const moved = (moves: { group: GroupId; sex: Sex; by: number }[]) => (g: GroupDef): RotaLine[] => [
    ...g.week,
    ...moves.filter((m) => m.group === g.id).map((m): RotaLine => ({ sex: m.sex, kind: 'assigned', site: null, process: null, shifts: fx(m.by) })),
  ];
  const nobodyLonger = (weeks: (g: GroupDef) => readonly RotaLine[]) =>
    s.groups.every((g) => (['women', 'men'] as const).every((sex) => perCrew(g, sex, weeks(g)) <= perCrew(g, sex)));

  it('can cut it by a shift through the kitchen, if the same cooks do not staff it', () => {
    const good = moved([
      { group: GROUP.fishCrews, sex: 'women', by: -4 }, { group: GROUP.dockers, sex: 'women', by: -2 }, { group: GROUP.dockers, sex: 'women', by: 2 },
    ]);
    expect(longest(good)).toBe(fx(11));
    expect(nobodyLonger(good)).toBe(true);
    const bad = moved([{ group: GROUP.fishCrews, sex: 'women', by: -2 }, { group: GROUP.dockers, sex: 'women', by: -2 }]);
    expect(longest(bad)).toBeGreaterThan(fx(11));
  });

  it('can cut it by a shift through the shed, if a trained crew unloads and the dockers cook', () => {
    const shifts = (p: ProcessId) => sum(proc(p).shifts.map((n) => n.shifts));
    const freed = sub(shifts(PROCESS.unloadByHand), shifts(PROCESS.unloadTrained));
    expect(freed).toBe(fx(3));
    const weeks = moved([
      { group: GROUP.dockers, sex: 'men', by: -3 }, { group: GROUP.dockers, sex: 'men', by: 3 }, { group: GROUP.fishCrews, sex: 'women', by: -3 },
    ]);
    expect(longest(weeks)).toBe(fx(11));
    expect(nobodyLonger(weeks)).toBe(true);
  });

  it('has enough trained shifts for the class, the kit and the fitter', () => {
    const trainedIn = (region: RegionId) => sum(s.groups.filter((g) => g.region === region).flatMap((g) => g.skills.map((k) => mul(k.crews, at(s.skills, k.skill).shiftsPerCrew))));
    const need = (p: ProcessId) => sum(proc(p).shifts.filter((n) => n.skill !== null).map((n) => n.shifts));
    expect(trainedIn(REGION.harbour)).toBeGreaterThanOrEqual(need(PROCESS.benchClass));
    expect(trainedIn(REGION.works)).toBeGreaterThanOrEqual(need(PROCESS.kitByHand));
    expect(trainedIn(REGION.junction)).toBeGreaterThan(FIXED_ZERO);
  });
});
