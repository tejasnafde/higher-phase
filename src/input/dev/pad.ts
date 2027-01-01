// The page behind dev/pad.html: live intents, a radial menu, a snapping cursor
// and a sheet of numbers, driven by createInput and nothing else. It stands in
// for the ui and the renderer, so it also shows how they are meant to answer.
import { RADIAL_REACH, type InputContext, type Intent, type IntentType } from '../../shared/input';
import type { ScreenPoint } from '../../shared/view';
import { between, degreesOf, FEEL } from '../feel';
import { createInput } from '../index';
import type { PadButton } from '../pads';

type Screen = Exclude<InputContext, 'radial'>;

const NIGHT = '#111b25';
const PAPER = '#e8dfca';
const INK = '#17212b';
const RULE = '#a99f88';
const RED = '#b3241a';
const ENAMEL = '#d8392b';
const LAMP = '#eab04d';
const TYPE = '"Avenir Next Condensed", "Arial Narrow", Arial, sans-serif';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const stage = $('stage');
const map = $<HTMLCanvasElement>('map');
const drawing = $<HTMLCanvasElement>('drawing');
const note = $<HTMLInputElement>('note');
const input = createInput(document.body);

/** Fits a canvas to its box and clears it. Everything after is in CSS pixels. */
function begin(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ratio = Math.min(window.devicePixelRatio, 2);
  const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d')!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return g;
}

// Screens

let screen: Screen = 'map';
let radial: { at: ScreenPoint; aim: { degrees: number; reach: number } | null } | null = null;
const SCREENS: Screen[] = ['map', 'sheet', 'text'];
const RADIAL_ENTRIES = ['Load a wagon', 'Send a crew', 'Hold the train', 'Show freight', 'Ask for a kit', 'Read receipts'];

function show(next: Screen): void {
  screen = next;
  map.hidden = next !== 'map';
  $('sheet').hidden = next !== 'sheet';
  $('text').hidden = next !== 'text';
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-screen]')) b.setAttribute('aria-pressed', String(b.dataset.screen === next));
  if (next === 'text') note.focus();
  else (document.activeElement as HTMLElement | null)?.blur();
  tellContext();
}
function tellContext(): void {
  if (radial) input.setContext('radial', RADIAL_ENTRIES.length);
  else input.setContext(screen);
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-screen]')) b.addEventListener('click', () => show(b.dataset.screen as Screen));

// The map: a line with four stations and some wagons

interface Mark { name: string; x: number; y: number; wagon: boolean }
const marks: Mark[] = [
  { name: 'The Plain', x: -310, y: 120, wagon: false },
  { name: 'The Junction', x: -40, y: 20, wagon: false },
  { name: 'The Works', x: 70, y: -170, wagon: false },
  { name: 'The Harbour', x: 310, y: -60, wagon: false },
  { name: 'Grain, wagon 1', x: -229, y: 90, wagon: true },
  { name: 'Grain, wagon 2', x: -167, y: 67, wagon: true },
  { name: 'Machine kit', x: 20, y: -84, wagon: true },
  { name: 'Empty wagon', x: 135, y: -20, wagon: true },
];
const LINES = [[0, 1], [1, 2], [1, 3]] as const;
const SCALES = [0.55, 1, 1.8];
const camera = { x: 0, y: 0, turn: 0, zoom: 1 };
let scale = 1;
let zoomTo: number | null = null;
let cursor: ScreenPoint = { x: 0, y: 0 };
let selected: Mark | null = null;
let carried: Mark | null = null;
let pinned: Mark | null = null;

