// The settings: one screen for the title and for a running game, in tabs. Each
// line is a control of docs/UI.md, and every one of them does something.
import { KEEP, SAVE_EVERY } from '../autosave';
import { amount, picks, press, toggle, type Option } from '../controls';
import { go, openPanel, type Env, type Model, type Result, type Settings } from '../model';
import { NEWS_KINDS, TELLS, type NewsKind, type Tell } from '../news';
import type { Sign } from '../pictograms';
import { FPS, SETTINGS_TABS, SIZES, TIP_WAITS, type SettingsTab } from '../settings';
import { h, type Kid, type VNode } from '../vnode';
import { cap } from '../words';
import { oneStepBack } from './menus';
import { caption } from './parts';
import { away } from '../controls';

export const TAB_WORDS: Record<SettingsTab, { word: string; sign: Sign }> = {
  game: { word: 'Game', sign: 'player' }, display: { word: 'Display', sign: 'screen' }, sound: { word: 'Sound', sign: 'sound' }, access: { word: 'Accessibility', sign: 'access' },
};
const NEWS: Record<NewsKind, string> = { line: 'A line breaks or is repaired', weather: 'Bad weather arrives', harvest: 'A harvest comes in', request: 'Requests about trains', forecast: 'A forecast gets clearer' };
const TELL: Record<Tell, string> = { off: 'Off', show: 'Show', pause: 'Show and pause' };

export const turnSettings = (m: Model, tab: SettingsTab): Result => go(m, { tab }, 'paper');
const set = (mm: Model, change: Partial<Settings>): Result => { const settings = { ...mm.settings, ...change }; return { model: { ...mm, settings }, effects: [{ type: 'settings', settings }], sound: 'move' }; };

export function settingsScreen(env: Env, m: Model, on: string | null): VNode {
  const s = m.settings;
  let y = 99;
  /** One line: what it is at the left, its control at the right. */
  const line = (label: string, control: (at: number) => VNode, under?: string): VNode => { y += 1; return h('div.tune', null, h('div.what', { 'aria-hidden': 'true' }, h('b', null, label), under ? h('small', null, under) : null), control(y)); };
  const choose = <T>(label: string, id: string, options: readonly Option<T>[], now: T, change: (v: T) => Partial<Settings>, under?: string): VNode => line(label, (at) => picks(label, options, now, { id, x: 0, y: at }, (mm, v) => set(mm, change(v)), on), under);
  const switched = (label: string, id: string, now: boolean, change: (v: boolean) => Partial<Settings>, under?: string): VNode => line(label, (at) => toggle(label, now, { id, x: 0, y: at }, (mm, v) => set(mm, change(v)), on), under);
  const volume = (label: string, key: 'master' | 'score' | 'effects'): VNode => line(label, (at) => amount(label, `${s[key]} of 10`, { id: key, x: 0, y: at, adjust: (mm, n) => set(mm, { [key]: Math.max(0, Math.min(10, mm.settings[key] + n)) }) }, on));
  const part = (word: string, ...lines: Kid[]): Kid[] => [h('h3', null, word), ...lines];

  const lines = (): Kid[] => {
    switch (m.tab) {
      case 'game': return [
        line('Your name', (at) => press(m.setup.name, { id: 'name', x: 0, y: at, hint: 'The name that friends see in a room.', confirm: (mm) => openPanel(mm, { kind: 'typing', field: 'name', value: mm.setup.name }) }, on)),
        choose('Save automatically', 'autosave', SAVE_EVERY.map((value) => ({ value, word: { round: 'Every round', year: 'Every year', off: 'Off' }[value], hint: value === 'off' ? 'The game is saved only when you save it.' : 'It is also saved when you leave. Your own saves are never replaced.' })), s.autosave, (autosave) => ({ autosave })),
        choose('Keep', 'keep', KEEP.map((value) => ({ value, word: `Last ${value}`, hint: 'The oldest automatic save goes when a new one is written. Your own saves stay.' })), s.keepSaves, (keepSaves) => ({ keepSaves })),
        switched('Adviser', 'adviser', !s.adviser.done, (v) => ({ adviser: { done: !v, heard: [] } }), 'Explains the screen as you first need it.'),
        ...part('News during the game', ...NEWS_KINDS.map((k) => choose(NEWS[k], `tell:${k}`, TELLS.map((value) => ({ value, word: TELL[value], ...(value === 'pause' ? { hint: 'The game pauses only when you play alone.' } : {}) })), s.tell[k], (v) => ({ tell: { ...s.tell, [k]: v } })))),
      ];
      case 'display': return [
        choose('Size of the interface', 'size', SIZES.map((value, n) => ({ value, word: ['Small', 'Normal', 'Large', 'Very large'][n]! })), s.size, (size) => ({ size })),
        typeof env.full === 'boolean' ? line('Window', (at) => picks('Window', [{ value: true, word: 'Full screen', hint: 'F11 changes it too.' }, { value: false, word: 'Window', hint: 'F11 changes it too.' }], env.full as boolean, { id: 'full', x: 0, y: at }, (mm, v) => ({ model: mm, effects: [{ type: 'full', on: v }], sound: 'move' }), on)) : null,
        s.quality === null ? null : choose('Map quality', 'quality', (['low', 'medium', 'high'] as const).map((value) => ({ value, word: cap(value), hint: 'Lower it if the map stutters.' })), s.quality, (quality) => ({ quality })),
        s.quality === null ? null : switched('Shadows', 'shadows', s.shadows, (shadows) => ({ shadows }), 'Turn them off if the map stutters.'),
        choose('Pictures a second', 'fps', FPS.map((value) => ({ value, word: value === 0 ? 'As the screen' : `Up to ${value}` })), s.fps, (fps) => ({ fps }), 'Fewer keep the computer cooler.'),
      ];
      case 'sound': return [volume('Volume', 'master'), volume('Music', 'score'), volume('Sound effects', 'effects'),
        switched('Mute in the background', 'hush', s.hush, (hush) => ({ hush }), 'While another window is in front.')];
      case 'access': return [switched('Animation', 'still', !s.stillness, (v) => ({ stillness: !v }), 'Wind on the map and sliding panels.'),
        choose('Tooltips open', 'tip-wait', TIP_WAITS.map((value, n) => ({ value, word: ['Fast', 'Normal', 'Slow'][n]! })), s.tipWait, (tipWait) => ({ tipWait }), 'When the pointer rests on a thing.')];
    }
  };
  return h('section.sheet.page.tuning', { key: 'settings' }, h('div.main', null, caption('Settings'),
    h('nav.tabset', { 'aria-label': 'Settings' }, ...SETTINGS_TABS.map((t, n) => press([h('kbd', null, String(n + 1)), h('b', null, TAB_WORDS[t].word)], { id: `tab:${t}`, x: n * 10, y: 0, confirm: (mm) => turnSettings(mm, t) }, on, { sign: TAB_WORDS[t].sign, chosen: m.tab === t, kind: 'tab' }))),
    h('div.tunes', { key: m.tab }, ...lines()),
    h('footer', null, away('Back', { id: 'back', x: 0, y: 890, confirm: (mm) => oneStepBack(env, mm) }, on),
      press(`Reset ${TAB_WORDS[m.tab].word.toLocaleLowerCase()} settings`, { id: 'reset', x: 20, y: 890, confirm: (mm) => openPanel(mm, { kind: 'sure', of: 'reset' }) }, on, { kind: 'quiet' }))));
}
