// The page that sets the opening beside what holds now: nobody who is worse off is left out.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { GROUP, SEAT, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import { MapPlayer } from './map-player';

const played = (): MapPlayer => {
  const p = new MapPlayer('opening', SEAT.plain);
  const w = p.state!;
  w.clock.round = 15;
  w.end = { round: 15, outcome: 'won', condition: null, honour: null } as never;
  w.missedByYear = [3, 6].map(fx);
  w.sentOn = [{ round: 3, amount: fx(2) }];
  w.stocks[STOCK.groundwater]!.level = fx(1.2);
  // The women who fill the stacks have a shift less, the engineers' men one more.
  w.groups[GROUP.labourers]!.week.find((l) => l.sex === 'women' && l.kind === 'assigned')!.shifts = fx(8);
  w.groups[GROUP.engineers]!.week.find((l) => l.sex === 'men' && l.kind === 'assigned')!.shifts = fx(27);
  p.model = { ...p.model, screen: 'end', panels: [] };
  return p.changed(w);
};

describe('at the start, and now', () => {
  it('names who is worse off before anything else, and shows every week with its paid and its unpaid part', () => {
    const { text } = played();
    expect(text).toMatch(/Worse off than at the start: Contract engineering workers, men \(1 shifts? a week more\)/);
    expect(text).toMatch(/Landless labourers, women 5 7 12 4 7 11 1 shorter/);
    expect(text).toMatch(/Contract engineering workers, men 8 2 10 9 2 11 1 longer/);
  });
  it('counts the meals missed in each year, the water of a year against the old order, and people fed elsewhere', () => {
    const { text } = played();
    expect(text).toMatch(/Shares of meals missed, year 1 3 Shares of meals missed, year 2 6 Shares of meals missed, year 3 none Shares of meals missed, year 4 none/);
    expect(text).toMatch(/Water table, metres lost a year 0\.49 0\.3/);
    expect(text).toMatch(/Fed in other cities for a year 1\.7 million people/);
  });
  it('opens from the weeks while the game runs', () => {
    const p = new MapPlayer('opening', SEAT.plain);
    p.model = { ...p.model, screen: 'weeks', panels: [] };
    p.press('record');
    expect(p.text).toMatch(/At the start, and now/);
    expect(p.text).toMatch(/Unpaid shifts at home, women/);
  });
});
