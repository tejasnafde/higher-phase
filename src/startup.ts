// The caller owns the clock and the menu. This layer sits immediately behind
// the real title screen. A skip during loading is remembered until it is safe.
import type { Globe } from './render/planet/globe';
import { GAME_NAME } from './shared/constants';
import './startup.css';

export interface Opening {
  /** True when the title menu can accept input. Continue for the idle orbit. */
  show(progress: number, now: number, still?: boolean): boolean;
  skip(): void;
  dispose(): void;
}

export function startup(root: HTMLElement, short: boolean): Opening {
  const sky = document.createElement('div');
  sky.className = 'dawn';
  sky.style.setProperty('--print', '0');
  sky.innerHTML = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g transform="rotate(-26 896 360)" fill="none">
      <ellipse cx="896" cy="360" rx="632" ry="187" stroke="#d23424" stroke-width="4"/>
      <ellipse cx="896" cy="360" rx="632" ry="199" stroke="#d23424"/>
      <circle cx="325" cy="440" r="10" fill="#e33a25"/>
    </g>
  </svg>
  <canvas aria-hidden="true"></canvas>
  <h1></h1><div class="arrival" role="status"></div>`;
  const title = sky.querySelector('h1')!;
  title.textContent = GAME_NAME;
  const caption = sky.querySelector<HTMLElement>('.arrival')!;
  const canvas = sky.querySelector('canvas')!;
  root.before(sky);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let globe: Globe | undefined;
  let disposed = false;
  let entered = short;
  let settle = 0;
  let longitude = 67;
  let last = -Infinity;
  let previous = -1;
  let previousProgress = -1;
  let whole = false;
  let wasQuiet = false;
  let ready = false;
  let cut = false;
  const resize = (): void => {
    const size = canvas.clientHeight;
    if (size) globe?.resize(size, size, Math.min(1.5, devicePixelRatio, 1280 / size));
    last = -Infinity;
  };
  window.addEventListener('resize', resize);
  // The map data and shaders must never hold up the first lettering or input.
  void import('./render/planet/globe').then(({ Globe }) => {
    if (disposed) return;
    globe = new Globe(canvas, true);
    resize();
  }).catch((error) => console.warn('World map unavailable', error));

  return {
    skip() {
      if (!ready) cut = true;
      entered = true;
    },
    show(progress, now, still = false) {
      const p = Math.max(0, Math.min(1, progress));
      const quiet = still || reduced.matches;
      if (p === 1 && !ready) {
        ready = true;
        caption.textContent = 'Press any key';
        sky.classList.add('ready');
      }
      if (!ready && Math.floor(p * 100) !== previous) {
        previous = Math.floor(p * 100);
        caption.textContent = 'Loading ' + previous + '%';
      }
      const menu = ready && entered;
      if (menu && !sky.classList.contains('arrived')) {
        sky.classList.add('arrived');
        settle = now;
      }
      if (!globe) return menu;
      const changed = p !== previousProgress || whole !== globe.whole || !Number.isFinite(last) || quiet !== wasQuiet || (menu && settle === now);
      if (changed || (!quiet && now - last >= 1000 / 24)) {
        const seconds = Number.isFinite(last) ? Math.min((now - last) / 1000, 0.15) : 0;
        if (!quiet) longitude += seconds * (menu ? 0.9 : 1.6);
        const t = quiet || short || cut ? 1 : menu ? Math.min(1, (now - settle) / 850) : 0;
        const zoom = t * t * (3 - 2 * t);
        // The view from space turns into the printed map, also when the camera has nowhere to go.
        const print = !menu ? 0 : quiet ? 1 : Math.min(1, (now - settle) / 850);
        globe.orbit.look(22 - zoom * 6, longitude, 4.34 + zoom * 0.47, true);
        const atmosphere = 1 - print * print * (3 - 2 * print);
        globe.illuminate(p, atmosphere);
        sky.style.setProperty('--print', String(1 - atmosphere));
        globe.draw(seconds);
        canvas.classList.add('printed');
        previousProgress = p;
        whole = globe.whole;
        wasQuiet = quiet;
        last = now;
      }
      return menu;
    },
    dispose() {
      disposed = true;
      window.removeEventListener('resize', resize);
      globe?.dispose();
      sky.remove();
    },
  };
}
