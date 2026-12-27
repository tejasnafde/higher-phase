// Controllers: which family one belongs to, and how its raw axes and buttons
// become one PadState. Pure: works on plain objects.
import type { PadFamily } from '../shared/input';

/** The part of the DOM Gamepad that is read here. */
export interface PadLike {
  readonly id: string;
  readonly index: number;
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}

/** Buttons by place, not by letter: south is A on Xbox, Cross on PlayStation and B on Switch. */
export const PAD_BUTTONS = [
  'south', 'east', 'west', 'north', 'leftShoulder', 'rightShoulder', 'leftTrigger', 'rightTrigger',
  'select', 'start', 'leftStick', 'rightStick', 'up', 'down', 'left', 'right',
] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];

export interface Stick {
  readonly x: number;
  /** Down is positive, as the browser reports it. */
  readonly y: number;
}

export interface PadState {
  readonly left: Stick;
  readonly right: Stick;
  readonly down: ReadonlySet<PadButton>;
}

export const IDLE_PAD: PadState = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, down: new Set() };

/** A trigger counts as pressed above the first value and lets go below the second, so it cannot chatter. */
const TRIGGER_ON = 0.5;
const TRIGGER_OFF = 0.3;

export function padFamily(id: string): PadFamily {
  const name = id.toLowerCase();
  // Chrome writes "Vendor: 054c", Firefox starts with "054c-0ce6-". Names change with the system, vendors do not.
  const vendor = /vendor:\s*([0-9a-f]{4})/.exec(name)?.[1] ?? /^([0-9a-f]{4})-[0-9a-f]{4}-/.exec(name)?.[1];
  if (vendor === '045e') return 'xbox';
  if (vendor === '054c') return 'playstation';
  if (vendor === '057e') return 'switch';
  if (/xbox|xinput|x-box/.test(name)) return 'xbox';
  if (/dualsense|dualshock|playstation/.test(name)) return 'playstation';
  if (/pro controller|joy-?con|nintendo/.test(name)) return 'switch';
  // What a DualShock 4 calls itself over Bluetooth.
  if (/^wireless controller/.test(name)) return 'playstation';
  return 'generic';
}

interface Layout {
  /** Axes of the left stick, then of the right one. */
  sticks: readonly [number, number, number, number];
  /** Button index for each of the first twelve names in PAD_BUTTONS; -1 where there is none. */
  buttons: readonly number[];
  /** Triggers that are axes resting at -1. */
  triggers?: readonly [number, number];
  /** Two axes that hold the d-pad. Without them it is read from the hat on axis 9. */
  cross?: readonly [number, number];
}

const IN_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const STANDARD: Layout = { sticks: [0, 1, 2, 3], buttons: IN_ORDER };

/** The order a pad reports in when the browser does not know it. */
const UNMAPPED: Record<PadFamily, Layout> = {
  xbox: { sticks: [0, 1, 3, 4], buttons: [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10], triggers: [2, 5], cross: [6, 7] },
  playstation: { sticks: [0, 1, 2, 5], buttons: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  switch: { sticks: [0, 1, 2, 3], buttons: IN_ORDER },
  // Most unbranded pads copy PlayStation's button order and put the sticks on four plain axes.
  generic: { sticks: [0, 1, 2, 3], buttons: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};

/** A hat goes from -1 (up) clockwise to 1 (up and left) in eight places. Anything else is centred. */
export function readHat(value: number | undefined): PadButton[] {
  // Exactly 0 lies between two places: it is an axis that has not reported yet.
  if (value === undefined || value === 0 || !(Math.abs(value) <= 1.05)) return [];
  const places: PadButton[][] = [
    ['up'], ['up', 'right'], ['right'], ['right', 'down'], ['down'], ['down', 'left'], ['left'], ['left', 'up'],
  ];
  return places[Math.round((value + 1) * 3.5)] ?? [];
}

export function readPad(pad: PadLike, before: PadState = IDLE_PAD): PadState {
  const standard = pad.mapping === 'standard';
  const layout = standard ? STANDARD : UNMAPPED[padFamily(pad.id)];
  const axis = (i: number): number => {
    const v = pad.axes[i];
    return v !== undefined && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
  };
  const pull = (i: number): number => {
    const b = pad.buttons[i];
    return b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : 0;
  };
  const down = new Set<PadButton>();
  layout.buttons.forEach((from, i) => {
    const name = PAD_BUTTONS[i]!;
    if (name === 'leftTrigger' || name === 'rightTrigger') {
      const raw = layout.triggers && axis(layout.triggers[name === 'leftTrigger' ? 0 : 1]);
      // As with the hat, exactly 0 is an axis that has not reported, not a trigger pulled half way.
      const value = raw === undefined ? pull(from) : raw === 0 ? 0 : (raw + 1) / 2;
      if (before.down.has(name) ? value > TRIGGER_OFF : value >= TRIGGER_ON) down.add(name);
    } else if (pull(from) > 0.5) down.add(name);
  });
  if (standard) {
    for (let i = 12; i < 16; i++) if (pull(i) > 0.5) down.add(PAD_BUTTONS[i]!);
  } else if (layout.cross) {
    const [x, y] = [axis(layout.cross[0]), axis(layout.cross[1])];
    if (y < -0.5) down.add('up');
    if (y > 0.5) down.add('down');
    if (x < -0.5) down.add('left');
    if (x > 0.5) down.add('right');
  } else for (const name of readHat(pad.axes[9])) down.add(name);
  const [lx, ly, rx, ry] = layout.sticks;
  return { left: { x: axis(lx), y: axis(ly) }, right: { x: axis(rx), y: axis(ry) }, down };
}
