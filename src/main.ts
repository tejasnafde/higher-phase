import { createAudio } from './audio';
import { createInput } from './input';
import { createNet } from './net';
import { findOffered, OFFERED } from './offered';
import { createRenderer } from './render';
import type { Session } from './shared/net';
import { simApi } from './sim';
import { openWorker } from './sim/worker-link';
import { startup, type Opening } from './startup';
import { createUi } from './ui';

// Wiring and the frame loop only. No game logic here. One frame runs:
// input -> intents -> ui -> commands -> session -> sim.step -> events -> ui, render, audio.
const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

// The whole opening is for the first time. After that the menu comes as soon as the map is ready.
const SEEN = 'higher-phase:opening-seen';
const seen = (): boolean => { try { return localStorage.getItem(SEEN) !== null; } catch { return false; } };
let opening: Opening | null = startup(uiRoot, seen());
document.getElementById('first')?.remove();
let loading = true;
// It is drawn before the work begins.
await new Promise<void>((done) => { requestAnimationFrame(() => setTimeout(done)); });

const input = createInput(document.body);
const renderer = createRenderer(canvas);
const audio = createAudio();
// Opening the sound device can take most of a second, so it is done here and not at the first click.
audio.resume();
let session: Session | null = null;
// Turns and previews are worked in a thread of their own, or here where there can be none.
const simWorker = openWorker();

const ui = createUi(uiRoot, {
  net: createNet(simApi.createSim, findOffered, { engine: simWorker.engine }),
  sim: simApi,
  asker: simWorker.asker,
  input,
  audio,
  renderer,
  findScenario: findOffered,
  scenarioKeys: OFFERED.map((s) => s.key),
  onSession(next) {
    session?.dispose();
    session = next;
  },
  onQuit() {
    session?.dispose();
    session = null;
  },
});

function resize(): void {
  renderer.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio, 2));
}
window.addEventListener('resize', resize);
resize();
// Browsers start sound only after a gesture.
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => audio.resume(), { once: true });
window.addEventListener('gamepadconnected', () => audio.resume());
// A click counts when it is let go, so that no half of it is left for the menu.
const skipping = new AbortController();
for (const type of ['keydown', 'mouseup'] as const) window.addEventListener(type, () => opening?.skip(), { signal: skipping.signal });
const padPressed = (): boolean => navigator.getGamepads().some((pad) => pad?.buttons.some((b) => b.pressed));

let last = performance.now();
/** When the next picture is due, where the player wants fewer than the screen shows. */
let due = 0;
function loop(now: number): void {
  if (!loading && ui.fps > 0) {
    // A picture that comes a hair early counts, or half of them would be lost.
    if (now < due - 2) { requestAnimationFrame(loop); return; }
    due = Math.max(due + 1000 / ui.fps, now);
  }
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (loading) {
    // What is pressed meanwhile is not kept for the title page.
    input.poll(dt);
    const loaded = renderer.loaded ?? 1;
    if (loaded < 1) renderer.update(null, ui.view, dt);
    if (padPressed()) opening?.skip();
    if (opening?.show(loaded, now, ui.view.still)) {
      ui.update(null, dt);
      skipping.abort();
      try { localStorage.setItem(SEEN, '1'); } catch { /* Then it is shown whole again. */ }
      loading = false;
    }
    requestAnimationFrame(loop);
    return;
  }
  const commands = ui.handle(input.poll(dt));
  // handle() may have opened or closed the session, so it is read only now.
  for (const command of commands) session?.send(command);
  const frame = session?.update(ui.holds ? 0 : dt) ?? null;
  ui.update(frame, dt);
  if (session) {
    opening?.dispose();
    opening = null;
    renderer.update(frame, ui.view, dt);
  } else {
    // The Earth lies over the map, which rests meanwhile. Under the other pages it rests too.
    opening ??= startup(uiRoot, true);
    if (uiRoot.querySelector('.title')) opening.show(1, now, ui.view.still);
  }
  audio.update(frame, ui.view, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
