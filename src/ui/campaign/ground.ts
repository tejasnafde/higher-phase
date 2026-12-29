// The map under a picture: coasts cut to a window and laid out in pixels.
import { h, type Kid, type VNode } from '../vnode';
import type { Ground, Place } from './types';

/** Lines as the globe keeps them: a first point, then steps, in fiftieths of a degree. */
export type Steps = readonly number[];
const STRETCH = 1.12;

type At = (x: number, y: number) => [number, number];
/** Lines of steps as one drawing, cut to the window. `soft` rounds the corners a simplified line shows from near by. */
function drawn(lines: readonly Steps[], unit: number, at: At, w: number, ht: number, close: boolean, soft: boolean): string {
  let out = '';
  for (const steps of lines) {
    let a = 0; let b = 0; let d = ''; let px = NaN; let py = NaN;
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i + 1 < steps.length; i += 2) {
      a += steps[i]!; b += steps[i + 1]!;
      const [x, y] = at(a * unit, b * unit);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      // Points nearer than a pixel add bytes and nothing to see.
      if (Math.abs(x - px) < 1 && Math.abs(y - py) < 1) continue;
      d += d === '' ? `M${x.toFixed(1)} ${y.toFixed(1)}` : soft && !close ? `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y;
    }
    if (x1 < 0 || x0 > w || y1 < 0 || y0 > ht || (close && x1 - x0 < 3 && y1 - y0 < 3)) continue;
    out += close ? `${d}Z` : d;
  }
  return out;
}

/** The Earth, `degrees` of it across the window. */
export function groundOf(land: readonly Steps[], rivers: readonly Steps[], middle: Place, degrees: number, w: number, ht: number): Ground {
  const k = w / degrees;
  const at = ([lon, lat]: Place): [number, number] => [w / 2 + (lon - middle[0]) * k, ht / 2 - (lat - middle[1]) * k * STRETCH];
  const lay = (lines: readonly Steps[], close: boolean): string => drawn(lines, 1 / 50, (lon, lat) => at([lon, lat]), w, ht, close, k > 60);
  return { w, h: ht, land: lay(land, true), rivers: lay(rivers, false), at };
}
/** How high a part of the Earth is when it is drawn so wide. */
export const highFor = ([west, south, east, north]: readonly [number, number, number, number], w: number): number => Math.round(((north - south) * w * STRETCH) / Math.max(0.01, east - west));

/** One region from near by: its rivers, canals and towns, in steps of five metres, `metres` of it across the window. */
export function regionOf(lines: { rivers: readonly Steps[]; canals: readonly Steps[]; towns: readonly Steps[] }, names: readonly { name: string; at: Place }[], middle: Place, metres: number, w: number, ht: number): Ground {
  const k = w / metres;
  const at = ([x, z]: Place): [number, number] => [w / 2 + (x - middle[0]) * k, ht / 2 + (z - middle[1]) * k];
  const lay = (l: readonly Steps[], close: boolean): string => drawn(l, 5, (x, z) => at([x, z]), w, ht, close, false);
  return { w, h: ht, land: `M0 0H${w}V${ht}H0Z`, rivers: lay(lines.rivers, false), at, region: { canals: lay(lines.canals, false), towns: lay(lines.towns, true), names } };
}

/** The land at night, and over it whatever the picture draws. */
export function mapOf(g: Ground, ...over: Kid[]): VNode { return mapAt(g, 0, 0, ...over); }
/** The same, set into another drawing. */
export function mapAt(g: Ground, x: number, y: number, ...over: Kid[]): VNode {
  const { w, h: ht, region } = g;
  return h('svg', { class: `worldmap${region ? ' region' : ''}`, x, y, width: w, height: ht, viewBox: `0 0 ${w} ${ht}`, 'aria-hidden': 'true' },
    h('rect.water', { width: w, height: ht }), h('path.land', { d: g.land, 'fill-rule': 'evenodd' }), region ? h('path.canal', { d: region.canals }) : null, h('path.river', { d: g.rivers }),
    region ? h('path.town', { d: region.towns }) : null, ...(region?.names ?? []).map((n) => { const [nx, ny] = g.at(n.at); return h('text.townname', { x: Math.round(nx), y: Math.round(ny), 'text-anchor': 'middle' }, n.name); }), ...over);
}
