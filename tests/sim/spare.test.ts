// Grain that nobody here needs: it goes on to other cities, or into a store
// that opens by itself in a bad round and is then filled again.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { PATH, REGION, SERVICE } from '../../src/shared/scenarios/grain-line-ids';
import { addStock, stockAt } from '../../src/sim/base';
import { decode, encode } from '../../src/sim/codec';
import { GOOD, Ground, grainLine as s, SEAT, SITE } from './ground';

const def = s.spare!;
/** The grain line at a round, in weather that does nothing, with so many loads free at the mandi. */
function ground(round: number, mandi: number): Ground {
  const g = new Ground({ ...s, conditions: [] }, round);
  addStock(g.w, SITE.mandi, GOOD.grain, fx(mandi) - stockAt(g.w, SITE.mandi, GOOD.grain));
  return g;
}
const set = (g: Ground, to: 'cities' | 'store', n: number, seat = SEAT.plain) => g.act(seat, { type: 'setSpare', to, amount: fx(n) });
const sent = (g: Ground) => (g.w.sentOn ?? []).reduce((n, x) => n + x.amount, 0);

describe('sending grain on', () => {
  it('stands in the plan at two loads a year when nobody chooses, with the store full', () => expect(new Ground(s, 0).w.planned.spare).toEqual({ cities: fx(0.5), store: fx(2) }));
  it('takes what lies free at the mandi, no shifts, and is counted', () => {
    const [with_, without] = [ground(5, 12), ground(5, 12)];
    expect(set(with_, 'cities', 2)).toBeNull();
    expect(set(without, 'cities', 0)).toBeNull();
    const said = with_.round(); without.round();
    expect(sent(with_)).toBe(fx(2));
    expect(stockAt(without.w, SITE.mandi, GOOD.grain) - stockAt(with_.w, SITE.mandi, GOOD.grain)).toBe(fx(2));
    expect(with_.w.groups.map((x) => x.week)).toEqual(without.w.groups.map((x) => x.week));
    expect(said.filter((e) => e.type === 'sentOn')).toEqual([{ type: 'sentOn', amount: fx(2), total: fx(2) }]);
  });
  it('never takes what is due on the trains to Mumbai', () => {
    const g = ground(5, 3);
    const loads = (x: Ground) => x.w.receipts.filter((r) => r.good === GOOD.grain && r.to === REGION.harbour).reduce((n, r) => n + r.sent, 0);
    const alone = ground(5, 3);
    set(alone, 'cities', 0); set(g, 'cities', 2);
    alone.round(); g.round();
    expect(loads(g)).toBe(loads(alone));
    expect(sent(g)).toBeLessThan(fx(2));
  });
  it('gives way on the older line to a train for Mumbai', () => {
    const g = ground(5, 20);
    expect(set(g, 'cities', 2)).toBeNull();
    g.w.paths[PATH.oldLine]!.freightSlots = fx(1);
    g.round();
    expect(sent(g)).toBe(fx(1));
  });
  it('is for the council of the Plain to settle, within the slots of the line', () => {
    const g = ground(5, 12);
    expect(set(g, 'cities', 1, SEAT.harbour)).toBe('notYourSeat');
    expect(set(g, 'cities', 3)).toBe('badAmount');
    expect(set(g, 'store', 3)).toBe('badAmount');
  });
});

describe('the store at Borivali', () => {
  it('is filled again from the mandi with the room and the hands that are left, and never past its limit', () => {
    const [with_, without] = [ground(5, 12), ground(5, 12)];
    for (const g of [with_, without]) {
      set(g, 'cities', 0);
      addStock(g.w, SITE.borivali, GOOD.grain, fx(-1.5));
      // Hands and room for the grain for eating and something more.
      for (const o of g.w.orders) if (o.terms.kind === 'delivery') o.terms = { ...o.terms, byRound: [1, 1, 1, 1].map(fx) };
    }
    set(without, 'store', 0);
    const said = with_.round(); without.round();
    const put = said.flatMap((e) => (e.type === 'putAway' ? [e.amount] : [])).reduce((n, x) => n + x, 0);
    expect(put).toBeGreaterThan(0);
    expect(stockAt(with_.w, SITE.borivali, GOOD.grain)).toBe(fx(0.5) + put);
    expect(stockAt(without.w, SITE.mandi, GOOD.grain) - stockAt(with_.w, SITE.mandi, GOOD.grain)).toBe(put);
    for (let i = 0; i < 3; i += 1) with_.round();
    expect(stockAt(with_.w, SITE.borivali, GOOD.grain)).toBeLessThanOrEqual(def.store.holds);
  });
  it('opens by itself when the kitchens would stand without grain, and that is no emergency order', () => {
    const g = ground(5, 12);
    addStock(g.w, SITE.docks, GOOD.grain, fx(1) - stockAt(g.w, SITE.docks, GOOD.grain));
    const said = g.round();
    expect(said.some((e) => e.type === 'reserveOpened' && e.site === SITE.borivali)).toBe(true);
    expect(said.filter((e) => e.type === 'shortage' && e.region === REGION.harbour && e.good === GOOD.meals)).toEqual([]);
    expect(stockAt(g.w, SITE.borivali, GOOD.grain)).toBeLessThan(fx(2));
    expect(g.w.orders.every((o) => o.basis !== 'emergency')).toBe(true);
  });
});

it('what was sent on is part of the state that is saved', () => {
  const g = ground(5, 12);
  set(g, 'cities', 2); g.round();
  expect(decode(encode(g.w))).toEqual(g.w);
  expect(def.store.service).toBe(SERVICE.grainTrain);
});
