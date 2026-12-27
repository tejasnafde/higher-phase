// Saves on this machine. Storage can be missing or full; then the list is empty and saving says so.
import type { FindScenario, SaveFile } from '../shared/net';
import type { SaveRow } from './model';

const KEY = 'higher-phase:saves';

export function readSaves(): SaveFile[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(all) ? all.filter((s): s is SaveFile => typeof s === 'object' && s !== null && 'replay' in s && 'snapshot' in s && 'name' in s) : [];
  } catch { return []; }
}
/** False when the machine would not keep it. */
export function writeSaves(saves: readonly SaveFile[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(saves)); return true; } catch { return false; }
}
export const rowOf = (s: SaveFile, find: FindScenario): SaveRow => {
  const scenario = find(s.replay.scenario.key);
  return {
    name: s.name, scenario: scenario?.title ?? s.replay.scenario.key,
    seats: s.replay.seats.filter((x) => !x.bot).map((x) => `${x.name}, ${scenario?.seats[x.seat]?.name ?? ''}`).join('; '),
  };
};
