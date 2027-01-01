// Collects what the browser reports and hands it to mapInput once per frame.
// All meaning is in mapping.ts; this file only listens.
import type { InputContext, InputSource } from '../shared/input';
import { FIRST_KEYS, meant, type Keys } from '../shared/keys';
import type { ScreenPoint } from '../shared/view';
import { labelFor } from './labels';
import { mapInput, START, TAKEN_KEYS, type MapState, type PointerButton, type RawEvent } from './mapping';
import { padFamily } from './pads';

/** An InputSource that also shows its insides, for dev/pad.html. */
export interface DeviceInput extends InputSource {
  readonly state: MapState;
}

/** What createInput needs from the browser. Tests pass their own. */
export interface InputEnv {
  window: EventTarget;
  getGamepads(): readonly (Gamepad | null)[];
  hasFocus(): boolean;
  viewport(): { width: number; height: number };
  /** Seconds. */
  now(): number;
}

const browser = (): InputEnv => ({
  window,
  getGamepads() {
    try {
      return navigator.getGamepads?.() ?? [];
    } catch {
      return []; // A permissions policy may forbid controllers, for example in an iframe.
    }
  },
  hasFocus: () => document.hasFocus(),
  viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
  now: () => performance.now() / 1000,
});

/** True for a control that uses keys itself: what is typed there is not for the game. */
function usesKeys(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; type?: string; isContentEditable?: boolean } | null;
  if (el?.tagName === 'INPUT') return !/^(button|checkbox|radio|submit|reset)$/.test(el.type ?? 'text');
  return el?.tagName === 'TEXTAREA' || el?.tagName === 'SELECT' || !!el?.isContentEditable;
}

const oneLine = (target: EventTarget | null): boolean => {
  const el = target as { tagName?: string; type?: string } | null;
  return el?.tagName === 'INPUT' && !/^(range|number|date|time)$/.test(el.type ?? 'text');
};

/** Wheel travel in CSS pixels. Some mice report lines or pages. */
const wheelPixels = (e: WheelEvent): number => e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);

export function createInput(target: HTMLElement, env: InputEnv = browser()): DeviceInput {
  const listening = new AbortController();
  const listen = <E>(to: EventTarget, type: string, take: (e: E) => void): void =>
    to.addEventListener(type, take as unknown as EventListener, { signal: listening.signal, passive: false });

  let state = START;
  let events: RawEvent[] = [];
  let context: InputContext = 'map';
  let radialItems = 8;
  let cursor: ScreenPoint | null = null;
  let keys: Keys = FIRST_KEYS;
  let take: ((code: string) => void) | null = null;

  const padNow = (): Gamepad | null => env.getGamepads().find((p) => p?.connected && p.index === state.padIndex) ?? null;
  const family = (): ReturnType<typeof padFamily> | null => {
    const pad = state.pads.find((p) => p.index === state.padIndex);
    return pad ? padFamily(pad.id) : null;
  };

  listen(env.window, 'keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (take) {
      e.preventDefault();
      if (e.repeat) return;
      const to = take;
      take = null;
      to(e.code);
      return;
    }
    const field = usesKeys(e.target);
    // What is typed is typed, whatever the key means in the game.
    const code = field || context === 'text' ? e.code : meant(keys, e.code);
    if (!field && context !== 'text' && TAKEN_KEYS.has(code)) e.preventDefault();
    // In a long text, a list or a slider, Enter and the arrows belong to the control.
    if (field && !oneLine(e.target) && e.code !== 'Escape') return;
    if (!e.repeat) events.push({ type: 'keyDown', code, field });
  });
  listen(env.window, 'keyup', (e: KeyboardEvent) => {
    // Both meanings come up: the key may have gone down while something was typed.
    for (const code of new Set([e.code, meant(keys, e.code)])) events.push({ type: 'keyUp', code });
  });

  // What each button of the mouse went down as: Ctrl may be let go before the button.
  const pressed = new Map<number, PointerButton>();
  const at = (e: MouseEvent): { x: number; y: number } => ({ x: e.clientX, y: e.clientY });
  listen(target, 'mousedown', (e: MouseEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    // Ctrl and click is the right button of a Mac.
    const button = e.button === 2 || e.ctrlKey ? 'secondary' : 'primary';
    pressed.set(e.button, button);
    events.push({ type: 'down', at: at(e), button });
  });
  listen(env.window, 'mouseup', (e: MouseEvent) => {
    const button = pressed.get(e.button);
    if (!button) return;
    pressed.delete(e.button);
    events.push({ type: 'up', at: at(e), button });
  });
  listen(env.window, 'mousemove', (e: MouseEvent) => events.push({ type: 'move', at: at(e) }));
  listen(target, 'contextmenu', (e: Event) => e.preventDefault());
  listen(target, 'wheel', (e: WheelEvent) => {
    // A pinch on a trackpad arrives as Ctrl and wheel, and would zoom the whole page.
    if (context === 'map' || e.ctrlKey) e.preventDefault();
    if (context === 'map') events.push({ type: 'wheel', pixels: wheelPixels(e) });
  });
  listen(env.window, 'blur', () => {
    pressed.clear();
    events.push({ type: 'blur' });
  });

  let rumbleUntil = 0;
  let rumbleLevel = 0;

  return {
    get state() {
      return state;
    },
    get device() {
      return state.device;
    },
    get padFamily() {
      return family();
    },
    poll(dtSec) {
      const pads = env.getGamepads().filter((p) => p !== null);
      const raw = { events, pads, focused: env.hasFocus(), context, radialItems, cursor, viewport: env.viewport() };
      events = [];
      const mapped = mapInput(state, raw, dtSec);
      state = mapped.state;
      return mapped.intents;
    },
    setContext(next, items = 8) {
      context = next;
      radialItems = Math.max(1, Math.floor(items));
    },
    setCursor(to) {
      cursor = to;
    },
    setKeys(next) {
      keys = next;
      // A key that is down now would never be seen coming up under its new name.
      events.push({ type: 'blur' });
    },
    nextKey(to) {
      take = to;
    },
    label: (intent) => labelFor(intent, state.device, family(), context, keys),
    padLabel: (intent) => { const pad = family(); return pad && labelFor(intent, 'gamepad', pad, 'map'); },
    rumble(weak, strong, ms) {
      // A controller lying on the desk must not buzz.
      const motors = state.device === 'gamepad' ? padNow()?.vibrationActuator : null;
      if (!motors?.playEffect || !(ms > 0)) return;
      const [weakMagnitude, strongMagnitude] = [weak, strong].map((v) => Math.max(0, Math.min(1, v || 0))) as [number, number];
      // A new effect replaces the running one, so a tick must not cut off a thump.
      const level = weakMagnitude * 0.6 + strongMagnitude;
      if (env.now() < rumbleUntil && level < rumbleLevel) return;
      rumbleLevel = level;
      rumbleUntil = env.now() + ms / 1000;
      // It rejects when the controller has no motors or has just left. Neither needs an answer.
      motors.playEffect('dual-rumble', { startDelay: 0, duration: ms, weakMagnitude, strongMagnitude }).catch(() => {});
    },
    dispose() {
      listening.abort();
      events = [];
    },
  };
}
