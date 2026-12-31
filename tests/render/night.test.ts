import { expect, it } from 'vitest';
import { lights, order } from '../../src/render/planet/night';
import { REGIONS, regionNear } from '../../src/render/planet/planet';

it('lights every planning region, including the least populated, by the end of loading', () => {
  const lamps = lights();
  const when = REGIONS.map((_, i) => order(i));
  expect(new Set(when).size).toBe(REGIONS.length);
  for (const [i, r] of REGIONS.entries()) {
    const lamp = lamps[i]!;
    expect([lamp.lon, lamp.lat]).toEqual(r.centre);
    expect(lamp.size).toBeGreaterThan(0);
    expect(lamp.when).toBeGreaterThanOrEqual(0);
    expect(lamp.when + 0.06).toBeLessThanOrEqual(1);
  }
  for (const town of lamps.slice(REGIONS.length)) {
    expect(town.when).toBe(order(regionNear(town.lat, town.lon, 0.8)));
  }
});
