// The plain map of a made ground: what lies where, who holds it, and why.
import { DEEP, WIDE, type MadeGround } from '..';

const PAPER = '#e9e2d0';
const INK = '#1d2226';
const LAND: Readonly<Record<string, string>> = { '.': '#dcd5bf', f: '#d5c284', c: '#a9b57d', y: '#b9aea0', r: '#f4efe2', l: '#1d2226', w: '#6f96a6', k: '#6f96a6', h: '#8d8478' };
const MARK: Readonly<Record<string, readonly [colour: string, name: string]>> = {
  o: ['#6b4a3a', 'Old town'], s: ['#a08472', 'Later town'], g: ['#5f7f5a', 'Those who could choose'], p: ['#a3121a', 'Those left with no choice'], e: ['#c4743c', 'Company rows'], v: ['#8a6f45', 'Villages'],
  m: ['#33383c', 'Works'], d: ['#6d6470', 'Closed works'], t: ['#4b4038', 'Tip'], q: ['#2a211b', 'Pit'], n: ['#c9b7c4', 'Railway land'], j: ['#93a57c', 'Wood'], b: ['#9fb0a0', 'Marsh'], a: ['#c3b06a', 'Terraces'], u: ['#e4dcc4', 'Squares'],
};
const PRICE: Readonly<Record<string, string>> = { none: 'costs nothing but the way there', soil: 'feeds people now', flood: 'is flooded in a bad year', track: 'is the only level ground beside the track', smoke: 'lies under the smoke', poison: 'the closed works have poisoned', wood: 'is wood now' };

