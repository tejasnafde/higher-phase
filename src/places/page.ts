// The page over the map as plain data: what stands on it, and what each thing that can be pressed does. The signs, plates and rules are those of
// docs/UI.md, through src/ui. Here a press does its work itself, so it keeps a list of its own in place of the model of the old screens.
import { press, type Look } from '../ui/controls';
import { h, type Focus, type Kid, type VNode } from '../ui/vnode';

export interface Cell extends Focus { does: () => void }

export class Sheet {
  readonly cells: Cell[] = [];
  constructor(readonly on: string | null) {}
  /** Something to press. `x` and `y` only say what lies beside what, for the keys and the controller. */
  press(id: string, x: number, y: number, word: Kid, does: () => void, look: Look = {}, hint?: string): VNode {
    const focus: Focus = { id, x, y, ...(hint ? { hint } : {}) };
    this.cells.push({ ...focus, does, ...(look.off ? { hint: look.off } : {}) });
    return press(word, focus, this.on, look);
  }
}
/** Words on a page that a player can read, for the limits of docs/FIRST-GAME.md. A number counts as a word. */
export function wordsOf(node: VNode | string): number {
  if (typeof node === 'string') return node.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return node.tag === 'svg' ? 0 : node.kids.reduce((n, k) => n + wordsOf(k), 0);
}
export { h, type Kid, type VNode };
