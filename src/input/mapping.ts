// From raw device state to intents, as one pure function: the same state, input
// and time always give the same intents. No DOM here.
//
// Controller, by place:
//   everywhere  south confirm (east on Switch), east back, west inspect, start menu,
//               select ready, right trigger pin, north held or tapped: radial menu,
//               left stick click: free pointer on or off, right stick click: explain
//   map         left stick snaps the cursor, right stick moves the camera, shoulders
//               change scale, d-pad is the clock: left slower, right faster, down pause; up: the adviser
//   sheet       left stick and d-pad navigate, right stick adjusts, shoulders turn the page
//   left trigger held is the second layer: the shoulders swap the two jobs above, the
//               right stick turns and zooms the camera or adjusts coarsely, and the
//               d-pad is the clock and the adviser on a sheet too
// Keyboard: see KEYS below and labels.ts.
import { RADIAL_REACH } from '../shared/input';
import type { Direction4, InputContext, InputDevice, Intent } from '../shared/input';
import type { ScreenPoint } from '../shared/view';
import { degreesOf, FEEL, IDLE_REPEAT, length, quarterOf, reachOf, shapeStick, stepRepeat, type Repeat } from './feel';
import { IDLE_PAD, padFamily, readPad, type PadButton, type PadLike, type PadState, type Stick } from './pads';

export type PointerButton = 'primary' | 'secondary';

/** One thing the keyboard or the mouse reported, in the order it happened. */
export type RawEvent =
  /** field: the key went to a text field or another control that uses keys itself. */
  | { type: 'keyDown'; code: string; field: boolean }
  | { type: 'keyUp'; code: string }
  | { type: 'move'; at: ScreenPoint }
  | { type: 'down'; at: ScreenPoint; button: PointerButton }
  | { type: 'up'; at: ScreenPoint; button: PointerButton }
  /** CSS pixels, down positive. */
  | { type: 'wheel'; pixels: number }
  /** The window lost the focus, so no key or button will be seen coming up. */
  | { type: 'blur' };

export interface RawInput {
  readonly events: readonly RawEvent[];
  readonly pads: readonly PadLike[];
  /** False while another window has the focus. The controller is then somebody else's. */
  readonly focused: boolean;
  readonly context: InputContext;
  readonly radialItems: number;
  /** Where the ui's cursor stands, if it said so. */
  readonly cursor?: ScreenPoint | null;
  readonly viewport: { readonly width: number; readonly height: number };
}

interface SeenPad {
  readonly index: number;
  readonly id: string;
  readonly state: PadState;
}

interface Radial {
  /** The device whose button holds it open, or null when it stays open by itself. */
  readonly heldBy: InputDevice | null;
  readonly age: number;
  /** False until sticks and keys held from before have been let go. */
  readonly armed: boolean;
  /** Where the mouse was when it opened: its aim is measured from here. */
  readonly origin: ScreenPoint | null;
  readonly aim: { readonly degrees: number; readonly reach: number } | null;
  readonly centredFor: number;
}

export interface MapState {
  readonly device: InputDevice;
  /** What to fall back to when the controller goes away. */
  readonly deskDevice: 'mouse' | 'keyboard';
  readonly pads: readonly SeenPad[];
  /** Index of the controller in use. */
  readonly padIndex: number | null;
  readonly context: InputContext;
  /** The context under the radial menu. */
  readonly base: Exclude<InputContext, 'radial'>;
  /** Codes of the keys that are down, oldest first. */
  readonly keys: readonly string[];
  readonly mouse: ScreenPoint | null;
  readonly mouseDown: readonly PointerButton[];
  /** Buttons whose press closed the radial menu, so that their release means nothing. */
  readonly swallowed: readonly PointerButton[];
  readonly knock: number;
  readonly wheel: number;
  readonly radial: Radial | null;
  /** The pointer driven by stick or arrow keys, or null when it is off. */
  readonly pointer: { readonly at: ScreenPoint; readonly down: readonly PointerButton[] } | null;
  readonly step: Repeat;
  readonly adjust: Repeat;
  /** Whether each stick is far enough out to be a direction. */
  readonly leftOut: boolean;
  readonly rightOut: boolean;
  /** The screen the held directions belong to. */
  readonly heldOn: string;
}

