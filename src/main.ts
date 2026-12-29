import { createAudio } from './audio';
import { createInput } from './input';
import { createNet } from './net';
import { createRenderer } from './render';
import { loadingScreen } from './loading';
import { GAME_NAME } from './shared/constants';
import type { Session } from './shared/net';
import { findScenario, SCENARIOS } from './shared/scenarios';
import { simApi } from './sim';
import { openWorker } from './sim/worker-link';
import { createUi } from './ui';

// Wiring and the frame loop only. No game logic here. One frame runs:
// input -> intents -> ui -> commands -> session -> sim.step -> events -> ui, render, audio.
const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

let loading: ReturnType<typeof loadingScreen> | null = loadingScreen(document.body, GAME_NAME);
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
  net: createNet(simApi.createSim, findScenario, { engine: simWorker.engine }),
  sim: simApi,
  asker: simWorker.asker,
  input,
  audio,
  renderer,
  findScenario,
  scenarioKeys: SCENARIOS.map((s) => s.key),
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

let last = performance.now();
function loop(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (loading) {
    // What is pressed meanwhile is not kept for the title page.
    input.poll(dt);
    renderer.update(null, ui.view, dt);
    const loaded = renderer.loaded ?? 1;
    loading.show(loaded);
    if (loaded >= 1) { ui.update(null, dt); loading.remove(); loading = null; }
    requestAnimationFrame(loop);
    return;
  }
  const commands = ui.handle(input.poll(dt));
  // handle() may have opened or closed the session, so it is read only now.
  for (const command of commands) session?.send(command);
  const frame = session?.update(dt) ?? null;
  ui.update(frame, dt);
  renderer.update(frame, ui.view, dt);
  audio.update(frame, ui.view, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
