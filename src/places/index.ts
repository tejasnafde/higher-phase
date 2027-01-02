// The four places on the screen: the game in its worker (table.ts), the map (src/render/place) and the page over it (screen.ts). src/main.ts opens it when the
// menus choose this scenario, hands it each frame, and takes it away again. Nothing here is a rule of the game.
import { PLACES, type PlaceId, readGround } from '../ground/real';
import coast from '../ground/real/mumbai-coast.json';
import faridabad from '../ground/real/faridabad.ground?url';
import malwa from '../ground/real/malwa.ground?url';
import mumbai from '../ground/real/mumbai.ground?url';
import rewari from '../ground/real/rewari.ground?url';
import { MACHINES } from '../engine/data';
import { PlaceMap } from '../render/place/index';
import type { GameAudio } from '../shared/audio';
import type { InputSource, Intent } from '../shared/input';
import type { SeatId } from '../shared/ids';
import type { SaveFile } from '../shared/net';
import type { ScreenPoint } from '../shared/view';
import { patch } from '../ui/dom';
import { addAuto, addNamed, readSettings } from '../ui/saves';
import { moveFocus } from '../ui/vnode';
import * as say from './lines';
import './places.css';
import { monthsOf, pageOf, wordsFor, type Page, type View, yearOf } from './screen';
import type { Aim } from './aims';
import { KEY, Table, type Thread, type Watch } from './table';
import type { VNode } from './page';

export type Start = { seat: SeatId } | { save: SaveFile; seat: SeatId | null };
export interface Deps {
  root: HTMLElement;
  input: InputSource;
  audio: GameAudio;
  /** Opens the thread the game is played in. */
  thread: () => Thread;
  watch: Watch | null;
  /** The game can be seen: for the monitor and the recorder. */
  begun(seat: number, seed: number, canvas: HTMLCanvasElement): void;
  /** The player goes back to the title, or the game could not be opened. */
  back(): void;
}
/** The engine's names of the places, in the order of its seats, and the files of their ground. */
const SEATS = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'] as const;
const IDS: Readonly<Record<string, PlaceId>> = { Faridabad: 'faridabad', Malwa: 'malwa', Mumbai: 'mumbai', Rewari: 'rewari' };
const CALLED = Object.fromEntries(Object.entries(IDS).map(([name, id]) => [id, name])) as Record<PlaceId, string>;
const FILES: Record<PlaceId, string> = { faridabad, malwa, mumbai, rewari };
/** Seconds a short word stays at the foot. */
const WORD = 2.5;
const ROUNDS = 16;
/** The engine takes a seed below this. */
const SEEDS = 2_000_000_000;

export interface Places {
  /** One frame: what the player did, the turns that are due, the page and the map. */
  frame(intents: readonly Intent[], dt: number): void;
  readonly cost: { calls: number; triangles: number };
  readonly round: number;
  readonly turn: number;
  resize(): void;
  dispose(): void;
}

