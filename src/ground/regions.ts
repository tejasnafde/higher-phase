// Which kind of country a region of the world map is. The atlas has every
// region by name. For one it does not know, a map drawn anew, the few words the
// map has of each give a first answer: its terrain, whether it has a sea, how
// many live on a square kilometre and how far from the equator it lies.
import { ATLAS } from './atlas';
import { kindIn, type GroundProfile, type ProfileName } from './profiles';

/** What is asked of a region; Region in src/render/planet/planet.ts has all of it. */
export interface RegionFacts {
  id?: string;
  terrain: 'plain' | 'hill' | 'mountain' | 'plateau' | 'high plateau' | 'desert' | 'cold' | 'ice';
  sea: boolean;
  /** Longitude and latitude in degrees. */
  centre: readonly number[];
  /** Millions of people, and square kilometres. */
  people: number;
  km2: number;
}

/** What the words of the map say of a region, or null where nobody lives by the land: on the ice. */
export function guessOf(r: Omit<RegionFacts, 'id'>): ProfileName | null {
  const north = Math.abs(r.centre[1] ?? 0);
  // People on a hundred square kilometres, in whole numbers.
  const crowd = Math.floor((r.people * 1e8) / Math.max(1, r.km2));
  switch (r.terrain) {
    case 'ice': return null;
    case 'cold': return r.sea && north >= 62 ? 'polar' : 'siberianCompany';
    case 'mountain': return r.sea && north < 42 && crowd >= 12000 ? 'islandChips' : 'andeanMine';
    case 'high plateau': return 'andeanMine';
    case 'plateau': return north < 18 ? 'savannaRailTown' : 'coalHighveld';
    case 'desert': return 'oasis';
    case 'hill': return north >= 42 ? 'riverWorks' : r.sea && crowd >= 12000 ? 'islandChips' : north < 18 ? 'savannaRailTown' : 'coalHighveld';
    case 'plain':
      if (north >= 55) return 'siberianCompany';
      if (north >= 36) return 'riverWorks';
      if (r.sea && crowd >= 60000) return 'riceDelta';
      if (r.sea && crowd >= 25000) return 'megacityEdge';
      if (north < 8 && crowd < 4000) return 'forestRiver';
      if (north < 18) return 'savannaRailTown';
      return 'irrigatedPlain';
  }
}
/** The kind of country a region is, or null where nobody lives. */
export const kindOf = (r: RegionFacts): ProfileName | null => ATLAS.get(r.id ?? '')?.kind ?? guessOf(r);
/** All that is needed to make the ground of a region: the kind, the houses and the sky of that place. */
export function profileFor(r: RegionFacts): GroundProfile | null {
  const own = ATLAS.get(r.id ?? '');
  if (own) return kindIn(own.kind, own.homes, own.climate);
  const k = guessOf(r);
  return k === null ? null : kindIn(k);
}
