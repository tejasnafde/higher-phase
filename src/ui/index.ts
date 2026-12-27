import type { InputContext } from '../shared/input';
import type { Frame, Lobby, SaveFile, Session, SessionProblem } from '../shared/net';
import type { SeatId } from '../shared/ids';
import type { CreateUi, GameUi } from '../shared/ui';
import type { HighlightReason, ScreenPoint, Target, ViewState } from '../shared/view';
import type { ShortageLink } from '../shared/state';
import { patch } from './dom';
import { cards } from './look';
import { inGame, openingModel, type Effect, type Env, type Hit, type Model } from './model';
import { buildPage, isSheet, radialItems, type Page } from './page';
import { readSaves, rowOf, writeSaves } from './saves';
import { step } from './step';
import { PROBLEM, REFUSED } from './words';
import type { VNode } from './vnode';
import './ui.css';

/** Members the input branch adds. They are used where they exist. */
interface LaterInput { setContext(context: InputContext, radialItems?: number): void; setCursor?(at: ScreenPoint): void }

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

export const createUi: CreateUi = (root, deps): GameUi => {
  const input = deps.input as typeof deps.input & LaterInput;
  const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 } };
  let model: Model = openingModel();
  let frame: Frame | null = null;
  let session: Session | null = null;
  let lobby: Lobby | null = null;
  let stopLobby: (() => void)[] = [];
  let problem: string | null = null;
  let waitingFor: readonly SeatId[] = [];
  let cursor: ScreenPoint = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let saves: SaveFile[] = readSaves();
  let pinned: Target | null = null;
  let turn = -1;
  let changes = 0;
  let plan = '';
  let shown: VNode | null = null;
  let page: Page | null = null;
  let dirty = true;
  let disposed = false;
  let toldContext = '';
  let toldLabels = '';

  const host = document.createElement('div');
  host.className = 'ui-host';
  root.append(host);

  const hit = (at: ScreenPoint): Hit | null => {
    const el = document.elementFromPoint(at.x, at.y);
    if (!el || !host.contains(el)) return null;
    const cell = el.closest('[data-f]')?.getAttribute('data-f');
    if (cell) return { cell, step: Number(el.closest('[data-step]')?.getAttribute('data-step') ?? 0) as -1 | 0 | 1 };
    if (el.closest('.leaf')) return { paper: 'panel' };
    return el.closest('.sheet, .head, .foot') ? { paper: 'page' } : null;
  };
  const env = (): Env => ({
    scenario: frame?.scenario ?? null, state: frame?.state ?? null, seat: frame?.localSeat ?? null, epoch: `${changes}`, sim: deps.sim,
    label: (i) => deps.input.label(i), scenarioKeys: deps.scenarioKeys, findScenario: deps.findScenario, lobby,
    saves: saves.map((s) => rowOf(s, deps.findScenario)), problem, waitingFor, hit, cursor,
    pick: (at) => deps.renderer.pick(at), pickToward: (at, d) => deps.renderer.pickToward(at, d),
  });

  const fail = (p: SessionProblem): void => { problem = PROBLEM[p]; dirty = true; };
  /** What a room's promise was refused with, if it is one of ours. */
  const failWith = (e: unknown): void => {
    const word = e instanceof Error ? e.message : String(e);
    if (word in PROBLEM) fail(word as SessionProblem); else { problem = 'The room could not be opened.'; dirty = true; console.error(e); }
    model = { ...model, notice: null };
  };
  function begin(next: Session): void {
    session = next;
    frame = null; turn = -1; plan = ''; changes += 1; problem = null; waitingFor = [];
    const { settings, setup } = model;
    model = { ...openingModel(next.localSeat), settings, setup, screen: 'plan' };
    dirty = true;
    deps.onSession(next);
  }
  function leaveLobby(): void {
    for (const stop of stopLobby) stop();
    stopLobby = [];
    lobby = null;
  }
  function enter(l: Lobby): void {
    if (disposed) { l.leave(); return; }
    leaveLobby();
    lobby = l;
    problem = null;
    stopLobby = [
      l.onChange(() => { dirty = true; }),
      l.onStart((s) => { leaveLobby(); begin(s); }),
      l.onError((p) => { leaveLobby(); fail(p); }),
    ];
    model = { ...model, screen: 'lobby', panels: [], notice: null };
    dirty = true;
  }
  /** The room opens later. If the player has gone on to something else by then, it is left again. */
  function room(opening: Promise<Lobby>): void {
    const from = model.screen;
    problem = null;
    opening.then((l) => { if (model.screen === from && session === null) enter(l); else l.leave(); }, failWith);
  }
  function run(e: Effect): void {
    switch (e.type) {
      case 'playOffline': {
        const scenario = deps.findScenario(e.scenarioKey);
        if (scenario) begin(deps.net.playOffline({ scenario, seed: Math.floor(Math.random() * 2 ** 32), seat: e.seat, line: e.line }));
        break;
      }
      case 'host': {
        const save = e.save === null ? null : saves[e.save] ?? null;
        room(deps.net.hostLobby(e.name, save?.replay.scenario.key ?? e.scenarioKey, save));
        break;
      }
      case 'join': room(/[.:]/.test(e.code) ? deps.net.joinDirect(e.code, e.name) : deps.net.joinLobby(e.code, e.name)); break;
      case 'resume': {
        const save = saves[e.save];
        if (!save) break;
        const seat = save.replay.seats.find((s) => !s.bot) ?? save.replay.seats[0];
        try { if (seat) begin(deps.net.resumeOffline(save, seat.seat)); } catch (error) { console.error(error); fail('saveUnreadable'); }
        break;
      }
      case 'save':
        if (!session) break;
        saves = [session.save(e.name), ...saves];
        model = { ...model, notice: writeSaves(saves) ? `Saved as "${e.name}".` : 'This machine would not keep the save.' };
        break;
      case 'eraseSave': saves = saves.filter((_, n) => n !== e.save); writeSaves(saves); break;
      case 'lobby': if (lobby) e.act(lobby); break;
      case 'leaveLobby': lobby?.leave(); leaveLobby(); break;
      case 'settings': for (const part of ['master', 'score', 'effects'] as const) deps.audio.setVolume(part, e.settings[part] / 10); break;
      case 'quit': session = null; frame = null; problem = null; waitingFor = []; deps.onQuit(); break;
    }
  }

  /** Says to the input what the player is doing, once each time it changes. */
  function tellInput(): void {
    const top = model.panels[model.panels.length - 1];
    const e = env();
    const context: InputContext = model.radial ? 'radial' : top?.kind === 'typing' ? 'text' : model.screen === 'map' && !top ? 'map' : 'sheet';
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
      const card = all[top?.kind === 'shortage' ? top.index : 0];
      card?.chain.forEach((l, n) => { const target = placeOfLink(l); if (target) out.push({ target, reason: n === card.chain.length - 1 ? 'bindingLimit' : 'shortageChain' }); });
      const d = e.state.congress?.dispute;
      if (d) out.push({ target: { kind: 'order', order: d.order }, reason: 'disputed' });
      const terms = top?.kind === 'draft' ? top.terms.changes : top?.kind === 'amend' && top.terms.change ? [top.terms.change] : [];
      for (const c of terms) if (c.terms?.kind === 'kit' && c.terms.site !== null) out.push({ target: { kind: 'site', site: c.terms.site }, reason: 'draftChange' });
      for (const r of e.state.receipts) if (r.sent > r.received + r.receivedLate) out.push({ target: { kind: 'wagon', receipt: r.id, index: Math.max(0, Math.ceil(r.sent / 1000) - 1) }, reason: 'mismatch' });
      const cell = page?.on?.target ?? model.selection;
      if (cell) out.push({ target: cell, reason: 'cursor' });
      if (pinned) out.push({ target: pinned, reason: 'pinned' });
      view.overlay = model.screen === 'timetable' ? 'freight' : model.screen === 'weeks' ? 'weeks' : model.screen === 'kits' ? 'technique' : card ? 'needs' : 'none';
      view.selection = model.selection;
      view.focus = page?.on?.target ?? model.selection ?? view.focus;
      if (view.focus === null && e.seat !== null) view.focus = { kind: 'site', site: e.scenario.seats[e.seat]!.firstSite };
    } else { view.overlay = 'none'; view.selection = null; view.focus = null; }
    view.highlights = out;
  }

  function draw(): void {
    page = buildPage(env(), model);
    patch(host, 0, shown, page.root);
    shown = page.root;
    dirty = false;
    // A place remembers the cell it opened on, so that the first move starts from what is lit.
    if (page.on && model.focus[page.place] !== page.on.id) model = { ...model, focus: { ...model.focus, [page.place]: page.on.id } };
    host.querySelector('.cell.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const field = host.querySelector<HTMLInputElement>('input.typed');
    if (field && document.activeElement !== field && deps.input.device !== 'gamepad') field.focus();
    const typing = model.panels[model.panels.length - 1];
    if (field && typing?.kind === 'typing' && field.value !== typing.value) field.value = typing.value;
    light();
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
      view.nudge = { x: 0, y: 0, zoom: 0, turn: 0 };
      if (intents.length === 0) return [];
      const before = model;
      const r = step(model, intents, env());
      model = r.model;
      if (r.cursor.x !== cursor.x || r.cursor.y !== cursor.y) { cursor = r.cursor; dirty ||= model.screen === 'map'; input.setCursor?.(cursor); }
      view.nudge = r.nudge;
      if (r.scale !== 0) {
        const scales = ['globe', 'region', 'district'] as const;
        view.scale = scales[Math.max(0, Math.min(2, scales.indexOf(view.scale) + r.scale))]!;
      }
      if (r.pin) pinned = r.pin;
      for (const s of new Set(r.sounds)) deps.audio.play(s);
      if (r.sounds.includes('refuse')) deps.input.rumble(0.4, 0, 90);
      r.effects.forEach(run);
      if (model !== before || r.effects.length > 0 || r.pin) dirty = true;
      tellInput();
      return r.commands;
    },
    update(next) {
      const was = frame;
      frame = next;
      if (next === null) {
        if (was !== null) { dirty = true; if (isSheet(model.screen) || model.screen === 'map' || model.screen === 'end') model = { ...model, screen: 'title', panels: [], held: null }; }
      } else {
        for (const e of next.sessionEvents) {
          dirty = true;
          if (e.type === 'waitingFor') waitingFor = e.seats;
          else if (e.type === 'problem') fail(e.problem);
          else if (e.type === 'desync') problem = 'The games have drifted apart. The host is sending its own.';
          else if (e.type === 'resynced') { problem = null; changes += 1; }
        }
        for (const e of next.events) {
          if (e.type === 'commandRefused' && e.seat === next.localSeat) model = { ...model, notice: REFUSED[e.reason] };
          // The session opens on its own sheet; the table stays on whatever each player was reading.
          if (e.type === 'phaseChanged' && e.phase === 'congress') model = { ...model, screen: 'congress', panels: [], held: null, notice: null };
          if (e.type === 'gameEnded') model = { ...model, screen: 'end', panels: [], held: null, notice: null };
        }
        if (next.state.clock.turn !== turn || next.events.length > 0 || was?.state !== next.state) {
          turn = next.state.clock.turn;
          dirty = true;
          // The state changes in place, so what a preview rests on is read once a turn and compared.
          const s = next.state;
          const now = JSON.stringify([s.clock.round, s.clock.stage, s.planned, s.orders, s.services, s.sites, s.groups, s.goods, s.pledges, s.congress, s.kits, s.receipts.length, s.reported]);
          if (now !== plan || was?.state !== next.state) { plan = now; changes += 1; }
        }
      }
      const labels = `${deps.input.device}:${deps.input.padFamily}`;
      if (labels !== toldLabels) { toldLabels = labels; dirty = true; host.dataset['device'] = deps.input.device; }
      if (dirty) draw();
      tellInput();
    },
    dispose() {
      disposed = true;
      lobby?.leave();
      leaveLobby();
      host.remove();
    },
  };
};
