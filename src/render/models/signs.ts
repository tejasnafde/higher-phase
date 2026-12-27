// Lettering and the mosaic, painted once onto one sheet. Names stand in the
// scripts people read there: Gurmukhi, Devanagari, Latin. The mosaic is ours:
// a sun, furrows, three ears of wheat and the line that carries them, set in
// stones of glass and brick.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { chance } from '../chance';

const SIDE = 2048;
/** Stations by name, each in the scripts of its place. */
export const STATIONS = {
  Ludhiana: ['ਲੁਧਿਆਣਾ', 'लुधियाना'], Bathinda: ['ਬਠਿੰਡਾ', 'बठिंडा'], Ambala: ['अम्बाला'], Saharanpur: ['सहारनपुर'], Khurja: ['खुर्जा'], Hisar: ['हिसार'], Bhiwani: ['भिवानी'],
  Madar: ['मदार'], Palanpur: ['પાલનપુર', 'पालनपुर'], Rewari: ['रेवाड़ी'], Faridabad: ['फ़रीदाबाद'], Mumbai: ['मुंबई'],
} as const satisfies Record<string, readonly string[]>;
export type StationName = keyof typeof STATIONS;
type Box = readonly [number, number, number, number];
/** Twelve boards, four to a row, below the mosaic and the gate. */
function boards(): Record<StationName, Box> {
  const names = Object.keys(STATIONS) as StationName[];
  return Object.fromEntries(names.map((n, i) => {
    const [c, r] = i < 6 ? [2 + (i % 2), Math.floor(i / 2)] : [(i - 6) % 2, 1 + Math.floor((i - 6) / 2)];
    // The left half of the first rows is Sangrur's.
    const top = i < 6 ? 0.66 + r * 0.082 : 0.822 + (r - 1) * 0.059;
    return [n, [c * 0.25, top, c * 0.25 + 0.25, top + (i < 6 ? 0.082 : 0.059)]];
  })) as unknown as Record<StationName, Box>;
}

/** Where each piece lies on the sheet: left, top, right, foot, from 0 to 1. */
export const SIGN = {
  mosaic: [0, 0, 1, 0.5],
  gate: [0, 0.5, 1, 0.656],
  station: [0, 0.66, 0.5, 0.82],
  ...boards(),
} as const satisfies Record<string, readonly [number, number, number, number]>;

const FACE = '"Mukta Mahee", "Gurmukhi MN", "Gurmukhi Sangam MN", "Nirmala UI", Raavi, "Noto Sans Gurmukhi", "Kohinoor Devanagari", "Helvetica Neue", Arial, sans-serif';

function mosaic(c: CanvasRenderingContext2D, w: number, h: number): void {
  const ink = '#16232b';
  const deep = '#1f4a55';
  const gold = '#d9a13c';
  const pale = '#ecdcb4';
  const red = '#a3121a';
  const brick = '#a4553a';
  c.fillStyle = deep;
  c.fillRect(0, 0, w, h);
  // The sun, a third of it over the edge of the land.
  const sx = w * 0.27;
  const sy = h * 0.58;
  for (let i = 0; i < 26; i += 1) {
    const a = -Math.PI + (i / 26) * Math.PI;
    c.fillStyle = i % 2 === 0 ? '#2b6470' : '#c98f45';
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + Math.cos(a) * w * 1.2, sy + Math.sin(a) * w * 1.2);
    c.lineTo(sx + Math.cos(a + Math.PI / 26) * w * 1.2, sy + Math.sin(a + Math.PI / 26) * w * 1.2);
    c.fill();
  }
  for (const [r, colour] of [[0.4, ink], [0.375, red], [0.27, '#c8402a'], [0.16, gold]] as const) { c.fillStyle = colour; c.beginPath(); c.arc(sx, sy, h * r, 0, Math.PI * 2); c.fill(); }
  // The land in furrows that meet far off.
  const vx = w * 0.62;
  for (let i = 0; i < 22; i += 1) {
    c.fillStyle = [brick, gold, '#8a4a30', '#c98f45'][i % 4] as string;
    const a = -0.5 + (i / 22) * 2;
    const b = -0.5 + ((i + 1) / 22) * 2;
    c.beginPath();
    c.moveTo(vx, sy);
    c.lineTo(a * w, h);
    c.lineTo(b * w, h);
    c.fill();
  }
  // The line runs out of the furrows, over the edge, to the right.
  c.strokeStyle = ink;
  c.lineWidth = 16;
  for (const k of [0, 78]) { c.beginPath(); c.moveTo(vx + 6, sy); c.lineTo(w * 0.86 + k * 2.4, h); c.stroke(); }
  c.lineWidth = 11;
  for (let i = 1; i < 11; i += 1) { const t = (i / 11) ** 2; c.beginPath(); c.moveTo(vx + (w * 0.84 - vx) * t, sy + (h - sy) * t); c.lineTo(vx + (w * 0.88 + 187 - vx) * t, sy + (h - sy) * t); c.stroke(); }
  // A wedge of night still lies over the right, so that the ears stand bright on it.
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(w * 0.6, 0);
  c.lineTo(w, 0);
  c.lineTo(w, h);
  c.lineTo(w * 0.93, h);
  c.fill();
  // Ears of wheat as tall as the wall.
  for (const [x, top, s, lean] of [[w * 0.71, h * 0.1, 1.5, 0.02], [w * 0.83, h * 0.16, 1.4, 0.08], [w * 0.945, h * 0.26, 1.25, 0.14]] as const) {
    c.save();
    c.translate(x, h);
    c.rotate(lean);
    const tall = h - top;
    c.fillStyle = pale;
    c.fillRect(-8 * s, -tall * 0.62, 16 * s, tall * 0.62);
    for (let k = 0; k < 9; k += 1) {
      const y = -tall * 0.42 - k * tall * 0.062;
      for (const q of [-1, 1]) {
        c.fillStyle = k % 2 === 0 ? gold : '#e8bd62';
        c.beginPath();
        c.ellipse(q * 30 * s, y, 42 * s, 19 * s, q * -0.95, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = pale;
        c.lineWidth = 7 * s;
        c.beginPath();
        c.moveTo(q * 48 * s, y - 26 * s);
        c.lineTo(q * 100 * s, y - 125 * s);
        c.stroke();
      }
    }
    c.restore();
  }
}

