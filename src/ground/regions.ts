// Which kind of country a region of the world map is, from the few words the
// map has of each: its terrain, whether it has a sea, how many live on a square
// kilometre and how far from the equator it lies. The map gives eight terrains
// and nine kinds have been made, so this is a first answer and no more: a
// region that has something to say of itself should bring its own profile.
import { PROFILES, type GroundProfile, type ProfileName } from './profiles';

/** What is asked of a region; Region in src/render/planet/planet.ts has all of it. */
export interface RegionFacts {
  terrain: 'plain' | 'hill' | 'mountain' | 'plateau' | 'high plateau' | 'desert' | 'cold' | 'ice';
  sea: boolean;
  /** Longitude and latitude in degrees. */
  centre: readonly number[];
  /** Millions of people, and square kilometres. */
  people: number;
  km2: number;
}

/** The kind of country a region is most like, or null where nobody lives by the land: on the ice. */
export function kindOf(r: RegionFacts): ProfileName | null {
  const north = Math.abs(r.centre[1] ?? 0);
  // People on a hundred square kilometres, in whole numbers.
  const crowd = Math.floor((r.people * 1e8) / Math.max(1, r.km2));
  switch (r.terrain) {
    case 'ice': return null;
    case 'cold': return 'siberianCompany';
    case 'mountain': return r.sea && north < 42 && crowd >= 12000 ? 'islandChips' : 'andeanMine';
    case 'high plateau': return 'andeanMine';
    case 'plateau': return north < 18 ? 'savannaRailTown' : 'coalHighveld';
    // Where it is dry, people live along the canals.
    case 'desert': return 'irrigatedPlain';
    case 'hill': return north >= 42 ? 'riverWorks' : r.sea && crowd >= 12000 ? 'islandChips' : north < 18 ? 'savannaRailTown' : 'coalHighveld';
    case 'plain':
      if (north >= 55) return 'siberianCompany';
      if (north >= 36) return 'riverWorks';
      if (r.sea && crowd >= 60000) return 'riceDelta';
      if (r.sea && crowd >= 25000) return 'megacityEdge';
      if (north < 18) return 'savannaRailTown';
      return 'irrigatedPlain';
  }
}
export const profileFor = (r: RegionFacts): GroundProfile | null => { const k = kindOf(r); return k === null ? null : PROFILES[k]; };
