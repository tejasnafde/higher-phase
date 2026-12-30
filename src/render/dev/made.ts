// For the bench: a scenario whose map is one made ground, with the rules, the
// people and the works of the grain line on it.
import { generateGround, NOWHERE, PROFILES, type ProfileName } from '../../ground';
import { checkBuilding } from '../../shared/ground';
import type { BuildingId, SiteId } from '../../shared/ids';
import { openingState } from '../../shared/opening';
import type { Scenario } from '../../shared/scenario';
import { grainLine } from '../../shared/scenarios/grain-line';
import type { WorldState } from '../../shared/state';
import type { Turn } from '../../shared/works';

/** `name` is a kind and a seed, as in andeanMine.3. Some of the common buildings already stand on its first plots. */
export function madeScenario(name: string): { scenario: Scenario; state: WorldState } {
  const [kind = '', seed = '3'] = name.split('.');
  const profile = PROFILES[kind as ProfileName];
  if (!profile) throw new Error(`no kind of country is called ${kind}`);
  const own = grainLine.map;
  if (!own) throw new Error('the grain line has no map');
  const { ground, plots, stretches, places } = generateGround(profile, Number(seed), { ...NOWHERE, at: { x: -2400, y: 1600 } });
  const scenario: Scenario = {
    ...grainLine,
    sites: places.map((p) => ({ ...(grainLine.sites[0] as Scenario['sites'][number]), id: p.site, key: p.key, name: p.name, kind: p.kind, region: ground.region })),
    map: { ...own, grounds: [ground], plots, stretches, buildings: [], tracks: [] },
  };
  const opening = openingState(grainLine, 1, []);
  const works = { ...opening.works, buildings: [], tracks: [], projects: [], trains: [], stretches: stretches.map((s) => ({ id: s.id, tracks: s.tracks, loops: s.loops })) } as NonNullable<WorldState['works']>;
  const state: WorldState = { ...opening, works };
  const seat = state.regions[ground.region]?.seat;
  if (seat === undefined || seat === null) return { scenario, state };
  for (const type of own.buildingTypes) {
    if (works.buildings.length >= 5) break;
    const spot = plots.flatMap((p) => Array.from({ length: p.w * p.d }, (_, i) => ({ ground: ground.id, x: p.x + (i % p.w), y: p.y + Math.floor(i / p.w), turn: 0 as Turn }))).find((s) => checkBuilding(scenario, state, seat, type.id, s).length === 0);
    if (spot) works.buildings.push({ id: works.buildings.length as BuildingId, type: type.id, spot, site: 0 as SiteId, use: 0, builtRound: 0, idle: null });
  }
  return { scenario, state };
}