/** Breaks a picture into stones: each takes one colour from under it, a little off, with grout between. */
function intoStones(c: CanvasRenderingContext2D, w: number, h: number, size: number): void {
  const from = c.getImageData(0, 0, w, h).data;
  const rnd = chance(5);
  c.fillStyle = '#8f8674';
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const at = (Math.min(h - 1, Math.floor(y + size * rnd.next())) * w + Math.min(w - 1, Math.floor(x + size * rnd.next()))) * 4;
      const k = rnd.span(0.8, 1.17);
      c.fillStyle = `rgb(${(from[at] as number) * k}, ${(from[at + 1] as number) * k * rnd.span(0.97, 1.03)}, ${(from[at + 2] as number) * k})`;
      const s = size - 1.7;
      c.save();
      c.translate(x + size / 2, y + size / 2);
      c.rotate(rnd.span(-0.13, 0.13));
      c.fillRect(-s / 2, -s / 2, s, s);
      c.restore();
    }
  }
}

/** Paints the sheet. */
export function paintSigns(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('no 2d canvas to paint the signs on');
  mosaic(c, SIDE, SIDE / 2);
  intoStones(c, SIDE, SIDE / 2, 11);
  const area = (key: keyof typeof SIGN): [number, number, number, number] => {
    const [l, t, r, b] = SIGN[key];
    return [l * SIDE, t * SIDE, (r - l) * SIDE, (b - t) * SIDE];
  };
  const line = (text: string, x: number, y: number, size: number, colour: string, width: number, weight = 700): void => {
    c.font = `${weight} ${size}px ${FACE}`;
    c.fillStyle = colour;
    c.fillText(text, x, y, width);
  };
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  {
    const [x, y, w, h] = area('gate');
    c.fillStyle = '#a3121a';
    c.fillRect(x, y, w, h);
    line('ਦਾਣਾ ਮੰਡੀ ਸੰਗਰੂਰ', x + w * 0.5, y + h * 0.39, 190, '#efe4c8', w * 0.94);
    line('SANGRUR GRAIN MARKET', x + w * 0.5, y + h * 0.82, 78, '#efe4c8', w * 0.9);
  }
  {
    // As at every station: black on yellow, three scripts, the height above the sea.
    const [x, y, w, h] = area('station');
    c.fillStyle = '#e8b51e';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#16181a';
    c.fillRect(x, y, w, 9);
    c.fillRect(x, y + h - 9, w, 9);
    line('ਸੰਗਰੂਰ', x + w / 2, y + h * 0.24, 92, '#16181a', w * 0.9);
    line('संगरूर', x + w / 2, y + h * 0.54, 84, '#16181a', w * 0.9);
    line('SANGRUR', x + w / 2, y + h * 0.81, 76, '#16181a', w * 0.9);
  }
  for (const name of Object.keys(STATIONS) as StationName[]) {
    const [l, top, r, foot] = SIGN[name];
    const [x, y, w, h] = [l * SIDE, top * SIDE, (r - l) * SIDE, (foot - top) * SIDE];
    c.fillStyle = '#e8b51e';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#16181a';
    c.fillRect(x, y, w, 5);
    c.fillRect(x, y + h - 5, w, 5);
    const lines = [...STATIONS[name], name.toUpperCase()];
    lines.forEach((text, i) => line(text, x + w / 2, y + h * ((i + 0.62) / (lines.length + 0.2)), (h * 0.74) / lines.length, '#16181a', w * 0.9));
  }
  const t = new CanvasTexture(canvas);
  t.flipY = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  return t;
}
