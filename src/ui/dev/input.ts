// A plain reader of keyboard, mouse and controller for the dev pages alone.
// src/input is the real one and belongs to another job.
import type { InputContext, InputDevice, InputSource, Intent, IntentType } from '../../shared/input';

const KEYS: Record<string, Intent> = {
  ArrowUp: { type: 'navigate', direction: 'up' }, ArrowDown: { type: 'navigate', direction: 'down' }, ArrowLeft: { type: 'navigate', direction: 'left' }, ArrowRight: { type: 'navigate', direction: 'right' },
  Enter: { type: 'confirm' }, Escape: { type: 'back' }, KeyI: { type: 'inspect' }, Minus: { type: 'adjust', steps: -1, large: false }, Equal: { type: 'adjust', steps: 1, large: false },
  KeyQ: { type: 'page', by: -1 }, KeyE: { type: 'page', by: 1 }, Space: { type: 'ready' }, KeyP: { type: 'pause' }, KeyM: { type: 'menu' }, KeyX: { type: 'pin' }, KeyR: { type: 'radialOpen' }, KeyH: { type: 'explain' }, KeyN: { type: 'advise' },
  PageUp: { type: 'changeScale', by: 1 }, PageDown: { type: 'changeScale', by: -1 }, Comma: { type: 'speed', by: -1 }, Period: { type: 'speed', by: 1 },
};
const NAMES: Record<InputDevice, Partial<Record<IntentType, string>>> = {
  keyboard: { navigate: 'Arrows', confirm: 'Enter', back: 'Esc', inspect: 'I', adjust: '- +', page: 'Q E', radialOpen: 'R', radialAim: 'Arrows', radialClose: 'Enter', ready: 'Space' },
  mouse: { confirm: 'Click', radialOpen: 'Right click', radialAim: 'Mouse', radialClose: 'Click', adjust: '- +' },
  gamepad: { navigate: 'D-pad', confirm: 'A', back: 'B', inspect: 'X', adjust: 'Right stick', page: 'LB RB', radialOpen: 'Y', radialAim: 'Left stick', radialClose: 'A', ready: 'View' },
};

