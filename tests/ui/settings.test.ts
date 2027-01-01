// The settings in their tabs, the menu of a game, and what is asked before
// something is lost.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIRST_KEYS, KEY_ACTIONS, readKeys } from '../../src/shared/keys';
import { SEAT } from '../../src/shared/scenarios/grain-line-ids';
import { waits, type Env, type Screen } from '../../src/ui/model';
import { NEWS_KINDS, newsOf } from '../../src/ui/news';
import { DEFAULTS, readEach, resetTab, SETTINGS_TABS } from '../../src/ui/settings';
import { KEY_COLUMNS, takeKey } from '../../src/ui/views/settings';
import { MapPlayer } from './map-player';
import { Player } from './player';

const SAVE = { name: 'Year two', scenario: 'Grain', seats: 'Punjab' };
const play = (more: Partial<Env> = {}): MapPlayer => new MapPlayer('opening', SEAT.plain, undefined, more);
const ids = (p: Player): string[] => p.page.foci.map((f) => f.id);
afterEach(() => { vi.unstubAllGlobals(); });

describe('the tabs', () => {
  it('turn with the shoulder buttons and with their number, and come round again', () => {
    const p = new Player(null, null, null, 'settings');
    expect(SETTINGS_TABS.map(() => p.give({ type: 'page', by: 1 }).model.tab)).toEqual([...SETTINGS_TABS.slice(1), SETTINGS_TABS[0]]);
    SETTINGS_TABS.forEach((t, n) => expect(p.give({ type: 'sheet', number: n + 1 }).model.tab).toBe(t));
    expect(p.give({ type: 'sheet', number: 6 }).model.tab).toBe(SETTINGS_TABS.at(-1));
  });
  it('can each be worked with a controller alone', () => {
    for (const tab of SETTINGS_TABS) {
      const p = new Player(null, null, null, 'settings');
      p.model = { ...p.model, tab, settings: { ...DEFAULTS, quality: 'low' } };
      for (const id of ids(p)) p.to(id);
    }
  });
  it('are put back one at a time, after one question', () => {
    const p = new Player(null, null, null, 'settings');
    p.model = { ...p.model, tab: 'sound', settings: { ...DEFAULTS, master: 1, effects: 0, size: 1.3 } };
    p.press('reset');
    // The safe answer is lit first, here and in the menu.
    expect(p.page.on?.id).toBe('stay');
    p.press('stay');
    expect(p.model.settings.master).toBe(1);
    p.press('reset').press('sure');
    expect(p.model.settings).toEqual({ ...DEFAULTS, size: 1.3 });
    expect(p.model.panels).toEqual([]);
    expect(p.effects.at(-1)).toMatchObject({ type: 'settings', settings: { master: 8 } });
  });
  it('hold every setting there is, so that none is left out of a reset', () => {
    const other = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, 'x'])) as unknown as typeof DEFAULTS;
    expect(SETTINGS_TABS.reduce(resetTab, other)).toEqual({ ...DEFAULTS, quality: 'medium' });
    expect(resetTab(DEFAULTS, 'display').quality).toBeNull();
  });
});

it('offers the window only in a game that has one, and keeps nothing of it itself', () => {
  const at = (full: boolean | null): Player => { const p = new Player(null, null, null, 'settings', { full }); p.model = { ...p.model, tab: 'display' }; return p; };
  expect(ids(at(null))).not.toContain('full:0');
  expect(at(false).press('full:0').effects).toEqual([{ type: 'full', on: true }]);
  expect(at(true).press('full:1').effects).toEqual([{ type: 'full', on: false }]);
});

describe('the keys', () => {
  const at = (more: Partial<Env> = {}): Player => { const p = new Player(null, null, null, 'settings', more); p.model = { ...p.model, tab: 'keys' }; return p; };
  const take = (p: Player, code: string): void => { const top = p.model.panels.at(-1) as { action: 'pause' }; const r = takeKey(p.model, top.action, code); p.model = r.model; };
  it('are changed by pressing one and then the new key', () => {
    const p = at().press('bind:pause');
    expect(p.text).toContain('Pause: press a key');
    take(p, 'KeyZ');
    expect(p.model.settings.keys).toEqual({ ...FIRST_KEYS, pause: 'KeyZ' });
    expect(p.model.panels).toEqual([]);
  });
  it('all have a place on the screen', () => expect(KEY_COLUMNS.flat().sort()).toEqual([...KEY_ACTIONS].sort()));
  it('change places when the new one is taken, and the screen says so', () => {
    const p = at().press('bind:pause');
    take(p, 'KeyP');
    expect(p.model.settings.keys).toMatchObject({ pause: 'KeyP', pin: 'Space' });
    expect(p.model.notice).toBe('Pause has P now, and Pin has Space.');
  });
  it('that work the screens are refused, and Esc leaves all as it was', () => {
    for (const code of ['Enter', 'Tab', 'ArrowUp', 'Digit1', 'ShiftLeft', 'Escape']) { const p = at().press('bind:pause'); take(p, code); expect(p.model.settings.keys).toEqual(FIRST_KEYS); expect(p.model.panels).toEqual([]); }
  });
  it('are read one by one and never mean two things', () => {
    expect(readKeys({ pause: 'KeyZ', pin: 7, ready: 'Enter' })).toEqual({ ...FIRST_KEYS, pause: 'KeyZ' });
    const twice = readKeys({ pause: 'KeyZ', pin: 'KeyZ' });
    expect(new Set(Object.values(twice)).size).toBe(KEY_ACTIONS.length);
    const swapped = { ...FIRST_KEYS, pause: 'KeyP', pin: 'KeyT', ready: 'Space' };
    expect(readKeys(swapped)).toEqual(swapped);
  });
  it('show the controller only where one is connected', () => {
    expect(ids(at())).not.toContain('buzz');
    const p = at({ padLabel: (i) => `<${i}>` });
    expect(ids(p)).toContain('buzz');
    expect(p.text).toContain('<radialOpen>');
  });
});

