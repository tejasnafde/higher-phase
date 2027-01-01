// The tooltips: every mark opens an entry, every entry is opened by something,
// the texts hold to the rules in every condition, and the paper lies beside
// what it explains.
import reasons from '../../src/ui/reasons.ts?raw';
import { describe, expect, it } from 'vitest';
import { SEAT } from '../../src/shared/scenarios/grain-line-ids';
import type { SeatId } from '../../src/shared/ids';
import { besideOf, type Box } from '../../src/ui/aside';
import { CONGRESS, PLANNER } from '../../src/ui/dev/conditions';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { MENUS, SHEETS, type Env, type Model, type Screen } from '../../src/ui/model';
import { explain, isTerm, refOf } from '../../src/ui/reasons';
import { ADVISER, FRAME, pieces, STEPS, TERMS, type TermKey } from '../../src/ui/terms';
import { AWAY, anchorsOf, marksOf, REST, rest, straying, tipViews, type Over, type Tip } from '../../src/ui/tips';
import { buildPage } from '../../src/ui/page';
import { SETTINGS_TABS } from '../../src/ui/settings';
import { textOf, type VNode } from '../../src/ui/vnode';
import { MapPlayer } from './map-player';
import { Player } from './player';

/** Cells that say all there is to say in their own word or hint. */
const LEFT_OUT = /^open$|^(continue|new|campaign|scenarios|company|host|join|saves|settings|shut|update|scenario|name|letter|close|back|map|menu|tab|table|save|leave|resume|erase|news|turn|again|where|place|minutes|key|space|delete|done|begin|ready|quit|reset|sure|stay|room|code|copy|entry|cancel|show|how|why|rest)(:|$)/;

