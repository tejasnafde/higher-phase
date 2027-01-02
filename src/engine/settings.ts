// What is chosen when a game is set up (docs/GAME-SETTINGS.md). Each is a whole number in the table `rule`, filled before the first round, and every rule
// reads it from there. So it is in the hash and in the save, and no peer can have another. Standard is the one that is tuned.
import { at, type Block, put } from './block';
import { RULE } from './tables';
import { Stop } from './whole';

export interface Settings {
  /** To win: minutes one way that nobody's way to work may pass. */
  mark: number;
  /** To win: minutes of the day, all work and travel counted. */
  day: number;
  /** To win: minutes by which the longest day may pass the shortest. */
  gap: number;
  /** To win: of a thousand people, those who may be missed. Nought: everybody means everybody. */
  missed: number;
  /** Minutes one way above which nobody takes a job. */
  cap: number;
  /** At the opening, in thousandths of 2030: goods in the yards and reserves, damage to soil, wells and cover, and trust. */
  stores: number;
  damage: number;
  trust: number;
  /** In thousandths of what is expected: floods, slides and bad harvests; what carbon does to the heat; the old owners and who joins them. */
  blows: number;
  climate: number;
  reaction: number;
}
export const STANDARD: Settings = { mark: 30, day: 240, gap: 60, missed: 0, cap: 90, stores: 1000, damage: 1000, trust: 1000, blows: 1000, climate: 1000, reaction: 1000 };

/** Its row in `rule`, and the least and the most. Row 0 holds the needs that are free, which nobody can choose away. */
const ROWS: { readonly [K in keyof Settings]: readonly [row: number, least: number, most: number] } = {
  mark: [1, 5, 180], day: [2, 60, 960], gap: [3, 0, 960], missed: [4, 0, 1], cap: [5, 10, 240], stores: [6, 0, 3000], damage: [7, 0, 2000], trust: [8, 0, 2000], blows: [9, 0, 5000], climate: [10, 0, 5000], reaction: [11, 0, 5000],
};
export const SETTING_KEYS = Object.keys(ROWS) as (keyof Settings)[];

/** What was chosen, with the standard for the rest. Stops at a name or a number that no game can have. */
export function chosen(some: Partial<Settings> = {}): Settings {
  for (const key of Object.keys(some)) if (!(key in ROWS)) throw new Stop(`there is no setting ${key}`);
  const all = { ...STANDARD, ...some };
  for (const key of SETTING_KEYS) { const [, least, most] = ROWS[key]; if (!Number.isSafeInteger(all[key]) || all[key] < least || all[key] > most) throw new Stop(`the setting ${key} is a whole number from ${least} to ${most}`); }
  return all;
}
export function putSettings(block: Block, settings: Settings): void { for (const key of SETTING_KEYS) put(block, RULE, ROWS[key][0], settings[key]); }
export const settingOf = (block: Block, key: keyof Settings): number => at(block, RULE, ROWS[key][0]);
export const settingsOf = (block: Block): Settings => Object.fromEntries(SETTING_KEYS.map((key) => [key, settingOf(block, key)])) as unknown as Settings;
