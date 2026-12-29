// Grain to spare as a player meets it: two figures at the fields and the mandi, and what they come to.
import { describe, expect, it } from 'vitest';
import type { SeatId } from '../../src/shared/ids';
import { fx } from '../../src/shared/fixed';
import { GOOD, SEAT, SITE } from '../../src/shared/scenarios/grain-line-ids';
import { MapPlayer } from './map-player';

const at = (site: number, seat: SeatId = SEAT.plain): MapPlayer => { const p = new MapPlayer('opening', seat); p.model = { ...p.model, selection: { kind: 'site', site: site as never }, panels: [{ kind: 'thing' }], focus: {} }; return p; };

describe('grain to spare', () => {
  it('is two figures, with the people they feed, the slots they take and the weeks in store', () => {
    for (const site of [SITE.fields, SITE.mandi]) {
      const p = at(site);
      expect(p.page.foci.filter((f) => f.id.startsWith('spare:')).map((f) => f.id)).toEqual(['spare:cities', 'spare:store']);
      expect(p.text).toMatch(/Sent to other cities ?0\.5 loads a round/);
      expect(p.text).toMatch(/Nobody fed for a year so far, and 6\.7 million people by the end/);
      expect(p.text).toMatch(/It takes 0\.5 of the 2 slots on/);
      expect(p.text).toMatch(/It has 2 now: .* can eat for 10 weeks from it/);
      expect(p.text).toMatch(/is invented for this scenario/);
    }
  });
  it('is changed by one step, which the simulation takes', () => {
    const p = at(SITE.mandi).to('spare:cities').give({ type: 'adjust', steps: 1, large: false });
    expect(p.model.desks[0].commands).toMatchObject([{ type: 'setSpare', to: 'cities', amount: fx(0.75) }]);
    while (p.model.panels.length > 0) p.give({ type: 'back' });
    expect(p.ring('Send').play()).toEqual([]);
    expect(p.state!.planned.spare!.cities).toBe(fx(0.75));
  });
  it('can be read by the others and changed by nobody but its own council', () => {
    const p = at(SITE.mandi, SEAT.harbour);
    expect(p.text).toMatch(/Sent to other cities: 0 loads a round/);
    expect(p.page.foci.some((f) => f.id.startsWith('spare:'))).toBe(false);
  });
  it('says at the store when it is empty, and offers nobody to open it by hand', () => {
    const p = at(SITE.borivali, SEAT.harbour);
    expect(p.text).toMatch(/It is opened automatically/);
    expect(p.page.foci.some((f) => f.id.startsWith('reserve:'))).toBe(false);
    for (const x of [p.state!.reported, p.state!.actual]) x.stock[SITE.borivali] = [{ good: GOOD.grain, amount: fx(0) }];
    expect(p.changed(p.state!).text).toMatch(/The store is empty/);
  });
});
