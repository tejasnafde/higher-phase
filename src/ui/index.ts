import { GAME_NAME } from '../shared/constants';
import type { CreateUi } from '../shared/ui';
import type { ViewState } from '../shared/view';

/** Stub: a title and nothing to press. Job 4 of docs/BUILD_PLAN.md designs the real thing. */
export const createUi: CreateUi = (root) => {
  const view: ViewState = {
    scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none',
    nudge: { x: 0, y: 0, zoom: 0, turn: 0 },
  };
  const title = document.createElement('main');
  title.style.cssText = 'position:absolute;left:8vw;bottom:10vh;font-family:"PT Sans Narrow","Arial Narrow",sans-serif';
  const name = document.createElement('h1');
  name.textContent = GAME_NAME;
  name.style.cssText = 'margin:0;font-size:12vmin;line-height:.95';
  const note = document.createElement('p');
  note.textContent = 'foundation build';
  note.style.cssText = 'margin:1.5vmin 0 0;font-size:3vmin';
  title.append(name, note);
  root.append(title);
  return {
    view,
    handle: () => [],
    update() {},
    dispose() { title.remove(); },
  };
};
