// dev/net.html: the net module alone, over a real room server, with the fake sim.
import type { Command } from '../../shared/commands';
import type { LineId, SeatId } from '../../shared/ids';
import { type Lobby, NetError, type SaveFile, type Session, type SessionEvent, type SessionProblem } from '../../shared/net';
import type { Scenario } from '../../shared/scenario';
import { findScenario, SCENARIOS } from '../../shared/scenarios';
import type { CreateSim, Sim } from '../../shared/sim';
import { createNet } from '../index';
import { createFakeSim } from './fake-sim';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const SAVE_KEY = 'higher-phase.dev.save';
const WORDS: Record<SessionProblem, string> = {
  roomNotFound: 'There is no room with that code.',
  roomFull: 'The room is full.',
  cannotConnect: 'The host does not answer.',
  signallingDown: 'The room server cannot be reached. Is it running?',
  versionDiffers: 'The other side runs another version of the game.',
  olderThanHost: 'The host runs a newer version of the game.',
  newerThanHost: 'The host runs an older version of the game.',
  saveOtherVersion: 'The save is from another version of the game.',
  saveUnreadable: 'The save is damaged.',
  hostLost: 'The host has gone.',
  removed: 'You no longer hold a seat here.',
};

// To cut the line, this page keeps hold of every connection the module makes.
let cut = false;
const sockets = new Set<WebSocket>();
const channels = new Set<RTCDataChannel>();
const RealSocket = window.WebSocket;
window.WebSocket = class extends RealSocket {
  constructor(url: string | URL) {
    // Port 9 answers nobody.
    super(cut ? 'ws://127.0.0.1:9' : url);
    sockets.add(this);
  }
};
const makeChannel = RTCPeerConnection.prototype.createDataChannel;
RTCPeerConnection.prototype.createDataChannel = function (...args): RTCDataChannel {
  const channel = makeChannel.apply(this, args);
  channels.add(channel);
  return channel;
};

let sim: Sim | null = null;
let lobby: Lobby | null = null;
let session: Session | null = null;
let names = new Map<SeatId, string>();

const query = new URLSearchParams(location.search);
$<HTMLInputElement>('server').value = query.get('server') ?? `ws://${location.hostname || '127.0.0.1'}:8787`;
$<HTMLInputElement>('name').value = query.get('name') ?? '';
$<HTMLInputElement>('code').value = query.get('code') ?? '';

function show(which: 'door' | 'lobby' | 'game'): void {
  for (const id of ['door', 'lobby', 'game']) $(id).hidden = id !== which;
}
function complain(err: unknown): void {
  $('problem').textContent = err instanceof NetError ? WORDS[err.problem] : String(err);
}
/** The fake sim, with its hash noted at the same turns in every tab, so that they can be compared by eye. */
let hash = '';
const watched: CreateSim = (scenario, seed) => {
  const made = createFakeSim(scenario, seed);
  const step = made.step.bind(made);
  made.step = (commands) => {
    const events = step(commands);
    const { turn } = made.state.clock;
    if (turn % 25 === 0) hash = `${made.hash().toString(16).padStart(8, '0')} at ${turn}`;
    return events;
  };
  return (sim = made);
};
function readSave(): SaveFile | null {
  const text = localStorage.getItem(SAVE_KEY);
  return text ? (JSON.parse(text) as SaveFile) : null;
}

async function enter(open: (net: ReturnType<typeof createNet>, name: string) => Promise<Lobby>): Promise<void> {
  $('problem').textContent = '';
  const net = createNet(watched, findScenario, { signalUrl: $<HTMLInputElement>('server').value });
  const buttons = document.querySelectorAll<HTMLButtonElement>('#door button');
  buttons.forEach((b) => (b.disabled = true));
  try {
    lobby = await open(net, $<HTMLInputElement>('name').value);
    lobby.onError((problem) => {
      show('door');
      complain(new NetError(problem));
    });
    lobby.onChange(drawLobby);
    show('lobby');
    drawLobby();
    lobby.onStart(begin);
  } catch (err) {
    complain(err);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
    $<HTMLButtonElement>('resume').disabled = readSave() === null;
  }
}

function cell(row: HTMLElement, content: string | Node): void {
  const td = document.createElement('td');
  td.append(content);
  row.append(td);
}
function button(text: string, click: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'plain';
  b.textContent = text;
  b.onclick = click;
  return b;
}

