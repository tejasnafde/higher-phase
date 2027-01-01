// What happens under a mouse: colours that hold when a thing is pointed at, and
// tooltips that neither flicker nor open by themselves.
import { describe, expect, it } from 'vitest';
import type { SeatId } from '../../src/shared/ids';
import index from '../../src/ui/index.ts?raw';
import { sign, SIGN_NAMES, type Sign } from '../../src/ui/pictograms';
import { alike, anchorsOf, attend, attentive, bridged, NOTHING, REST, rest, silenced, type Over, type Tip } from '../../src/ui/tips';
import type { VNode } from '../../src/ui/vnode';
import { MapPlayer } from './map-player';

const tip = (at: string, ref = at): Tip => ({ at, ref, pinned: false, on: null });
const over = (at: string | null, ref = at, depth = 0): Over => ({ depth, at, ref });
const files: string = 'node:fs';
const sheet = async (): Promise<string> => {
  const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL, coding: string): string };
  return readFileSync(new URL('../../src/ui/ui.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
};

describe('a plate that is pointed at', () => {
  it('is not reached by the rule that changes ink and paper of a table cell', async () => {
    const css = await sheet();
    const loose = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /(?:^|[\s;])(?:color|background(?:-color)?):/.test(body!)).flatMap(([, all]) => all!.split(/,(?![^(]*\))/).map((s) => s.trim()))
      // Whoever says only "a cell in focus", with at most an area of the screen before it.
      .filter((s) => /^(?:\.ui |\.head |\.foot |\.leaf |\.panel )*\.cell\.on(?![\w.-])/.test(s) && !/:not\(:where\(\.press/.test(s));
    expect(loose).toEqual([]);
    // No rule paints everything inside a cell: a sign would lose its ground.
    expect(css).not.toMatch(/\.on \*[\s,{]/);
  });
  it('changes what is cut out of a sign together with the ground it stands on', async () => {
    const css = await sheet();
    for (const s of ['.ui .cell.on:not(:where(.press, .place, .amount)) {', '.ui .press.chosen {', '.ui .press.off {']) expect(css.slice(css.indexOf(s), css.indexOf('}', css.indexOf(s))), s).toContain('--under:');
  });
});

describe('the tooltips under a mouse', () => {
  it('have no second one from the browser over them', () => {
    const tags = (n: VNode): string[] => [n.tag, ...Object.keys(n.attrs), ...n.kids.flatMap((k) => (typeof k === 'string' ? [] : tags(k)))];
    for (const s of Object.keys(SIGN_NAMES) as Sign[]) { expect(tags(sign(s))).not.toContain('title'); expect(sign(s).attrs['aria-label']).toBe(SIGN_NAMES[s]); }
  });
  it('wait for the pointer to move after the page has changed under it', () => {
    const at = { x: 900, y: 600 };
    let a = attentive(at);
    for (let n = 0; n < 300; n++) a = attend(a, over('f:ready'), at, [], 1 / 60);
    expect(rest([], a.over, a)).toEqual([]);
    for (let n = 0; n < 30; n++) a = attend(a, over('f:ready'), { x: 910, y: 600 }, [], 1 / 60);
    expect(rest([], a.over, a)).toEqual([tip('f:ready')]);
  });
  it('stay shut on what was pressed until the pointer has been elsewhere', () => {
    const at = { x: 5, y: 5 };
    let a = silenced({ ...attentive(at), still: null }, over('f:a'));
    a = attend(a, over('f:a'), { x: 30, y: 5 }, [], 9);
    expect(a.rested).toBe(0);
    a = attend(a, over('f:b'), { x: 60, y: 5 }, [], 0.1);
    a = attend(a, over('f:a'), { x: 30, y: 5 }, [], 0.1);
    expect(a.quiet).toBe('');
    expect(a.rested).toBeCloseTo(0.1);
  });
  it('are not shut in the gap between the thing and the paper', () => {
    const paper = { left: 100, top: 58, right: 440, bottom: 200 };
    expect(bridged(NOTHING, { x: 200, y: 54 }, [paper], 9)).toEqual(over(null, null, 1));
    expect(bridged(NOTHING, { x: 200, y: 40 }, [paper], 9)).toBe(NOTHING);
    // A thing that lies there is still pointed at.
    expect(bridged(over('f:b'), { x: 200, y: 54 }, [paper], 9)).toEqual(over('f:b'));
  });
  it('stay where they are over the next thing that would say the same', () => {
    const p = new MapPlayer('opening', 0 as SeatId);
    p.model = { ...p.model, screen: 'plan' };
    const { all, root } = p.page;
    const found = anchorsOf(p.env, p.model, root);
    // The heads of the four rounds are four things with one entry.
    const rounds = found.filter((a) => a.at.startsWith('t:') && a.ref === 'round');
    expect(rounds.length).toBe(4);
    let m = { ...p.model, tips: [tip(rounds[0]!.at, 'round')] };
    for (const next of rounds.slice(1)) m = { ...m, tips: [...rest(m.tips, alike(p.env, m, over(next.at, next.ref), all), { rested: REST, away: 0 })] };
    expect(m.tips).toEqual([tip(rounds[0]!.at, 'round')]);
    const other = found.find((a) => a.ref !== 'round')!;
    expect(alike(p.env, m, over(other.at, other.ref), all)).toEqual(over(other.at, other.ref));
  });
  it('do not have their list moved under them', () => {
    expect(index).toMatch(/input\.device !== 'mouse'\) host\.querySelector\('\.cell\.on'\)\?\.scrollIntoView/);
  });
});