export const START: MapState = {
  device: 'mouse', deskDevice: 'mouse', pads: [], padIndex: null, context: 'map', base: 'map', keys: [], mouse: null,
  mouseDown: [], swallowed: [], knock: 0, wheel: 0, radial: null, pointer: null, step: IDLE_REPEAT, adjust: IDLE_REPEAT,
  leftOut: false, rightOut: false, heldOn: '',
};

const ARROWS: Record<string, Direction4> = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
const LETTERS: Record<string, Direction4> = { KeyW: 'up', KeyD: 'right', KeyS: 'down', KeyA: 'left' };
const BOTH = { ...ARROWS, ...LETTERS };
const TEXT_ARROWS: Record<string, Direction4> = { ArrowUp: 'up', ArrowDown: 'down' };
const DIRECTIONS: readonly Direction4[] = ['up', 'right', 'down', 'left'];
const CROSS: Partial<Record<PadButton, Direction4>> = { up: 'up', right: 'right', down: 'down', left: 'left' };

/** Keys that mean the same on the map and on a sheet. Held keys are read further down. */
const KEYS: Record<string, Intent> = {
  Space: { type: 'pause' },
  Comma: { type: 'speed', by: -1 },
  Period: { type: 'speed', by: 1 },
  BracketLeft: { type: 'changeScale', by: -1 },
  BracketRight: { type: 'changeScale', by: 1 },
  PageUp: { type: 'changeScale', by: -1 },
  PageDown: { type: 'changeScale', by: 1 },
  KeyT: { type: 'ready' },
  KeyP: { type: 'pin' },
  KeyM: { type: 'menu' },
  KeyH: { type: 'explain' },
  KeyN: { type: 'advise' },
};
const CONFIRM_KEYS = ['Enter', 'NumpadEnter'];
const BACK_KEYS = ['Escape', 'Backspace'];
const LESS_KEYS = ['Minus', 'NumpadSubtract'];
const MORE_KEYS = ['Equal', 'NumpadAdd'];
/** The full tables, in the order of their tabs. In the radial menu the same keys choose an entry. */
const SHEET_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
const SHIFT_KEYS = ['ShiftLeft', 'ShiftRight'];

/** Keys the game takes, so the browser must not scroll, move the focus or press a button with them. */
export const TAKEN_KEYS: ReadonlySet<string> = new Set([
  ...Object.keys(KEYS), ...Object.keys(BOTH), ...CONFIRM_KEYS, ...BACK_KEYS, ...LESS_KEYS, ...MORE_KEYS, ...SHEET_KEYS,
  'KeyQ', 'KeyE', 'KeyI', 'KeyR', 'KeyF', 'Tab',
]);

/** Adds up directions into a vector with y down. */
function sumOf(directions: readonly Direction4[]): Stick {
  const has = (d: Direction4): number => (directions.includes(d) ? 1 : 0);
  return { x: has('right') - has('left'), y: has('down') - has('up') };
}
const eighthOf = (v: Stick): number | null => (v.x === 0 && v.y === 0 ? null : degreesOf(v.x, v.y));
const without = <T>(list: readonly T[], item: T): T[] => list.filter((x) => x !== item);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Maps what the devices reported since the last call. */
export function mapInput(before: MapState, raw: RawInput, dtSec: number): { state: MapState; intents: Intent[] } {
  const pass = new Pass(before, raw, Number.isFinite(dtSec) ? Math.max(0, dtSec) : 0);
  pass.run();
  return { state: pass.s, intents: pass.out };
}

/** One call of mapInput. It replaces fields of its own copy of the state and never changes a value inside. */
class Pass {
  readonly s: { -readonly [K in keyof MapState]: MapState[K] };
  readonly out: Intent[] = [];
  /** Keys that went down since the last call, even if they are up again. */
  private readonly tapped: string[] = [];
  private pendingMove: ScreenPoint | null = null;
  /** The controller in use as it is now and as it was, or idle. */
  private pad = IDLE_PAD;
  private padBefore = IDLE_PAD;

  constructor(before: MapState, private readonly raw: RawInput, private readonly dt: number) {
    this.s = { ...before };
  }

  run(): void {
    this.takeContext();
    this.s.knock = Math.max(0, this.s.knock - FEEL.knockForget * this.dt);
    for (const event of this.raw.events) {
      if (event.type !== 'move') this.flushMove();
      this.takeEvent(event);
    }
    this.flushMove();
    this.takePads();
    this.padButtons();
    this.heldControls();
  }

