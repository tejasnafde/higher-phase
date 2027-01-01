// A page as plain data. Views build it without touching the document, so a test
// can read a screen and press its cells with no browser.
import type { Model, Result } from './model';

/** What a cell does with each intent. A missing one is not answered here. */
export interface Focus {
  /** Stable name; the page remembers the focus by it. */
  id: string;
  /** Place on the page grid, for moving by stick or arrow. Only the order matters, not the pixels. */
  x: number;
  y: number;
  /** Said in the line at the foot of the page while the cell is in focus. */
  hint?: string;
  confirm?: (m: Model) => Result;
  /** Signed whole steps; large is the coarse step. */
  adjust?: (m: Model, steps: number, large: boolean) => Result;
  inspect?: (m: Model) => Result;
  /** Pressing the pointer picks this up, and letting go elsewhere puts it down. */
  drag?: boolean;
  /** A page does not start here while it has another cell to start at. */
  later?: boolean;
  /** What the map lights while this is in focus. */
  target?: import('../shared/view').Target;
}

export type Attr = string | number | boolean | null | undefined;
export interface VNode {
  tag: string;
  attrs: Record<string, Attr>;
  kids: (VNode | string)[];
  focus?: Focus;
}
export type Kid = VNode | string | number | null | undefined | false | readonly Kid[];

function flat(kids: readonly Kid[], out: (VNode | string)[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) flat(k as readonly Kid[], out);
    else if (typeof k === 'number') out.push(String(k));
    else out.push(k as VNode | string);
  }
}

/** h('td.num', { colspan: 2 }, 'text'). Classes follow the tag after dots. */
export function h(tagAndClass: string, attrs: Record<string, Attr> | null, ...kids: Kid[]): VNode {
  const [tag = 'div', ...classes] = tagAndClass.split('.');
  const all: Record<string, Attr> = { ...attrs };
  if (classes.length > 0) all['class'] = [...classes, all['class']].filter(Boolean).join(' ');
  const out: (VNode | string)[] = [];
  flat(kids, out);
  return { tag, attrs: all, kids: out };
}

/** The same node, made a cell that can be reached and pressed. */
export function focusable(node: VNode, focus: Focus): VNode {
  return { ...node, focus };
}

/** Every focusable cell of a page, in reading order. */
export function fociOf(node: VNode, out: Focus[] = []): Focus[] {
  if (node.focus) out.push(node.focus);
  for (const k of node.kids) if (typeof k !== 'string') fociOf(k, out);
  return out;
}

/** All the words on a page, for tests. */
export function textOf(node: VNode | string): string {
  if (typeof node === 'string') return node;
  return node.kids.map(textOf).join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * The next cell in a direction. A cell straight ahead beats a nearer one off to
 * the side; nothing ahead keeps the focus where it is.
 */
export function moveFocus(foci: readonly Focus[], from: string | null, direction: 'up' | 'down' | 'left' | 'right'): string | null {
  const here = foci.find((f) => f.id === from);
  if (!here) return foci[0]?.id ?? null;
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction] as [number, number];
  let best: Focus | null = null;
  let bestScore = Infinity;
  for (const f of foci) {
    if (f === here) continue;
    const ahead = (f.x - here.x) * dx + (f.y - here.y) * dy;
    if (ahead <= 0) continue;
    const aside = Math.abs((f.x - here.x) * dy) + Math.abs((f.y - here.y) * dx);
    // The next row first, then the nearest in it; sideways, the same row first.
    const score = dy !== 0 ? ahead * 10_000 + aside : ahead + aside * 10_000;
    if (score < bestScore) { bestScore = score; best = f; }
  }
  return best?.id ?? here.id;
}
