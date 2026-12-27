import type { InputContext, Intent } from '../../src/shared/input';
import { mapInput, START, type MapState, type RawEvent, type RawInput } from '../../src/input/mapping';
import { PAD_BUTTONS, type PadButton, type PadLike } from '../../src/input/pads';

export const FRAME = 1 / 60;
export const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)';

export interface PadPose {
  id?: string;
  index?: number;
  down?: PadButton[];
  left?: [number, number];
  right?: [number, number];
}

export function pad({ id = XBOX, index = 0, down = [], left = [0, 0], right = [0, 0] }: PadPose = {}): PadLike {
  return {
    id, index, connected: true, mapping: 'standard', axes: [...left, ...right],
    buttons: PAD_BUTTONS.map((b) => ({ pressed: down.includes(b), value: down.includes(b) ? 1 : 0 })),
  };
}

export const key = (code: string, field = false): RawEvent => ({ type: 'keyDown', code, field });
export const keyUp = (code: string): RawEvent => ({ type: 'keyUp', code });
export const move = (x: number, y: number): RawEvent => ({ type: 'move', at: { x, y } });

/** Runs frames through mapInput and keeps the state between them. */
export class Table {
  state: MapState = START;
  context: InputContext = 'map';
  pads: PadLike[] = [];
  focused = true;
  radialItems = 8;
  /** Does what the ui promises: the context follows the radial menu. */
  follow = true;
  private under: InputContext = 'map';

  frame(events: RawEvent[] = [], dt = FRAME): Intent[] {
    const raw: RawInput = {
      events, pads: this.pads, focused: this.focused, context: this.context, radialItems: this.radialItems,
      viewport: { width: 1280, height: 800 },
    };
    const { state, intents } = mapInput(this.state, raw, dt);
    this.state = state;
    for (const i of this.follow ? intents : []) {
      if (i.type === 'radialOpen') [this.under, this.context] = [this.context, 'radial'];
      if (i.type === 'radialClose') this.context = this.under;
    }
    return intents;
  }

  /** Holds a pad pose for a time. */
  hold(pose: PadPose, seconds = FRAME): Intent[] {
    this.pads = [pad(pose)];
    return this.wait(seconds);
  }

  wait(seconds: number): Intent[] {
    const out: Intent[] = [];
    for (let i = 0; i < Math.max(1, Math.round(seconds / FRAME)); i++) out.push(...this.frame());
    return out;
  }
}

/** A table with a controller already seen and at rest. */
export function withPad(context: InputContext = 'map', id = XBOX): Table {
  const t = new Table();
  t.context = context;
  t.hold({ id });
  return t;
}

export function onSheet(): Table {
  const t = new Table();
  t.context = 'sheet';
  t.frame();
  return t;
}

export const types = (intents: Intent[]): string[] => intents.map((i) => i.type);
