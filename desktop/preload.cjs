// Runs beside the page, which knows nothing of it: watches frames for the log,
// and adds the one thing a desktop game needs that a web page does not, a way out.
const { ipcRenderer } = require('electron');

const tell = (kind, data) => ipcRenderer.send('page', kind, data);
const STATS_MS = 10_000;

/** The card this very picture is drawn on. The game made the context already, so this only asks for its name. */
function cardOf(canvas) {
  const gl = canvas.getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no WebGL2';
}

const STYLE = `
  #shell-quit, #shell-say { position: fixed; z-index: 10; right: 52px; font: 400 24px/1.25 'PT Sans Narrow', sans-serif; color: #e6e5dc; background: #11161c; padding: 5px 12px; user-select: none; cursor: default; }
  #shell-quit { bottom: 60px; }
  #shell-quit:hover { background: #e6e5dc; color: #11161c; }
  #shell-say { top: 70px; right: 24px; font-size: 18px; }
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
  if (!canvas || !document.querySelector('.ui-host')) return tell('broken');
  canvas.addEventListener('webglcontextlost', () => tell('contextLost'));
  canvas.addEventListener('webglcontextrestored', () => tell('contextBack'));

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  const quit = add('shell-quit', 'Quit');
  quit.setAttribute('role', 'button');
  quit.addEventListener('click', () => tell('quit'));
  // On the title page only. In a game the way out is Menu, Leave the game.
  const showQuit = () => (quit.hidden = !document.querySelector('.ui-host .title'));
  showQuit();
  setInterval(showQuit, 200);

  let frames = 0;
  let shown = false;
  let last = 0;
  let since = 0;
  let times = [];
  const watch = (now) => {
    requestAnimationFrame(watch);
    frames += 1;
    if (frames === 1) {
      last = since = now;
      return;
    }
    // The first frame is on the screen by the second.
    if (frames === 2) tell('firstFrame', { at: Date.now(), gpu: cardOf(canvas) });
    const took = now - last;
    last = now;
    times.push(took);
    // The bar at the foot belongs to a running game.
    const playing = document.querySelector('.ui-host .foot') !== null;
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