const bad = /undefined|\bNaN\b|\[object|\bnull\b|infeasible|[\u2013\u2014\u2190-\u21ff\u2600-\u27bf]|\[\[|\]\]|\.\.| \.| ,/;
const said = (t: { title: string; what: string; now: string[]; then: string | null; press: string | null }): string[] => [t.title, t.what, ...t.now, t.then ?? '', t.press ?? ''];
const plain = (s: string): string => pieces(s).map((p) => (typeof p === 'string' ? p : p.words)).join('');

/** Everything that was opened on the way through all conditions, and the cells that open nothing. */
const opened = new Set<string>();
const mute = new Set<string>();

/** Opens all that can be explained on a page, and all that opens from there. */
function readAll(env: Env, m: Model, where: string, known: Set<string>): void {
  const page = buildPage(env, m);
  for (const f of page.all) if (refOf(env, m, f.id) === null) mute.add(f.id);
  const queue = anchorsOf(env, m, page.root).map((a) => ({ ref: a.ref, focus: a.at.startsWith('f:') ? page.all.find((f) => `f:${f.id}` === a.at) : undefined }));
  while (queue.length > 0) {
    const { ref, focus } = queue.pop()!;
    if (known.has(ref) && !focus) continue;
    known.add(ref);
    const key = ref.split(':')[0]!;
    expect(isTerm(key), `${where}: ${ref}`).toBe(true);
    opened.add(key);
    const t = explain(env, m, ref, focus)!;
    for (const s of said(t)) {
      expect(plain(s), `${where}: ${ref}`).not.toMatch(bad);
      for (const p of pieces(s)) if (typeof p !== 'string' && !known.has(p.opens)) queue.push({ ref: p.opens, focus: undefined });
    }
  }
}
function through(make: () => Player, screens: readonly Screen[], where: string): void {
  for (const screen of screens) {
    const p = make();
    p.model = { ...p.model, screen };
    const known = new Set<string>();
    readAll(p.env, p.model, `${where} ${screen}`, known);
    const cells = p.page.all;
    for (const f of cells) for (const act of [f.confirm, f.inspect]) {
      const r = act?.(p.model);
      if (r && r.model.panels.length > 0) readAll(p.env, r.model, `${where} ${screen} > ${f.id}`, known);
    }
  }
}

describe('the dictionary', () => {
  it('opens an entry from every mark in it', () => {
    for (const [key, t] of Object.entries(TERMS as Record<string, { title: string; what: string; then?: string }>)) for (const s of [t.what, t.then ?? '']) for (const p of pieces(s)) {
      if (typeof p !== 'string') expect(isTerm(p.opens.split(':')[0]!), `${key} opens ${p.opens}`).toBe(true);
    }
    // Marks that are put together where the reasons are read.
    for (const [, key] of reasons.matchAll(/(?:mark\(['`]|\[\[)([a-z-]+)/g)) expect(isTerm(key!), key).toBe(true);
  });
  it('holds to the rules of the house', () => {
    const all = [...Object.values(TERMS as Record<string, { title: string; what: string; then?: string }>).flatMap((t) => [t.title, t.what, t.then ?? '']), ...Object.values(FRAME), ADVISER.name, ADVISER.job, ...Object.values(STEPS).flatMap((s) => [s(() => 'H', true), s(() => 'H', false)])];
    for (const s of all) expect(plain(s)).not.toMatch(bad);
  });
});

describe('what the tooltips say', () => {
  for (const c of [...PLANNER, ...CONGRESS]) it(`${c.key}: every cell, figure and word`, () => {
    for (const seat of [0, 2, 3] as SeatId[]) { const { scenario, state } = c.make(seat); through(() => new Player(scenario, state, seat), [...SHEETS, 'map', ...(state.end ? ['end' as Screen] : [])], `${c.key} ${seat}`); }
  });
  for (const c of GROUNDS) it(`${c.key}: the map, its things and what can be built`, () => {
    for (const seat of [SEAT.plain, SEAT.junction]) {
      const p = new MapPlayer(c.key, seat);
      through(() => p, [...SHEETS, 'map'], `${c.key} ${seat}`);
      const open = p.model = { ...p.model, screen: 'map' as Screen, panels: [], focus: {} };
      const { env } = p;
      const known = new Set<string>();
      const map = env.scenario!.map!;
      for (const menu of MENUS) readAll(env, { ...open, panels: [{ kind: 'build', menu, plot: null }] as Model['panels'] }, `${c.key} build ${menu}`, known);
      for (const overlay of ['weeks', 'meals', 'needs', 'freight', 'water', 'land', 'works'] as const) readAll(env, { ...open, overlay }, `${c.key} ${overlay}`, known);
      const things = [
        ...env.scenario!.sites.map((s) => ({ kind: 'site', site: s.id })), ...env.scenario!.services.map((s) => ({ kind: 'service', service: s.id })), ...env.scenario!.regions.map((r) => ({ kind: 'region', region: r.id })),
        ...map.plots.slice(0, 12).map((x) => ({ kind: 'plot', plot: x.id })), ...map.stretches.map((x) => ({ kind: 'stretch', stretch: x.id })),
        ...env.state!.works!.buildings.map((b) => ({ kind: 'building', building: b.id })), ...env.state!.works!.projects.map((x) => ({ kind: 'project', project: x.id })),
      ];
      for (const selection of things) readAll(env, { ...open, selection: selection as Model['selection'], panels: [{ kind: 'thing' }] }, `${c.key} ${JSON.stringify(selection)}`, known);
    }
  });
  it('and a project that waits behind another', () => {
    const p = new MapPlayer('stalled', SEAT.plain);
    const state = structuredClone(p.state!);
    const first = state.works!.projects[0]!;
    state.works!.projects.push({ ...structuredClone(first), id: (first.id + 100) as typeof first.id, rank: first.rank + 1 });
    p.changed(state);
    readAll(p.env, { ...p.model, selection: { kind: 'project', project: first.id }, panels: [{ kind: 'thing' }] }, 'two projects', new Set());
  });
  it('and nothing is left without a tooltip but what is named here', () => {
    for (const screen of ['title', 'new', 'scenarios', 'solo', 'settings', 'saves', 'lobby'] as Screen[]) { const p = new Player(null, null, null, screen); readAll(p.env, p.model, screen, new Set()); }
    // The map's quality is known only where a map is drawn.
    const p = new Player(null, null, null, 'settings');
    for (const tab of SETTINGS_TABS) readAll({ ...p.env, full: false, padLabel: () => 'A' }, { ...p.model, tab, settings: { ...p.model.settings, quality: 'high' } }, `settings ${tab}`, new Set());
    expect([...mute].filter((id) => !LEFT_OUT.test(id)).sort()).toEqual([]);
  });
  it('with no entry that nothing opens', () => {
    expect((Object.keys(TERMS) as TermKey[]).filter((k) => !opened.has(k))).toEqual([]);
  });
});

const over = (depth: number, at: string | null, ref: string | null = at): Over => ({ depth, at, ref });
const tip = (at: string, more: Partial<Tip> = {}): Tip => ({ at, ref: at, pinned: false, on: null, ...more });

describe('a resting pointer', () => {
  const full = { rested: REST, away: 0 };
  it('waits as long as the player set', () => {
    expect(rest([], over(0, 'f:grain'), { rested: 0.5, away: 0 }, 1)).toEqual([]);
    expect(rest([], over(0, 'f:grain'), { rested: 0.2, away: 0 }, 0.15).length).toBe(1);
  });
  it('opens a tooltip after a moment, and another from a word in it', () => {
    expect(rest([], over(0, 'f:a'), { rested: REST - 0.01, away: 0 })).toEqual([]);
    const one = rest([], over(0, 'f:a'), full);
    expect(one).toEqual([tip('f:a')]);
    const two = rest(one, over(1, 'm:0'), full);
    expect(two).toEqual([tip('f:a'), tip('m:0')]);
    // Still there while the pointer is in either of them.
    expect(straying(two, over(2, null))).toBe(false);
    expect(rest(two, over(2, null), full)).toBe(two);
  });
  it('closes them a moment after it has left, but not those that are pinned', () => {
    const two = [tip('f:a', { pinned: true }), tip('m:0')];
    expect(straying(two, over(0, null))).toBe(true);
    expect(rest(two, over(0, null), { rested: 9, away: AWAY - 0.01 })).toBe(two);
    expect(rest(two, over(0, null), { rested: 9, away: AWAY })).toEqual([two[0]]);
    expect(straying([two[0]!], over(0, null))).toBe(false);
  });
});

describe('with keys or a controller', () => {
  const start = (): Player => new Player(PLANNER[0]!.make(0 as SeatId).scenario, PLANNER[0]!.make(0 as SeatId).state, 0 as SeatId, 'plan');
  const depth = (p: Player): number => p.model.tips.length;
  it('one button explains what is in focus, the stick goes from word to word, and Escape closes the newest', () => {
    const p = start().give({ type: 'explain' });
    const lit = p.page.on!.id;
    expect(p.model.tips).toMatchObject([{ at: `f:${lit}`, pinned: true, on: 0 }]);
    const marks = marksOf(p.env, p.model, p.model.tips[0]!, p.page.all);
    expect(marks.length).toBeGreaterThan(1);
    p.give({ type: 'navigate', direction: 'right' });
    expect(p.model.tips[0]!.on).toBe(1);
    p.give({ type: 'confirm' });
    expect(p.model.tips[1]).toMatchObject({ at: 'm:1', ref: marks[1] });
    const deeper = marksOf(p.env, p.model, p.model.tips[1]!, p.page.all);
    expect(deeper.length, marks[1]).toBeGreaterThan(0);
    p.give({ type: 'confirm' });
    expect(depth(p)).toBe(3);
    expect(p.page.on!.id).toBe(lit);
    for (const n of [2, 1, 0]) { p.give({ type: 'back' }); expect(depth(p)).toBe(n); }
    expect(p.model.screen).toBe('plan');
    expect(p.sent).toEqual([]);
  });
  it('goes from one thing to the next on the page', () => {
    const p = start().give({ type: 'explain' });
    const at = p.model.tips[0]!.at;
    p.give({ type: 'page', by: 1 });
    expect(depth(p)).toBe(1);
    expect(p.model.tips[0]!.at).not.toBe(at);
  });
  it('starts from the next thing with an entry where the lit one has none', () => {
    const p = start().give({ type: 'menu' }).press('settings');
    expect(refOf(p.env, p.model, p.page.on!.id)).toBeNull();
    p.give({ type: 'explain' });
    const all = p.page.all.map((f) => `f:${f.id}`);
    expect(all.indexOf(p.model.tips[0]!.at)).toBeGreaterThan(all.indexOf(`f:${p.page.on!.id}`));
  });
  it('closes them all when another page opens', () => {
    const p = start().give({ type: 'explain' }, { type: 'confirm' });
    p.give({ type: 'back' }, { type: 'back' }, { type: 'back' });
    expect(depth(p)).toBe(0);
  });
  it('prints each open one with its words marked in order', () => {
    const p = start().give({ type: 'explain' }, { type: 'confirm' });
    const views = tipViews(p.env, p.model, p.page.all, false);
    expect(views).toHaveLength(2);
    const words = (n: VNode): string[] => [...(n.attrs['data-r'] === undefined ? [] : [String(n.attrs['data-r'])]), ...n.kids.flatMap((k) => (typeof k === 'string' ? [] : words(k)))];
    expect(words(views[0]!)).toEqual(marksOf(p.env, p.model, p.model.tips[0]!, p.page.all));
    expect(textOf(views[1]!)).not.toMatch(bad);
  });
});

describe('where a tooltip lies', () => {
  const meets = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  it('is beside the thing, never on it and never out of the window', () => {
    for (const [w, ht] of [[1280, 720], [1920, 1080], [1024, 640]] as const) for (const size of [{ w: 340, h: 180 }, { w: 391, h: 460 }, { w: 391, h: 900 }]) {
      const window = { left: 0, top: 0, right: w, bottom: ht };
      for (let x = 0; x < w - 60; x += 97) for (let y = 0; y < ht - 24; y += 53) {
        const on = { left: x, top: y, right: x + 60, bottom: y + 24 };
        const keep: Box[] = [];
        for (let n = 0; n < 3; n++) {
          const to = besideOf(size, window, on, keep);
          const box = { left: to.x, top: to.y, right: to.x + size.w, bottom: to.y + to.h };
          expect(meets(box, on), `${w} ${size.h} ${x} ${y}`).toBe(false);
          expect(box.left >= 0 && box.top >= 0 && box.right <= w && box.bottom <= ht, `${w} ${size.h} ${x} ${y} ${JSON.stringify(box)}`).toBe(true);
          expect(to.h).toBeGreaterThan(100);
          keep.push(box);
        }
      }
    }
  });
  it('a second one leaves the first in sight where there is room', () => {
    const window = { left: 0, top: 0, right: 1440, bottom: 900 };
    const one = { left: 200, top: 100, right: 540, bottom: 300 };
    const to = besideOf({ w: 340, h: 200 }, window, { left: 260, top: 150, right: 300, bottom: 170 }, [one]);
    expect(meets({ left: to.x, top: to.y, right: to.x + 340, bottom: to.y + to.h }, one)).toBe(false);
  });
});
