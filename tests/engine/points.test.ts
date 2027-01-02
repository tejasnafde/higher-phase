// What must be true of the window for a player (ENGINE.md section 13, "Before the sixteen regions"): a problem that is left alone hurts, an answer shows,
// journeys can be changed, low trust costs, and food can fail and be saved. Seeds from 9 on: the scripts were tuned on 1 to 8.
import { describe, expect, it } from 'vitest';
import type { Campaign, Part } from '../../src/engine/index';
import { alone, careless, farOut, measure, near, type Plan, play, PLACES } from './plans';

const PARTS = 12, FARMS = 0, CLINICS = 4, SCHOOLS = 5;
/** One seat acts, and the others leave all to their councils. */
const only = (seat: number, f: (round: number, sim: Campaign) => Part[]): Plan => (sim, round) => PLACES.map((_, i) => (i === seat ? f(round, sim) : []));
/** Reads something after every closing. */
function seen<X>(plan: Plan, seed: number, rounds: number, read: (sim: Campaign) => X): X[] { const out: X[] = []; play(plan, seed, rounds, { each: (sim) => { out.push(read(sim)); } }); return out; }
const late = (sim: Campaign): number => PLACES.reduce((n, p) => n + sim.state.place(p).overMark, 0);
const hungry = (plan: Plan, seed: number): number => seen(plan, seed, 16, (sim) => PLACES.reduce((n, p) => n + sim.state.place(p).without.food, 0)).reduce((a, b) => a + b, 0);

describe('the main problem of a place', () => {
  it('Faridabad: sites in the Malwa stand still for want of machines, until Faridabad sends its own; then its own wait', () => {
    const waiting = (sim: Campaign, at: string) => sim.state.sites(at).filter((x) => x.missing?.what === 'parts and machines').length, both = (sim: Campaign) => [waiting(sim, 'Faridabad'), waiting(sim, 'Malwa')] as const;
    const send = only(0, (_, sim) => { const kg = Math.floor((sim.state.stock('Faridabad', PARTS) - 1.2e6) / 2); return kg > 1e5 ? [{ type: 'send', good: PARTS, from: 'Faridabad', to: 'Malwa', kg }, { type: 'send', good: PARTS, from: 'Faridabad', to: 'Mumbai', kg }] : []; });
    for (const seed of [9, 10, 11]) {
      const left = seen(alone, seed, 4, both), sent = seen(send, seed, 4, both);
      expect(left[3]![1], `seed ${seed}`).toBeGreaterThanOrEqual(2);
      expect(sent[2]![1], `seed ${seed}: two rounds after`).toBeLessThanOrEqual(left[2]![1] / 2);
      expect(sent[3]![1], `seed ${seed}: three rounds after`).toBe(0);
      expect(sent[3]![0], `seed ${seed}: what it gives up`).toBeGreaterThan(left[3]![0]);
    }
  }, 60_000);
  it('the Malwa: paddy is not planted for want of hands; a longer day by order plants it in the same season, for its cost in trust', () => {
    const read = (sim: Campaign) => { const w = sim.state.works('Malwa').find((x) => x.kind === FARMS)!; return { planted: w.ran / w.wanted, grain: sim.state.stock('Malwa', 0), trust: sim.state.place('Malwa').trust }; };
    const order = only(1, (round) => [{ type: 'run', at: 'Malwa', kind: FARMS, ...(round % 4 === 0 ? { run: 'more' as const, order: true } : { run: 'plain' as const }) }]);
    for (const seed of [9, 10, 11]) {
      const left = seen(alone, seed, 5, read), ordered = seen(order, seed, 5, read);
      expect(left[0]!.planted).toBeLessThan(0.95);
      expect(left[4]!.planted).toBeLessThan(0.95);
      expect(ordered[0]!.planted).toBeGreaterThan(0.99);
      expect(ordered[2]!.grain - left[2]!.grain, 'kg of rice').toBeGreaterThan(300e6);
      expect(ordered[0]!.trust).toBeLessThan(left[0]!.trust - 30);
    }
  }, 60_000);
  it('Mumbai and Rewari: the store of the city shrinks by a quarter in a year, and grain laid in at Rewari stands there within two rounds', () => {
    const read = (sim: Campaign) => [sim.state.stock('Mumbai', 0), sim.state.stock('Rewari', 0)] as const, lay = only(1, (_, sim) => { const gap = 500e6 - sim.state.stock('Rewari', 0); return gap > 0 ? [0, 1, 2, 3].map(() => ({ type: 'send' as const, good: 0, from: 'Malwa', to: 'Rewari', kg: Math.floor(gap / 4) })) : []; });
    for (const seed of [9, 10, 11]) {
      const left = seen(alone, seed, 4, read), laid = seen(lay, seed, 4, read);
      expect(left[3]![0]).toBeLessThan(left[0]![0] * 0.8);
      expect(laid[1]![1]).toBeGreaterThan(left[1]![1] + 50e6);
    }
  }, 60_000);
});