describe('what was kept', () => {
  it('is read part by part, also inside the news', () => {
    expect(readEach({ tell: { line: 'pause', weather: 'loud' }, master: 11, stillness: true })).toEqual({ tell: { ...DEFAULTS.tell, line: 'pause' }, stillness: true });
    expect(readEach({ tell: 'off' })).toEqual({});
  });
  it('from before the tabs is carried over', () => {
    expect(readEach({ master: 3, score: 0, effects: 10, largeText: true, stillness: true, quality: 'low', adviser: { done: true, heard: [] }, name: 'Asha' }))
      .toMatchObject({ size: 1.15, master: 3, score: 0, effects: 10, stillness: true, quality: 'low', adviser: { done: true } });
  });
});

describe('the menu of a game', () => {
  it('is short, in one order, with Quit only in the packaged game', () => {
    const p = play({ saves: [SAVE] }).give({ type: 'menu' });
    const menu = ['resume', 'save', 'saves', 'settings', 'quit'];
    expect(ids(p)).toEqual(menu);
    expect(p.page.on?.id).toBe('resume');
    vi.stubGlobal('navigator', { userAgent: 'Electron/40' });
    expect(ids(p)).toEqual([...menu, 'shut']);
  });
  it('leads to settings and saves and back to itself, also from a full table', () => {
    for (const from of ['map', 'plan'] as Screen[]) for (const to of ['settings', 'saves'] as const) for (const type of ['back', 'menu'] as const) {
      const p = play({ saves: [SAVE] });
      if (from !== 'map') p.sheet(from);
      p.give({ type: 'menu' }).press(to);
      expect(p.model.screen).toBe(to);
      p.give({ type });
      expect(p.model).toMatchObject({ screen: from, panels: [{ kind: 'menu' }] });
      expect(p.press('resume').model).toMatchObject({ screen: from, panels: [] });
    }
  });
  it('makes a game that is played alone wait, and what it opened too', () => {
    const p = play({ saves: [SAVE] });
    expect(waits(p.model)).toBe(false);
    expect(waits(p.give({ type: 'menu' }).model)).toBe(true);
    expect(waits(p.press('save').model)).toBe(true);
    expect(waits(p.give({ type: 'back' }).press('settings').model)).toBe(true);
    expect(waits(p.give({ type: 'back' }, { type: 'back' }).model)).toBe(false);
    expect(p.sent).toEqual([]);
  });
  it('says whether the game waits', () => {
    expect(play({ alone: true }).give({ type: 'menu' }).text).toContain('The game is paused.');
    expect(play({ alone: false }).give({ type: 'menu' }).text).toContain('The game goes on for everyone.');
  });
  it('asks before leaving only when something would be lost', () => {
    expect(play().give({ type: 'menu' }).press('quit').effects).toEqual([{ type: 'quit' }]);
    const p = play({ loses: () => true }).give({ type: 'menu' }).press('quit');
    expect(p.effects).toEqual([]);
    expect(p.press('stay').model.panels).toEqual([{ kind: 'menu' }]);
    expect(p.press('quit').press('sure').effects).toEqual([{ type: 'quit' }]);
    expect(p.model).toMatchObject({ screen: 'title', panels: [] });
  });
  it('loads another game, asks the same there, and opens no room from inside one', () => {
    const p = play({ saves: [SAVE], loses: () => true }).give({ type: 'menu' }).press('saves');
    expect(ids(p)).not.toContain('host:0');
    expect(p.press('resume:0').effects).toEqual([]);
    expect(p.press('sure').effects).toEqual([{ type: 'resume', save: 0 }]);
  });
  it('leaves tables, draft and forecast to the tabs and the bar, which a pointer and a controller reach', () => {
    const p = play();
    for (const id of ['tab:plan', 'tab:minutes', 'forecasts', 'desk']) expect(p.page.all.map((f) => f.id)).toContain(id);
    for (const [id, kind] of [['forecasts', 'forecast'], ['desk', 'desk']] as const) expect(play().sheet('plan').press(id).model.panels.at(-1)).toMatchObject({ kind });
  });
});

it('news of a kind that is turned off is not shown', () => {
  const p = play();
  const events = [{ type: 'stretchRepaired', stretch: 0 }] as unknown as Parameters<typeof newsOf>[2];
  const say = (line: 'off' | 'show') => newsOf(p.env as Parameters<typeof newsOf>[0], { ...p.model, settings: { ...DEFAULTS, tell: { ...DEFAULTS.tell, line } } }, events).map((n) => n.kind);
  expect(say('show')).toEqual(['line']);
  expect(say('off')).toEqual([]);
  expect(NEWS_KINDS).toContain('line');
});
