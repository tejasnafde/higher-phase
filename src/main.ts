import { createAudio } from './audio';
import { createInput } from './input';
import { createMonitor } from './monitor';
import { createNet } from './net';
import { GAME_VERSION } from './net/version';
import { findOffered, OFFERED } from './offered';
import { createRenderer, type MapRenderer } from './render';
import { PROTOCOL_VERSION } from './shared/constants';
import type { Session } from './shared/net';
import { simApi } from './sim';
import { openWorker, start } from './sim/worker-link';
import { startup, type Opening } from './startup';
import type { Places, Start } from './places';
import type { Thread, Watch } from './places/table';
import { createUi } from './ui';
import { readSettings } from './ui/saves';

// Wiring and the frame loop only. No game logic here. One frame runs:
// input -> intents -> ui -> commands -> session -> sim.step -> events -> ui, render, audio.
const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;
// First, so that it hears of anything that breaks below. F9 shows it, F8 saves its report.
const monitor = createMonitor({
  version: GAME_VERSION, protocol: PROTOCOL_VERSION, on: !location.search.includes('monitor=off'), hidden: () => [readSettings().name],
  facts: () => { const { geometries, textures } = renderer.stage.renderer.info.memory; return { quality: renderer.quality, picture: [canvas.width, canvas.height], geometries, textures, simInWorker: simWorker.runs, role: session?.role ?? null }; },
});

// The whole opening is for the first time. After that the menu comes as soon as the map is ready.
const SEEN = 'higher-phase:opening-seen';
const seen = (): boolean => { try { return localStorage.getItem(SEEN) !== null; } catch { return false; } };
let opening: Opening | null = startup(uiRoot, seen());
document.getElementById('first')?.remove();
let loading = true;
// It is drawn before the work begins.
await new Promise<void>((done) => { requestAnimationFrame(() => setTimeout(done)); });

const input = createInput(document.body);
const recorder = __HP_TEST_BUILD__ ? (await import('./monitor/record')).createRecorder({ version: GAME_VERSION, commit: __HP_COMMIT__, root: uiRoot, monitor, hidden: monitor.hiding, settings: () => readSettings().settings }) : null;
const renderer = createRenderer(canvas) as MapRenderer;
monitor.graphics(canvas);
const audio = createAudio();
if (recorder) { const play = audio.play.bind(audio); audio.play = (sound) => { if (sound === 'refuse') recorder.refused(); play(sound); }; }
// Opening the sound device can take most of a second, so it is done here and not at the first click.
audio.resume();
let session: Session | null = null;
// Turns and previews are worked in a thread of their own, or here where there can be none.
const simWorker = openWorker(() => monitor.thread(start()));

const ui = createUi(uiRoot, {
  net: createNet(simApi.createSim, findOffered, { engine: simWorker.engine, watch: monitor.net && recorder ? { ...monitor.net, ...recorder } : monitor.net ?? null }),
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
    const { scenario, seed } = next.replay();
    monitor.play({ scenario: scenario.key, scenarioVersion: scenario.version, seed, role: next.role });
    recorder?.play(next.localSeat, true);
  },
  onQuit() {
    session?.dispose();
    session = null;
    monitor.play(null);
    recorder?.play(null, false);
  },
  onAlone: openAlone,
});

// The four places are played on their own engine, map and screens (src/places). While they are open, the map and the pages of the menus rest.
let places: Places | null = null;
let openingPlaces = false;
async function openAlone(start: Start, back: () => void): Promise<void> {
  openingPlaces = true;
  opening?.dispose();
  opening = null;
  canvas.style.visibility = 'hidden';
  const { openPlaces, KEY } = await import('./places');
  // The recorder knows a game by what src/net tells of one. The commands are this engine's acts, and it passes them through as they are.
  const watch: Watch | null = recorder && { begun: (game) => recorder.begun(game, null), played: recorder.played };
  const close = (): void => {
    places = null;
    openingPlaces = false;
    canvas.style.visibility = '';
    monitor.graphics(canvas);
    monitor.play(null);
    recorder?.play(null, false);
    back();
  };
  const next = await openPlaces({
    root: uiRoot, input, audio, watch, back: close,
    thread: () => monitor.thread(new Worker(new URL('./places/worker.ts', import.meta.url), { type: 'module' })) as unknown as Thread,
    begun(seat, seed, on) { monitor.graphics(on); monitor.play({ scenario: KEY, scenarioVersion: findOffered(KEY)!.version, seed, role: 'offline' }); recorder?.play(seat, true); },
  }, start);
  // It may have been left already, where it could not be opened.
  if (openingPlaces) places = next;
}

function resize(): void {
  renderer.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio, 2));
}
window.addEventListener('resize', () => { resize(); places?.resize(); });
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
      monitor.loaded();
    }
    requestAnimationFrame(loop);
    return;
  }
  monitor.frame(now);
  monitor.begin('input');
  const intents = input.poll(dt);
  recorder?.intents(intents);
  if (openingPlaces) {
    monitor.end('input');
    if (places) {
      monitor.begin('map');
      monitor.beforeMap();
      places.frame(intents, dt);
      if (places) { monitor.afterMap(places.cost, 1); monitor.see(places.round, places.turn, []); }
      monitor.end('map');
      recorder?.frame();
    }
    monitor.begin('sound');
    audio.update(null, ui.view, dt);
    monitor.end('sound');
    monitor.end('script');
    requestAnimationFrame(loop);
    return;
  }
  const commands = ui.handle(intents);
  for (const command of commands) monitor.order(command.type);
  monitor.end('input');
  monitor.begin('session');
  // handle() may have opened or closed the session, so it is read only now.
  for (const command of commands) session?.send(command);
  const frame = session?.update(ui.holds ? 0 : dt) ?? null;
  monitor.end('session');
  if (frame) monitor.see(frame.state.clock.round, frame.state.clock.turn, frame.sessionEvents);
  monitor.begin('screens');
  ui.update(frame, dt);
  recorder?.frame();
  monitor.end('screens');
  if (session) {
    opening?.dispose();
    opening = null;
    monitor.beforeMap();
    renderer.update(frame, ui.view, dt);
    monitor.afterMap(renderer.cost, renderer.stage.drawn);
  } else {
    // The Earth lies over the map, which rests meanwhile. Under the other pages it rests too.
    opening ??= startup(uiRoot, true);
    if (uiRoot.querySelector('.title')) opening.show(1, now, ui.view.still);
  }
  monitor.begin('sound');
  audio.update(frame, ui.view, dt);
  monitor.end('sound');
  monitor.end('script');
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
