// The map under a picture: coasts cut to a window and laid out in pixels.
import { h, type Kid, type VNode } from '../vnode';
import type { Ground, Place } from './types';

/** Lines as the globe keeps them: a first point, then steps, in fiftieths of a degree. */
export type Steps = readonly number[];
const STRETCH = 1.12;

export function groundOf(land: readonly Steps[], rivers: readonly Steps[], middle: Place, degrees: number, w: number, ht: number): Ground {
  const k = w / degrees;
  const near = k > 60;
  const at = ([lon, lat]: Place): [number, number] => [w / 2 + (lon - middle[0]) * k, ht / 2 - (lat - middle[1]) * k * STRETCH];
  const draw = (lines: readonly Steps[], close: boolean): string => {
    let out = '';
    for (const steps of lines) {
      let lon = 0; let lat = 0; let d = ''; let px = NaN; let py = NaN;
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i + 1 < steps.length; i += 2) {
        lon += steps[i]!; lat += steps[i + 1]!;
        const [x, y] = at([lon / 50, lat / 50]);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        // Points nearer than a pixel add bytes and nothing to see.
        if (Math.abs(x - px) < 1 && Math.abs(y - py) < 1) continue;
        // From near by the corners of a simplified river show, so it bends through the middle of each step.
        d += d === '' ? `M${x.toFixed(1)} ${y.toFixed(1)}` : near && !close ? `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y;
      }
      if (x1 < 0 || x0 > w || y1 < 0 || y0 > ht || (close && x1 - x0 < 3 && y1 - y0 < 3)) continue;
      out += close ? `${d}Z` : d;
    }
    return out;
  };
  return { w, h: ht, land: draw(land, true), rivers: draw(rivers, false), at };
}

/** The land at night, and over it whatever the picture draws. */
export function mapOf(g: Ground, ...over: Kid[]): VNode {
  const { w, h: ht } = g;
  return h('svg', { class: 'worldmap', width: w, height: ht, viewBox: `0 0 ${w} ${ht}`, 'aria-hidden': 'true' },
    h('rect.water', { width: w, height: ht }), h('path.land', { d: g.land, 'fill-rule': 'evenodd' }), h('path.river', { d: g.rivers }), ...over);
}
