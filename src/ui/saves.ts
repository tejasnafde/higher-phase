// Saves and settings on this machine. Storage can be missing or full; then the list is empty and saving says so.
import { PROTOCOL_VERSION } from '../shared/constants';
import type { FindScenario, SaveFile } from '../shared/net';
import type { RenderQuality } from '../shared/render';
import type { SaveRow, Settings } from './model';
import { STEPS, type StepKey } from './terms';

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
const SETTINGS = 'higher-phase:settings';
const LEVELS: readonly RenderQuality[] = ['low', 'medium', 'high'];
/** What the player set, as far as it can be read. Every part is looked at by itself, so one broken part costs only itself. */
export function readSettings(): { settings: Partial<Settings>; name: string | null } {
  let raw: unknown = null;
  try { raw = JSON.parse(localStorage.getItem(SETTINGS) ?? 'null'); } catch { /* Then everything keeps its default. */ }
  const all = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const settings: Partial<Settings> = {};
  for (const k of ['master', 'score', 'effects'] as const) { const v = all[k]; if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10) settings[k] = v; }
  for (const k of ['largeText', 'stillness'] as const) { const v = all[k]; if (typeof v === 'boolean') settings[k] = v; }
  const quality = LEVELS.find((q) => q === all['quality']);
  if (quality) settings.quality = quality;
  const told = all['adviser'] as { done?: unknown; heard?: unknown } | null | undefined;
  if (typeof told === 'object' && told !== null) settings.adviser = { done: told.done === true, heard: Array.isArray(told.heard) ? told.heard.filter((k): k is StepKey => typeof k === 'string' && Object.hasOwn(STEPS, k)) : [] };
  const { name } = all;
  return { settings, name: typeof name === 'string' && name.trim() !== '' ? name.trim().slice(0, 24) : null };
}
/** Keeps them. Where the machine will not, they hold until the game is closed. */
export function writeSettings(settings: Settings, name: string): void {
  try { localStorage.setItem(SETTINGS, JSON.stringify({ ...settings, name })); } catch { /* Nothing is lost but the habit. */ }
}
export const rowOf = (s: SaveFile, find: FindScenario): SaveRow => {
  const scenario = find(s.replay.scenario.key);
  return {
    name: s.name, scenario: scenario?.title ?? '',
    seats: s.replay.seats.filter((x) => !x.bot).map((x) => [x.name, scenario?.seats[x.seat]?.name].filter(Boolean).join(', ')).join('; '),
    old: s.replay.protocol !== PROTOCOL_VERSION || scenario?.version !== s.replay.scenario.version,
  };
};
