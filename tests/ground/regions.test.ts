// Every region of the world map has a ground to stand on, and the right one:
// the atlas names each of them once, and the words of the map answer only for
// one it does not know.
import { describe, expect, it } from 'vitest';
import { ATLAS, generateGround, guessOf, keyOf, kindOf, madeFrom, NAMED, profileFor, PROFILES, type GroundProfile, type RegionFacts } from '../../src/ground';
import regions from '../../src/render/planet/regions.json';

const facts = regions as unknown as readonly (RegionFacts & { id: string })[];
const of = (id: string): string => { const e = ATLAS.get(id)!; return `${e.kind} ${e.homes}`; };

describe('a kind of country for every region of the map', () => {
  it('names each region once and none that is not there', () => {
    expect([...NAMED].sort()).toEqual(facts.map((r) => r.id).sort());
  });
  it('uses all that have been made', () => {
    expect([...new Set(facts.map(kindOf))].sort()).toEqual(Object.keys(PROFILES).sort());
  });
  it('knows places for what they are', () => {
    for (const [id, is] of Object.entries({
      'malwa-sutlej': 'irrigatedPlain southAsia', 'bengal-delta': 'riceDelta bengal', 'lagos-yoruba-lands': 'megacityEdge savanna', highveld: 'coalHighveld southernAfrica', 'rhine-ruhr': 'riverWorks northEurope',
      'west-siberia': 'siberianCompany siberia', taiwan: 'islandChips eastAsia', polynesia: 'atoll islands', micronesia: 'atoll islands', tarim: 'oasis innerAsia', 'mackenzie-arctic': 'polar polar', greenland: 'polar polar',
      'western-amazon': 'forestRiver latin', 'kazakh-steppe': 'grainSteppe slavic', katanga: 'plateauMine savanna', 'fjord-norway': 'hillHarbour northEurope', 'peru-andes': 'andeanMine andes', 'eastern-mongolia': 'grainSteppe mongol',
    })) expect(of(id), id).toBe(is);
  });
  it('lets nobody be kept outside the town by law but where that law was', () => {
    for (const r of facts) if (profileFor(r)!.settlement.apart) expect(ATLAS.get(r.id)!.homes).toBe('southernAfrica');
  });
  it('answers for a region it has never heard of from what the map says', () => {
    const say = (r: Partial<RegionFacts>): string | null => kindOf({ terrain: 'plain', sea: false, centre: [0, 50], people: 5, km2: 100000, ...r });
    expect([say({}), say({ terrain: 'ice' }), say({ terrain: 'desert' }), say({ terrain: 'cold', sea: true, centre: [0, 70] }), say({ centre: [20, 1], people: 1 })]).toEqual(['riverWorks', null, 'oasis', 'polar', 'forestRiver']);
    expect(guessOf({ terrain: 'high plateau', sea: false, centre: [0, 0], people: 1, km2: 1000 })).toBe('andeanMine');
  });
  it('makes a ground for every one, whose name brings it back', () => {
    const all = new Map<string, GroundProfile>(facts.map((r) => { const p = profileFor(r)!; return [keyOf(p, 3), p]; }));
    for (const [key, p] of all) { expect(madeFrom(key), key).toEqual({ profile: p, seed: 3 }); expect(generateGround(p, 3).ground.key).toBe(key); }
  }, 120000);
});
