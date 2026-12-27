// Serves one dev page: a condition, a seat, and the real interface on top of the
// simulation, or of a stand-in where the condition has none.
import { createUi } from '..';
import type { LineId, SeatId } from '../../shared/ids';
import type { SimEvent } from '../../shared/events';
import type { Frame, Lobby, LobbySeat, NetApi, PeerId, Session } from '../../shared/net';
import { findScenario, SCENARIOS } from '../../shared/scenarios';
import { TURN_MS } from '../../shared/constants';
import type { Command } from '../../shared/commands';
import { fakeApply, fakeSim } from './fake';
import { simApi } from './world';
import type { Condition } from './conditions';
import { createFlat } from './flat';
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
  const canvas = document.querySelector('canvas');
  const flat = createFlat(canvas, { width: innerWidth, height: innerHeight });
  const fit = (): void => flat.resize(innerWidth, innerHeight, devicePixelRatio);
  fit();
  addEventListener('resize', fit);
  const query = new URLSearchParams(location.search);
  const input = devInput();
  let frame: Frame | null = null;
  let current: Session | null = null;

  const open = (key: string, seat: number): Session => {
    const c = conditions.find((x) => x.key === key) ?? conditions[0]!;
    const { scenario, state, sim } = c.make(seat as SeatId);
    if (sim) {
      // As the session of src/net does it: turns on the clock, and commands with the next turn. ?still turns only for a command.
      let queue: Command[] = []; let waited = 0;
      return {
        role: 'offline', localSeat: seat as SeatId, send(command) { queue.push(command); },
        update(dt) {
          waited += query.has('still') && queue.length === 0 ? 0 : dt * 1000;
          const events: SimEvent[] = [];
          while (waited >= TURN_MS || (query.has('still') && queue.length > 0)) { waited = Math.max(0, waited - TURN_MS); const now = queue; queue = []; events.push(...sim.step(now)); }
          frame = { scenario, state: sim.state, events, sessionEvents: [], localSeat: seat as SeatId, alpha: Math.min(1, waited / TURN_MS) };
          return frame;
        },
        replay: later, save: later, dispose() { frame = null; },
      };
    }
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
    net, sim: conditions.some((c) => c.make(0 as SeatId).sim) ? simApi : fakeSim, input, audio: { play() {}, setVolume() {} },
    renderer: flat,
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
  pick('seat', (conditions.find((c) => c.key === key) ?? conditions[0]!).make(0 as SeatId).scenario.seats.map((s) => [String(s.id), s.name]), String(seat));

  if (!query.has('title')) {
    // The same way in as a player's: title, seat, begin.
    ui.update(null, 0);
    const press = (n: number, dir: 'up' | 'down' = 'down'): void => { for (let i = 0; i < n; i++) ui.handle([{ type: 'navigate', direction: dir }]); };
    ui.handle([{ type: 'confirm' }]); ui.update(null, 0); press(9); ui.handle([{ type: 'confirm' }]);
    current = open(key, seat);
    // A full table opens from the ring of tables, which a scenario without ground shows in place of the build menu.
    const order = ['map', 'plan', 'timetable', 'weeks', 'kits', 'congress', 'minutes'];
    ui.update(current.update(0), 0);
    const at = order.indexOf(query.get('sheet') ?? first.screen);
    if (!frame!.state.end && at > 0) ui.handle([{ type: 'radialOpen' }, { type: 'radialAim', degrees: at * 45, reach: 1 }, { type: 'radialClose', choose: true }]);
  }
  let last = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const c of ui.handle(input.poll(dt))) { console.info('sent', c); current?.send(c); }
    const shown = current?.update(dt) ?? null;
    ui.update(shown, dt);
    flat.update(shown, ui.view, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
