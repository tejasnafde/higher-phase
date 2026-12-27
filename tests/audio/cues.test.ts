import { expect, test } from 'vitest';
import { cuesOf } from '../../src/audio/cues';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import { id, type OrderId } from '../../src/shared/ids';
import type { Frame } from '../../src/shared/net';
import { openingState } from '../../src/shared/opening';
import { corridor, GOOD, KIT_USE, REGION, SEAT, SERVICE, SITE } from './fixture';
import type { ViewState } from '../../src/shared/view';

const view = (more: Partial<ViewState> = {}): ViewState => ({
  scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 }, ...more,
});
const frame = (...events: SimEvent[]): Frame => ({
  scenario: corridor, state: openingState(corridor, 1, [SEAT.harbour]), events, sessionEvents: [], localSeat: SEAT.harbour, alpha: 0,
});
const sounds = (...events: SimEvent[]): string[] => cuesOf(frame(...events), view()).cues.map((c) => c.sound);
const order: OrderId = id(0);

const train: SimEvent = { type: 'dispatched', receipt: id(0), good: GOOD.grain, amount: fx(3), service: SERVICE.grainTrain };

test('events are heard as the things they are', () => {
  expect(sounds(train)).toEqual(['train']);
  expect(sounds({ type: 'deliveryMade', receipt: id(0), order, good: GOOD.grain, amount: fx(3), to: REGION.harbour })).toEqual(['unload']);
  expect(sounds({ type: 'deliveryMade', receipt: id(0), order, good: GOOD.kits, amount: fx(1), to: REGION.harbour })).toEqual(['crate']);
  expect(sounds({ type: 'deliveryMissed', receipt: id(0), order, good: GOOD.grain, short: fx(1), to: REGION.harbour })).toEqual(['missed']);
  expect(sounds({ type: 'pledgeSettled', pledge: id(0), as: 'kept' })).toEqual(['kept']);
  expect(sounds({ type: 'pledgeSettled', pledge: id(0), as: 'released' })).toEqual([]);
  expect(sounds({ type: 'worked', site: SITE.kitchen, process: id(7), runs: fx(8) })).toEqual(['kitchen']);
  expect(sounds({ type: 'worked', site: SITE.fields, process: id(0), runs: fx(8) })).toEqual([]);
  expect(sounds(KIT_USE)).toEqual(['kit']);
  expect(sounds({ type: 'orderAdopted', order })).toEqual(['stamp']);
  expect(sounds({ type: 'voteResult', ballot: 'finalVote', votes: [], winner: id(0), majority: 3 })).toEqual(['ballot', 'stamp']);
  expect(sounds({ type: 'voteResult', ballot: 'finalVote', votes: [], winner: null, majority: 3 })).toEqual(['ballot']);
});

test('the dead get no sound: the score goes quiet', () => {
  expect(cuesOf(frame({ type: 'deaths', region: REGION.harbour, people: 4, cause: 'hunger' }), view())).toEqual({ cues: [], hush: true });
});

test('only a refusal of one\'s own is heard', () => {
  const refused = (seat: typeof SEAT.plain | typeof SEAT.harbour): SimEvent => ({ type: 'commandRefused', seat, command: 'ready', reason: 'wrongPhase' } as unknown as SimEvent);
  expect(sounds(refused(SEAT.harbour))).toEqual(['refuse']);
  expect(sounds(refused(SEAT.plain))).toEqual([]);
});

test('a crowd of trains is two trains, one after the other', () => {
  const { cues } = cuesOf(frame(...Array.from({ length: 12 }, () => train)), view());
  expect(cues).toHaveLength(2);
  expect(cues[1]!.after).toBeGreaterThan(cues[0]!.after);
});

test('place on the map is place between the ears, and height is distance', () => {
  const [plain] = cuesOf(frame(train), view()).cues;
  expect(plain!.pan).toBeLessThan(0);
  const [high] = cuesOf(frame(train), view({ scale: 'globe' })).cues;
  expect(high!.gain).toBeLessThan(plain!.gain);
  const [away] = cuesOf(frame(train), view({ focus: { kind: 'region', region: REGION.harbour } })).cues;
  expect(away!.gain).toBeLessThan(plain!.gain);
});
