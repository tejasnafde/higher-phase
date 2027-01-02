// What the picker shows of a scenario before it is played. All of it is read
// from the definition, so that a new scenario needs no line here.
import { MAX_SEATS, TURN_MS, TURNS_PER_ROUND } from '../shared/constants';
import type { Scenario } from '../shared/scenario';
import type { Sign } from './pictograms';

export interface Fact { sign: Sign; number: string; word: string }

/** Minutes that the clock runs at normal speed from the first round to the last, in whole tens. It stands still while people plan, so a game takes longer. Null without an end. */
export function leastMinutes(s: Scenario): number | null {
  if (s.length.years === null) return null;
  const all = (s.length.years * s.length.roundsPerYear * TURNS_PER_ROUND * TURN_MS) / 60_000;
  return all < 10 ? Math.ceil(all) : Math.floor(all / 10) * 10;
}

export function factsOf(s: Scenario): Fact[] {
  // The clock of a scenario with screens of its own is not the one these minutes are worked out from.
  const minutes = s.alone ? null : leastMinutes(s);
  const { years } = s.length;
  const places = s.seats.length;
  const people = s.alone ? 1 : Math.min(places, MAX_SEATS);
  return [
    ...(minutes === null ? [] : [{ sign: 'time', number: `${minutes}+`, word: 'minutes' } as const]),
    ...(years === null ? [] : [{ sign: 'year', number: `${years}`, word: years === 1 ? 'year' : 'years' } as const]),
    { sign: 'people', number: `${places}`, word: places === 1 ? 'delegation' : 'delegations' },
    { sign: 'player', number: people === 1 ? '1' : `1 to ${people}`, word: people === 1 ? 'player' : 'players' },
  ];
}

const PICTURES = import.meta.glob<string>('./pictures/*.jpg', { eager: true, query: '?url', import: 'default' });
/** The picture of where a scenario is: pictures/<key>.jpg. Null until one has been made; then its railway is drawn instead. */
export const pictureOf = (key: string): string | null => PICTURES[`./pictures/${key}.jpg`] ?? null;
