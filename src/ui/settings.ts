// What a player can set, tab by tab: how it stands at first, how it is read back
// and how one tab is put back. Every part is read by itself, so that one broken
// value costs only itself.
import { FIRST_KEYS, readKeys } from '../shared/keys';
import type { RenderQuality } from '../shared/render';
import { KEEP, SAVE_EVERY } from './autosave';
import type { Settings } from './model';
import { NEWS_KINDS, TELLS } from './news';
import { STEPS, type StepKey } from './terms';

export const SETTINGS_TABS = ['game', 'display', 'sound', 'keys', 'access'] as const;
export type SettingsTab = typeof SETTINGS_TABS[number];

/** Seconds the pointer rests before a tooltip opens. */
export const TIP_WAITS: readonly number[] = [0.15, 0.35, 1];

/** How large everything of the interface is drawn. */
export const SIZES: readonly number[] = [0.9, 1, 1.15, 1.3];
/** The most pictures a second; 0 is as many as the screen shows. */
export const FPS: readonly number[] = [30, 60, 0];

/** How fast the map moves, as a share of its first speed. */
export const PAN_SPEEDS: readonly number[] = [0.6, 1, 1.6];
/** Whether this is the packaged game. In a browser the mouse goes over the edge to the tabs and the address. */
export const packaged = /Electron/.test(globalThis.navigator?.userAgent ?? '');

/** Quality is null where the map has no levels. */
export const DEFAULTS: Settings = {
  autosave: 'round', keepSaves: 3, adviser: { done: false, heard: [] }, tell: { line: 'show', weather: 'show', harvest: 'show', request: 'show', forecast: 'show' },
  size: 1, quality: null, shadows: true, fps: 0,
  master: 8, score: 8, effects: 8, hush: false,
  keys: FIRST_KEYS, buzz: true, panSpeed: 1, edge: packaged,
  stillness: false, tipWait: 0.35,
};
const OF_TAB: Record<SettingsTab, readonly (keyof Settings)[]> = {
  game: ['autosave', 'keepSaves', 'adviser', 'tell'],
  display: ['size', 'quality', 'shadows', 'fps'],
  sound: ['master', 'score', 'effects', 'hush'],
  keys: ['keys', 'buzz', 'panSpeed', 'edge'],
  access: ['stillness', 'tipWait'],
};

/** One tab as it was at first. The others stay. */
export function resetTab(s: Settings, tab: SettingsTab): Settings {
  const first = Object.fromEntries(OF_TAB[tab].map((k) => [k, DEFAULTS[k]])) as Partial<Settings>;
  return { ...s, ...first, ...(tab === 'display' ? { quality: s.quality === null ? null : 'medium' } : {}) };
}

const LEVELS: readonly RenderQuality[] = ['low', 'medium', 'high'];
const whole = (lo: number, hi: number) => (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : undefined);
const yes = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
const among = <T>(all: readonly T[]) => (v: unknown): T | undefined => all.find((x) => x === v);
const bag = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? v as Record<string, unknown> : {});

/** How each part is read: undefined where it cannot be, and then it stays as it was at first. */
const READ: { [K in keyof Settings]: (v: unknown) => Settings[K] | undefined } = {
  autosave: among(SAVE_EVERY), keepSaves: among(KEEP),
  adviser: (v) => (typeof v !== 'object' || v === null ? undefined : { done: bag(v)['done'] === true, heard: Array.isArray(bag(v)['heard']) ? (bag(v)['heard'] as unknown[]).filter((k): k is StepKey => typeof k === 'string' && Object.hasOwn(STEPS, k)) : [] }),
  tell: (v) => (typeof v !== 'object' || v === null ? undefined : Object.fromEntries(NEWS_KINDS.map((k) => [k, among(TELLS)(bag(v)[k]) ?? DEFAULTS.tell[k]])) as Settings['tell']),
  size: among(SIZES), quality: among(LEVELS), shadows: yes, fps: among(FPS),
  master: whole(0, 10), score: whole(0, 10), effects: whole(0, 10), hush: yes,
  keys: (v) => (typeof v !== 'object' || v === null ? undefined : readKeys(v)), buzz: yes, panSpeed: among(PAN_SPEEDS), edge: yes,
  stillness: yes, tipWait: among(TIP_WAITS),
};
export function readEach(raw: unknown): Partial<Settings> {
  const all = bag(raw);
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(READ) as (keyof Settings)[]) { const v = READ[k](all[k]); if (v !== undefined) out[k] = v; }
  // Before there were steps there was one larger size.
  if (out['size'] === undefined && all['largeText'] === true) out['size'] = 1.15;
  return out as Partial<Settings>;
}
