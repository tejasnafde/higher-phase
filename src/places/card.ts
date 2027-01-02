// What the menus show of the four places. The screens before a game read a scenario of the old rules, whose railway and seats are these four, so the card
// borrows them. Nobody ever plays it with the old rules: `alone` sends it to src/places.
import { ENGINE_VERSION } from '../engine/world';
import type { SeatId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import { grainLine } from '../shared/scenarios/grain-line';
import { CARD } from './lines';

/** In the order of the engine's seats, so that a seat has one number everywhere. */
const ORDER = ['works', 'plain', 'harbour', 'junction'];
export const fourPlaces: Scenario = {
  ...grainLine, key: 'fourPlaces', version: ENGINE_VERSION, title: CARD.title, premise: CARD.premise, alone: true,
  seats: ORDER.map((key, n) => { const { firstYear: _, ...s } = grainLine.seats.find((x) => x.key === key)!; return { ...s, id: n as SeatId, gives: CARD.seats[key]![0], contradiction: CARD.seats[key]![1] }; }),
};
