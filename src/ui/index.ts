import type { InputContext } from '../shared/input';
import { type Frame, type Lobby, NetError, type Session, type SessionProblem } from '../shared/net';
import type { LineId, SeatId } from '../shared/ids';
import type { CreateUi, GameUi } from '../shared/ui';
import type { HighlightReason, Insets, ScreenPoint, Target, ViewState } from '../shared/view';
import type { ShortageLink } from '../shared/state';
import { patch } from './dom';
import { cards, stalls } from './look';
import { command, inGame, openingModel, OVER_GAME, waits, type Panel, type Effect, type Env, type Game, type Hit, type Model, type SaveRow, type Settings } from './model';
import { alertsOf, pins, type Alarm } from './alerts';
import { besideOf, boxOf, cardAt, NEAR, type Box } from './aside';
import { noticed, secretary } from './adviser';
import { buildRows, cellsOf, ownStretches, whatOf } from './ground';
import { kitProjects, lookAgain } from './modes';
import { buildPage, isSheet, placeOf, radialItems, type Page } from './page';
import { createAutosaver, type Saved } from './autosave';
import { addAuto, addNamed, erase, readKept, readSettings, rowOf, writeSettings, type Kept } from './saves';
import type { Keys } from '../shared/keys';
import { takeKey } from './views/settings';
import { addNews, newsOf } from './news';
import { step } from './step';
import { refOf } from './reasons';
import { alike, attend, attentive, bridged, keyed, NOTHING, rest, silenced, tipViews, type Attention, type Over } from './tips';
import { PROBLEM, REFUSED, UPDATE } from './words';
import { h, type VNode } from './vnode';
import './ui.css';

/** Where a link of a shortage stands on the map, or null. */
function placeOfLink(l: ShortageLink): Target | null {
  switch (l.kind) {
    case 'need': return { kind: 'group', group: l.group };
    case 'good': return { kind: 'region', region: l.region };
    case 'process': case 'mastery': case 'shifts': case 'reserve': return { kind: 'site', site: l.site };
    case 'path': return { kind: 'path', path: l.path };
    case 'ecology': return null;
    case 'project': return { kind: 'project', project: l.project };
    case 'stretch': return { kind: 'stretch', stretch: l.stretch };
    case 'loading': return { kind: 'region', region: l.region };
  }
}

/** What a thing in the hand lights: what it must stand beside, whose ground it takes, the way of a train. */
function handLights(e: Game, m: Model, on: string | null): { target: Target; reason: HighlightReason }[] {
  const { mode } = m;
  const { map } = e.scenario;
  if (!map || !e.state.works) return [];
  const out: { target: Target; reason: HighlightReason }[] = [];
  // A lens: with the build list open, the ground where something of it can stand; with the focus on one line, where that can.
  const top = m.panels[m.panels.length - 1];
  if (top?.kind === 'build') for (const p of map.plots) {
    if (e.state.regions[map.grounds[p.ground]!.region]!.seat !== e.seat) continue;
    const fit = buildRows(e, m, top.menu, p.id, p.ground).filter((r) => r.against === null);
    if (fit.some((r) => r.id === on) || (fit.length > 0 && !/^(type|line):/.test(on ?? ''))) out.push({ target: { kind: 'plot', plot: p.id }, reason: 'fits' });
  }
  const takes = (ground: number, x: number, y: number): void => {
    const p = map.plots.find((q) => q.ground === ground && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.d);
    if (p && p.holder.kind !== 'public') out.push({ target: { kind: 'plot', plot: p.id }, reason: 'displaced' });
  };
  if (mode.kind === 'build') {
    if (mode.spot) takes(mode.spot.ground, mode.spot.x, mode.spot.y);
    for (const r of map.buildingTypes[mode.building]!.touches) for (const t of e.state.works.tracks) if (r.what === 'track' && t.spot.length >= r.length && t.spot.ground === mode.spot?.ground) out.push({ target: { kind: 'track', track: t.id }, reason: 'fits' });
  }
  if (mode.kind === 'line') {
    if (mode.place?.kind === 'ground') takes(mode.place.spot.ground, mode.place.spot.x, mode.place.spot.y);
    if (map.lineWorks[mode.work]!.kind !== 'siding') for (const stretch of ownStretches(e)) out.push({ target: { kind: 'stretch', stretch }, reason: 'fits' });
  }
  if (mode.kind === 'route') for (const path of mode.route) out.push({ target: { kind: 'path', path }, reason: 'route' });
  if (mode.kind === 'kit') for (const project of kitProjects(e, m, mode.order)) out.push({ target: { kind: 'project', project }, reason: 'fits' });
  return out;
}

/** Frames that a thing in the hand must rest before the simulation is asked about it. So no frame of a movement waits for the answer. */
const CALM = 6;
const SAVED = 'Saved';

