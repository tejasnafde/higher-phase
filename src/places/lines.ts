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