export function drawPlan(canvas: HTMLCanvasElement, m: MadeGround, wide: number, ratio: number): void {
  const s = Math.floor((wide * ratio) / WIDE);
  canvas.width = s * WIDE;
  canvas.height = s * DEEP;
  canvas.style.width = `${canvas.width / ratio}px`;
  const g = canvas.getContext('2d')!;
  const { rows } = m.ground;
  const { marks, height, flood, sea } = m.survey;
  const high = (x: number, y: number): number => height[Math.min(DEEP - 1, Math.max(0, y)) * WIDE + Math.min(WIDE - 1, Math.max(0, x))] ?? 0;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < WIDE; x += 1) {
    const c = rows[y]![x]!;
    const k = marks[y]![x]!;
    g.fillStyle = c === 'r' || c === 'l' || c === 'w' || c === 'k' ? LAND[c === 'l' ? '.' : c]! : MARK[k]?.[0] ?? LAND[c] ?? PAPER;
    g.fillRect(x * s, y * s, s, s);
    if (c !== 'w') {
      // Light from the north-west, as on a printed map.
      const lean = Math.max(-1, Math.min(1, (high(x + 1, y + 1) - high(x - 1, y - 1)) / 420));
      g.fillStyle = lean > 0 ? `rgba(255,250,235,${lean * 0.55})` : `rgba(40,30,20,${-lean * 0.5})`;
      g.fillRect(x * s, y * s, s, s);
    }
    if (flood[y * WIDE + x] === 1 && c !== 'w' && c !== 'k') { g.strokeStyle = 'rgba(52,98,120,.75)'; g.lineWidth = ratio; g.beginPath(); g.moveTo(x * s, y * s + s); g.lineTo(x * s + s, y * s); g.stroke(); }
  }
  // Plots, as they are held.
  g.strokeStyle = 'rgba(29,34,38,.38)';
  g.lineWidth = ratio * 0.6;
  for (const p of m.plots) g.strokeRect(p.x * s, p.y * s, p.w * s, p.d * s);
  for (const c of m.survey.courses) {
    if (c.kind !== 'line' && c.kind !== 'canal') continue;
    g.beginPath();
    c.cells.forEach((q, i) => { if (i === 0) g.moveTo((q.x + 0.5) * s, (q.y + 0.5) * s); else g.lineTo((q.x + 0.5) * s, (q.y + 0.5) * s); });
    g.strokeStyle = c.kind === 'line' ? INK : '#3f6f84';
    g.lineWidth = s * 0.34;
    g.stroke();
    if (c.kind === 'line') { g.strokeStyle = PAPER; g.lineWidth = s * 0.14; g.setLineDash([s * 0.5, s * 0.5]); g.stroke(); g.setLineDash([]); }
  }
  // The choices: a red box round the near land, a dark one round the far.
  const box = (o: { x: number; y: number; w: number; d: number }, colour: string, n: string): void => { g.strokeStyle = colour; g.lineWidth = ratio * 2.2; g.strokeRect(o.x * s, o.y * s, o.w * s, o.d * s); g.fillStyle = colour; g.font = `700 ${s * 1.7}px "PT Sans Narrow"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, (o.x + o.w / 2) * s, (o.y + o.d / 2) * s); };
  m.dilemmas.forEach((d, i) => box(d.near, '#d01721', String.fromCharCode(65 + i)));
  const free = m.dilemmas[0]?.free;
  if (free) box(free, INK, '0');
  // Names on strips of paper, each moved down until it covers no other.
  g.font = `700 ${11 * ratio}px "PT Sans Narrow"`;
  g.textAlign = 'left';
  const used: [number, number, number, number][] = [];
  for (const p of m.places) {
    if (p.cells.length === 0 || p.kind === 'farm') continue;
    const w = g.measureText(p.name).width + 8 * ratio;
    const h = 14 * ratio;
    const mid = p.cells[p.cells.length >> 1]!;
    const x = Math.min(canvas.width - w - 2, Math.max(2, (mid.x + 0.5) * s - w / 2));
    let y = Math.min(canvas.height - h - 2, Math.max(2, mid.y * s));
    for (let n = 0; n < 8 && used.some(([a, b, c, d]) => x < a + c && x + w > a && y < b + d && y + h > b); n += 1) y += h + 1;
    used.push([x, y, w, h]);
    g.fillStyle = 'rgba(238,232,216,.92)';
    g.fillRect(x, y, w, h);
    g.fillStyle = p.mark === 'p' ? '#a3121a' : INK;
    g.fillText(p.name, x + 4 * ratio, y + h / 2 + ratio);
  }
  // The wind, and where the sea is.
  const [wx, wy] = m.profile.wind;
  const [cx, cy, r] = [canvas.width - 26 * ratio, 26 * ratio, 16 * ratio];
  const l = Math.hypot(wx, wy) || 1;
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2 * ratio;
  g.beginPath(); g.moveTo(cx - (wx / l) * r, cy - (wy / l) * r); g.lineTo(cx + (wx / l) * r, cy + (wy / l) * r); g.stroke();
  g.beginPath(); g.arc(cx + (wx / l) * r, cy + (wy / l) * r, 3.6 * ratio, 0, 7); g.fill();
  canvas.title = `The wind blows towards the dot.${sea === null ? '' : ` The sea is in the ${['east', 'south', 'west', 'north'][sea]}.`}`;
}

const TENURE = { small: 'small plots', estate: 'large estates', cooperative: 'co-operative fields' } as const;
/** What the map says in words: the places with their reasons, and what there is to decide. */
export function tell(m: MadeGround, ms: number): HTMLElement {
  const box = document.createElement('div');
  const add = (tag: string, text: string, name = ''): HTMLElement => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; box.append(e); return e; };
  const p = m.profile;
  add('p', `${p.terrain}, ${p.climate}, water: ${p.water}. ${TENURE[p.tenure]}. ${p.rail ? 'Railway' : 'No railway'}. Made in ${ms.toFixed(0)} ms${m.survey.tries > 0 ? `, at attempt ${m.survey.tries + 1}` : ''}.`, 'facts');
  const legend = add('p', '', 'legend');
  for (const [k, [colour, name]] of Object.entries(MARK)) if (m.survey.marks.some((r) => r.includes(k))) { const i = document.createElement('i'); i.style.background = colour; const s = document.createElement('span'); s.append(i, name); legend.append(s); }
  { const i = document.createElement('i'); i.className = 'flood'; const s = document.createElement('span'); s.append(i, 'Flooded in a bad year'); legend.append(s); }
  add('h2', 'To decide');
  m.dilemmas.forEach((d, i) => add('p', `${String.fromCharCode(65 + i)}: homes ${d.near.away} cells from the middle of the town, on land that ${PRICE[d.near.price]}. ${d.free ? `Free land (0) is ${d.free.away} cells away.` : 'There is no free land within reach.'}`));
  add('h2', 'Why it lies so');
  const said = new Set<string>();
  for (const k of m.places) { if (said.has(k.why)) continue; said.add(k.why); const e = add('p', ''); const b = document.createElement('b'); b.textContent = `${k.name}. `; if (k.mark === 'p') b.className = 'poor'; e.append(b, k.why); }
  return box;
}
