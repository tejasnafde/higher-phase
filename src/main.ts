import { createAudio } from './audio';
import { createInput } from './input';
import { createNet } from './net';
import { createRenderer } from './render';
import type { Session } from './shared/net';
import { findScenario, SCENARIOS } from './shared/scenarios';
import { simApi } from './sim';
import { createUi } from './ui';

// Wiring and the frame loop only. No game logic here. One frame runs:
// input -> intents -> ui -> commands -> session -> sim.step -> events -> ui, render, audio.
const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

const input = createInput(document.body);
const renderer = createRenderer(canvas);
const audio = createAudio();
let session: Session | null = null;

const ui = createUi(uiRoot, {
  net: createNet(simApi.createSim, findScenario),
  sim: simApi,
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
