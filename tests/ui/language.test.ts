// The rules of docs/UI.md that a machine can check.
import { describe, expect, it } from 'vitest';
import type { Lobby } from '../../src/shared/net';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { amount, lister, picks, toggle } from '../../src/ui/controls';
import { openingModel, type Model } from '../../src/ui/model';
import { buildingSign, giftsOf, goodSign, MOST_REPEATED, repeated, SIGN_NAMES, siteSign, type Sign } from '../../src/ui/pictograms';
import { textOf } from '../../src/ui/vnode';
import { Player, wayTo } from './player';

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;
const SCENARIOS = [grainLine, corridor];

describe('the pictograms', () => {
  for (const s of SCENARIOS) it(`has one for each thing of ${s.key}`, () => {
    for (const seat of s.seats) expect(giftsOf(s, seat).length, seat.name).toBeGreaterThan(0);
    const all: Sign[] = [...s.goods.map((g) => goodSign(s, g.id)), ...s.sites.map((x) => siteSign(s, x.id)), ...(s.map?.buildingTypes.map((b) => buildingSign(s, b.id)) ?? [])];
    for (const a of all) expect(SIGN_NAMES[a]).toBeTruthy();
    // What people count every round must never fall back on the picture of a store.
    for (const g of s.goods) expect(goodSign(s, g.id), g.name).not.toBe('store');
  });
  it('repeats a small amount, cuts a part short and does not draw a large one', () => {
    expect(repeated('freight', 2, 1)!.kids).toHaveLength(3);
    expect(repeated('freight', 1.5)!.kids).toHaveLength(2);
    expect(repeated('freight', MOST_REPEATED + 1)).toBeNull();
    expect(repeated('freight', 0)).toBeNull();
  });
});

describe('the first look', () => {
  const screen = (s: typeof grainLine, name: 'solo' | 'lobby'): Player => {
    const seats = s.seats.map((x, i) => ({ seat: x.id, player: i === 0 ? 'Asha' : null, bot: i > 1, ready: false, line: x.openingLine }));
    const lobby = { code: 'K7RM2', selfId: 'a', hostId: 'a', scenarioKey: s.key, seats, watching: [] } as unknown as Lobby;
    return new Player(null, null, null, name, { findScenario: () => s, scenarioKeys: [s.key], lobby });
  };
  for (const s of SCENARIOS) it(`at the start of ${s.key} is at most 60 words, and no term of the systems`, () => {
    const p = screen(s, 'solo');
    expect(words(p.text)).toBeLessThanOrEqual(60);
    expect(p.text).not.toContain('To start');
    for (const seat of s.seats) expect(p.text).toContain(seat.name);
  });
  it('keeps the year, the argument and the line in the details', () => {
    const p = screen(grainLine, 'solo').press('show');
    expect(p.page.foci.some((f) => f.id === 'line:0')).toBe(true);
    for (const r of grainLine.seats[0]!.firstYear!.flat()) expect(p.text).toContain(r);
    p.give({ type: 'back' });
    expect(p.model.screen).toBe('solo');
    expect(p.page.foci.some((f) => f.id === 'line:0')).toBe(false);
  });
  it('gives the line that was picked in the details to the game that starts', () => {
    const p = screen(grainLine, 'solo').press('show');
    const other = p.page.foci.filter((f) => f.id.startsWith('line:')).at(-1)!.id;
    p.model = { ...p.model, focus: { ...p.model.focus, 'solo/1:record': other } };
    p.give({ type: 'confirm' }).give({ type: 'back' }).press('begin');
    const start = p.effects.find((e) => e.type === 'playOffline');
    expect(start).toBeDefined();
    expect(start).toMatchObject({ line: Number(other.slice(5)) });
  });
});

describe('the controls', () => {
  const m: Model = openingModel(null);
  const done = (mm: Model, v: unknown) => ({ model: { ...mm, notice: String(v) } }) as never;
  const foci = (v: ReturnType<typeof picks>): string[] => { const out: string[] = []; const walk = (n: unknown): void => { const x = n as { focus?: { id: string }; kids?: unknown[] }; if (x?.focus) out.push(x.focus.id); x?.kids?.forEach(walk); }; walk(v); return out; };
  const few = [{ value: 'a', word: 'One' }, { value: 'b', word: 'Two' }];
  it('shows a few named things side by side, each a cell of its own', () => {
    expect(foci(picks('Which', few, 'a', { id: 'p', x: 0, y: 0 }, done, null))).toEqual(['p:0', 'p:1']);
  });
  it('opens a list only while the focus is in it', () => {
    const at = { id: 'l', x: 0, y: 0, place: 'x' };
    expect(foci(lister('Which', few, 'a', at, done, null))).toEqual(['l']);
    expect(foci(lister('Which', few, 'a', at, done, 'l:0'))).toEqual(['l', 'l:0', 'l:1']);
  });
  it('gives a minus and a plus to an amount and to nothing else', () => {
    const steps = (v: unknown): number => (JSON.stringify(v).match(/"data-step"/g) ?? []).length;
    expect(steps(amount('Loads', '3', { id: 'n', x: 0, y: 0 }, null))).toBe(2);
    expect(steps(picks('Which', few, 'a', { id: 'p', x: 0, y: 0 }, done, null))).toBe(0);
    expect(steps(toggle('Animation', true, { id: 't', x: 0, y: 0 }, done, null))).toBe(0);
    expect(textOf(toggle('Animation', true, { id: 't', x: 0, y: 0 }, done, null))).toContain('On');
    expect(m.screen).toBeDefined();
  });
  it('can all be reached on the setup screen', () => {
    const { foci: all } = new Player(null, null, null, 'solo', { findScenario: () => grainLine, scenarioKeys: ['grainLine', 'corridor'] }).page;
    for (const f of all) expect(wayTo(all, 'begin', f.id), f.id).not.toBeNull();
  });
});

describe('the style sheet', () => {
  it('sets nothing in the new language under 16 at 1280 by 720', async () => {
    // 18 px at 1080p is 12 here, and 26 px for a television is 17.4, which large text reaches.
    const files: string = 'node:fs';
    const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL, coding: string): string };
    const css = readFileSync(new URL('../../src/ui/ui.css', import.meta.url), 'utf8');
    const own = css.slice(css.indexOf('The language of docs/UI.md'));
    for (const [, size] of own.matchAll(/(?:font|font-size|--t-[a-z]+):[^;{}]*?calc\((\d+(?:\.\d+)?) \* var\(--u\)\)/g)) expect(Number(size)).toBeGreaterThanOrEqual(16);
    for (const [, size] of own.matchAll(/--t-small: calc\((\d+) \*/g)) expect(Number(size) * 1.5 * 1.15).toBeGreaterThanOrEqual(26);
  });
});
