import { history } from './history';
import { startup, type Opening } from '../src/startup';
import { findScenario, SCENARIOS } from '../src/shared/scenarios';
import type { MapRenderer } from '../src/render';
import type { ViewState } from '../src/shared/view';
import { patch } from '../src/ui/dom';
import { openingModel, type Env } from '../src/ui/model';
import { titleScreen } from '../src/ui/views/menus';
import '../src/ui/ui.css';

const query = new URLSearchParams(location.search);
const controls = document.querySelector<HTMLElement>('#controls')!;
const preview = document.querySelector<HTMLElement>('#preview')!;
const ui = preview.querySelector<HTMLElement>('.ui')!;
const shortButton = document.querySelector<HTMLButtonElement>('#short')!;
controls.hidden = query.has('bare');
const liveButton = document.querySelector<HTMLButtonElement>('#live')!;
const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 } };
let live = query.has('live');
let renderer: MapRenderer | undefined;
let choice = 1;
let duration = Number(query.get('seconds')) || 3;
let short = query.has('short');
let start = 0;
let opening: Opening;
let menu = false;
let held = false;

function replay(next: number): void {
  opening?.dispose();
  renderer?.dispose();
  renderer = undefined;
  menu = false;
  choice = next;
  liveButton.hidden = choice === 3;
  controls.querySelector<HTMLButtonElement>('[data-time="30"]')!.hidden = choice !== 3;
  if (choice === 3) live = false;
  if (choice !== 3 && duration === 30) duration = 3;
  ui.replaceChildren();
  liveButton.setAttribute('aria-pressed', String(live));
  shortButton.setAttribute('aria-pressed', String(short));
  for (const b of controls.querySelectorAll<HTMLButtonElement>('[data-time], [data-choice]')) {
    const on = b.dataset.time ? !live && Number(b.dataset.time) === duration : Number(b.dataset.choice) === choice;
    b.setAttribute('aria-pressed', String(on));
  }
  opening = choice === 3 ? history(preview, short) : startup(preview, short, choice === 2);
  start = performance.now();
  if (live) {
    const current = opening;
    void import('../src/render').then(({ createMap }) => {
      if (current !== opening) return;
      renderer = createMap(document.createElement('canvas'));
      renderer.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2));
    });
  }
}

controls.onclick = (event) => {
  const b = (event.target as Element).closest('button');
  if (!b) return;
  b.blur();
  if (b === shortButton) short = !short;
  if (b === liveButton) live = true;
  if (b.dataset.time) {
    live = false;
    duration = Number(b.dataset.time);
  }
  replay(Number(b.dataset.choice) || choice);
};

function skip(): void {
  if (menu) return;
  opening.skip();
  start = performance.now() - duration * 1000;
}
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (controls.querySelector(`button[data-choice="${Number(event.key)}"]`)) replay(Number(event.key));
  else if (event.key !== 'Tab' && !controls.contains(event.target as Node)) skip();
});
window.addEventListener('click', (event) => {
  if (!controls.contains(event.target as Node)) skip();
});

function tick(now: number): void {
  let pressed = false;
  try {
    pressed = navigator.getGamepads?.().some((pad) => pad?.buttons.some((b) => b.pressed)) ?? false;
  } catch { /* The browser may deny gamepad access. */ }
  if (pressed && !held) skip();
  held = pressed;
  const seconds = short && choice === 3 ? Math.min(duration, 3) : duration;
  let progress = Math.min(1, Math.max(0, (now - start) / (1000 * seconds)));
  if (live) {
    if (renderer && !renderer.whole) renderer.update(null, view, 1 / 60);
    progress = renderer?.whole ? 1 : Math.min(0.999, renderer?.loaded ?? 0);
  }
  if ((!menu || choice !== 3) && opening.show(progress, now) && !menu) {
    menu = true;
    // Use the game's title artwork, labels and first focus. No game actions here.
    const env = { findScenario, scenarioKeys: SCENARIOS.map((s) => s.key) } as Env;
    patch(ui, 0, null, titleScreen(env, openingModel(), 'solo'));
  }
  requestAnimationFrame(tick);
}

document.getElementById('first')?.remove();
replay(Number(query.get('choice')) || 1);
requestAnimationFrame(tick);