function toScreen(m: { x: number; y: number }): ScreenPoint {
  const box = map.getBoundingClientRect();
  const [dx, dy] = [(m.x - camera.x) * camera.zoom, (m.y - camera.y) * camera.zoom];
  const [c, s] = [Math.cos(camera.turn), Math.sin(camera.turn)];
  return { x: box.left + box.width / 2 + dx * c - dy * s, y: box.top + box.height / 2 + dx * s + dy * c };
}
function toWorld(p: ScreenPoint): ScreenPoint {
  const box = map.getBoundingClientRect();
  const [dx, dy] = [(p.x - box.left - box.width / 2) / camera.zoom, (p.y - box.top - box.height / 2) / camera.zoom];
  const [c, s] = [Math.cos(-camera.turn), Math.sin(-camera.turn)];
  return { x: camera.x + dx * c - dy * s, y: camera.y + dx * s + dy * c };
}
const apart = (a: ScreenPoint, b: ScreenPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

function under(at: ScreenPoint): Mark | null {
  const near = marks.map((m) => ({ m, d: apart(toScreen(m), at) })).sort((a, b) => a.d - b.d)[0];
  return near && near.d < 26 ? near.m : null;
}
/** What the renderer's pickToward does: the nearest thing, with a price on leaving the direction. */
function toward(from: ScreenPoint, degrees: number): Mark | null {
  let best: { m: Mark; cost: number } | null = null;
  for (const m of marks) {
    const p = toScreen(m);
    const d = apart(p, from);
    const off = between(degreesOf(p.x - from.x, p.y - from.y), degrees);
    if (d < 8 || off > 60) continue;
    const cost = d * (1 + (off / 30) ** 2);
    if (!best || cost < best.cost) best = { m, cost };
  }
  return best?.m ?? null;
}

// The sheet

const ROWS: { name: string; cells: (number | string)[] }[] = [
  { name: 'Grain to the Harbour', cells: [4, 3, 3, 0] },
  { name: 'Meals in common', cells: [10, 10, 10, 10] },
  { name: 'Trained shifts', cells: [120, 120, 90, 60] },
  { name: 'Rumble', cells: ['Light motor', 'Heavy motor', 'Short tick', 'Hard stop'] },
];
const RUMBLES = [[1, 0, 400], [0, 1, 400], [0.3, 0, 30], [0.6, 1, 250]] as const;
const kept = new Set<string>();
const focus = { row: 0, column: 0 };

function drawSheet(): void {
  $('cells').replaceChildren(...ROWS.map((row, r) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = row.name;
    tr.append(th, ...row.cells.map((cell, c) => {
      const td = document.createElement('td');
      td.textContent = String(cell);
      td.className = typeof cell === 'string' ? 'word' : '';
      td.dataset.focus = String(focus.row === r && focus.column === c);
      td.dataset.kept = String(kept.has(`${r} ${c}`));
      return td;
    }));
    return tr;
  }));
}
function useCell(): void {
  const id = `${focus.row} ${focus.column}`;
  if (typeof ROWS[focus.row]!.cells[focus.column] === 'string') {
    const [weak, strong, ms] = RUMBLES[focus.column]!;
    input.rumble(weak, strong, ms);
  } else if (!kept.delete(id)) kept.add(id);
}

// The list of intents

const NAMES: Record<IntentType, string> = {
  navigate: 'Move the focus', confirm: 'Confirm', back: 'Back', inspect: 'Inspect', adjust: 'Change a number', page: 'Next sheet', sheet: 'One sheet by its number',
  changeScale: 'Change scale', pan: 'Move the camera', radialOpen: 'Open the radial menu', radialAim: 'Aim in the menu',
  radialClose: 'Choose from the menu', pointerMove: 'Free pointer', pointerDown: 'Pointer down', pointerUp: 'Pointer up',
  snapCursor: 'Snap the cursor', speed: 'Speed', pause: 'Pause', ready: 'Ready', pin: 'Pin for all', menu: 'Menu', explain: 'Explain', advise: 'The adviser',
};
const list = (Object.keys(NAMES) as IntentType[]).map((type) => {
  const tr = document.createElement('tr');
  const cells = [NAMES[type], '', '0'].map((text) => {
    const td = document.createElement('td');
    td.textContent = text;
    return td;
  });
  tr.append(...cells);
  $('list').append(tr);
  return { type, tr, label: cells[1]!, count: cells[2]!, seen: 0, lit: 0 };
});

const log: { type: IntentType; text: string; times: number }[] = [];
function words(i: Intent): string {
  const { type, ...rest } = i;
  const tell = (v: unknown): string =>
    typeof v === 'number' ? String(Math.round(v * 100) / 100) : typeof v === 'object' ? Object.values(v as object).map(tell).join(', ') : String(v);
  return [NAMES[type], ...Object.entries(rest).map(([k, v]) => `${k} ${tell(v)}`)].join(', ');
}

