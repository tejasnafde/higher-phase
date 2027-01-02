// Every word a player reads in a game of the four places, with where it stands. All of them are drafts for a writer. Names of quarters, and why the engine
// refused something, come from the engine. Nothing else in src/places may hold words for the screen.

/** Head of the screen, left: the months of the round and the year. */
export const MONTHS = ['April to June', 'July to September', 'October to December', 'January to March'] as const;
export const YEAR = (n: number): string => `Year ${n}`;
/** The four places, in the order of the railway, by the names the engine has for them. */
export const NAMES: Readonly<Record<string, string>> = { Malwa: 'Punjab', Faridabad: 'Faridabad', Rewari: 'Rewari', Mumbai: 'Mumbai' };
/** On the place that is played. */
export const YOU = 'You';

/** Foot of the screen. */
export const MENU = 'Menu';
export const START = (months: string): string => `Start ${months}`;
export const STOP = 'Stop the clock';
export const SPEEDS = ['Slow', 'Normal', 'Fast'] as const;

/** A number of people as one says it: two figures and no more. */
export function about(n: number): string {
  if (n >= 950_000) return `${Number((n / 1e6).toFixed(n < 9.95e6 ? 1 : 0))} million`;
  const by = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return (Math.round(n / by) * by).toLocaleString('en-GB');
}
/** What is worth doing first, on the card in the lower left corner. `a` and `b` are quarters, `at` a place, `n` people who go without. */
interface Words { a: string; b: string; at: string; n: string; riders: string; room: string }
export const AIMS: Readonly<Record<'rail' | 'bus' | 'machines' | 'clinics' | 'schools', { says(w: Words): string; pin(w: Words): string; press(w: Words): string }>> = {
  rail: { says: ({ n }) => `${n} people are crushed in our trains, or find no room in them at all.`, pin: ({ riders, room }) => `${riders} ride, room for ${room}`, press: () => 'Lay more track here' },
  bus: { says: ({ n }) => `There is work in town, but ${n} villagers have no way to get there.`, pin: () => 'No bus to town', press: ({ a }) => `Run a bus from ${a}` },
  machines: { says: ({ at, n }) => `${n} people in ${at} have no clinic. New ones wait for our machines.`, pin: () => 'Our machine works', press: ({ at }) => `Send machines to ${at}` },
  clinics: { says: ({ n, at }) => `${n} people in ${at} have no clinic. Most are needed here.`, pin: () => 'No clinic near', press: () => 'Build clinics here' },
  schools: { says: ({ n }) => `${n} people are kept from work, because the creches have no room for their children.`, pin: () => 'The creches are full', press: () => 'Build creches here' },
};
/** The same card when it is done: what comes of it, and from which month. */
export const HELPS: Readonly<Record<'trains' | 'way' | 'creche' | 'care' | 'school', (n: string, month: string) => string>> = {
  trains: (n, month) => `From ${month}, ${n} fewer people are crushed or left behind.`,
  way: (n, month) => `From ${month}, ${n} more people get to work.`,
  creche: (n, month) => `From ${month}, ${n} more people are free to work.`,
  care: (n, month) => `From ${month}, ${n} more people have a clinic.`,
  school: (n, month) => `From ${month}, ${n} more children have a place.`,
};
export const FROM = (round: number, rounds: number): string => `${rounds >= 4 ? 'next ' : ''}${['April', 'July', 'October', 'January'][(round + rounds) % 4]!}`;
export const NOT_NOW = 'Not now';
export const SHOW = 'Show me';
/** Under a place on the line across the top. */
export const ASKS = 'asks for machines';
export const SENT = 'machines on the way';
/** Before the engine's own reason, when something could not be done. */
export const REFUSED = (why: string): string => `Not possible: ${why}.`;

/** The menu of a game, in the middle of the map. */
export const MENU_TITLE = 'Menu';
export const RESUME = 'Resume';
export const SAVE = 'Save';
export const LEAVE = 'Main menu';
export const SAVED = 'Saved';
export const NO_ROOM = 'This computer has no room for another save.';
/** The name of a save. */
export const SAVE_NAME = (place: string, months: string, year: number): string => `${place}, ${months}, year ${year}`;

/** While the map is made ready, and when that or the game itself fails. */
export const OPENING = 'Opening the map';
export const BROKEN = 'The game has stopped.';
export const BROKEN_MORE = 'F8 saves a report of what went wrong. Your last save is in the main menu, under Load.';
export const OLD_SAVE = 'This save belongs to an older version of the rules.';

/** In the list of scenarios, and where a place is chosen. */
export const CARD = {
  title: 'Four places',
  premise: 'The old owners are gone. Punjab grows the grain, Faridabad builds the machines, Rewari runs the trains, Mumbai has the most people and the longest way to work. Shorten the day for everybody, in four years.',
  seats: {
    plain: ['Grain.', 'The stores are full, and there are too few hands for the work.'],
    works: ['Machines.', 'Everybody asks for its machines, and it cannot make enough.'],
    junction: ['The junction.', 'Every train between north and south passes here.'],
    harbour: ['Hands and workshops.', 'Millions ride full trains, far, every day.'],
  } as Readonly<Record<string, readonly [gives: string, problem: string]>>,
} as const;
