// What stands on the screen while the map loads: the name of the game and a
// line that fills as the work is done. It is put up before anything else is
// made, since making the map leaves the browser no time to draw.
const INK = '#11161c';
const CHALK = '#e6e5dc';
const RED = '#a3121a';

export interface LoadingScreen {
  /** How far it has got, 0 to 1. */
  show(progress: number): void;
  /** Takes it away. */
  remove(): void;
}

export function loadingScreen(root: HTMLElement, name: string): LoadingScreen {
  const page = document.createElement('div');
  page.style.cssText = `position:fixed;inset:0;z-index:10;background:${INK};color:${CHALK}`;
  const title = document.createElement('div');
  title.textContent = name;
  // Where the title page has it and as large, so that the one gives way to the other without a jump.
  title.style.cssText = "position:absolute;left:64px;top:52px;font:900 88px/.88 'Golos Text',Arial,sans-serif;letter-spacing:-.045em;max-width:5.5em";
  const line = document.createElement('div');
  line.style.cssText = `position:absolute;left:64px;right:64px;bottom:60px;height:10px;background:linear-gradient(${CHALK},${CHALK}) 0 100%/100% 1px no-repeat`;
  line.setAttribute('role', 'progressbar');
  line.setAttribute('aria-label', 'Loading');
  line.setAttribute('aria-valuemin', '0');
  line.setAttribute('aria-valuemax', '100');
  const full = document.createElement('div');
  full.style.cssText = `height:100%;background:${RED};transform-origin:0 0;transform:scaleX(0)`;
  line.append(full);
  page.append(title, line);
  root.append(page);
  return {
    show(progress) {
      full.style.transform = `scaleX(${progress})`;
      line.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    },
    remove() { page.remove(); },
  };
}