describe('journeys', () => {
  it('homes beside work bring down who travels over the mark by a fifth, and their share by more than a quarter; works far out raise both', () => {
    for (const seed of [9, 10]) {
      let first = 0, share = 0;
      const good = play(near, seed, 16, { each: (sim, round) => { if (round === 0) { first = late(sim); share = measure(sim).over; } } }).sim, far = play(farOut, seed, 16).sim;
      // The aim was a third fewer persons. It is not reached (ENGINE.md section 13).
      expect(late(good), `seed ${seed}`).toBeLessThan(first * 0.8);
      expect(measure(good).over, `seed ${seed}`).toBeLessThan(share * 0.75);
      expect(late(far), `seed ${seed}`).toBeGreaterThan(first * 1.15);
      // The day is a mean over all adults, and who has no work in reach shortens it (ENGINE.md section 13). So days are compared with councils alone, who
      // leave about as many without work as works far out do or fewer, and homes near work are judged by who gets to work.
      const councils = play(alone, seed, 16).sim, without = (sim: Campaign) => PLACES.reduce((n, p) => n + sim.state.quarters(p).reduce((m, q) => m + q.idle, 0), 0);
      expect(measure(far).day, `seed ${seed}`).toBeGreaterThan(measure(councils).day + 20);
      expect(without(good), `seed ${seed}`).toBeLessThan(without(councils) / 2);
      expect(without(far), `seed ${seed}`).toBeGreaterThan(without(councils) * 1.5);
    }
  }, 120_000);
});

describe('trust and bread', () => {
  it('who orders everybody about ends with clinics and schools that nobody staffs, and a longer day than councils alone', () => {
    const ran = (sim: Campaign, kind: number) => { const w = sim.state.works('Mumbai').find((x) => x.kind === kind)!; return w.ran / w.wanted; };
    const poor = play(careless, 9, 16).sim, councils = play(alone, 9, 16).sim;
    for (const kind of [CLINICS, SCHOOLS]) expect(ran(councils, kind)).toBeGreaterThan(0.95);
    // With the UN's ages there are fewer children than the schools have places, so the same absence shows in children turned away and less in the share that ran.
    expect(ran(poor, CLINICS)).toBeLessThan(0.8); expect(ran(poor, SCHOOLS)).toBeLessThan(0.9);
    expect([councils, poor].map((sim) => sim.state.place('Mumbai').without.school > 300_000)).toEqual([false, true]);
    expect(measure(poor).care).toBeGreaterThan(measure(councils).care + 5);
    expect(measure(poor).day).toBeGreaterThan(measure(councils).day + 25);
  }, 60_000);
  it('bread fails on some seeds and not on others, and a store at Rewari saves it', () => {
    const bare: Plan = (sim, round) => near(sim, round).map((list) => list.filter((p) => p.type !== 'send'));
    expect([14, 16, 19].map((seed) => hungry(bare, seed) > 1e6)).toEqual([true, true, true]);
    expect([9, 10].map((seed) => hungry(bare, seed))).toEqual([0, 0]);
    expect([14, 16, 19].map((seed) => hungry(near, seed))).toEqual([0, 0, 0]);
  }, 120_000);
});