function drawLobby(): void {
  if (!lobby || session) return;
  const room = lobby;
  const scenario = findScenario(room.scenarioKey) as Scenario;
  const mine = room.seats.find((s) => s.peer === room.selfId);
  const host = room.selfId === room.hostId;
  $('shown').textContent = room.code;
  $('seats').replaceChildren(...room.seats.map((s) => {
    const row = document.createElement('tr');
    row.className = s === mine ? 'mine' : '';
    cell(row, scenario.seats[s.seat]?.name ?? '');
    cell(row, s.peer ? s.name : 'a bot');
    if (s === mine) {
      const pick = document.createElement('select');
      pick.setAttribute('aria-label', 'Your line');
      pick.append(...scenario.lines.map((l) => new Option(l.name, String(l.id), false, l.id === s.line)));
      pick.onchange = () => room.setLine(Number(pick.value) as LineId);
      cell(row, pick);
    } else {
      cell(row, scenario.lines[s.line]?.name ?? '');
    }
    cell(row, s.peer === null ? '' : s.ready ? 'yes' : 'not yet');
    cell(row, s === mine ? button('Stand up', () => room.takeSeat(null)) : s.peer ? '' : button('Sit down', () => room.takeSeat(s.seat)));
    return row;
  }));
  $('watching').textContent = room.watching.length > 0 ? `Without a seat: ${room.watching.map((w) => w.name).join(', ')}` : '';
  const ready = $<HTMLButtonElement>('ready');
  ready.hidden = host;
  ready.disabled = !mine;
  ready.textContent = mine?.ready ? 'Not ready after all' : 'Ready';
  ready.onclick = () => room.setReady(!mine?.ready);
  const start = $<HTMLButtonElement>('start');
  start.hidden = !host;
  start.disabled = room.seats.some((s) => s.peer !== null && s !== mine && !s.ready);
}

function begin(next: Session): void {
  session = next;
  show('game');
  $('events').replaceChildren();
  $('log').replaceChildren();
}

function note(list: string, at: string, text: string, bad = false): void {
  const li = document.createElement('li');
  li.className = bad ? 'bad' : '';
  const when = document.createElement('span');
  when.textContent = at;
  const what = document.createElement('span');
  what.textContent = text;
  li.append(when, what);
  $(list).prepend(li);
  while ($(list).childElementCount > 200) $(list).lastElementChild!.remove();
}

function tell(e: SessionEvent, turn: number, seatName: (s: SeatId | null) => string): void {
  const at = `turn ${turn}`;
  if (e.type === 'peerJoined') note('events', at, `${seatName(e.seat)} is played by a person again`);
  else if (e.type === 'peerLeft') note('events', at, `${seatName(e.seat)} has lost its player; a bot holds the seat`, true);
  else if (e.type === 'hostChanged') note('events', at, e.host === lobby?.selfId ? 'You now order the turns' : 'Another peer now orders the turns');
  else if (e.type === 'desync') note('events', at, `The worlds differed after turn ${e.turn}`, true);
  else if (e.type === 'resynced') note('events', at, `The world was taken over from the host at turn ${e.turn}`);
  else if (e.type === 'problem') note('events', at, WORDS[e.problem], true);
  else if (e.seats.length > 0) note('events', at, `Waiting for ${e.seats.map(seatName).join(', ')}`, true);
  $('wait').hidden = e.type === 'waitingFor' ? e.seats.length === 0 : $('wait').hidden;
  if (e.type === 'waitingFor' && e.seats.length > 0) $('wait').textContent = `The game waits for ${e.seats.map(seatName).join(', ')}`;
}