export const createUi: CreateUi = (root, deps): GameUi => {
  const { input } = deps;
  const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 }, mode: { kind: 'inspect' }, alerts: [], covered: { left: 0, top: 0, right: 0, bottom: 0 }, still: false };
  let model: Model = openingModel();
  // What was set in an earlier game holds from the first frame. A map without levels offers none.
  const kept = readSettings();
  model = { ...model, settings: { ...model.settings, ...kept.settings, quality: deps.renderer.setQuality ? kept.settings.quality ?? deps.renderer.quality ?? 'medium' : null }, setup: { ...model.setup, name: kept.name ?? model.setup.name } };
  /** Another window is in front of this one. */
  let behind = !document.hasFocus();
  /** The mouse has left the window. */
  let outside = false;
  const gone = (e: Event): void => { outside = e.type === 'mouseleave'; };
  for (const type of ['mouseenter', 'mouseleave'] as const) document.documentElement.addEventListener(type, gone);
  const front = (e: Event): void => { behind = e.type === 'blur'; if (model.settings.hush) applySettings(model.settings); };
  for (const type of ['focus', 'blur'] as const) window.addEventListener(type, front);
  let held: Keys | null = null;
  const applySettings = (s: Settings): void => {
    for (const part of ['master', 'score', 'effects'] as const) deps.audio.setVolume(part, part === 'master' && s.hush && behind ? 0 : s[part] / 10);
    if (s.quality !== null) deps.renderer.setQuality?.(s.quality);
    if (s.keys !== held) { held = s.keys; input.setKeys?.(held); }
    deps.renderer.setDetail?.({ shadows: s.shadows, fps: s.fps });
  };
  applySettings(model.settings);
  let written = { settings: model.settings, name: model.setup.name };
  let frame: Frame | null = null;
  let session: Session | null = null;
  let lobby: Lobby | null = null;
  let stopLobby: (() => void)[] = [];
  let problem: string | null = null;
  let waitingFor: readonly SeatId[] = [];
  let cursor: ScreenPoint = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let saves: Kept[] = [];
  let rows: SaveRow[] = [];
  const list = (): void => { saves = readKept(); rows = saves.map((k) => rowOf(k.save, deps.findScenario, k.about, k.auto)); dirty = true; };
  /** When a save is made. Later than the newest one even where the clock was put back, so that Continue finds it. */
  const savedAt = (): number => Math.max(Date.now(), (saves[0]?.about?.at ?? 0) + 1);
  const autosaver = createAutosaver((save, about) => { const kept = addAuto(save, { ...about, at: savedAt() }, model.settings.keepSaves); if (kept) list(); return kept; });
  /** Seconds the word about the last autosave still stands. */
  let word = 0;
  let pinned: Target | null = null;
  let turn = -1;
  let changes = 0;
  let plan = '';
  /** Frames since what is in the hand last moved. */
  let still = CALM;
  let shown: VNode | null = null;
  let page: Page | null = null;
  /** The tooltips and the adviser's card, on a sheet of their own above the page. */
  let laid: VNode | null = null;
  /** The page they were opened on. */
  let laidOn = '';
  /** What the pointer is over and how long it has rested there, what was looked at last, and how often the page was drawn. */
  let pointer: Attention = attentive(cursor);
  let looked = '';
  let drawn = 0;
  let dirty = true;
  let disposed = false;
  let toldContext = '';
  let toldLabels = '';
  /** What the strip and the bar cover, and what they cover with a panel beside them. */
  let alarms: Alarm[] = [];
  const pinWidths = new Map<string, number>();
  let brought = '';
  let strips: Insets = { left: 0, top: 0, right: 0, bottom: 0 };

  // Only the packaged game has a shell around it.
  const { shell } = window as { shell?: { update(): keyof typeof UPDATE | null; onUpdate(fn: () => void): void; restart(): void; full?(): boolean | null; setFull?(on: boolean): void } };
  const news = (): string | null => { const how = shell?.update(); return how ? UPDATE[how] : null; };
  shell?.onUpdate(() => { dirty = true; });

  /** An answer has come since the page was last built. */
  let told = false;
  const asker: Env['asker'] = deps.asker && { ask: (slot, question, done) => deps.asker!.ask(slot, question, (a) => { done(a); told = true; }) };

  const host = document.createElement('div');
  host.className = 'ui-host';
  root.append(host);

  /** The thing on the page that a tooltip or the adviser points at. */
  const anchor = (at: string): Element | null => {
    const root = host.children[0];
    if (!root) return null;
    if (at.startsWith('f:')) return root.querySelector(`[data-f="${CSS.escape(at.slice(2))}"]`);
    const [, ref = '', n = '0'] = /^t:(.*)#(\d+)$/.exec(at) ?? [];
    return root.querySelectorAll(`[data-t="${CSS.escape(ref)}"]`)[Number(n)] ?? null;
  };
  const tipAt = (at: ScreenPoint): Over => {
    const el = document.elementFromPoint(at.x, at.y);
    if (!el || !host.contains(el)) return NOTHING;
    const tip = el.closest('[data-tip]');
    if (tip) {
      const word = el.closest('[data-m]');
      return { depth: Number(tip.getAttribute('data-tip')) + 1, at: word ? `m:${word.getAttribute('data-m')}` : null, ref: word?.getAttribute('data-r') ?? null };
    }
    for (let x = el.closest('[data-f], [data-t]'); x; x = x.parentElement?.closest('[data-f], [data-t]') ?? null) {
      const cell = x.getAttribute('data-f');
      const ref = cell === null ? null : refOf(env(), model, cell);
      if (ref !== null) return { depth: 0, at: `f:${cell}`, ref };
      const own = x.getAttribute('data-t');
      if (own !== null) return { depth: 0, at: `t:${own}#${[...host.children[0]!.querySelectorAll(`[data-t="${CSS.escape(own)}"]`)].indexOf(x)}`, ref: own };
    }
    return NOTHING;
  };
  const seen = (at: string): boolean => {
    const el = anchor(at);
    const r = el?.getBoundingClientRect();
    if (!el || !r || r.width === 0) return false;
    const outlook = el.closest('.outlook')?.getBoundingClientRect();
    if (outlook && r.top >= outlook.bottom) return false;
    const leaf = el.closest('.leaf') ? null : host.querySelector('.leaf')?.getBoundingClientRect();
    return !leaf || r.right <= leaf.left || r.left >= leaf.right || r.bottom <= leaf.top || r.top >= leaf.bottom;
  };
  const hit = (at: ScreenPoint): Hit | null => {
    const el = document.elementFromPoint(at.x, at.y);
    if (!el || !host.contains(el)) return null;
    const cell = el.closest('[data-f]')?.getAttribute('data-f');
    if (cell) return { cell, step: Number(el.closest('[data-step]')?.getAttribute('data-step') ?? 0) as -1 | 0 | 1 };
    if (el.closest('.leaf, .tip, .secretary')) return { paper: 'panel' };
    return el.closest('.sheet, .head, .foot, .legend, .slip') ? { paper: 'page' } : null;
  };
  const env = (): Env => ({
    scenario: frame?.scenario ?? null, state: frame?.state ?? null, seat: frame?.localSeat ?? null, epoch: `${changes}`, calm: still >= CALM, sim: deps.sim, asker,
    label: (i) => deps.input.label(i), scenarioKeys: deps.scenarioKeys, findScenario: deps.findScenario, lobby,
    saves: rows, problem, update: news(), padLabel: (i) => input.padLabel?.(i) ?? null, full: shell?.full?.() ?? null, waitingFor, alone: session?.role === 'offline', loses: () => frame !== null && session !== null && autosaver.loses(frame, session, model.settings.autosave), hit, tipAt, seen, cursor, pinWidths,
    pick: (at, wanted) => deps.renderer.pick(at, wanted), pickToward: (at, d, wanted) => deps.renderer.pickToward(at, d, wanted),
    project: (t) => deps.renderer.project(t), projectCell: (g, x, y) => deps.renderer.projectCell?.(g, x, y) ?? null, bearing: (t) => deps.renderer.bearing?.(t) ?? null,
    ground: deps.renderer.camera?.ground ?? null,
    clear: { left: strips.left, top: strips.top, right: window.innerWidth - strips.right, bottom: window.innerHeight - strips.bottom },
  });

  const fail = (p: SessionProblem): void => { problem = (p === 'versionDiffers' || p === 'olderThanHost') && news() ? `${PROBLEM[p]} ${news()}` : PROBLEM[p]; dirty = true; };
  /** What a room's promise was refused with, if it is one of ours. */
  const failWith = (e: unknown): void => {
    const word = e instanceof Error ? e.message : String(e);
    if (word in PROBLEM) fail(word as SessionProblem); else { problem = 'The room could not be opened.'; dirty = true; console.error(e); }
    model = { ...model, notice: null };
  };
  function begin(next: Session): void {
    session = next;
    frame = null; turn = -1; plan = ''; word = 0; autosaver.begin(); changes += 1; problem = null; waitingFor = [];
    const { settings, setup } = model;
    model = { ...openingModel(next.localSeat), settings, setup, screen: 'map' };
    view.focus = null;
    view.scale = 'district';
    dirty = true;
    deps.onSession(next);
  }
  /** A scenario with screens of its own. The title waits under it. */
  function alone(start: Parameters<NonNullable<typeof deps.onAlone>>[0]): void {
    const { settings, setup } = model;
    model = { ...openingModel(), settings, setup };
    problem = null;
    dirty = true;
    deps.onAlone?.(start, () => { list(); tellContext(); });
  }
  const tellContext = (): void => { toldContext = ''; dirty = true; };
  function leaveLobby(): void {
    for (const stop of stopLobby) stop();
    stopLobby = [];
    lobby = null;
  }
  function enter(l: Lobby, door: Model['setup']['door']): void {
    if (disposed) { l.leave(); return; }
    leaveLobby();
    lobby = l;
    problem = null;
    stopLobby = [
      l.onChange(() => { dirty = true; }),
      l.onStart((s) => { leaveLobby(); begin(s); }),
      l.onError((p) => { leaveLobby(); fail(p); }),
    ];
    model = { ...model, screen: 'lobby', panels: [], notice: null, setup: { ...model.setup, door } };
    dirty = true;
  }
  /** The room opens later. If the player has gone on to something else by then, it is left again. */
  function room(opening: Promise<Lobby>, chosen: { seat?: SeatId; line?: LineId | null } = {}): void {
    const from = model.screen;
    problem = null;
    opening.then((l) => {
      if (model.screen !== from || session !== null) { l.leave(); return; }
      enter(l, from === 'solo' || from === 'saves' ? from : 'title');
      // Who opens a room sits down in the place that was chosen on the way to it.
      if (chosen.seat !== undefined) l.takeSeat(chosen.seat);
      if (chosen.line != null) l.setLine(chosen.line);
    }, failWith);
  }
  /** A quiet word about an autosave. It never covers what the game has to say. */
  function tellSaved(what: Saved): void {
    if (what === 'full') model = { ...model, notice: 'This computer has no room for another save. Earlier saves are kept.' };
    else if (what === 'saved' && model.notice === null) { model = { ...model, notice: SAVED }; word = 2.5; }
    if (what !== null) dirty = true;
  }
  const closing = (): void => { if (frame && session) autosaver.leave(frame, session, model.settings.autosave); };
  window.addEventListener('pagehide', closing);
  list();

  function run(e: Effect): void {
    switch (e.type) {
      case 'playOffline': {
        const scenario = deps.findScenario(e.scenarioKey);
        if (scenario?.alone) alone({ seat: e.seat });
        else if (scenario) begin(deps.net.playOffline({ scenario, seed: Math.floor(Math.random() * 2 ** 32), seat: e.seat, line: e.line }));
        break;
      }
      case 'host': {
        const save = e.save === null ? null : saves[e.save]?.save ?? null;
        room(deps.net.hostLobby(e.name, save?.replay.scenario.key ?? e.scenarioKey, save), e);
        break;
      }
      case 'join': room(/[.:]/.test(e.code) ? deps.net.joinDirect(e.code, e.name) : deps.net.joinLobby(e.code, e.name)); break;
      case 'resume': {
        const kept = saves[e.save];
        if (!kept) break;
        const { save } = kept;
        if (deps.findScenario(save.replay.scenario.key)?.alone) { if (session) { closing(); session = null; frame = null; deps.onQuit(); } alone({ save, seat: kept.about?.seat ?? null }); break; }
        const seat = save.replay.seats.find((s) => s.seat === kept.about?.seat) ?? save.replay.seats.find((s) => !s.bot) ?? save.replay.seats[0];
        // The game that runs is left only when the other one could be opened.
        try { if (seat) { const next = deps.net.resumeOffline(save, seat.seat); closing(); begin(next); } } catch (error) { console.error(error); fail(error instanceof NetError ? error.problem : 'saveUnreadable'); }
        break;
      }
      case 'save':
        if (!session || !frame) break;
        if (addNamed(session.save(e.name), { at: savedAt(), round: frame.state.clock.round, seat: frame.localSeat })) { autosaver.byHand(frame, session); list(); model = { ...model, notice: `Saved as "${e.name}".` }; } else model = { ...model, notice: 'The save could not be written on this computer.' };
        break;
      case 'eraseSave': { const kept = saves[e.save]; if (kept) erase(kept); list(); break; }
      case 'lobby': if (lobby) e.act(lobby); break;
      case 'leaveLobby': lobby?.leave(); leaveLobby(); break;
      case 'settings': applySettings(e.settings); break;
      case 'quit': closing(); session = null; frame = null; problem = null; waitingFor = []; deps.onQuit(); break;
      case 'shut': window.close(); break;
      case 'update': shell?.restart(); break;
      case 'full': shell?.setFull?.(e.on); break;
    }
  }

  /** With a mouse on the ground beside a panel, the wheel and the drag still belong to the map. */
  const overMap = (): boolean => input.device === 'mouse' && hit(cursor) === null;

  let asksKey: Panel | null = null;
  /** The map moves while the mouse lies at the edge of a window that is in front. */
  const edge = (): { x: number; y: number } => {
    if (!model.settings.edge || behind || outside || input.device !== 'mouse' || model.screen !== 'map' || model.radial || model.panels.length > 0) return { x: 0, y: 0 };
    const at = (v: number, size: number): number => (v <= 1 ? -1 : v >= size - 2 ? 1 : 0);
    return { x: at(cursor.x, window.innerWidth), y: -at(cursor.y, window.innerHeight) };
  };

  /** Says to the input what the player is doing, once each time it changes. */
  function tellInput(): void {
    const top = model.panels[model.panels.length - 1];
    const wanted = top?.kind === 'key' ? top : null;
    if (wanted !== asksKey) {
      asksKey = wanted;
      input.nextKey?.(wanted && ((code) => { asksKey = null; const r = takeKey(model, wanted.action, code); model = r.model; r.effects?.forEach(run); if (r.sound) deps.audio.play(r.sound); dirty = true; }));
    }
    const e = env();
    const context: InputContext = model.radial ? 'radial' : top?.kind === 'typing' ? 'text' : keyed(model) || model.secretary !== null ? 'sheet' : model.shown || (model.screen === 'map' && (!top || overMap())) ? 'map' : 'sheet';
    const items = context === 'radial' ? radialItems(e, model).length : undefined;
    const told = `${context}:${items ?? ''}`;
    if (told === toldContext) return;
    toldContext = told;
    input.setContext(context, items);
  }

  function light(): void {
    const e = env();
    const out: { target: Target; reason: HighlightReason }[] = [];
    if (inGame(e)) {
      const all = cards(e, model);
      const top = model.panels[model.panels.length - 1];
      const card = top?.kind === 'shortage' && top.of === 'stalls' ? stalls(e, model).find((c) => c.project === top.index) : all[top?.kind === 'shortage' ? top.index : 0];
      card?.chain.forEach((l, n) => { const target = placeOfLink(l); if (target) out.push({ target, reason: n === card.chain.length - 1 ? 'bindingLimit' : 'shortageChain' }); });
      const d = e.state.congress?.dispute;
      if (d) out.push({ target: { kind: 'order', order: d.order }, reason: 'disputed' });
      const terms = top?.kind === 'draft' ? top.terms.changes : top?.kind === 'amend' && top.terms.change ? [top.terms.change] : [];
      for (const c of terms) if (c.terms?.kind === 'kit' && c.terms.site !== null) out.push({ target: { kind: 'site', site: c.terms.site }, reason: 'draftChange' });
      for (const r of e.state.receipts) if (r.sent > r.received + r.receivedLate) out.push({ target: { kind: 'wagon', receipt: r.id, index: Math.max(0, Math.ceil(r.sent / 1000) - 1) }, reason: 'mismatch' });
      const under = page?.on?.target;
      if (under) out.push({ target: under, reason: 'cursor' });
      if (model.shown) out.push({ target: model.shown, reason: 'selected' });
      if (model.selection) out.push({ target: model.selection, reason: 'selected' });
      if (pinned) out.push({ target: pinned, reason: 'pinned' });
      out.push(...handLights(e, model, page?.on?.id ?? null));
      const table = { timetable: 'freight', weeks: 'weeks', kits: 'technique' } as const;
      view.overlay = model.screen in table ? table[model.screen as keyof typeof table] : model.overlay;
      view.selection = model.selection;
      view.mode = model.mode;
      alarms = alertsOf(e);
      view.alerts = alarms.map(({ key, kind, at, urgency }) => ({ key, kind, at, urgency }));
      if (view.focus === null) view.focus = { kind: 'site', site: e.scenario.seats[e.seat ?? 0]!.firstSite };
    } else { view.overlay = 'none'; view.selection = null; view.focus = null; view.mode = { kind: 'inspect' }; view.alerts = []; alarms = []; }
    view.still = model.settings.stillness;
    view.highlights = out;
  }

  /** What the strips and the open panel hide of the map. */
  function cover(): void {
    const box = (name: string): DOMRect | null => host.querySelector(name)?.getBoundingClientRect() ?? null;
    const framed = page !== null && host.querySelector('.ui.over') !== null;
    const [head, foot, leaf] = [box('.head'), box('.foot'), box('.leaf:not(.low)')];
    strips = framed && !model.shown ? { left: 0, right: 0, top: Math.round(head?.bottom ?? 0), bottom: Math.round(window.innerHeight - (foot?.top ?? window.innerHeight)) } : { left: 0, top: 0, right: 0, bottom: 0 };
    view.covered = framed && leaf ? { ...strips, right: Math.round(window.innerWidth - leaf.left) } : strips;
    // A thing that was clicked at the side would lie under its own panel. The camera brings it into the clear part.
    const at = framed && leaf && model.selection && JSON.stringify(model.selection) !== brought ? deps.renderer.project(model.selection) : null;
    if (at && leaf && at.x > leaf.left - 20) view.focus = model.selection;
    brought = framed && leaf ? JSON.stringify(model.selection) : '';
  }

  /** Pins and the card of the ghost follow the camera on every frame, without a new page. */
  function hang(): void {
    const boxes: Box[] = [];
    view.captionBoxes = boxes;
    if (model.screen !== 'map') return;
    const e = env();
    if (!inGame(e)) return;
    // From the globe a district is a few points wide, and words beside a pin would lie over the names of places.
    const far = deps.renderer.camera?.scale === 'globe';
    host.classList.toggle('far', far);
    const put = (el: HTMLElement | null, x: number, y: number): void => { if (el) { const to = `translate(${Math.round(x)}px,${Math.round(y)}px)`; if (el.style.transform !== to) el.style.transform = to; } };
    const all = [...host.querySelectorAll<HTMLElement>('[data-pin]')];
    pinWidths.clear();
    for (const el of all) pinWidths.set(el.dataset['pin']!, el.offsetWidth);
    for (const p of pins(e, alarms)) {
      const el = all.find((x) => x.dataset['pin'] === p.alarm.key);
      if (!el) continue;
      el.classList.toggle('left', p.facesLeft);
      el.classList.toggle('edge', p.edge !== null);
      el.style.setProperty('--stem', `${p.stem}px`);
      if (p.edge !== null) el.style.setProperty('--way', `${p.edge}deg`);
      put(el, p.left, p.at.y - 14);
      boxes.push({ left: p.left, right: p.right, top: p.at.y - 14, bottom: p.at.y + 14 });
      if (p.stem) boxes.push({ left: p.at.x - 2, right: p.at.x + 2, top: p.at.y + 14, bottom: p.at.y + 14 + p.stem });
    }
    const beside = (el: HTMLElement | null, at: ScreenPoint, gap: number): void => {
      if (!el) return;
      const [w, ht] = [el.offsetWidth, el.offsetHeight];
      put(el, at.x + gap + w > e.clear.right - 8 ? at.x - gap - w : at.x + gap, Math.max(e.clear.top + 8, Math.min(e.clear.bottom - ht - 8, at.y + 18)));
    };
    const card = host.querySelector<HTMLElement>('[data-ghost]');
    if (card) {
      const { mode } = model;
      const what = mode.kind === 'build' && mode.spot ? whatOf({ kind: 'building', building: mode.building, spot: mode.spot }) : mode.kind === 'line' && mode.place ? whatOf({ kind: 'line', work: mode.work, place: mode.place }) : null;
      const ground = what?.kind === 'building' ? what.spot.ground : what?.kind === 'line' && what.place.kind === 'ground' ? what.place.spot.ground : null;
      const cells = what && ground !== null ? cellsOf(e, what) : [];
      const seen = cells.flatMap((c) => e.projectCell(ground!, c.x, c.y) ?? []);
      const [a, b] = [cells[0], cells[1]].map((c) => c && e.projectCell(ground!, c.x, c.y));
      const ghost = boxOf(seen, a && b ? Math.hypot(a.x - b.x, a.y - b.y) / 2 + 6 : 40);
      const marks = all.map((el) => el.getBoundingClientRect());
      const to = cardAt({ w: card.offsetWidth, h: card.offsetHeight }, e.clear, [...(ghost ? [ghost] : []), boxOf([cursor], 22)!], marks, cursor);
      put(card, to.x, to.y);
    }
    const name = host.querySelector<HTMLElement>('[data-sign]');
    if (name && model.selection) {
      // From the globe the name of what is chosen stands at the foot, clear of the names of places.
      if (far) put(name, (e.clear.left + e.clear.right - name.offsetWidth) / 2, e.clear.bottom - name.offsetHeight - 14);
      else beside(name, deps.renderer.project(model.selection) ?? cursor, 18);
      boxes.push(boxAt(name));
    }
    put(host.querySelector('.cursor'), cursor.x, cursor.y);
  }

  const boxAt = (el: Element): Box => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left, top, right, bottom }; };
  const layerOf = (e: Env): VNode => {
    const byHand = input.device === 'mouse';
    const card = secretary(e, model, byHand);
    return h('div.ui.layer', { style: `--size:${model.settings.size}`, class: `${model.settings.size > 1 ? 'large' : ''} ${model.settings.stillness ? 'still' : ''}` }, card ? [h('i.ring', { 'data-at': card.at }), card.root] : null, ...tipViews(e, model, page?.all ?? [], byHand));
  };
  /** Lays the tooltips and the adviser's card beside what they are about, and takes away those that have lost it. */
  function lie(): void {
    const layer = host.children[1];
    if (!layer || layer.childElementCount === 0) return;
    const whole: Box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const keep: Box[] = [];
    const put = (el: HTMLElement, on: Box): void => {
      const size = { w: el.offsetWidth, h: el.scrollHeight + el.offsetHeight - el.clientHeight };
      const now = JSON.stringify([on, size, whole, keep]);
      if (el.dataset['lies'] !== now) {
        const to = besideOf(size, whole, on, keep);
        el.dataset['lies'] = now;
        el.style.transform = `translate(${to.x}px,${to.y}px)`;
        el.style.maxHeight = to.h < size.h ? `${to.h}px` : '';
      }
      keep.push(boxAt(el));
    };
    const ring = layer.querySelector<HTMLElement>('.ring');
    if (ring) {
      const on = host.children[0]!.querySelector(ring.dataset['at']!);
      const b = on && boxAt(on);
      const there = b !== null && b.right > b.left;
      layer.classList.toggle('alone', !there);
      if (b && there) {
        const style = `translate(${Math.round(b.left) - 3}px,${Math.round(b.top) - 3}px)`;
        if (ring.style.transform !== style) ring.style.transform = style;
        const [w, ht] = [`${Math.round(b.right - b.left) + 6}px`, `${Math.round(b.bottom - b.top) + 6}px`];
        if (ring.style.width !== w || ring.style.height !== ht) { ring.style.width = w; ring.style.height = ht; }
        put(layer.querySelector<HTMLElement>('.secretary')!, b);
      }
    }
    const papers = [...layer.querySelectorAll<HTMLElement>('.tip')];
    model.tips.forEach((tip, n) => {
      const paper = papers[n];
      const on = n === 0 ? anchor(tip.at) : papers[n - 1]?.querySelector(`[data-m="${tip.at.slice(2)}"]`);
      const b = on && boxAt(on);
      if (paper && b && b.right > b.left && b.bottom > 0 && b.top < window.innerHeight) put(paper, b);
      else if (model.tips.length > n) { model = { ...model, tips: model.tips.slice(0, n) }; dirty = true; }
    });
  }
  /** What a resting pointer opens, and what closes when it has gone. */
  function point(dt: number): void {
    const may = input.device === 'mouse' && !model.radial && !model.held && !model.shown && model.mode.kind === 'inspect' && model.panels[model.panels.length - 1]?.kind !== 'typing';
    if (!may) { pointer = { ...pointer, over: NOTHING, rested: 0 }; looked = ''; return; }
    const spot = `${cursor.x}:${cursor.y}:${drawn}`;
    const over = spot === looked ? pointer.over : alike(env(), model, bridged(tipAt(cursor), cursor, [...host.querySelectorAll('.tip')].map(boxAt), NEAR + 1), page?.all ?? []);
    looked = spot;
    pointer = attend(pointer, over, cursor, model.tips, dt);
    const tips = rest(model.tips, over, pointer, model.settings.tipWait);
    if (tips === model.tips) return;
    const before = model;
    model = noticed(env(), before, { ...model, tips }, []);
    dirty = true;
  }

  function draw(): void {
    const here = `${placeOf(model)}:${model.radial === null}`;
    if (here !== laidOn && model.tips.length > 0) model = { ...model, tips: [] };
    // Another page under a mouse that lies still is not a question.
    if (here !== laidOn) pointer = { ...pointer, still: cursor };
    laidOn = here;
    const e = env();
    page = buildPage(e, model);
    patch(host, 0, shown, page.root);
    shown = page.root;
    const layer = layerOf(e);
    patch(host, 1, laid, layer);
    laid = layer;
    drawn += 1;
    dirty = false;
    if (model.settings !== written.settings || model.setup.name !== written.name) { written = { settings: model.settings, name: model.setup.name }; writeSettings(written.settings, written.name); }
    // A place remembers the cell it opened on, so that the first move starts from what is lit.
    if (page.on && model.focus[page.place] !== page.on.id) model = { ...model, focus: { ...model.focus, [page.place]: page.on.id } };
    // The keys bring what they stand on into sight. A mouse is there already, and a list that moved under it would change what it points at.
    if (keyed(model)) anchor(model.tips[0]!.at)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    else if (input.device !== 'mouse') host.querySelector('.cell.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const field = host.querySelector<HTMLInputElement>('input.typed');
    if (field && document.activeElement !== field && deps.input.device !== 'gamepad') field.focus();
    const typing = model.panels[model.panels.length - 1];
    if (field && typing?.kind === 'typing' && field.value !== typing.value) field.value = typing.value;
    light();
    cover();
  }

  // Letters go straight into the field; everything else comes as intents.
  const typed = (e: Event): void => {
    const field = e.target;
    const top = model.panels[model.panels.length - 1];
    if (!(field instanceof HTMLInputElement) || top?.kind !== 'typing') return;
    model = { ...model, panels: [...model.panels.slice(0, -1), { ...top, value: field.value }] };
    dirty = true;
  };
  const typedKey = (e: KeyboardEvent): void => {
    if (!(e.target instanceof HTMLInputElement) || (e.key !== 'Enter' && e.key !== 'Escape')) return;
    e.stopPropagation(); e.preventDefault();
    const at = e.key === 'Enter' ? buildPage(env(), model).foci.find((f) => f.id === 'done') : undefined;
    const r = at?.confirm ? at.confirm(model) : { model: { ...model, panels: model.panels.slice(0, -1) } };
    model = r.model;
    r.effects?.forEach(run);
    dirty = true;
  };
  host.addEventListener('input', typed);
  host.addEventListener('keydown', typedKey);

  return {
    view,
    handle(intents) {
      view.nudge = { ...edge(), zoom: 0, turn: 0 };
      const push = (n: ViewState['nudge']): ViewState['nudge'] => { const k = model.settings.panSpeed; return { x: n.x * k, y: n.y * k, turn: n.turn * k, zoom: n.zoom }; };
      view.nudge = push(view.nudge);
      if (intents.length === 0) return [];
      const before = model;
      // The first frame of a movement counts as moving too.
      if (intents.some((i) => i.type === 'pointerMove') && (model.mode.kind === 'line' || model.mode.kind === 'build')) still = 0;
      const r = step(model, intents, env());
      model = r.model;
      if ((before.tips.length > 0 && model.tips.length === 0) || intents.some((i) => i.type === 'pointerDown')) pointer = silenced(pointer, tipAt(r.cursor));
      if (keyed(model) && model.tips[0] !== before.tips[0]) anchor(model.tips[0]!.at)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (model.mode !== before.mode) still = 0;
      if (r.cursor.x !== cursor.x || r.cursor.y !== cursor.y) { cursor = r.cursor; dirty ||= model.screen === 'map' && input.device !== 'mouse'; input.setCursor?.(cursor); }
      if (r.look) { view.focus = r.look.target; view.scale = r.look.scale; }
      { const e = edge(); view.nudge = push({ ...r.nudge, x: r.nudge.x || e.x, y: r.nudge.y || e.y }); }
      if (r.scale !== 0) {
        const scales = ['globe', 'region', 'district'] as const;
        view.scale = scales[Math.max(0, Math.min(2, scales.indexOf(view.scale) + r.scale))]!;
      }
      if (r.pin) pinned = r.pin;
      for (const s of new Set(r.sounds)) deps.audio.play(s);
      if (r.sounds.includes('refuse')) model.settings.buzz && deps.input.rumble(0.4, 0, 90);
      r.effects.forEach(run);
      if (model !== before || r.effects.length > 0 || r.pin) dirty = true;
      tellInput();
      return r.commands;
    },
    update(next, dt) {
      const was = frame;
      frame = next;
      if (next === null) {
        if (was !== null) { dirty = true; if (isSheet(model.screen) || model.screen === 'map' || model.screen === 'end') model = { ...model, screen: 'title', panels: [], held: null }; }
      } else {
        if (was === null && next.state.end) model = { ...model, screen: 'end' };
        for (const e of next.sessionEvents) {
          dirty = true;
          if (e.type === 'waitingFor') waitingFor = e.seats;
          else if (e.type === 'problem') fail(e.problem);
          else if (e.type === 'desync') problem = 'Your game and the host\'s no longer match. The host is sending its copy.';
          else if (e.type === 'resynced') { problem = null; changes += 1; }
        }
        for (const e of next.events) {
          if (e.type === 'commandRefused' && e.seat === next.localSeat) model = { ...model, notice: REFUSED[e.reason] };
          // The session opens on its own sheet; the table stays on whatever each player was reading.
          if (e.type === 'phaseChanged' && e.phase === 'congress') model = OVER_GAME.includes(model.screen) ? { ...model, from: 'congress' } : { ...model, screen: 'congress', panels: [], held: null, notice: null };
          if (e.type === 'roundAdvanced') model = { ...model, news: [] };
          if (e.type === 'gameEnded') model = { ...model, settings: { ...model.settings, adviser: { ...model.settings.adviser, done: true } }, screen: 'end', panels: [], held: null, notice: null };
        }
        if (word > 0 && (word -= dt) <= 0 && model.notice === SAVED) { model = { ...model, notice: null }; dirty = true; }
        if (session) tellSaved(autosaver.frame(next, session, model.settings.autosave, next.state.clock.turn === turn && next.events.length === 0 && !dirty));
        if (next.state.clock.turn !== turn || next.events.length > 0 || was?.state !== next.state) {
          turn = next.state.clock.turn;
          dirty = true;
          // The state changes in place, so what a preview rests on is read once a turn and compared.
          const s = next.state;
          const now = JSON.stringify([s.clock.round, s.clock.stage, s.planned, s.orders, s.services, s.sites, s.groups, s.goods, s.pledges, s.congress, s.kits, s.receipts.length, s.reported, s.works && { ...s.works, trains: null }, s.conditions, s.shortages, s.commonRules]);
          if (now !== plan || was?.state !== next.state) {
            plan = now; changes += 1;
            const e = env();
            if (inGame(e)) model = lookAgain(model, e);
          }
          const e = env();
          const fresh = inGame(e) && next.events.length > 0 ? newsOf(e, model, next.events) : [];
          if (fresh.length > 0) model = { ...model, news: addNews(model.news, fresh) };
          if (session?.role === 'offline' && inGame(e) && e.state.clock.speed > 0 && fresh.some((n) => model.settings.tell[n.kind] === 'pause')) session.send(command(e, { type: 'setSpeed', speed: 0 }));
          if (fresh.some((n) => n.slip)) deps.audio.play('paper');
        }
      }
      if (told) {
        told = false;
        dirty = true;
        const e = env();
        if (inGame(e)) model = lookAgain(model, e);
      }
      const labels = `${deps.input.device}:${deps.input.padFamily}`;
      if (labels !== toldLabels) { toldLabels = labels; dirty = true; host.dataset['device'] = deps.input.device; }
      // Once the hand rests, what it holds is tried in the simulation, once for each place.
      if (still < CALM) { still += 1; const e = env(); if (still === CALM && inGame(e) && (model.mode.kind === 'line' || model.mode.kind === 'build')) { model = lookAgain(model, e); dirty = true; } }
      point(dt);
      if (dirty) draw();
      hang();
      lie();
      tellInput();
    },
    get fps() { return model.settings.fps; },
    get holds() { return session?.role === 'offline' && waits(model); },
    dispose() {
      disposed = true;
      window.removeEventListener('pagehide', closing);
      for (const type of ['focus', 'blur'] as const) window.removeEventListener(type, front);
      for (const type of ['mouseenter', 'mouseleave'] as const) document.documentElement.removeEventListener(type, gone);
      lobby?.leave();
      leaveLobby();
      host.remove();
    },
  };
};
