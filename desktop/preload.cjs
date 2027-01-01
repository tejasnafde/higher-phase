// Runs beside the page: watches frames for the log, shows what the shell has to
// say, and tells the page when a new version can be had.
const { contextBridge, ipcRenderer } = require('electron');

const tell = (kind, data) => ipcRenderer.send('page', kind, data);
const STATS_MS = 10_000;

// All that the page knows of the shell. A game may be newer than the shell it
// runs in, so it has to do without this, and what is here stays as it is.
let update = null;
let full = null;
let heard = () => {};
contextBridge.exposeInMainWorld('shell', {
  /** null, or how the new version is had: 'reload', 'install' or 'page'. */
  update: () => update,
  onUpdate: (fn) => void (heard = fn),
  restart: () => tell('restart'),
  /** Whether the window fills the screen, null until the shell has said so, and the wish to change it. */
  full: () => full,
  setFull: (on) => tell('full', { on: on === true }),
});
ipcRenderer.on('full', (_event, on) => {
  full = on;
  heard();
});
ipcRenderer.on('update', (_event, how) => {
  update = how;
  heard();
});

/** The card this very picture is drawn on. The game made the context already, so this only asks for its name. */
function cardOf(canvas) {
  const gl = canvas.getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no WebGL2';
}

const STYLE = `
  #shell-say { position: fixed; z-index: 10; top: 70px; right: 24px; font: 400 18px/1.25 'PT Sans Narrow', sans-serif; color: #e6e5dc; background: #11161c; padding: 5px 12px; user-select: none; cursor: default; }
`;

function add(id, text) {
  const el = document.createElement('div');
  el.id = id;
  el.textContent = text;
  document.body.append(el);
  return el;
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  const started = () => document.querySelector('.ui-host') !== null;
  if (!canvas) return tell('broken');
  // The game puts itself up a moment after the page is read. An error before that is the end of it.
  // A script that cannot be fetched. What a script throws is not heard here, in a world of its own: the shell reads it off the console.
  window.addEventListener('error', (event) => event.target?.tagName === 'SCRIPT' && !started() && tell('broken'), true);
  canvas.addEventListener('webglcontextlost', () => tell('contextLost'));
  canvas.addEventListener('webglcontextrestored', () => tell('contextBack'));

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);

  let first = true;
  let loaded = false;
  let shown = false;
  let inGame = false;
  let drawn;
  let last = 0;
  let since = 0;
  let times = [];
  const watch = (now) => {
    requestAnimationFrame(watch);
    // Not before the game has made the context: whoever asks first decides what kind it is.
    if (!started()) return;
    if (first) {
      first = false;
      tell('firstFrame', { at: Date.now(), gpu: cardOf(canvas) });
    }
    if (!loaded) {
      if (!document.querySelector('.dawn.ready')) return;
      loaded = true;
      last = since = now;
      tell('loaded', { at: Date.now() });
      return;
    }
    // A frame in which the graphics card was behind draws nothing, so pictures are counted and not frames.
    // The map rests while the menu is up, and that is not a slow frame.
    if (canvas.dataset.drawn === drawn) { if (!inGame) last = now; return; }
    drawn = canvas.dataset.drawn;
    const took = now - last;
    last = now;
    times.push(took);
    // The bar at the foot belongs to a running game.
    const playing = document.querySelector('.ui-host .foot') !== null;
    if (playing !== inGame) tell('playing', { on: (inGame = playing) });
    if (playing && !shown) tell('mapShown', { at: Date.now(), wait: Math.round(took) });
    shown ||= playing;
    if (now - since < STATS_MS) return;
    times.sort((a, b) => a - b);
    const round = (ms) => Math.round(ms * 10) / 10;
    tell('frames', {
      where: playing ? 'map' : 'menu', count: times.length, seconds: round((now - since) / 1000), size: `${canvas.width}x${canvas.height}`,
      mean: round(times.reduce((a, b) => a + b, 0) / times.length), p95: round(times[Math.floor(times.length * 0.95)]), worst: round(times[times.length - 1]),
    });
    times = [];
    since = now;
  };
  requestAnimationFrame(watch);
});

let line = null;
ipcRenderer.on('say', (_event, text) => {
  line?.remove();
  const mine = (line = add('shell-say', text));
  setTimeout(() => mine.remove(), 6000);
});
