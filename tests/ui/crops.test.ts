// The fields as a player meets them: what each crop would leave, take and ask,
// chosen in one step, and afterwards what the weather and the pledge took.
import { describe, expect, it } from 'vitest';
import type { HarvestRecord, KitReason } from '../../src/shared/state';
import type { SeatId } from '../../src/shared/ids';
import { fx } from '../../src/shared/fixed';
import { GOOD, ORDER, PROCESS, SEAT, SITE } from '../../src/shared/scenarios/grain-line-ids';
import { inGame, openingModel, type Game } from '../../src/ui/model';
import { newsOf } from '../../src/ui/news';
import { MapPlayer } from './map-player';

const fields = (seat: SeatId = SEAT.plain, key = 'opening'): MapPlayer => { const p = new MapPlayer(key, seat); p.model = { ...p.model, selection: { kind: 'site', site: SITE.fields }, panels: [{ kind: 'thing' }], focus: {} }; return p; };
const game = (p: MapPlayer): Game => { const e = p.env; if (!inGame(e)) throw new Error('No game'); return e; };
const record = (x: Partial<HarvestRecord>): HarvestRecord => ({ round: 5, site: SITE.fields, good: GOOD.grain, crops: [{ process: PROCESS.paddy, runs: fx(1), ordinary: fx(7), grown: fx(5.6) }], owed: fx(2), sent: fx(2), kept: fx(3.6), ...x });

describe('the choice of a crop', () => {
  it('shows loads, water and shifts for each crop and for half of each, and that the figures are invented', () => {
    const p = fields();
    // The rains may still be ordinary or weak, one as likely as the other.
    p.state!.conditions!.find((x) => p.scenario!.conditions![x.condition]!.key === 'monsoon')!.weights = [0, 0.5, 0.5].map(fx);
    p.changed(p.state!);
    expect(p.text).toMatch(/What to plant in round II/);
    for (const row of [/Plant and flood the paddy as planned 4\.3 at worst 3\.6 0\.42 at worst 0\.49 16/, /Plant maize and pulses instead 2\.75 at worst 2\.5 0\.13 at worst 0\.15 18/, /Half of each 3\.53 at worst 3\.05 0\.2[78] at worst 0\.32 17/]) expect(p.text).toMatch(row);
    expect(p.text).toMatch(/Water table falls, metres/);
    expect(p.text).toMatch(/after 2 loads of grain pledged to other cities\. The pledge and what each crop gives are invented/);
  });
  it('is made in one step, which the simulation takes, and warns when the rota has too few shifts', () => {
    const p = fields().press('plant:2');
    expect(p.model.desks[0].commands).toMatchObject([
      { type: 'setRuns', process: PROCESS.paddy, byRound: [0, 0.5, 0, 0].map(fx) }, { type: 'setRuns', process: PROCESS.otherCrop, byRound: [0, 0.5, 0, 0].map(fx) },
    ]);
    expect(p.text).toMatch(/Half of each as planned/);
    expect(p.text).toMatch(/for when all the shifts are filled\. This plan wants 17 a week here and the rota gives 16/);
    p.adopt();
    expect(p.play()).toEqual([]);
    expect(fields().press('plant:2').press('plant:0').model.desks[0].commands).toEqual([]);
  });
  it('can be read by the others and made by nobody but its own council', () => {
    const p = fields(SEAT.harbour);
    expect(p.text).toMatch(/What to plant/);
    expect(p.page.foci.some((f) => f.id.startsWith('plant:'))).toBe(false);
  });
});

describe('the record of a harvest', () => {
  it('says what grew, what the weather took, what the pledge took and what was stored', () => {
    const p = fields();
    p.state!.harvests = [record({})];
    expect(p.changed(p.state!).text).toMatch(/Year 2, round II: 5\.6 loads of grain from "plant and flood the paddy"; the weather took 1\.4; 2 went to other cities by pledge; 3\.6 went into store\./);
  });
  it('is news at home, and for everybody when the pledge is missed', () => {
    const say = (seat: SeatId, x: HarvestRecord) => newsOf(game(fields(seat)), openingModel(), [{ type: 'harvested', harvest: x }]).map((n) => n.words);
    expect(say(SEAT.plain, record({}))).toHaveLength(1);
    expect(say(SEAT.harbour, record({}))).toEqual([]);
    expect(say(SEAT.harbour, record({ crops: [], sent: fx(0), kept: fx(0) }))[0]).toMatch(/Nothing was sown.*0 of the 2 pledged to other cities went, so the pledge is missed by 2/);
  });
});

it('a kit says why it was sent to a railhead or kept back from it', () => {
  const p = new MapPlayer('opening', SEAT.works);
  const said = (why: KitReason): string => {
    p.state!.orders[ORDER.kitYear1]!.why = why;
    p.changed(p.state!);
    p.model = { ...p.model, panels: [{ kind: 'order', order: ORDER.kitYear1 }] };
    return p.text;
  };
  const because = { decidedBy: 'unmetNeeds', row: 'needsMissed', difference: fx(3) } as const;
  expect(said({ decidedBy: 'kit', railhead: SITE.mandi, sent: true, because })).toMatch(/The kit goes to the railhead that The Plain is building\. Over the rest of the game 3 fewer shares of meals would be missing\./);
  expect(said({ decidedBy: 'kit', railhead: SITE.mandi, sent: false, because })).toMatch(/The kit was not sent to the railhead that The Plain is building, because 3 more shares of meals would be missing by the end of the game\./);
  expect(said({ decidedBy: 'kit', railhead: SITE.mandi, sent: false, because: { decidedBy: 'linePriority', row: 'longestWeek', difference: fx(2) } })).toMatch(/working weeks would go 2 shifts over the agreed limit/);
});
