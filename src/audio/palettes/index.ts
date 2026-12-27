import type { Palette } from '../palette';
import { corridorPalette } from './corridor';

/** Palettes by scenario key. A scenario without its own borrows the first. */
const PALETTES: Readonly<Record<string, Palette>> = { corridor: corridorPalette };

export const paletteFor = (scenarioKey: string | null): Palette =>
  (scenarioKey !== null && Object.hasOwn(PALETTES, scenarioKey) ? PALETTES[scenarioKey] : undefined) ?? corridorPalette;
