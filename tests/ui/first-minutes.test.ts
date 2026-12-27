// The first ten minutes of docs/DESIGN.md, "The first ten minutes on the grain
// line", in the Plain's seat, by controller alone: a fixed list of what the
// input hands over, and no full table on the way.
import { expect, it } from 'vitest';
import type { Command } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import type { Intent } from '../../src/shared/input';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, SEAT } from '../../src/shared/scenarios/grain-line-ids';
import { MapPlayer } from './map-player';

const stick = (degrees: number): Intent => ({ type: 'snapCursor', degrees });
const down: Intent = { type: 'navigate', direction: 'down' };
const A: Intent = { type: 'confirm' };
const B: Intent = { type: 'back' };
const Y: Intent = { type: 'radialOpen' };
const aim = (degrees: number): Intent[] => [{ type: 'radialAim', degrees, reach: 1 }, { type: 'radialClose', choose: true }];
/** The ring's last place is the desk: with changes on it, it adopts them. */
const ADOPT: Intent[] = [B, Y, ...aim(315)];

const MINUTES: { name: string; intents: Intent[]; sent: object[]; says: RegExp }[] = [
  { name: 'the pin and its card', intents: [stick(0), A], sent: [], says: /Ten loads are booked, eight can be handled.*What can be done Railhead 3 more a round\. Lay a siding first/ },
  { name: 'the freight overlay, turned to behind the open card', intents: [{ type: 'page', by: 1 }, { type: 'page', by: 1 }, { type: 'page', by: 1 }, { type: 'page', by: 1 }], sent: [], says: /Freight Loads this round/ },
  { name: 'the railhead from the card, which begins with its siding', intents: [A, A], sent: [], says: /Siding/ },
  { name: 'seven cells: a whole train', intents: [stick(270)], sent: [], says: /1\.4 steelwork of 1\.5 in store/ },
  { name: 'who builds it', intents: [A, down, down, A], sent: [], says: /week of 10 becomes 14/ },
  { name: 'on the desk, and nothing is sent', intents: [down, down, down, down, down, A], sent: [], says: /Adopt 1 change/ },
  { name: 'the plan adopted', intents: ADOPT, sent: [{ type: 'placeLineWork', work: LINE_WORK.siding, start: true, crews: [{ group: GROUP.labourers, sex: 'men', shifts: fx(8) }] }], says: /Adopted: 1 change/ },
  { name: 'ready: the clock starts', intents: [{ type: 'ready' }], sent: [{ type: 'ready' }], says: /Dispatch/ },
  { name: 'faster, and held', intents: [{ type: 'speed', by: 1 }, { type: 'pause' }], sent: [{ type: 'setSpeed', speed: 2 }, { type: 'setSpeed', speed: 0 }], says: /Paused|round I/ },
  { name: 'round two: the siding lies there', intents: [{ type: 'speed', by: 1 }, { type: 'ready' }], sent: [{ type: 'setSpeed', speed: 1 }, { type: 'ready' }], says: /round II/ },
  { name: 'the railhead beside it', intents: [Y, ...aim(0), ...aim(0)], sent: [], says: /2 masonry of/ },
  { name: 'who builds that', intents: [A, down, down, A, down, down, down, down, down, A], sent: [], says: /Adopt 1 change/ },
  { name: 'adopted', intents: ADOPT, sent: [{ type: 'placeBuilding', building: BUILDING.railhead, start: true }], says: /Adopted/ },
  { name: 'the pin above it, and the card', intents: [stick(0), A], sent: [], says: /0\.9 steelwork short.*Ask The Works for 0\.9 steelwork/ },
  { name: 'the Works asked for steel', intents: [A, ...ADOPT], sent: [{ type: 'askForGoods', from: SEAT.works, good: GOOD.steelwork }], says: /Adopted/ },
];
it('plays from the pin to the ask without a table and without a pointer', () => {
  const p = new MapPlayer('opening', SEAT.plain);
  const said: Command[] = [];
  for (const m of MINUTES) {
    for (const i of m.intents) {
      p.give(i);
      expect(p.model.screen, m.name).toBe('map');
    }
    const { sent } = p;
    expect(sent.length, `${m.name}: ${JSON.stringify(sent)}`).toBe(m.sent.length);
    if (m.sent.length > 0) expect(sent, m.name).toMatchObject(m.sent);
    said.push(...sent);
    const refused = p.play();
    expect(refused, m.name).toEqual([]);
    expect(p.text, m.name).toMatch(m.says);
  }
  expect(p.state!.works!.tracks.some((t) => t.spot.ground === GROUND.plain && t.spot.length === 7)).toBe(true);
  expect(p.state!.works!.projects.filter((x) => x.seat === SEAT.plain)).toMatchObject([{ what: { kind: 'building', type: BUILDING.railhead }, asks: [{ seat: SEAT.works, good: GOOD.steelwork }] }]);
  expect(said.map((c) => c.type)).toEqual(['placeLineWork', 'ready', 'setSpeed', 'setSpeed', 'setSpeed', 'ready', 'placeBuilding', 'askForGoods']);
});
