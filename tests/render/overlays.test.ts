import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import type { Frame } from '../../src/shared/net';
import { openingState } from '../../src/shared/opening';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import { GROUP, SEAT } from '../../src/shared/scenarios/grain-line-ids';
import type { MapOverlay } from '../../src/shared/view';
import { STATES } from '../../src/render/dev/states';
import { Network } from '../../src/render/network';
import { MOST, overlayOf, SHIFTS } from '../../src/render/overlays';

const net = new Network(grainLineMap);
const ALL: readonly MapOverlay[] = ['freight', 'weeks', 'needs', 'meals', 'water', 'land', 'works', 'ecology', 'authority', 'causes', 'technique'];
const frameOf = (state: Frame['state'], scenario = grainLine): Frame => ({ scenario, state, events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 });
const strained = frameOf((STATES.strained as () => Frame['state'])());

describe('overlays', () => {
  it('has something to say in each, on the ground and as a pile that can be counted', () => {
    for (const kind of ALL) {
      const { ink, piles } = overlayOf(kind, strained, net.lines);
      expect(ink.index.length, kind).toBeGreaterThan(0);
      expect(piles.length, kind).toBeGreaterThan(0);
      expect(ink.data.every(Number.isFinite), kind).toBe(true);
      for (const p of piles) expect(p.count >= 0 && Number.isFinite(p.shift), kind).toBe(true);
    }
    expect(overlayOf('none', strained, net.lines)).toMatchObject({ piles: [] });
  });
  it('shows every district from far off where it has piles near by', () => {
    for (const kind of ALL) {
      const { piles } = overlayOf(kind, strained, net.lines);
      expect(piles.some((p) => p.at !== 'near'), kind).toBe(true);
    }
  });
  it('is the same for the same state, and changes nothing in it', () => {
    const before = JSON.stringify(strained.state);
    for (const kind of ALL) expect(JSON.stringify(overlayOf(kind, strained, net.lines))).toBe(JSON.stringify(overlayOf(kind, strained, net.lines)));
    expect(JSON.stringify(strained.state)).toBe(before);
  });
  it('never tells two piles on one spot apart by colour alone', () => {
    for (const kind of ALL) {
      const { piles } = overlayOf(kind, strained, net.lines);
      for (const a of piles) for (const b of piles) if (a !== b && a.x === b.x && a.z === b.z && a.at === b.at && a.colour !== b.colour) expect(a.pattern === b.pattern && a.shift === b.shift, kind).toBe(false);
    }
  });
  it('piles up the hours of women and of men', () => {
    const state = openingState(grainLine, 1, [SEAT.plain]);
    const row = state.groups[GROUP.labourers];
    if (!row) throw new Error('no labourers');
    row.weekPerCrew = { women: fx(14), men: fx(8) };
    const { piles } = overlayOf('weeks', frameOf(state), net.lines);
    expect(piles.some((p) => p.at === 'near' && p.count === 14 / SHIFTS && p.pattern === 'flat')).toBe(true);
    expect(piles.some((p) => p.at === 'near' && p.count === 8 / SHIFTS && p.pattern === 'hatch')).toBe(true);
  });
  it('says that nobody goes without when nobody does', () => {
    const { piles } = overlayOf('needs', frameOf(openingState(grainLine, 1, [SEAT.plain])), net.lines);
    expect(piles).toEqual([]);
  });
  it('shows what waits at a stalled project', () => {
    const state = (STATES.railheadStalled as () => Frame['state'])();
    const { piles } = overlayOf('works', frameOf(state), net.lines);
    expect(piles.find((p) => p.at === 'near')).toMatchObject({ pattern: 'crosses', of: (grainLineMap.buildingTypes[state.works?.projects[0]?.what.kind === 'building' ? state.works.projects[0].what.type : 0]?.stages.length ?? 0) });
  });
  it('works where there is no ground', () => {
    const state = openingState(corridor, 1, []);
    for (const kind of ALL) expect(() => overlayOf(kind, frameOf(state, corridor), []), kind).not.toThrow();
    expect(overlayOf('freight', frameOf(state, corridor), []).ink.index.length).toBeGreaterThan(0);
    expect(MOST).toBeGreaterThan(9);
  });
});
