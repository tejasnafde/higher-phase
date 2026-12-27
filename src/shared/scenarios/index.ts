import type { FindScenario } from '../net';
import type { Scenario } from '../scenario';
import { corridor } from './corridor';

/** Every scenario that can be played, in the order of the menu. */
export const SCENARIOS: readonly Scenario[] = [corridor];

/** Finds a scenario by key. */
export const findScenario: FindScenario = (key) => SCENARIOS.find((s) => s.key === key) ?? null;
