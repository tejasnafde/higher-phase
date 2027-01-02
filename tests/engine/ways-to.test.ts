// What the map asks before anything is built: the ways to a spot, and what the engine would say to a site. Both run the rules themselves, so they are held
// here against the rings and against the acts, and the world must be as it was.
import { describe, expect, it } from 'vitest';
import { type Act, type Campaign, createCampaign, grainForMumbai, lookAt, type Part } from '../../src/engine/index';
import { SHEETS } from './sheets';

const PLACES = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'], SPOTS = [[70, 90], [100, 60], [20, 30], [140, 110], [52, 118]] as const;
function opened(): Campaign { const sim = createCampaign(grainForMumbai(undefined, 'player', SHEETS), 7); sim.step([]); while (sim.state.next !== 'play') sim.step([]); return sim; }

describe('ways to a spot', () => {
  it('take as long as the rings say, go on without a gap, and are refused past the limit of this game', () => {
    const { state } = opened();
    for (const at of PLACES) for (const [e, n] of SPOTS) {
      const ways = state.ways(at, e, n), lines = state.lines(at);
      expect(ways.map(({ quarter, minutes }) => ({ quarter, minutes }))).toEqual(state.rings(at, e, n));
      for (const w of ways) {
        expect(w.refused).toBe(w.minutes > state.settings.cap);
        expect(w.steps.at(-1)!.to).toBeNull();
        let here: number | null = w.quarter;
        for (const s of w.steps) { if (s.line >= 0) { const l = lines[s.line]!; expect([l.from, l.to].sort()).toEqual([here, s.to].sort()); } else expect(s.mode).toBe('foot'); here = s.to; }
      }
    }
  });
});
describe('a trial', () => {
  it('says what the act then hears, names the same quarter, and leaves no trace', () => {
    const sim = opened(), { state } = sim;
    let n = 1, yes = 0, no = 0;
    const act = (part: Part): string[] => { const said: string[] = [], hear = (acts: Act[]): void => { for (const e of sim.step(acts)) if (e.type === 'refused') said.push(e.reason); }; while (state.next !== 'play') hear([]); hear([{ seat: state.seats.findIndex((_, s) => s === 0), n: n++, parts: [part] }]); return said; };
    for (const [e, k] of [...SPOTS, [90, 85], [60, 100], [0, 0], [110, 90], [40, 60]] as const) {
      const hash = sim.hash(), t = state.trial('Faridabad', { kind: 1, lines: 1, cell: [e, k] });
      expect(sim.hash()).toBe(hash);
      expect(t.cells.length).toBe(t.wide * t.deep);
      const before = state.quarters('Faridabad').map((q) => q.q), said = act({ type: 'build', at: 'Faridabad', kind: 1, lines: 1, cell: [e, k] });
      expect(said).toEqual(t.why === null ? [] : [t.why]);
      if (t.why !== null) { no += 1; continue; }
      yes += 1;
      const site = state.sites('Faridabad').at(-1)!;
      if (t.quarter === null) expect(before).not.toContain(site.quarter); else expect(site.quarter).toBe(t.quarter);
    }
    expect(yes).toBeGreaterThan(1); expect(no).toBeGreaterThan(1);
    const t = state.trial('Faridabad', { kind: 42, lines: 1, quarter: 9, other: 13 });
    expect(t).toEqual({ why: null, quarter: 9, wide: 0, deep: 0, cells: [] });
    expect(act({ type: 'way', at: 'Faridabad', way: 'bus', from: 9, to: 13, many: 1 })).toEqual([]);
  });
  it('answers the same through the mirror a screen reads, and leaves the mirror as it was', () => {
    const sim = opened(), mirror = lookAt(grainForMumbai(undefined, 'player', SHEETS));
    mirror.block.cells.set(sim.cells);
    for (const [e, k] of SPOTS) {
      expect(mirror.state.trial('Faridabad', { kind: 1, lines: 1, cell: [e, k] })).toEqual(sim.state.trial('Faridabad', { kind: 1, lines: 1, cell: [e, k] }));
      expect(mirror.state.ways('Mumbai', e, k)).toEqual(sim.state.ways('Mumbai', e, k));
    }
    expect(mirror.block.cells.every((v, i) => v === sim.cells[i])).toBe(true);
  });
});