  /** What a control means now. A radial menu lies over the screen it was opened on. */
  private get mode(): InputContext {
    return this.s.context === 'text' ? 'text' : this.s.radial ? 'radial' : this.s.base;
  }

  private takeContext(): void {
    const { s, raw } = this;
    const was = s.context;
    s.context = raw.context;
    if (raw.context === 'radial') {
      // The ui may open one by itself.
      s.radial = s.radial ? { ...s.radial, age: s.radial.age + this.dt } : this.newRadial(null);
      return;
    }
    s.base = raw.context;
    if (was === 'radial') s.radial = null;
    else if (s.radial && (s.radial.heldBy === null || raw.context === 'text')) this.closeRadial(false); // The ui never took it up.
    else if (s.radial) s.radial = { ...s.radial, age: s.radial.age + this.dt };
    if (raw.context === 'text') this.endPointer();
  }

  // The radial menu

  private newRadial(heldBy: InputDevice | null): Radial {
    return { heldBy, age: 0, armed: false, origin: this.s.mouse, aim: null, centredFor: 0 };
  }

  private openRadial(heldBy: InputDevice): void {
    this.s.radial = this.newRadial(heldBy);
    this.out.push({ type: 'radialOpen' });
  }

  private get aimed(): boolean {
    return (this.s.radial?.aim?.reach ?? 0) >= RADIAL_REACH;
  }

  private closeRadial(choose: boolean): void {
    this.out.push({ type: 'radialClose', choose: choose && this.aimed });
    this.s.radial = null;
  }

  private releaseRadial(by: InputDevice): void {
    const r = this.s.radial;
    if (r?.heldBy !== by) return;
    if (r.age < FEEL.radialTap && !this.aimed) this.s.radial = { ...r, heldBy: null };
    else this.closeRadial(true);
  }

  private aim(degrees: number, exactReach: number): void {
    const r = this.s.radial;
    if (!r) return;
    const reach = Math.round(exactReach * 100) / 100;
    const same = r.aim ? r.aim.degrees === degrees && r.aim.reach === reach : reach === 0;
    this.s.radial = { ...r, centredFor: 0, ...(same ? {} : { aim: { degrees, reach } }) };
    if (!same) this.out.push({ type: 'radialAim', degrees, reach });
  }

  // The free pointer

  private togglePointer(): void {
    if (this.s.pointer) return this.endPointer();
    const { width, height } = this.raw.viewport;
    const at = this.raw.cursor ?? this.s.mouse ?? { x: Math.round(width / 2), y: Math.round(height / 2) };
    this.s.pointer = { at, down: [] };
    this.out.push({ type: 'pointerMove', at });
  }

  private endPointer(): void {
    for (const button of this.s.pointer?.down ?? []) this.pointerUp(button);
    this.s.pointer = null;
  }

  private pointerDown(button: PointerButton): void {
    const p = this.s.pointer;
    if (!p || p.down.includes(button)) return;
    this.s.pointer = { ...p, down: [...p.down, button] };
    this.out.push({ type: 'pointerDown', at: p.at, button });
  }

  private pointerUp(button: PointerButton): void {
    const p = this.s.pointer;
    if (!p?.down.includes(button)) return;
    this.s.pointer = { ...p, down: without(p.down, button) };
    this.out.push({ type: 'pointerUp', at: p.at, button });
  }

  private confirm(): void {
    if (this.mode === 'radial') this.closeRadial(true);
    else if (this.s.pointer) this.pointerDown('primary');
    else this.out.push({ type: 'confirm' });
  }

  private back(): void {
    if (this.mode === 'radial') this.closeRadial(false);
    else if (this.s.pointer) this.endPointer();
    else this.out.push({ type: 'back' });
  }

  private inspect(): void {
    if (this.s.pointer) this.pointerDown('secondary');
    else this.out.push({ type: 'inspect' });
  }

  // Keyboard and mouse events