export function devInput(): InputSource & { setContext(context: InputContext, items?: number): void } {
  let device: InputDevice = 'mouse';
  let context: InputContext = 'map';
  let items = 8;
  let aim = 0;
  let queue: Intent[] = [];
  let held: boolean[] = [];
  let wait = 0;
  const stop = new AbortController();
  const on = <K extends keyof WindowEventMap>(type: K, cb: (e: WindowEventMap[K]) => void): void => window.addEventListener(type, cb as EventListener, { signal: stop.signal });
  const turn = (by: number): void => { aim = (aim + by + items) % items; queue.push({ type: 'radialAim', degrees: (aim * 360) / items, reach: 1 }); };
  on('keydown', (e) => {
    if (context === 'text' || e.metaKey || e.ctrlKey || (e.target instanceof HTMLSelectElement)) return;
    device = 'keyboard';
    if (context === 'radial') {
      if (e.code === 'ArrowRight' || e.code === 'ArrowDown') turn(1); else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') turn(-1);
      else if (e.code === 'Enter') queue.push({ type: 'radialClose', choose: true }); else if (e.code === 'Escape' || e.code === 'KeyR') queue.push({ type: 'radialClose', choose: false });
      else if (/^Digit[1-9]$/.test(e.code)) { aim = Number(e.code.slice(5)) - 1; turn(0); queue.push({ type: 'radialClose', choose: true }); }
      return;
    }
    const i = KEYS[e.code];
    if (!i) return;
    e.preventDefault();
    if (i.type === 'radialOpen') { aim = 0; queue.push(i); return; }
    queue.push(i.type === 'adjust' ? { ...i, large: e.shiftKey } : i);
  });
  on('contextmenu', (e) => e.preventDefault());
  const own = (e: Event): boolean => e.target instanceof Element && e.target.closest('.dev') !== null;
  on('pointermove', (e) => {
    device = 'mouse';
    if (context !== 'radial') { queue.push({ type: 'pointerMove', at: { x: e.clientX, y: e.clientY } }); return; }
    const dx = e.clientX - innerWidth / 2; const dy = e.clientY - innerHeight / 2;
    queue.push({ type: 'radialAim', degrees: Math.round((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360, reach: Math.min(1, Math.hypot(dx, dy) / 150) });
  });
  on('pointerdown', (e) => {
    if (own(e)) return;
    device = 'mouse';
    if (context === 'radial') { queue.push({ type: 'radialClose', choose: e.button === 0 }); return; }
    const button = e.button === 2 ? 'secondary' : 'primary';
    queue.push({ type: 'pointerDown', at: { x: e.clientX, y: e.clientY }, button });
    if (button === 'secondary') queue.push({ type: 'radialOpen' });
  });
  on('pointerup', (e) => { if (!own(e)) queue.push({ type: 'pointerUp', at: { x: e.clientX, y: e.clientY }, button: e.button === 2 ? 'secondary' : 'primary' }); });

  // On the map the arrows and the stick move the snapping cursor, and the wheel zooms.
  const AWAY = { up: 0, right: 90, down: 180, left: 270 } as const;
  const onMap = (i: Intent): Intent => (context === 'map' && i.type === 'navigate' ? { type: 'snapCursor', degrees: AWAY[i.direction] } : i);
  on('wheel', (e) => { if (context === 'map') queue.push({ type: 'pan', x: 0, y: 0, zoom: Math.max(-1, Math.min(1, -e.deltaY / 40)), turn: 0 }); });

  function pad(dt: number): void {
    const p = navigator.getGamepads?.().find((x) => x !== null);
    if (!p) return;
    const now = p.buttons.map((b) => b.pressed);
    const hit = (n: number): boolean => now[n] === true && held[n] !== true;
    if (now.some(Boolean) || p.axes.some((a) => Math.abs(a) > 0.5)) device = 'gamepad';
    const [x = 0, y = 0, rx = 0] = p.axes as readonly number[];
    if (context === 'radial') {
      if (Math.hypot(x, y) > 0.5) queue.push({ type: 'radialAim', degrees: Math.round((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, reach: 1 });
      if (hit(0)) queue.push({ type: 'radialClose', choose: true });
      if (hit(1) || hit(3)) queue.push({ type: 'radialClose', choose: false });
    } else {
      wait -= dt;
      const d = now[12] || y < -0.6 ? 'up' : now[13] || y > 0.6 ? 'down' : now[14] || x < -0.6 ? 'left' : now[15] || x > 0.6 ? 'right' : null;
      if (d === null && Math.abs(rx) < 0.6) wait = 0;
      else if (wait <= 0) { queue.push(d ? { type: 'navigate', direction: d } : { type: 'adjust', steps: Math.sign(rx), large: false }); wait = 0.18; }
      const map: [number, Intent][] = [[0, { type: 'confirm' }], [1, { type: 'back' }], [2, { type: 'inspect' }], [3, { type: 'radialOpen' }], [4, { type: 'page', by: -1 }], [5, { type: 'page', by: 1 }], [8, { type: 'ready' }], [9, { type: 'menu' }], [11, { type: 'explain' }]];
      for (const [n, i] of map) if (hit(n)) queue.push(i);
    }
    held = now;
  }
  return {
    get device() { return device; }, get padFamily() { return device === 'gamepad' ? 'generic' as const : null; },
    poll(dt) { pad(dt); const out = queue.map(onMap); queue = []; return out; },
    setContext(c: InputContext, n: number = 8) { context = c; items = n; }, label: (i) => NAMES[device][i] ?? '', rumble() {}, dispose() { stop.abort(); },
  };
}