// Answering intents

function chooseEntry(): void {
  if (!radial?.aim) return;
  const entry = Math.round((radial.aim.degrees * RADIAL_ENTRIES.length) / 360) % RADIAL_ENTRIES.length;
  chosen = RADIAL_ENTRIES[entry]!;
  input.rumble(0.3, 0, 30);
}
let chosen = '';

function answer(i: Intent, dt: number): void {
  switch (i.type) {
    case 'radialOpen':
      radial = { at: screen === 'map' ? cursor : centre(), aim: null };
      return tellContext();
    case 'radialAim':
      if (radial) radial.aim = { degrees: i.degrees, reach: i.reach };
      return;
    case 'radialClose':
      if (i.choose) chooseEntry();
      radial = null;
      return tellContext();
    case 'page': return show(SCREENS[(SCREENS.indexOf(screen) + i.by + SCREENS.length) % SCREENS.length]!);
    case 'back':
      if (screen !== 'map') show('map');
      selected = null;
      return;
    case 'changeScale':
      scale = Math.max(0, Math.min(2, scale + i.by));
      zoomTo = SCALES[scale]!;
      return;
    case 'pan': {
      const [c, s] = [Math.cos(-camera.turn), Math.sin(-camera.turn)];
      const by = (620 * dt) / camera.zoom;
      camera.x += (i.x * c + i.y * s) * by;
      camera.y += (i.x * s - i.y * c) * by;
      camera.turn += i.turn * 1.6 * dt;
      if (i.zoom) zoomTo = null;
      camera.zoom = Math.max(0.4, Math.min(2.4, camera.zoom * Math.exp(i.zoom * 1.8 * dt)));
      return;
    }
    case 'snapCursor': {
      const m = toward(cursor, i.degrees);
      if (m) cursor = toScreen(m);
      return;
    }
    case 'pointerMove':
      cursor = i.at;
      if (carried) Object.assign(carried, toWorld(i.at));
      return;
    case 'pointerDown':
      cursor = i.at;
      if (i.button === 'primary' && screen === 'map') {
        selected = under(i.at);
        carried = selected?.wagon ? selected : null;
      }
      return;
    case 'pointerUp':
      carried = null;
      return;
    case 'confirm':
      if (screen === 'map') selected = under(cursor);
      if (screen === 'sheet') useCell();
      return;
    case 'pin':
      pinned = under(cursor);
      return;
    case 'navigate':
      if (i.direction === 'up') focus.row = Math.max(0, focus.row - 1);
      if (i.direction === 'down') focus.row = Math.min(ROWS.length - 1, focus.row + 1);
      if (i.direction === 'left') focus.column = Math.max(0, focus.column - 1);
      if (i.direction === 'right') focus.column = Math.min(3, focus.column + 1);
      return;
    case 'adjust': {
      const cells = ROWS[focus.row]!.cells;
      const cell = cells[focus.column]!;
      if (typeof cell === 'number') cells[focus.column] = Math.max(0, cell + i.steps * (i.large ? 10 : 1));
      return;
    }
  }
}
function centre(): ScreenPoint {
  const box = stage.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

// Drawing

function drawMap(): void {
  const g = begin(map);
  const box = map.getBoundingClientRect();
  const local = (p: ScreenPoint): ScreenPoint => ({ x: p.x - box.left, y: p.y - box.top });
  g.lineCap = 'butt';
  for (const [from, to] of LINES) {
    const [a, b] = [local(toScreen(marks[from]!)), local(toScreen(marks[to]!))];
    for (const [width, colour, dash] of [[9, '#6f7a80', []], [5, NIGHT, []], [5, '#6f7a80', [3, 9]]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = width * camera.zoom;
      g.setLineDash([...dash].map((d) => d * camera.zoom));
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
  }
  g.setLineDash([]);
  const lit = under(cursor);
  for (const m of marks) {
    const p = local(toScreen(m));
    const r = (m.wagon ? 8 : 15) * Math.sqrt(camera.zoom);
    g.fillStyle = m === selected ? ENAMEL : m.wagon ? LAMP : PAPER;
    if (m.wagon) g.fillRect(p.x - r * 1.5, p.y - r, r * 3, r * 2);
    else {
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fill();
    }
    if (m.wagon && m !== lit && m !== selected && m !== pinned) continue;
    g.font = `${m.wagon ? 500 : 700} ${m.wagon ? 15 : 20}px ${TYPE}`;
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.fillText(m === pinned ? `${m.name}, pinned` : m.name, p.x, p.y + (m.wagon ? -34 : r + 32));
  }
  // Two bars and a gap: the cursor frames a thing and does not cover it.
  const c = local(cursor);
  const size = lit ? 25 : 13;
  g.strokeStyle = ENAMEL;
  g.lineWidth = 4;
  g.beginPath();
  for (const side of [-1, 1]) {
    g.moveTo(c.x + side * size, c.y - size);
    g.lineTo(c.x + side * size, c.y + size);
    g.moveTo(c.x + side * size, c.y + side * size);
    g.lineTo(c.x + side * (size - 10), c.y + side * size);
  }
  g.stroke();
  g.font = `600 17px ${TYPE}`;
  g.fillStyle = PAPER;
  g.textAlign = 'left';
  const said = [selected && `Chosen: ${selected.name}`, chosen && `From the menu: ${chosen}`].filter(Boolean).join('.  ');
  g.fillText(said, 20, box.height - 20);
}

const overlay = document.createElement('canvas');
overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
stage.append(overlay);

function drawRadial(): void {
  const g = begin(overlay);
  if (!radial) return;
  const box = overlay.getBoundingClientRect();
  const [inner, outer] = [44, 138];
  // The whole ring stays in sight, wherever the cursor is.
  const x = Math.max(outer + 6, Math.min(box.width - outer - 6, radial.at.x - box.left));
  const y = Math.max(outer + 6, Math.min(box.height - outer - 6, radial.at.y - box.top));
  const each = (Math.PI * 2) / RADIAL_ENTRIES.length;
  const { aim } = radial;
  const aimed = aim && aim.reach >= RADIAL_REACH ? Math.round((aim.degrees * RADIAL_ENTRIES.length) / 360) % RADIAL_ENTRIES.length : -1;
  RADIAL_ENTRIES.forEach((name, i) => {
    const mid = i * each - Math.PI / 2;
    g.beginPath();
    g.arc(x, y, i === aimed ? outer + 6 : outer, mid - each / 2 + 0.02, mid + each / 2 - 0.02);
    g.arc(x, y, inner, mid + each / 2 - 0.04, mid - each / 2 + 0.04, true);
    g.closePath();
    g.fillStyle = i === aimed ? RED : PAPER;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = i === aimed ? '#fff6e4' : INK;
    g.textAlign = 'center';
    const [tx, ty] = [x + Math.cos(mid) * 94, y + Math.sin(mid) * 94];
    g.font = `700 13px ${TYPE}`;
    g.fillText(String(i + 1), tx, ty - 14);
    g.font = `600 16px ${TYPE}`;
    const [first, ...rest] = name.split(' ');
    const middle = rest.length > 1 ? [`${first} ${rest[0]}`, rest.slice(1).join(' ')] : [first!, rest.join(' ')];
    g.fillText(middle[0]!, tx, ty + 3);
    g.fillText(middle[1]!, tx, ty + 19);
  });
  g.beginPath();
  g.arc(x, y, inner - 5, 0, Math.PI * 2);
  g.fillStyle = INK;
  g.fill();
  if (!aim) return;
  const a = (aim.degrees * Math.PI) / 180;
  g.strokeStyle = aimed < 0 ? RULE : LAMP;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.sin(a) * aim.reach * (inner - 8), y - Math.cos(a) * aim.reach * (inner - 8));
  g.stroke();
}

/** The controller as it is read: what is pressed, and each stick with its dead zone and the edge of a direction. */
function drawPad(): void {
  const g = begin(drawing);
  const pad = input.state.pads.find((p) => p.index === input.state.padIndex)?.state;
  g.font = `600 15px ${TYPE}`;
  g.textAlign = 'left';
  if (!pad) {
    g.fillStyle = INK;
    g.fillText('No controller seen. Connect one and press a button.', 0, 24);
    return;
  }
  const box = (b: PadButton, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = pad.down.has(b) ? RED : '#cfc5ae';
    g.fillRect(x, y, w, h);
  };
  const disc = (b: PadButton, x: number, y: number): void => {
    g.fillStyle = pad.down.has(b) ? RED : '#cfc5ae';
    g.beginPath();
    g.arc(x, y, 13, 0, Math.PI * 2);
    g.fill();
  };
  box('leftTrigger', 20, 0, 70, 12);
  box('leftShoulder', 20, 17, 100, 12);
  box('rightTrigger', 340, 0, 70, 12);
  box('rightShoulder', 310, 17, 100, 12);
  for (const [b, dx, dy] of [['up', 0, -20], ['down', 0, 20], ['left', -20, 0], ['right', 20, 0]] as const) box(b, 60 + dx, 100 + dy, 20, 20);
  for (const [b, dx, dy] of [['north', 0, -27], ['south', 0, 27], ['west', -27, 0], ['east', 27, 0]] as const) disc(b, 362 + dx, 110 + dy);
  box('select', 176, 42, 28, 12);
  box('start', 226, 42, 28, 12);
  for (const [stick, b, x] of [[pad.left, 'leftStick', 160], [pad.right, 'rightStick', 270]] as const) {
    const [y, r] = [124, 46];
    g.strokeStyle = pad.down.has(b) ? RED : INK;
    g.lineWidth = pad.down.has(b) ? 5 : 2;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#cfc5ae';
    g.beginPath();
    g.arc(x, y, r * FEEL.deadZone, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = RULE;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r * FEEL.directionOn, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = RED;
    g.beginPath();
    g.arc(x + stick.x * r, y + stick.y * r, 5, 0, Math.PI * 2);
    g.fill();
  }
}

const DEVICES = { mouse: 'Mouse', keyboard: 'Keyboard', gamepad: 'Controller' };
const FAMILIES = { xbox: 'Xbox buttons', playstation: 'PlayStation buttons', switch: 'Switch buttons', generic: 'unknown make' };

function write(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
function drawWords(dt: number): void {
  const family = input.padFamily;
  write($('device'), `In use: ${DEVICES[input.device]}${input.device === 'gamepad' && family ? `, ${FAMILIES[family]}` : ''}`);
  for (const row of list) {
    row.lit = Math.max(0, row.lit - dt);
    row.tr.dataset.now = String(row.lit > 0);
    row.tr.dataset.seen = String(row.seen > 0);
    write(row.label, input.label(row.type));
    write(row.count, String(row.seen));
  }
  const l = (t: IntentType): string => input.label(t);
  write($('sheet-help'), `${l('navigate')}: move. ${l('adjust')}: change the number, faster the longer you hold. ${l('confirm')}: keep the number, or try a rumble. ${l('page')}: turn the page.`);
  write($('text-help'), `Letters stay in the line and reach nothing else. ${l('back')}: back to the map.`);
  $('log').replaceChildren(...log.slice(0, 7).map((e) => {
    const li = document.createElement('li');
    li.textContent = e.times > 1 ? `${e.text}  (${e.times} in a row)` : e.text;
    return li;
  }));
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  input.setCursor?.(cursor);
  for (const intent of input.poll(dt)) {
    const row = list.find((r) => r.type === intent.type)!;
    row.seen++;
    row.lit = 0.18;
    const text = words(intent);
    if (log[0]?.type === intent.type) log[0] = { type: intent.type, text, times: log[0].times + 1 };
    else log.unshift({ type: intent.type, text, times: 1 });
    log.length = Math.min(log.length, 7);
    answer(intent, dt);
  }
  if (zoomTo !== null) {
    camera.zoom += (zoomTo - camera.zoom) * (1 - Math.exp(-9 * dt));
    if (Math.abs(zoomTo - camera.zoom) < 0.002) zoomTo = null;
  }
  if (screen === 'map') drawMap();
  if (screen === 'sheet') drawSheet();
  drawRadial();
  drawPad();
  drawWords(dt);
  requestAnimationFrame(frame);
}
show('map');
cursor = toScreen(marks[1]!);
requestAnimationFrame(frame);
