// Who goes where, as a map draws it (read.ts, `travelOf`). It is worked out from the block, so it must agree with the engine's own count and leave no trace.
import { describe, expect, it } from 'vitest';
import { BUS, RAIL } from '../../src/engine/data';
import { createCampaign } from '../../src/engine/index';
import { type Going, journeys, metresBetween, placesOn, roomOnLine, type Town } from '../../src/engine/journey';
import { FLOWS } from '../../src/engine/read';
import { STANDARD } from '../../src/engine/settings';
import { Q } from '../../src/engine/tables';
import { near, play, PLACES, realWindow } from './plans';

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

describe('who goes where', () => {
  it('says the same as the count by workplace: people, minutes and who is over the mark', () => {
    const cells = [0, 20, 50], town: Town = {
      quarters: cells.map((east, q) => ({ q, kind: 1, east, north: 0, people: 9000 })),
      lines: ([[BUS, 0, 1], [RAIL, 1, 2]] as const).map(([kind, a, b], row) => ({ row, kind, a, b, metres: metresBetween(cells[a]!, 0, cells[b]!, 0), room: roomOnLine(kind, placesOn(kind)) })), mark: STANDARD.mark, cap: STANDARD.cap,
    };
    const by = (...n: number[]) => Float64Array.from({ length: Q }, (_, i) => n[i] ?? 0), heard: Going[] = [], quiet = journeys(town, by(40_000, 9000, 9000), by(1000, 9000, 40_000)), told = journeys(town, by(40_000, 9000, 9000), by(1000, 9000, 40_000), (x) => heard.push(x));
    expect(told).toEqual(quiet);
    for (let j = 0; j < 3; j++) {
      const here = heard.filter((x) => x.to === j);
      expect(sum(here.map((x) => x.people))).toBe(quiet.filled[j]);
      expect(sum(here.map((x) => x.people * Math.floor((x.seconds + 59) / 60)))).toBe(quiet.minutes[j]);
      expect(sum(here.filter((x) => x.seconds > STANDARD.mark * 60).map((x) => x.people))).toBe(quiet.over[j]);
    }
    // The steps end where the work is.
    for (const x of heard.filter((y) => y.from !== y.to)) expect(x.steps.at(-1)!.to).toBe(x.to);
    expect(heard.some((x) => x.steps.length === 2 && x.steps[0]!.line === 0 && x.steps[1]!.line === 1)).toBe(true);
  });

  it('on the real ground: homes and flows add up, the list is bounded, its lines are those of the region, and reading leaves no trace', () => {
    const quiet = play(near, 9, 3), looked = play(near, 9, 3, { each: (sim) => { for (const p of PLACES) sim.state.travel(p); } });
    expect(looked.hashes).toEqual(quiet.hashes);
    const { state } = quiet.sim;
    for (const p of PLACES) {
      const { residents, flows, rest } = state.travel(p), quarters = state.quarters(p), lines = state.lines(p);
      expect(residents.map((x) => [x.q, x.people])).toEqual(quarters.map((x) => [x.q, x.people]));
      expect(flows.length).toBeLessThanOrEqual(FLOWS);
      expect(sum(flows.map((f) => f.people)) + rest.people, p).toBe(sum(residents.map((x) => x.travel)));
      if (rest.flows === 0) for (const x of residents) expect(sum(flows.filter((f) => f.home === x.q && f.overMark).map((f) => f.people))).toBe(x.overMark);
      for (let i = 1; i < flows.length; i++) expect(flows[i]!.people).toBeLessThanOrEqual(flows[i - 1]!.people);
      for (const f of flows) {
        expect(f.mode === 'within').toBe(f.home === f.work);
        expect(f.overMark).toBe(f.minutes > residents[0]!.mark);
        for (const l of f.lines) expect(lines[l], `${p}: line ${l}`).toBeDefined();
        if (f.mode === 'rail') expect(f.lines.some((l) => lines[l]!.kind === RAIL)).toBe(true);
      }
    }
  }, 60_000);

  it('is there before the first round has closed, and the quarter where people work is not taken for the one they live in', () => {
    const sim = createCampaign(realWindow(), 1);
    sim.step([]);
    const { residents, flows } = sim.state.travel('Mumbai'), names = new Map(sim.state.quarters('Mumbai').map((q) => [q.q, q.name])), share = (name: string) => { const x = residents.find((r) => names.get(r.q) === name)!; return x.overMark / x.travel; };
    expect(flows.length).toBeGreaterThan(10);
    // Most who work in Bandra and live far off come from the north and the east: it is there that the long ways begin.
    expect(share('Bandra')).toBeLessThan(Math.max(...residents.map((x) => x.overMark / Math.max(1, x.travel))) / 2);
  });
});
