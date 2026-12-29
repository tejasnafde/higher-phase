// The grain line plays as the design says: the Schedule cannot be met by hand,
// two different ways of building win, and eating the seed does not.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { GOOD, SITE, fair as s, SEAT } from './ground';
import { follow, kitchenRoute, railheadRoute, type Route } from './grain-routes';
import { play } from './helpers';
import { checkWorld } from './invariants';
import { teams } from './people';

const shipped = (sim: ReturnType<typeof play>['sim'], year: number) =>
  sim.state.receipts.filter((r) => r.good === GOOD.grain && Math.floor(r.round / 4) === year).reduce((n, r) => n + r.sent, 0);
const holds = (sim: ReturnType<typeof play>['sim']) => s.win.conditions.filter((_, i) => sim.state.verdict.win[i]!.holds).map((x) => x.kind);

describe('the grain line', () => {
  it('sends eight of its ten loads in a year when nothing is built, and is lost', () => {
    const { sim, events } = play(s, 1, () => []);
    for (const year of [0, 1, 2, 3]) expect(shipped(sim, year)).toBe(fx(8));
    expect(events.some((e) => e.type === 'shortage')).toBe(true);
    expect(sim.state.end).toMatchObject({ outcome: 'lost' });
  });

  it.each([['a kitchen on the mill land', kitchenRoute, 8], ['a railhead at the mandi', railheadRoute, 10]] as const)('feeds Mumbai with %s', (_, route, loads) => {
    const { sim, events } = play(s, 1, follow(route));
    checkWorld(sim.state);
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(holds(sim)).toContain('needMet');
    // The rest goes to Borivali: what the ordinary train had room for.
    expect(shipped(sim, 3)).toBeGreaterThanOrEqual(fx(loads));
  });

  it.each(teams)('is won by %s, when what is left over goes on to other cities', (_, route, also) => {
    const { sim } = play(s, 1, follow(route, also()));
    checkWorld(sim.state);
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
  });

  it('is lost when the seed is drawn down, though the rest is done as on a winning route', () => {
    const [, route, also] = teams[0]!;
    const drawn: Route = { ...route, 0: (sim) => [...route[0]!(sim), { seat: SEAT.plain, act: { type: 'setReserve', site: SITE.seedStore, good: GOOD.grain, amount: fx(0), purpose: 'seed' } }] };
    const { sim } = play(s, 1, follow(drawn, also()));
    expect(sim.state.end).toMatchObject({ outcome: 'lost' });
    expect(holds(sim)).not.toContain('needMet');
  });
});
