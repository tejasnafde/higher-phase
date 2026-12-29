// The world map says a few words of each of its regions; every one of them has
// to have a ground to stand on, save the ice.
import { describe, expect, it } from 'vitest';
import { kindOf, PROFILES, type RegionFacts } from '../../src/ground';
import regions from '../../src/render/planet/regions.json';

describe('a kind of country for every region of the map', () => {
  const kinds = new Map(regions.map((r) => [r.id, kindOf(r as unknown as RegionFacts)]));
  it('leaves out nothing but the ice', () => {
    expect([...kinds].filter(([, k]) => k === null).map(([id]) => id)).toEqual(['greenland']);
  });
  it('uses all that have been made', () => {
    expect([...new Set(kinds.values())].filter((k) => k !== null).sort()).toEqual(Object.keys(PROFILES).sort());
  });
  it('knows some places for what they are', () => {
    expect(['malwa-sutlej', 'bengal-delta', 'lagos-yoruba-lands', 'highveld', 'rhine-ruhr', 'west-siberia', 'taiwan'].map((id) => kinds.get(id))).toEqual(['irrigatedPlain', 'riceDelta', 'megacityEdge', 'coalHighveld', 'riverWorks', 'siberianCompany', 'islandChips']);
  });
});