let logged = 0;
let drawnAt = 0;
function frame(now: number, dt: number): void {
  if (!session || !lobby) return;
  const { state, scenario, localSeat, sessionEvents } = session.update(dt);
  const seatName = (s: SeatId | null): string => (s === null ? 'A guest without a seat' : scenario.seats[s]?.name ?? '');
  for (const e of sessionEvents) tell(e, state.clock.turn, seatName);
  if (now - drawnAt < 200) return;
  drawnAt = now;
  const { turn, round, speed } = state.clock;
  $('who').textContent = `${localSeat === null ? 'Watching' : seatName(localSeat)}, ${session.role === 'host' ? 'ordering the turns' : 'following'}`;
  $('turn').textContent = String(turn);
  $('round').textContent = speed === 0 ? `${round}, paused` : String(round);
  $('hash').textContent = hash || 'after 25 turns';
  $('route').textContent = route();
  const replay = session.replay();
  if (replay.log.length < logged) logged = 0;
  for (const t of replay.log.slice(logged)) for (const c of t.commands) note('log', `turn ${t.turn}`, describe(c, seatName));
  logged = replay.log.length;
  for (const p of session.save('').players ?? []) names.set(p.seat, p.name);
  const host = session.role === 'host';
  const key = JSON.stringify([state.seats.map((s) => s.control), [...names], host, localSeat]);
  if ($('held').dataset.key === key) return;
  $('held').dataset.key = key;
  $('held').replaceChildren(...state.seats.map((s) => {
    const row = document.createElement('tr');
    row.className = s.id === localSeat ? 'mine' : '';
    const name = names.get(s.id) || 'a person';
    cell(row, seatName(s.id));
    cell(row, s.control === 'player' ? name : s.control === 'botHolding' ? `a bot, until ${name} is back` : 'a bot');
    const give = (control: 'player' | 'bot') => () =>
      session?.send({ seat: localSeat ?? s.id, round, type: 'setControl', target: s.id, control });
    cell(row, !host || s.id === localSeat ? '' : s.control === 'player' ? button('Give to a bot', give('bot')) : s.control === 'bot' ? button('Give to a guest', give('player')) : '');
    return row;
  }));
}
function route(): string {
  if (session?.role === 'host') return 'here';
  return [...channels].some((c) => c.readyState === 'open') ? 'direct' : [...sockets].some((s) => s.readyState === 1) ? 'relay' : 'none';
}
function describe(c: Command, seatName: (s: SeatId) => string): string {
  if (c.type === 'changeLine') return `${seatName(c.seat)}: ${c.reason}`;
  if (c.type === 'setSpeed') return `${seatName(c.seat)} sets the clock to speed ${c.speed}`;
  if (c.type === 'setControl') return `${seatName(c.target)} goes to ${{ player: 'a person', bot: 'a bot', botHolding: 'a bot that holds the seat' }[c.control]}`;
  return `${seatName(c.seat)}: ${c.type}`;
}

const act = (make: (seat: SeatId, round: number) => Command): void => {
  if (session && session.localSeat !== null && sim) session.send(make(session.localSeat, sim.state.clock.round));
};
const setSpeed = (speed: number) => () => act((seat, round) => ({ seat, round, type: 'setSpeed', speed }));

$('host').onclick = () => void enter((net, name) => net.hostLobby(name, SCENARIOS[0]!.key, null));
$('resume').onclick = () => void enter((net, name) => net.hostLobby(name, '', readSave()));
$<HTMLButtonElement>('resume').disabled = readSave() === null;
$('join').onclick = () => void enter((net, name) => net.joinLobby($<HTMLInputElement>('code').value, name));
$('start').onclick = () => lobby?.start();
$('leave').onclick = $('quit').onclick = () => {
  lobby?.leave();
  session?.dispose();
  lobby = session = null;
  logged = 0;
  names = new Map();
  hash = '';
  $('wait').hidden = true;
  $('held').dataset.key = '';
  $<HTMLButtonElement>('resume').disabled = readSave() === null;
  show('door');
};
$<HTMLFormElement>('say').onsubmit = (e) => {
  e.preventDefault();
  const reason = $<HTMLInputElement>('words').value.trim();
  if (reason) act((seat, round) => ({ seat, round, type: 'changeLine', line: 0 as LineId, reason }));
  $<HTMLInputElement>('words').value = '';
};
$('pause').onclick = setSpeed(0);
$('run').onclick = setSpeed(1);
$('fast').onclick = setSpeed(3);
$('cut').onclick = () => {
  cut = true;
  $<HTMLButtonElement>('cut').disabled = true;
  channels.forEach((c) => c.close());
  sockets.forEach((s) => s.close());
  setTimeout(() => {
    cut = false;
    $<HTMLButtonElement>('cut').disabled = false;
  }, 12_000);
};
$('spoil').onclick = () => {
  if (sim) sim.state.rng ^= 1;
};
$('save').onclick = () => {
  if (!session) return;
  const save = session.save(`Turn ${session.replay().turns}`);
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  $('saved').textContent = `Saved at turn ${save.replay.turns}, ${Math.ceil(JSON.stringify(save).length / 1024)} kB`;
};

let last = performance.now();
function loop(now: number): void {
  // As in src/main.ts.
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  frame(now, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
