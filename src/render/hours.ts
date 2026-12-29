// Three hours of the day for the benches: where the sun or the moon stands, and
// the colours of the light and the air. The game itself has one hour so far.
import type { Color, Vector3 } from 'three';
import { sunDirection } from './light';
import type { Stage } from './stage';

type Rgb = readonly [number, number, number];
export interface Hour { sun: readonly [heading: number, height: number]; light: Rgb; top: Rgb; edge: Rgb; off: Rgb; glow: Rgb; bounce: Rgb; haze: number; /** Whether lamps burn. */ lamps: boolean }
export type HourName = 'day' | 'dusk' | 'night';
export const HOURS: Readonly<Record<HourName, Hour>> = {
  day: { sun: [122, 25], light: [4.3, 3.25, 2.2], top: [0.27, 0.4, 0.56], edge: [0.86, 0.8, 0.68], off: [0.5, 0.63, 0.77], glow: [1.3, 0.95, 0.6], bounce: [0.4, 0.31, 0.2], haze: 0.00012, lamps: false },
  dusk: { sun: [268, 7], light: [3.1, 1.25, 0.5], top: [0.12, 0.17, 0.3], edge: [0.62, 0.4, 0.29], off: [0.22, 0.27, 0.4], glow: [2.2, 0.85, 0.3], bounce: [0.17, 0.13, 0.12], haze: 0.00022, lamps: true },
  night: { sun: [152, 36], light: [0.42, 0.55, 0.78], top: [0.055, 0.085, 0.15], edge: [0.1, 0.125, 0.17], off: [0.075, 0.1, 0.15], glow: [0.08, 0.1, 0.13], bounce: [0.06, 0.065, 0.08], haze: 0.00012, lamps: true },
};
export const isHour = (name: string | null): name is HourName => name !== null && name in HOURS;

/** Sets the light of an hour on a stage; its shadows are thrown anew. */
export function setHour(stage: Stage, name: HourName): void {
  const h = HOURS[name];
  const u = stage.light.uniforms;
  (u.uSun?.value as Vector3).copy(sunDirection(...h.sun));
  for (const [key, c] of [['uSunColour', h.light], ['uSkyTop', h.top], ['uSkyEdge', h.edge], ['uFarOff', h.off], ['uGlow', h.glow], ['uBounce', h.bounce]] as const) (u[key]?.value as Color).setRGB(...c);
  (u.uHaze as { value: number }).value = h.haze;
  (u.uLamps as { value: number }).value = h.lamps ? (name === 'dusk' ? 1.5 : 2.6) : 0;
  for (const s of stage.shadows) { s.radius = 0; s.stale = true; }
}