export async function openPlaces(deps: Deps, start: Start): Promise<Places> {
  const { root, input, audio } = deps, { settings } = readSettings(), save = 'save' in start ? start.save : null;
  const seat = start.seat ?? save?.replay.seats.find((s) => !s.bot)?.seat ?? 0, mine = SEATS[seat]!;
  const cover = document.createElement('div');
  cover.className = 'places-cover';
  const tell = (title: string, text: string): void => { cover.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text })); root.append(cover); };
  tell(say.NAMES[mine]!, say.OPENING);
  // The page of the menus rests under it.
  const under = [...root.querySelectorAll('.ui-host')];
  for (const el of under) el.classList.add('elsewhere');
  const canvas = Object.assign(document.createElement('canvas'), { id: 'places' }), host = Object.assign(document.createElement('div'), { className: 'ui-host places-host' });
  let table: Table | null = null, map: PlaceMap | null = null, gone = false;

  function dispose(): void {
    if (gone) return;
    gone = true;
    window.removeEventListener('pagehide', keep);
    table?.dispose();
    map?.dispose();
    for (const el of [canvas, host, cover]) el.remove();
    for (const el of under) el.classList.remove('elsewhere');
  }
  function leave(): void { keep(); dispose(); deps.back(); }
  /** The game cannot go on. It says so, and one press leads back to the title. */
  function broke(error: unknown): void {
    console.error(error);
    const old = error instanceof Error && error.message.includes('other rules');
    tell(say.BROKEN, old ? say.OLD_SAVE : say.BROKEN_MORE);
    const out = Object.assign(document.createElement('button'), { className: 'press', textContent: say.LEAVE });
    out.onclick = () => { dispose(); deps.back(); };
    cover.append(out);
    out.focus();
  }

  const view: View = { on: 'goal', menu: false, running: false, pace: 0, over: mine, word: null, aim: null, size: settings.size ?? 1, still: settings.stillness ?? false };
  let dirty = true, word = 0, page: Page | null = null, shown: VNode | null = null, round = -1, saved = -1, device = '', wasRunning = false;
  const inform = (text: string): void => { view.word = text; word = WORD; dirty = true; };

  // ---- Saving. As a round opens, and when the game is left.
  function put(auto: boolean, left = false): boolean {
    if (!table?.ready || table.state.round >= ROUNDS) return true;
    const at = Date.now(), { round } = table.state, file = table.save(say.SAVE_NAME(say.NAMES[mine]!, monthsOf(round), yearOf(round))), about = { at, round, seat: seat as SeatId };
    return auto ? addAuto(file, { ...about, ...(left ? { left: true as const } : {}) }, settings.keepSaves ?? 5) : addNamed(file, about);
  }
  let played = -1;
  function keep(): void { if (!gone && settings.autosave !== 'off' && table && table.turn !== played) { played = table.turn; put(true, true); } }
  window.addEventListener('pagehide', keep);

  // ---- The eye
  function go(at: string, now = false): void {
    const p = map!.places.find((o) => o.ground.id === IDS[at])!, { origin, wide, deep } = p.site;
    map!.eye.look({ x: origin.x + wide / 2, z: origin.z + deep / 2 }, Math.max(deep * 1.95, wide * 1.2), 0, 0, now);
  }
  /** The place under the middle of the picture, or the nearest. */
  function over(): string {
    const { to } = map!.eye, far = ({ site: { origin: o, wide, deep } }: PlaceMap['places'][number]): number => Math.hypot(Math.max(o.x - to.x, 0, to.x - o.x - wide), Math.max(o.z - to.z, 0, to.z - o.z - deep));
    return CALLED[map!.places.reduce((a, b) => (far(b) < far(a) ? b : a)).ground.id];
  }
  // ---- What is worth doing first. A pin stands on it.
  const pin = Object.assign(document.createElement('div'), { className: 'pin' }), spot = { x: 0, y: 0, z: 0 }, on: [number, number] = [0, 0];
  let asked = -1, tried = -1;
  /** Where an aim is, in metres of the country sheet, and how long its line is. */
  function whereOf(a: Aim): { x: number; z: number; long: number; pin: { x: number; y: number; z: number } } {
    const p = map!.places.find((o) => o.ground.id === IDS[a.kind === 'machines' ? mine : a.at])!, of = (n: number): { x: number; z: number } => p.quarters.find((q) => q.q === n)!.at;
    const from = of(a.quarter), to = of(a.other ?? a.quarter), x = (from.x + to.x) / 2, z = (from.z + to.z) / 2;
    // The pin stands on a building or at a station, never beside what it speaks of.
    const works = a.kind === 'machines' ? p.items.find((i) => i.kind === MACHINES && i.quarter === a.quarter) : undefined, at = works ?? of(a.via ?? a.quarter), { origin } = p.site;
    return { x: origin.x + x, z: origin.z + z, long: Math.hypot(to.x - from.x, to.z - from.z), pin: { x: origin.x + at.x, y: p.high(at.x, at.z), z: origin.z + at.z } };
  }
  function show(now = false): void { const w = whereOf(view.aim!.is); map!.eye.look({ x: w.x, z: w.z }, Math.max(9000, w.long * 2.4), 0, 0, now); }
  function offer(a: Aim): void {
    view.aim = { is: a, stage: 'open', seen: true };
    Object.assign(spot, whereOf(a).pin);
    pin.textContent = say.AIMS[a.kind].pin(wordsFor(table!.state, mine, a));
    dirty = true;
  }
  /** Keeps the pin over its spot, and off the strips and the card. */
  function place(): void {
    const a = view.aim, seen = a !== null && map!.onPicture(spot.x, spot.y, spot.z, on) && on[0] > 40 && on[0] < innerWidth - 40 && on[1] > innerHeight * 0.16 && on[1] < innerHeight * 0.88;
    pin.hidden = !seen || a.stage !== 'open' || view.menu || view.running;
    if (!pin.hidden) pin.style.transform = `translate(${Math.round(on[0])}px, ${Math.round(on[1])}px) translate(-50%, -100%)`;
    if (a && a.seen !== seen) { a.seen = seen; dirty = true; }
  }
  const does: Parameters<typeof pageOf>[3] = {
    menu(open) { view.menu = open; view.on = open ? 'resume' : 'menu'; if (open) { wasRunning = table!.running; if (wasRunning) table!.run(false); } else if (wasRunning) table!.run(true); },
    aim() { tried = table!.act(...view.aim!.is.parts); audio.play('stamp'); },
    show() { show(); },
    later() { view.aim = null; view.on = 'goal'; },
    run(on) { if (on) view.aim = null; table!.run(on); audio.play(on ? 'stamp' : 'back'); },
    pace(n) { view.pace = n; table!.run(table!.running, n); },
    go(at) { go(at); },
    save() { const ok = put(false); does.menu(false); inform(ok ? say.SAVED : say.NO_ROOM); },
    leave,
  };

  // ---- What the player does. The pointer holds the map; keys and the controller go from plate to plate, and the right stick or its keys move the map.
  let cursor: ScreenPoint = { x: 0, y: 0 }, held: { button: 'primary' | 'secondary'; far: number; id: string | null } | null = null;
  const under_ = (at: ScreenPoint): string | null | undefined => { const el = document.elementFromPoint(at.x, at.y); return !el || !host.contains(el) ? undefined : el.closest('[data-f]')?.getAttribute('data-f') ?? null; };
  function pressed(id: string | null): void {
    const cell = page?.sheet.cells.find((c) => c.id === id);
    if (!cell) return;
    if (host.querySelector(`[data-f="${CSS.escape(cell.id)}"]`)?.getAttribute('aria-disabled') === 'true') { audio.play('refuse'); inform(cell.hint ?? ''); return; }
    view.on = cell.id;
    audio.play('confirm');
    dirty = true;
    cell.does();
  }
  const step = (way: 'up' | 'down' | 'left' | 'right'): void => { const next = page ? moveFocus(page.sheet.cells, view.on, way) : null; if (next !== view.on) { view.on = next; audio.play('move'); dirty = true; } };
  function heed(i: Intent, dt: number): void {
    const { eye } = map!;
    switch (i.type) {
      case 'pointerMove': {
        const dx = i.at.x - cursor.x, dy = i.at.y - cursor.y;
        cursor = i.at;
        if (held && held.id === null) { held.far += Math.abs(dx) + Math.abs(dy); if (held.button === 'secondary') { eye.turn(dx * 0.25); eye.to.lean = Math.max(-25, Math.min(40, eye.to.lean + dy * 0.15)); } else if (held.far > 5) eye.drag(dx, dy); return; }
        const id = under_(i.at);
        if (typeof id === 'string' && id !== view.on) { view.on = id; dirty = true; }
        return;
      }
      case 'pointerDown': { cursor = i.at; const id = under_(i.at); held = { button: i.button, far: 0, id: id === undefined ? null : id ?? '' }; return; }
      case 'pointerUp': { cursor = i.at; const was = held; held = null; if (was?.button === 'primary' && was.id && under_(i.at) === was.id) pressed(was.id); return; }
      case 'pan':
        if (view.menu) return;
        if (i.x || i.y) eye.push(i.x * dt * 0.8 * (settings.panSpeed ?? 1), i.y * dt * 0.8 * (settings.panSpeed ?? 1));
        if (i.turn) eye.turn(i.turn * dt * 70);
        // With a mouse one comes nearer to what the pointer is on.
        if (i.zoom) { const mouse = input.device === 'mouse'; eye.zoom(Math.exp(-i.zoom * dt * (mouse ? 2.2 : 1.6)), ...(mouse ? [cursor.x, cursor.y] as const : [])); }
        return;
      case 'navigate': step(i.direction); return;
      case 'snapCursor': step((['up', 'right', 'down', 'left'] as const)[Math.round(i.degrees / 90) % 4]!); return;
      case 'confirm': pressed(view.on); return;
      case 'back': case 'menu': does.menu(!view.menu); dirty = true; return;
      case 'changeScale': if (!view.menu) eye.zoom(i.by > 0 ? 0.45 : 2.2); return;
      case 'pause': case 'ready': if (!view.menu) { if (table!.running) pressed('stop'); else { view.aim = null; does.run(true); dirty = true; } } return;
      case 'speed': if (!view.menu) pressed(`pace:${Math.max(0, Math.min(2, view.pace + i.by))}`); return;
    }
  }

  function draw(): void {
    page = pageOf(table!.state, mine, view, does);
    // What was lit has gone: then the one thing this screen is for is lit.
    if (!page.sheet.cells.some((c) => c.id === view.on)) { view.on = (page.sheet.cells.find((c) => c.id === 'goal' || c.id === 'stop') ?? page.sheet.cells[0])?.id ?? null; page = pageOf(table!.state, mine, view, does); }
    patch(host, 0, shown, page.root);
    if (!shown) host.append(pin);
    shown = page.root;
    dirty = false;
  }

  try {
    const bytes = Object.fromEntries(await Promise.all(PLACES.map(async (id) => [id, new Uint8Array(await (await fetch(FILES[id])).arrayBuffer())] as const))) as Record<PlaceId, Uint8Array>;
    // The order of the sides is the engine's: a seat number is the same on every machine.
    const seed = save?.replay.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]! % SEEDS;
    table = new Table({ seed, seats: SEATS.map((_, n) => (n === seat ? 'player' : 'bot')), grounds: bytes }, seat, deps.thread, deps.watch, save);
    root.before(canvas);
    map = await PlaceMap.open(canvas, PLACES.map((id) => readGround(bytes[id])), coast);
    map.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5));
    // The worker may still be playing a save up to its last turn.
    while (!table.ready && !table.broken) await new Promise((done) => setTimeout(done, 30));
    if (table.broken) throw table.broken;
    // A new game first opens its first round, so that there is something to look at.
    while (table.state.next !== 'play') { table.update(1); await new Promise((done) => setTimeout(done, 15)); }
    if (table.state.tick === 0) table.ask();
    map.tell(table.state, CALLED);
    // What is worth doing is worked out while the map is made ready, and the game opens on it.
    if (table.state.tick === 0) {
      asked = table.state.round;
      while (table.aim === undefined && !table.broken) await new Promise((done) => setTimeout(done, 30));
    }
    go(mine, true);
    if (table.aim) { offer(table.aim); show(true); }
    map.draw(0);
    deps.begun(seat, seed, canvas);
    table.retell();
    root.append(host);
    input.setContext('map');
    saved = round = table.state.round;
    played = table.turn;
    cover.remove();
  } catch (error) { broke(error); }

  return {
    get cost() { return map?.cost ?? { calls: 0, triangles: 0 }; },
    get round() { return Math.max(0, round); },
    get turn() { return table?.turn ?? 0; },
    resize() { map?.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5)); dirty = true; },
    frame(intents, dt) {
      if (gone || !map || !table || cover.isConnected) return;
      for (const i of intents) { heed(i, dt); if (gone) return; }
      let events;
      try { events = table.update(dt); } catch (error) { broke(error); return; }
      if (events.length > 0 || table.state.round !== round) {
        // The map hears of a round when it stands open, and of what was done in one at once.
        if (events.some((e) => e.type === 'begun' || e.type === 'opened' || e.type === 'taken up') || table.state.round !== round) map.tell(table.state, CALLED);
        round = table.state.round;
        dirty = true;
      }
      if (table.state.next === 'play' && table.settled && table.state.round !== saved) { saved = table.state.round; if (settings.autosave !== 'off' && (settings.autosave !== 'year' || saved % 4 === 0)) { played = table.turn; inform(put(true) ? say.SAVED : say.NO_ROOM); } }
      for (const e of events) if (e.type === 'refused' && e.seat === mine) { inform(say.REFUSED(e.reason)); if (e.n === tried) tried = -1; }
      // The map shows at once what has been ordered.
      if (table.acted) { table.acted = false; map.tell(table.state, CALLED); if (tried >= 0 && view.aim) { view.aim.stage = 'done'; tried = -1; } dirty = true; }
      if (table.state.next === 'play' && table.state.tick === 0 && table.settled && !table.running && asked !== table.state.round) { asked = table.state.round; table.ask(); }
      if (asked === table.state.round && table.aim) { if (!table.running && !view.aim) offer(table.aim); table.aim = null; }
      place();
      if (word > 0 && (word -= dt) <= 0) { view.word = null; dirty = true; }
      const here = over();
      if (here !== view.over || view.running !== table.running) { view.over = here; view.running = table.running; dirty = true; }
      if (device !== input.device) { device = input.device; host.dataset['device'] = device; dirty = true; }
      if (dirty) draw();
      map.draw(dt);
    },
    dispose,
  };
}
export { KEY };
