// Every scene of the score, and which one a moment of the game asks for.
import { harbour } from './harbour';
import { congress, lost, title, won } from './hall';
import { junction } from './junction';
import { plain } from './plain';
import { SEAT_KEYS, type Scene, type SeatKey } from './scene';
import { works } from './works';

/** The opening has no moment of its own: the title's music begins while the game is loading and runs on. */
export type Moment = 'title' | 'planning' | 'round' | 'congress' | 'won' | 'lost';

const BANDS: Readonly<Record<SeatKey, { round: Scene; plan: Scene }>> = { plain, harbour, works, junction };
const isSeat = (key: string | null): key is SeatKey => (SEAT_KEYS as readonly (string | null)[]).includes(key);
/** Whoever has no band of their own, a spectator or a seat of another scenario, hears the plain's, which needs no files. */
export const bandOf = (key: string | null): SeatKey => (isSeat(key) ? key : 'plain');

export function sceneOf(moment: Moment, seat: string | null): Scene {
  switch (moment) {
    case 'title': return title;
    case 'planning': return BANDS[bandOf(seat)].plan;
    case 'round': return BANDS[bandOf(seat)].round;
    case 'congress': return congress;
    case 'won': return won;
    case 'lost': return lost;
  }
}

/**
 * Scenes whose sounds are kept at a moment, the most urgent first. In a game that is one's own
 * band and the Congress; while the Congress sits, the endings take the place of the round.
 */
export function scenesAt(moment: Moment, seat: string | null): readonly Scene[] {
  const { round, plan } = BANDS[bandOf(seat)];
  switch (moment) {
    case 'planning': return [plan, round, congress];
    case 'round': return [round, plan, congress];
    case 'congress': return [congress, won, lost, plan];
    default: return [sceneOf(moment, seat)];
  }
}

export const SCENES: readonly Scene[] = [title, ...Object.values(BANDS).flatMap((b) => [b.plan, b.round]), congress, won, lost];
