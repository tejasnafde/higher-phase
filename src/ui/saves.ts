// Saves and settings on this machine. Storage can be missing or full; then the list is empty and saving says so.
import { PROTOCOL_VERSION } from '../shared/constants';
import type { FindScenario, SaveFile } from '../shared/net';
import type { RenderQuality } from '../shared/render';
import type { SeatId } from '../shared/ids';
import { KEEP, SAVE_EVERY } from './autosave';
import type { SaveRow, Settings } from './model';
import { STEPS, type StepKey } from './terms';
import { cap, roundName } from './words';

const KEY = 'higher-phase:saves';
/** Each autosave has a key of its own, so that writing one touches no other. */
const AUTO = 'higher-phase:auto:';

/** What the list tells of a save beside what is in it. Older saves were kept without it. */
export interface About { at: number; round: number; seat: SeatId | null; /** Made as the player left, and so in the middle of a round. */ left?: boolean }
export interface Kept { save: SaveFile; auto: boolean; about: About | null }

const isSave = (s: unknown): s is SaveFile => typeof s === 'object' && s !== null && 'replay' in s && 'snapshot' in s && 'name' in s;
const aboutOf = (x: unknown): About | null => {
  const a = x as Partial<About> | null | undefined;
  return typeof a === 'object' && a !== null && typeof a.at === 'number' && typeof a.round === 'number' ? { at: a.at, round: a.round, seat: typeof a.seat === 'number' ? a.seat : null, ...(a.left === true ? { left: true } : {}) } : null;
};
const parsed = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };
/** Newest first. Those that do not say when they were made come last, in the order they were kept in. */
const ordered = (all: readonly Kept[]): Kept[] => [...all].sort((a, b) => (b.about?.at ?? 0) - (a.about?.at ?? 0));

function autoKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(AUTO)) keys.push(k); }
  return keys.sort((a, b) => Number(b.slice(AUTO.length)) - Number(a.slice(AUTO.length)));
}
function named(): Kept[] {
  const all = parsed(localStorage.getItem(KEY));
  return Array.isArray(all) ? all.filter(isSave).map((x) => { const { about, ...save } = x as SaveFile & { about?: unknown }; return { save, auto: false, about: aboutOf(about) }; }) : [];
}
/** Every save on this machine, of both kinds. */
export function readKept(): Kept[] {
  try {
    return ordered([...named(), ...autoKeys().flatMap((k): Kept[] => {
      const x = parsed(localStorage.getItem(k)) as { save?: unknown; about?: unknown } | null;
      const about = aboutOf(x?.about);
      return isSave(x?.save) && about ? [{ save: x.save, auto: true, about }] : [];
    })]);
  } catch { return []; }
}
const writeNamed = (all: readonly Kept[]): void => localStorage.setItem(KEY, JSON.stringify(all.map((k) => (k.about ? { ...k.save, about: k.about } : k.save))));
/** Keeps a save made by hand. False when the machine would not; then those before it are as they were. */
export function addNamed(save: SaveFile, about: About): boolean {
  try { writeNamed([{ save, auto: false, about }, ...named()]); return true; } catch { return false; }
}
/** Keeps an autosave, and only then drops the oldest ones past `keep`. False when the machine would not keep it; then none is dropped.
 * One made on leaving takes the place of the last one made on leaving the same round of the same game. */
export function addAuto(save: SaveFile, about: About, keep: number): boolean {
  try {
    localStorage.setItem(AUTO + about.at, JSON.stringify({ save, about }));
    if (about.left) for (const k of readKept()) if (k.auto && k.about!.left && k.about!.at !== about.at && k.about!.round === about.round && k.about!.seat === about.seat && k.save.replay.seed === save.replay.seed) erase(k);
    for (const k of autoKeys().slice(keep)) localStorage.removeItem(k);
    return true;
  } catch { return false; }
}
export function erase(k: Kept): void {
  try {
    if (k.auto) { localStorage.removeItem(AUTO + k.about!.at); return; }
    const same = (x: Kept): boolean => x.save.name === k.save.name && x.save.hash === k.save.hash && x.about?.at === k.about?.at;
    const all = named();
    const n = all.findIndex(same);
    if (n >= 0) writeNamed(all.filter((_, i) => i !== n));
  } catch { /* It stays, and the list shows it again. */ }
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
  const every = SAVE_EVERY.find((x) => x === all['autosave']);
  if (every) settings.autosave = every;
  const keep = KEEP.find((x) => x === all['keepSaves']);
  if (keep) settings.keepSaves = keep;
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
/** The day in words where it is near, and the time of day. */
export function whenWords(at: number, now: number): string {
  const d = new Date(at);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (t: number): number => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`}, ${time}`;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const rowOf = (s: SaveFile, find: FindScenario, about: About | null = null, auto = false, now = Date.now()): SaveRow => {
  const scenario = find(s.replay.scenario.key);
  const own = about?.seat == null ? undefined : scenario?.seats[about.seat]?.name;
  return {
    name: s.name, scenario: scenario?.title ?? '',
    seats: auto && own ? own : s.replay.seats.filter((x) => !x.bot).map((x) => [x.name, scenario?.seats[x.seat]?.name].filter(Boolean).join(', ')).join('; '),
    old: s.replay.protocol !== PROTOCOL_VERSION || scenario?.version !== s.replay.scenario.version,
    ...(auto ? { auto } : {}), ...(about?.left ? { left: true } : {}), ...(about ? { when: whenWords(about.at, now) } : {}), ...(about && scenario ? { round: cap(roundName(scenario.length, about.round)) } : {}),
  };
};