  private takeEvent(e: RawEvent): void {
    switch (e.type) {
      case 'keyDown': return this.keyDown(e.code, e.field);
      case 'keyUp': return this.keyUp(e.code);
      case 'move': return this.mouseMove(e.at);
      case 'down': return this.mouseDown(e.at, e.button);
      case 'up': return this.mouseUp(e.at, e.button);
      case 'wheel':
        if (this.mode !== 'map') return;
        this.useMouse();
        this.s.wheel = clamp(this.s.wheel - e.pixels * FEEL.wheelSeconds, -FEEL.wheelMost, FEEL.wheelMost);
        return;
      case 'blur': return this.letGo();
    }
  }

  private letGo(): void {
    this.s.keys = [];
    this.tapped.length = 0;
    this.s.wheel = 0;
    this.s.swallowed = [];
    if (this.s.radial?.heldBy) this.closeRadial(false);
    for (const button of this.s.mouseDown) this.out.push({ type: 'pointerUp', at: this.s.mouse ?? { x: 0, y: 0 }, button });
    this.s.mouseDown = [];
    for (const button of this.s.pointer?.down ?? []) this.pointerUp(button);
  }

  private keyDown(code: string, field: boolean): void {
    const typing = field || this.mode === 'text';
    const known = typing ? [...CONFIRM_KEYS, 'Escape', ...Object.keys(TEXT_ARROWS)].includes(code) : true;
    this.s.device = this.s.deskDevice = 'keyboard';
    if (!known) return;
    if (!this.s.keys.includes(code)) this.s.keys = [...this.s.keys, code];
    this.tapped.push(code);
    if (typing) {
      if (CONFIRM_KEYS.includes(code)) this.out.push({ type: 'confirm' });
      if (code === 'Escape') this.out.push({ type: 'back' });
      return;
    }
    if (CONFIRM_KEYS.includes(code)) return this.confirm();
    if (BACK_KEYS.includes(code)) return this.back();
    if (this.mode === 'radial') {
      if (code === 'KeyR') return this.closeRadial(true);
      const entry = Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1] ?? 0);
      if (entry === 0 || entry > this.raw.radialItems) return;
      this.aim(Math.round(((entry - 1) * 360) / this.raw.radialItems) % 360, 1);
      return this.closeRadial(true);
    }
    const intent = KEYS[code];
    if (intent) this.out.push(intent);
    else if (SHEET_KEYS.includes(code)) this.out.push({ type: 'sheet', number: SHEET_KEYS.indexOf(code) + 1 });
    else if (code === 'KeyI') this.inspect();
    else if (code === 'KeyR') this.openRadial('keyboard');
    else if (code === 'KeyF') this.togglePointer();
    else if (code === 'Tab') this.out.push({ type: 'page', by: this.held(SHIFT_KEYS) ? -1 : 1 });
  }

  private keyUp(code: string): void {
    // macOS never reports the release of a key that was down together with Command.
    if (code === 'MetaLeft' || code === 'MetaRight') {
      for (const key of this.s.keys) this.keyUp(key);
      return;
    }
    this.s.keys = without(this.s.keys, code);
    if (code === 'KeyR') this.releaseRadial('keyboard');
    if (CONFIRM_KEYS.includes(code)) this.pointerUp('primary');
    if (code === 'KeyI') this.pointerUp('secondary');
  }

  private held(codes: readonly string[]): boolean {
    return codes.some((c) => this.s.keys.includes(c) || this.tapped.includes(c));
  }

  private useMouse(): void {
    this.s.device = this.s.deskDevice = 'mouse';
    this.s.knock = 0;
    this.endPointer();
  }

  private mouseMove(at: ScreenPoint): void {
    const { s } = this;
    const from = s.mouse ?? at;
    s.mouse = at;
    if (s.device !== 'mouse') {
      // A knocked desk must not take the cursor and the button names from someone holding a controller.
      s.knock += Math.hypot(at.x - from.x, at.y - from.y);
      if (s.knock < FEEL.knockPixels) return;
      this.useMouse();
      if (s.radial) s.radial = { ...s.radial, origin: at };
    }
    if (!s.radial) {
      this.pendingMove = at;
      return;
    }
    // The cursor stays where the menu is; the mouse only points into it.
    const origin = s.radial.origin ?? at;
    s.radial = { ...s.radial, origin };
    const [x, y] = [at.x - origin.x, at.y - origin.y];
    const reach = Math.min(1, Math.hypot(x, y) / FEEL.radialPixels);
    this.aim(reach === 0 ? (s.radial.aim?.degrees ?? 0) : degreesOf(x, y), reach);
  }

  private flushMove(): void {
    if (this.pendingMove) this.out.push({ type: 'pointerMove', at: this.pendingMove });
    this.pendingMove = null;
  }

  private mouseDown(at: ScreenPoint, button: PointerButton): void {
    this.useMouse();
    this.s.mouse = at;
    if (this.mode === 'radial') {
      this.closeRadial(button === 'primary');
      this.s.swallowed = [...without(this.s.swallowed, button), button];
      this.out.push({ type: 'pointerMove', at });
      return;
    }
    this.s.mouseDown = [...without(this.s.mouseDown, button), button];
    this.out.push({ type: 'pointerDown', at, button });
    if (button === 'secondary' && this.mode !== 'text') this.openRadial('mouse');
  }

  private mouseUp(at: ScreenPoint, button: PointerButton): void {
    this.s.mouse = at;
    if (this.s.swallowed.includes(button)) {
      this.s.swallowed = without(this.s.swallowed, button);
      return;
    }
    if (!this.s.mouseDown.includes(button)) return;
    this.s.mouseDown = without(this.s.mouseDown, button);
    if (button === 'secondary') this.releaseRadial('mouse');
    this.out.push({ type: 'pointerUp', at, button });
  }

  // Controllers

  /** Reads every pad, picks the one in somebody's hands and notes whether it was used just now. */
  private takePads(): void {
    const { s, raw } = this;
    const now = raw.pads.filter((p) => p.connected).map((p) => {
      const seen = s.pads.find((q) => q.index === p.index && q.id === p.id);
      const state = readPad(p, seen?.state);
      const inUse = state.down.size > 0 || length(state.left) > FEEL.directionOff || length(state.right) > FEEL.directionOff;
      // Only a change counts as use, so a worn stick or a book lying on a button cannot hold the seat.
      // Browsers show a pad at its first press. That press wakes it and does nothing else.
      const used = seen
        ? [...state.down].some((b) => !seen.state.down.has(b)) ||
          (['left', 'right'] as const).some((k) => length(state[k]) >= FEEL.directionOn && length(seen.state[k]) < FEEL.directionOn)
        : state.down.size > 0;
      return { index: p.index, id: p.id, state, was: seen?.state ?? state, inUse, used };
    });
    const mine = now.find((p) => p.index === s.padIndex);
    // Some drivers show one pad twice, and both copies move together: stay with the first while it is in use.
    const chosen = (raw.focused && !mine?.inUse && now.find((p) => p.used)) || mine || now[0];
    const known = s.pads.find((p) => p.index === s.padIndex);
    if (known && (chosen?.index !== known.index || chosen.id !== known.id)) this.loseHold();
    s.pads = now.map(({ index, id, state }) => ({ index, id, state }));
    s.padIndex = chosen?.index ?? null;
    if (!chosen && s.device === 'gamepad') s.device = s.deskDevice;
    if (!chosen || !raw.focused) return;
    if (chosen.used) s.device = 'gamepad';
    this.pad = chosen.state;
    this.padBefore = chosen.was;
  }

  /** The pad went away or another took over, so its buttons will not be seen coming up. */
  private loseHold(): void {
    if (this.s.radial?.heldBy === 'gamepad') this.closeRadial(false);
    if (this.s.device === 'gamepad') for (const b of this.s.pointer?.down ?? []) this.pointerUp(b);
  }

  private rose(b: PadButton): boolean {
    return this.pad.down.has(b) && !this.padBefore.down.has(b);
  }

  private get layer(): boolean {
    return this.pad.down.has('leftTrigger');
  }

  private padButtons(): void {
    const id = this.s.pads.find((p) => p.index === this.s.padIndex)?.id ?? '';
    // Nintendo players confirm with A, which lies to the east.
    const [yes, no]: PadButton[] = padFamily(id) === 'switch' ? ['east', 'south'] : ['south', 'east'];
    const fell = (b: PadButton): boolean => !this.pad.down.has(b) && this.padBefore.down.has(b);
    if (fell('north')) this.releaseRadial('gamepad');
    if (fell(yes!)) this.pointerUp('primary');
    if (fell('west')) this.pointerUp('secondary');

    if (this.rose(yes!)) this.confirm();
    if (this.rose(no!)) this.back();
    if (this.mode === 'radial') {
      if (this.rose('north')) this.closeRadial(true);
      return;
    }
    if (this.rose('start')) this.out.push({ type: 'menu' });
    if (this.mode === 'text') return;
    if (this.rose('west')) this.inspect();
    if (this.rose('select')) this.out.push({ type: 'ready' });
    if (this.rose('rightTrigger')) this.out.push({ type: 'pin' });
    if (this.rose('leftStick')) this.togglePointer();
    if (this.rose('rightStick')) this.out.push({ type: 'explain' });
    for (const [button, by] of [['leftShoulder', -1], ['rightShoulder', 1]] as const) {
      if (this.rose(button)) this.out.push({ type: (this.mode === 'map') !== this.layer ? 'changeScale' : 'page', by });
    }
    if (this.crossIsClock) {
      if (this.rose('left')) this.out.push({ type: 'speed', by: -1 });
      if (this.rose('right')) this.out.push({ type: 'speed', by: 1 });
      if (this.rose('down')) this.out.push({ type: 'pause' });
      if (this.rose('up')) this.out.push({ type: 'advise' });
    }
    if (this.rose('north')) this.openRadial('gamepad');
  }

  private get crossIsClock(): boolean {
    return this.mode === 'map' || (this.mode === 'sheet' && this.layer);
  }

  // Everything that goes on while it is held

  private heldControls(): void {
    const { s } = this;
    const mode = this.mode;
    // A direction held while the screen changes belongs to the old screen.
    const on = `${mode} ${s.pointer !== null} ${this.raw.focused}`;
    if (on !== s.heldOn) {
      s.step = { ...s.step, blocked: true };
      s.adjust = { ...s.adjust, blocked: true };
      s.heldOn = on;
    }
    // A stick that is only drifting on the desk belongs to nobody.
    const inHand = s.device === 'gamepad';
    const left = inHand ? this.pad.left : IDLE_PAD.left;
    const right = inHand ? this.pad.right : IDLE_PAD.right;
    s.leftOut = length(left) >= (s.leftOut ? FEEL.directionOff : FEEL.directionOn);
    s.rightOut = length(right) >= (s.rightOut ? FEEL.directionOff : FEEL.directionOn);

    if (mode === 'radial') this.heldRadial(left, right);
    else if (s.pointer) this.movePointer(left);
    this.steps(mode, left);
    if (mode === 'sheet') this.adjust(right);
    if (mode === 'map') this.camera(right);
    else s.wheel = 0;
  }

  private directions(keys: Record<string, Direction4>): Direction4[] {
    // Newest last: with two keys down, the one pressed last leads.
    const codes = [...this.s.keys, ...this.tapped.filter((c) => !this.s.keys.includes(c))];
    return codes.flatMap((c) => keys[c] ?? []);
  }

  private crossDirections(): Direction4[] {
    return this.s.device === 'gamepad' ? [...this.pad.down].flatMap((b) => CROSS[b] ?? []) : [];
  }

  private freshIn(keys: Record<string, Direction4>): boolean {
    return this.tapped.some((c) => c in keys);
  }

  private steps(mode: InputContext, left: Stick): void {
    const { s } = this;
    if (mode === 'radial') return;
    const stick = s.pointer || !s.leftOut ? null : left;
    if (mode === 'map') {
      const keys = s.pointer ? null : eighthOf(sumOf(this.directions(ARROWS)));
      const degrees = keys ?? (stick && degreesOf(stick.x, stick.y));
      const { repeat, fires } = stepRepeat(s.step, degrees, keys !== null && this.freshIn(ARROWS), this.dt, FEEL.snap);
      s.step = repeat;
      if (fires && degrees !== null) this.out.push({ type: 'snapCursor', degrees });
      return;
    }
    const map = mode === 'text' ? TEXT_ARROWS : s.pointer ? LETTERS : BOTH;
    const key = this.directions(map).at(-1);
    const cross = this.crossIsClock ? undefined : this.crossDirections()[0];
    const digital = key ?? cross;
    const degrees = digital ? DIRECTIONS.indexOf(digital) * 90 : stick && quarterOf(stick, s.step.degrees);
    const fresh = key ? this.freshIn(map) : cross !== undefined && this.rose(cross);
    const { repeat, fires } = stepRepeat(s.step, degrees, fresh, this.dt, FEEL.navigate);
    s.step = repeat;
    // At most one step a frame: after a slow frame the focus must not run on.
    if (fires && degrees !== null) this.out.push({ type: 'navigate', direction: DIRECTIONS[degrees / 90]! });
  }

  private adjust(right: Stick): void {
    const { s } = this;
    const [less, more] = [this.held(LESS_KEYS), this.held(MORE_KEYS)];
    const quarter = s.rightOut ? quarterOf(right, null) : null;
    // Up and right raise, down and left lower.
    const sign = less !== more ? (more ? 1 : -1) : quarter === null ? 0 : quarter < 180 ? 1 : -1;
    const fresh = this.tapped.some((c) => LESS_KEYS.includes(c) || MORE_KEYS.includes(c));
    const { repeat, fires } = stepRepeat(s.adjust, sign === 0 ? null : sign > 0 ? 90 : 270, fresh, this.dt, FEEL.adjust);
    s.adjust = repeat;
    if (fires) this.out.push({ type: 'adjust', steps: sign * fires, large: this.layer || this.held(SHIFT_KEYS) });
  }

  private camera(right: Stick): void {
    const { s, dt } = this;
    const stick = shapeStick(right);
    const keys = sumOf(this.directions(LETTERS));
    const flat = Math.hypot(keys.x, keys.y) || 1;
    const key = (less: readonly string[], more: readonly string[]): number => Number(this.held(more)) - Number(this.held(less));
    // The wheel is an amount of zoom, not a time, so it is paid out over the next frames.
    const wheel = dt > 0 ? clamp(s.wheel / dt, -1, 1) : 0;
    s.wheel = Math.abs(wheel) < 1 && dt > 0 ? 0 : s.wheel - wheel * dt;
    const pan = {
      x: keys.x / flat + (this.layer ? 0 : stick.x),
      y: -keys.y / flat - (this.layer ? 0 : stick.y),
      turn: key(['KeyQ'], ['KeyE']) + (this.layer ? stick.x : 0),
      zoom: key(LESS_KEYS, MORE_KEYS) - (this.layer ? stick.y : 0) + wheel,
    };
    // "+ 0" turns minus zero into zero.
    const [x, y, turn, zoom] = [pan.x, pan.y, pan.turn, pan.zoom].map((v) => clamp(v, -1, 1) + 0) as [number, number, number, number];
    if (x || y || turn || zoom) this.out.push({ type: 'pan', x, y, turn, zoom });
  }

  private movePointer(left: Stick): void {
    const p = this.s.pointer!;
    const keys = sumOf(this.directions(ARROWS));
    const flat = Math.hypot(keys.x, keys.y) || 1;
    const stick = shapeStick(left);
    const by = FEEL.pointerSpeed * this.dt;
    const at = {
      x: clamp(p.at.x + (keys.x / flat + stick.x) * by, 0, this.raw.viewport.width),
      y: clamp(p.at.y + (keys.y / flat + stick.y) * by, 0, this.raw.viewport.height),
    };
    if (at.x === p.at.x && at.y === p.at.y) return;
    this.s.pointer = { ...p, at };
    this.out.push({ type: 'pointerMove', at });
  }

  private heldRadial(left: Stick, right: Stick): void {
    const stick = length(left) >= length(right) ? left : right;
    const reach = reachOf(stick);
    const digital = eighthOf(sumOf([...this.directions(BOTH), ...this.crossDirections()]));
    const r = this.s.radial!;
    if (!r.armed) {
      const fresh = this.freshIn(BOTH) || (Object.keys(CROSS) as PadButton[]).some((b) => this.rose(b));
      if (!fresh && (digital !== null || reach > 0)) return;
      this.s.radial = { ...r, armed: true };
    }
    if (digital !== null) return this.aim(digital, 1);
    if (reach >= RADIAL_REACH || (reach > 0 && !this.aimed)) return this.aim(degreesOf(stick.x, stick.y), reach);
    // Back at the centre. With the button held that takes the aim back; an open menu keeps it.
    if (r.heldBy !== 'gamepad' || !r.aim) return;
    const centredFor = r.centredFor + this.dt;
    if (centredFor < FEEL.radialGrace) this.s.radial = { ...this.s.radial!, centredFor };
    else this.aim(r.aim.degrees, reach);
  }
}
