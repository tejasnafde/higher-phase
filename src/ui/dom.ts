// Puts a page of plain data on the screen, changing only what differs.
import type { VNode } from './vnode';

const SVG = 'http://www.w3.org/2000/svg';
type Child = VNode | string;

function create(node: Child, svg: boolean): Node {
  if (typeof node === 'string') return document.createTextNode(node);
  const inSvg = svg || node.tag === 'svg';
  const el = inSvg ? document.createElementNS(SVG, node.tag) : document.createElement(node.tag);
  setAttrs(el, {}, attrsOf(node));
  for (const k of node.kids) el.append(create(k, inSvg && node.tag !== 'foreignObject'));
  return el;
}

function attrsOf(node: VNode): VNode['attrs'] {
  return node.focus ? { ...node.attrs, 'data-f': node.focus.id } : node.attrs;
}

function setAttrs(el: Element, before: VNode['attrs'], after: VNode['attrs']): void {
  for (const key of Object.keys(before)) if (!(key in after)) el.removeAttribute(key);
  for (const [key, v] of Object.entries(after)) {
    if (before[key] === v) continue;
    if (v === false || v === null || v === undefined) el.removeAttribute(key);
    else el.setAttribute(key, v === true ? '' : String(v));
  }
}

/** Brings one child of a parent from one state to the next. */
export function patch(parent: Node, at: number, before: Child | null, after: Child, svg = false): void {
  const el = parent.childNodes[at];
  if (before === null || !el) { parent.appendChild(create(after, svg)); return; }
  if (typeof before === 'string' || typeof after === 'string' || before.tag !== after.tag || before.attrs['key'] !== after.attrs['key']) {
    if (before !== after) parent.replaceChild(create(after, svg), el);
    return;
  }
  const inSvg = (svg || after.tag === 'svg') && after.tag !== 'foreignObject';
  setAttrs(el as Element, attrsOf(before), attrsOf(after));
  const shared = Math.min(before.kids.length, after.kids.length);
  for (let i = 0; i < shared; i++) patch(el, i, before.kids[i]!, after.kids[i]!, inSvg);
  for (let i = before.kids.length - 1; i >= shared; i--) el.removeChild(el.childNodes[i]!);
  for (let i = shared; i < after.kids.length; i++) el.appendChild(create(after.kids[i]!, inSvg));
}
