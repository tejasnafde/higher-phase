// The mark of a seat drawn small, for plates and for the key beside the map.
// The same ten marks as in ink.ts, so that a key can be held against the land.
import type { Mark } from './seats';

export function swatch(c: CanvasRenderingContext2D, mark: Mark, ink: string, x: number, y: number, w: number, h: number, unit = 7): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = ink;
  c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(40, 26, 20, 0.62)';
  c.fillStyle = 'rgba(40, 26, 20, 0.62)';
  c.lineWidth = unit * 0.32;
  c.beginPath();
  const far = w + h;
  if (mark === 'rise' || mark === 'lattice') for (let k = -h; k < far; k += unit * 1.4) { c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); }
  if (mark === 'fall' || mark === 'lattice') for (let k = -h; k < far; k += unit * 1.4) { c.moveTo(x + k, y); c.lineTo(x + k + h, y + h); }
  if (mark === 'upright') for (let k = unit / 2; k < w; k += unit) { c.moveTo(x + k, y); c.lineTo(x + k, y + h); }
  if (mark === 'level' || mark === 'bricks') for (let k = unit / 2; k < h; k += unit) { c.moveTo(x, y + k); c.lineTo(x + w, y + k); }
  if (mark === 'bricks') for (let k = 0; k * unit < h + unit; k += 1) for (let i = (k % 2) * unit; i < w; i += unit * 2) { c.moveTo(x + i, y + (k - 0.5) * unit); c.lineTo(x + i, y + (k + 0.5) * unit); }
  if (mark === 'waves' || mark === 'chevrons') {
    for (let k = 0; k < h + unit * 2; k += unit) {
      for (let i = 0; i <= w; i += 1) {
        const at = mark === 'waves' ? Math.sin((i / unit) * 2.6) * unit * 0.22 : Math.abs((((i / unit) * 0.5) % 1) - 0.5) * 2 * unit;
        if (i === 0) c.moveTo(x, y + k - at); else c.lineTo(x + i, y + k - at);
      }
    }
  }
  if (mark === 'crosses') for (let j = unit * 0.6; j < h; j += unit * 1.3) for (let i = unit * 0.6; i < w; i += unit * 1.3) { c.moveTo(x + i - unit * 0.4, y + j); c.lineTo(x + i + unit * 0.4, y + j); c.moveTo(x + i, y + j - unit * 0.4); c.lineTo(x + i, y + j + unit * 0.4); }
  c.stroke();
  if (mark === 'dots') {
    for (let j = 0, row = 0; j < h + unit; j += unit * 0.56, row += 1) for (let i = (row % 2) * unit * 0.56; i < w + unit; i += unit * 1.12) { c.beginPath(); c.arc(x + i, y + j, unit * 0.27, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}
