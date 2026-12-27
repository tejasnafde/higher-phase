// Serves one dev page: a condition, a seat, and the real interface on top of a
// stand-in for the simulation.
import { createUi } from '..';
import type { LineId, SeatId } from '../../shared/ids';
import type { Frame, Lobby, LobbySeat, NetApi, PeerId, Session } from '../../shared/net';
import { findScenario, SCENARIOS } from '../../shared/scenarios';
import { fakeApply, fakeSim } from './fake';
import type { Condition } from './conditions';
import { devInput } from './input';

const later = (): never => { throw new Error('The dev pages keep no saves and reach no network.'); };

/** A room with one guest in it and no network behind it. */
function room(name: string, key: string, begin: (seat: SeatId) => Session): Lobby {
  const self = 'here' as PeerId;
  const s = findScenario(key)!;
  const seats: LobbySeat[] = s.seats.map((x, n) => ({ seat: x.id, peer: n === 2 ? 'guest' as PeerId : null, name: n === 2 ? 'Nadezhda' : '', line: x.openingLine, ready: n === 2 }));
  let changed = (): void => {}; let started = (_: Session): void => {};
  const mine = (): LobbySeat | undefined => seats.find((x) => x.peer === self);
  const edit = (x: LobbySeat | undefined, to: Partial<LobbySeat>): void => { if (x) Object.assign(x, to); changed(); };
  return {
    code: 'K7RM2', selfId: self, hostId: self, scenarioKey: key, seats, watching: [],
    onChange(cb) { changed = cb; return () => {}; }, onStart(cb) { started = cb; return () => {}; }, onError: () => () => {},
    takeSeat(seat) { edit(mine(), { peer: null, name: '', ready: false }); if (seat !== null) edit(seats.find((x) => x.seat === seat), { peer: self, name }); },
    setLine(line: LineId) { edit(mine(), { line }); }, setReady(ready) { edit(mine(), { ready }); }, setScenario() {},
    start() { started(begin(mine()?.seat ?? s.seats[0]!.id)); }, leave() {},
  };
}

export function bench(conditions: Condition[], first: { screen: string }): void {
  const query = new URLSearchParams(location.search);
  const input = devInput();
  let frame: Frame | null = null;
  let current: Session | null = null;

  const open = (key: string, seat: number): Session => {
    const c = conditions.find((x) => x.key === key) ?? conditions[0]!;
    const { scenario, state } = c.make(seat as SeatId);
    const began: Frame = { scenario, state, events: state.end ? [{ type: 'gameEnded', end: state.end }] : [], sessionEvents: [], localSeat: seat as SeatId, alpha: 0 };
    let next: Frame | null = began;
    return {
      role: 'offline', localSeat: seat as SeatId,
      send(command) { fakeApply(state, scenario, command); state.clock.turn += 1; },
      update() { frame = next ?? { ...began, events: [] }; next = null; return frame; },
      replay: later, save: later, dispose() { frame = null; },
    };
  };
  const net: NetApi = { playOffline: (o) => open(conditions[0]!.key, o.seat), resumeOffline: later, hostLobby: async (name, key) => room(name, key, (seat) => open(conditions[0]!.key, seat)), joinLobby: async (_, name) => room(name, SCENARIOS[0]!.key, (seat) => open(conditions[0]!.key, seat)), joinDirect: async () => later() };
  const ui = createUi(document.getElementById('ui')!, {
    net, sim: fakeSim, input, audio: { play() {}, setVolume() {} },
    renderer: { pick: (at) => ({ target: null, snap: at }), pickToward: (at, d) => ({ target: null, snap: { x: at.x + Math.sin((d * Math.PI) / 180) * 60, y: at.y - Math.cos((d * Math.PI) / 180) * 60 } }), project: () => null },
    findScenario, scenarioKeys: SCENARIOS.map((s) => s.key), onSession(s) { current = s; }, onQuit() { current = null; },
  });

  // Choices for the reviewer, outside the interface.
  const bar = document.querySelector<HTMLFormElement>('.dev')!;
  if (query.has('bare')) document.body.classList.add('bare');
  const pick = (name: string, options: [string, string][], now: string): void => {
    const el = document.createElement('select');
    el.name = name;
    for (const [value, text] of options) el.add(new Option(text, value, false, value === now));
    el.addEventListener('change', () => { query.set(name, el.value); location.search = query.toString(); });
    const label = document.createElement('label');
    label.append(`${name} `, el);
    bar.append(label);
  };
  const key = query.get('condition') ?? conditions[0]!.key;
  const seat = Number(query.get('seat') ?? 1);
  pick('condition', conditions.map((c) => [c.key, c.name]), key);
  pick('seat', findScenario(SCENARIOS[0]!.key)!.seats.map((s) => [String(s.id), s.name]), String(seat));

  if (!query.has('title')) {
    // The same way in as a player's: title, seat, begin.
    ui.update(null, 0);
    const press = (n: number, dir: 'up' | 'down' = 'down'): void => { for (let i = 0; i < n; i++) ui.handle([{ type: 'navigate', direction: dir }]); };
    ui.handle([{ type: 'confirm' }]); ui.update(null, 0); press(9); ui.handle([{ type: 'confirm' }]);
    current = open(key, seat);
    const order = ['map', 'plan', 'timetable', 'weeks', 'kits', 'congress', 'minutes'];
    ui.update(current.update(0), 0);
    if (!frame!.state.end) { const at = order.indexOf(query.get('sheet') ?? first.screen); for (let i = 1; i < at; i++) ui.handle([{ type: 'page', by: 1 }]); if (at === 0) ui.handle([{ type: 'page', by: -1 }]); }
  }
  let last = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const c of ui.handle(input.poll(dt))) { console.info('sent', c); current?.send(c); }
    ui.update(current?.update(dt) ?? null, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
