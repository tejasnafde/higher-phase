// How sticks and held keys feel: dead zone, curve, direction and repeat. Pure.
import type { Stick } from './pads';

/** Every number of the feel in one place. All of them are tuning. */
export const FEEL = {
  /** Travel that reads as nothing. Worn sticks rest as far out as 0.08. */
  deadZone: 0.14,
  /** Travel that already counts as full: many sticks never reach 1 on the diagonals. */
  fullAt: 0.94,
  /** Slope of the camera curve at the centre. 1 is a straight line; lower is finer. */
  centreSlope: 0.45,
  /** A stick becomes a direction above the first value and stops below the second. */
  directionOn: 0.55,
  directionOff: 0.38,
  /** Seconds before a held direction repeats, and between repeats. */
  navigate: { delay: 0.38, every: 0.11 },
  snap: { delay: 0.42, every: 0.2 },
  /** Numbers repeat faster the longer they are held. */
  adjust: { delay: 0.36, every: 0.09, fastAfter: 1, fastEvery: 0.045, fastestAfter: 2.2, fastestEvery: 0.025 },
  /** A radial button let go sooner than this, with nothing aimed at, leaves the menu open. */
  radialTap: 0.25,
  /** A stick springs back before the thumb lifts from the button. The aim outlives it by this long. */
  radialGrace: 0.12,
  /** Mouse travel in CSS pixels that is a full reach into the radial menu. */
  radialPixels: 90,
  /** Mouse travel in CSS pixels before the mouse takes over from another device, and how fast it is forgotten. */
  knockPixels: 24,
  knockForget: 60,
  /** Free pointer at full stick, in CSS pixels a second. */
  pointerSpeed: 900,
  /** Seconds of full zoom for one CSS pixel of wheel travel, and the most that is saved up. */
  wheelSeconds: 0.0015,
  wheelMost: 0.6,
};

export const length = (s: Stick): number => Math.hypot(s.x, s.y);

/** Travel past the dead zone, 0 to 1. */
export function reachOf(s: Stick): number {
  const travel = (length(s) - FEEL.deadZone) / (FEEL.fullAt - FEEL.deadZone);
  return Math.max(0, Math.min(1, travel));
}

/**
 * Dead zone and curve together. They work on the length and keep the direction,
 * so a slow diagonal does not stick to an axis.
 */
export function shapeStick(s: Stick): Stick {
  const reach = reachOf(s);
  if (reach === 0) return { x: 0, y: 0 };
  const k = (FEEL.centreSlope * reach + (1 - FEEL.centreSlope) * reach ** 3) / length(s);
  return { x: s.x * k, y: s.y * k };
}

/** Whole degrees clockwise from the top, 0 to 359, of a vector with y down. */
export const degreesOf = (x: number, y: number): number => (Math.round((Math.atan2(x, -y) * 180) / Math.PI) + 360) % 360;

/** The angle between two directions, 0 to 180. */
export function between(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** The nearest of up, right, down and left, as degrees. It leans towards the current one, so a thumb on the diagonal does not flicker. */
export function quarterOf(s: Stick, current: number | null): number {
  const lean = current === null ? 1 : current % 180 === 90 ? 0.75 : 1 / 0.75;
  if (Math.abs(s.x) > Math.abs(s.y) * lean) return s.x > 0 ? 90 : 270;
  return s.y > 0 ? 180 : 0;
}

/** One held direction, counting down to its next repeat. */
export interface Repeat {
  readonly degrees: number | null;
  readonly heldFor: number;
  readonly next: number;
  /** Held since before the screen changed. It must be let go first. */
  readonly blocked: boolean;
}
export const IDLE_REPEAT: Repeat = { degrees: null, heldFor: 0, next: 0, blocked: false };

interface Timing {
  delay: number;
  every: number;
  fastAfter?: number;
  fastEvery?: number;
  fastestAfter?: number;
  fastestEvery?: number;
}

function gap(t: Timing, heldFor: number): number {
  if (t.fastestAfter !== undefined && heldFor >= t.fastestAfter) return t.fastestEvery ?? t.every;
  if (t.fastAfter !== undefined && heldFor >= t.fastAfter) return t.fastEvery ?? t.every;
  return t.every;
}

/** One step at once, then repeats after a delay. A turn of more than 45 degrees, or a fresh press, starts again. */
export function stepRepeat(
  before: Repeat, degrees: number | null, fresh: boolean, dt: number, timing: Timing,
): { repeat: Repeat; fires: number } {
  if (degrees === null) return { repeat: IDLE_REPEAT, fires: 0 };
  if (before.blocked && !fresh) return { repeat: before, fires: 0 };
  if (fresh || before.degrees === null || between(before.degrees, degrees) > 45) {
    return { repeat: { degrees, heldFor: 0, next: timing.delay, blocked: false }, fires: 1 };
  }
  const heldFor = before.heldFor + dt;
  let next = before.next - dt;
  let fires = 0;
  while (next <= 1e-9) {
    fires++;
    next += gap(timing, heldFor);
  }
  return { repeat: { degrees: fires ? degrees : before.degrees, heldFor, next, blocked: false }, fires };
}
