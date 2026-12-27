import type { FindScenario } from '../net';
import type { Scenario } from '../scenario';
import { corridor } from './corridor';
import { grainLine } from './grain-line';

/** Every scenario that can be played, in the order of the menu. */
export const SCENARIOS: readonly Scenario[] = [corridor, grainLine];

/** Finds a scenario by key. */
export const findScenario: FindScenario = (key) => SCENARIOS.find((s) => s.key === key) ?? null;
