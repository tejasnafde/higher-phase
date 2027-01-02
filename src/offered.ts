// The scenarios a player can choose, in the order of the menu. The corridor is
// left out (owner's ruling, 2027-01-02): it stays in src/shared as the small
// world of the tests, and nothing outside them may find it.
import type { FindScenario } from './shared/net';
import type { Scenario } from './shared/scenario';
import { fourPlaces } from './places/card';
import { grainLine } from './shared/scenarios/grain-line';

export const OFFERED: readonly Scenario[] = [fourPlaces, grainLine];
/** What the menus, the rooms and the saves of a player look scenarios up with. */
export const findOffered: FindScenario = (key) => OFFERED.find((s) => s.key === key) ?? null;
