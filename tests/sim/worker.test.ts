// The sim behind its worker gives what the sim gives, and the acts of one host's
// bots make the same world on every peer. The thread is a stand-in that copies
// what passes, as a real one does, and answers only when it is told to.
import { describe, expect, it, vi } from 'vitest';
import type { Command } from '../../src/shared/commands';
import type { Scenario } from '../../src/shared/scenario';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import type { Sim } from '../../src/shared/sim';
import { isBotAct } from '../../src/net/check-command';
import { OfflineSession } from '../../src/net/session';
import { Game } from '../../src/net/game';
import { createSim } from '../../src/sim/clock';
import { compareDraft, previewPlan } from '../../src/sim/planner';
import { createCore, type FromWorker, type ToWorker } from '../../src/sim/worker-core';
import { openWorker, type Thread } from '../../src/sim/worker-link';
import { botGame, desk } from './helpers';
import { upland } from './upland';

class StandIn implements Thread {
  onmessage: Thread['onmessage'] = null;
  onerror: Thread['onerror'] = null;
  readonly inbox: ToWorker[] = [];
  private readonly outbox: FromWorker[] = [];
  private readonly core = createCore((m) => this.outbox.push(structuredClone(m)));
  postMessage(m: ToWorker): void { this.inbox.push(structuredClone(m)); }
  terminate(): void {}
  /** Works what has come in, `n` messages at most, and delivers the answers. */
  run(n = Infinity): void {
    while (this.inbox.length > 0 && n-- > 0) this.core(this.inbox.shift()!);
    for (const m of this.outbox.splice(0)) this.onmessage?.({ data: m } as MessageEvent<FromWorker>);
  }
}

const allBots = (s: Scenario): Command[] => s.seats.map((x) => ({ seat: s.seats[0]!.id, round: 0, type: 'setControl', target: x.id, control: 'bot' }));
const overWire = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const games = [['the corridor', corridor, 2], ['the grain line', grainLine, 3], ['the upland', upland, 4]] as const;

describe('bots that only the host asks', () => {
  it.each(games)('end every turn of a whole game in the same hash on a peer that is sent their acts: %s', (_, s, seed) => {
    const alone: number[] = [];
    botGame(s, seed, (sim) => alone.push(sim.hash()));
    const [host, guest] = [createSim(s, seed), createSim(s, seed)];
    let acts = 0;
    alone.forEach((hash, i) => {
      const commands = i === 0 ? allBots(s) : [];
      const events = host.step(commands);
      const sent = overWire(host.acted);
      acts += sent.length;
      for (const x of sent) expect(isBotAct(x), JSON.stringify(x)).toBe(true);
      expect(guest.step(commands, sent)).toEqual(events);
      expect([host.hash(), guest.hash()]).toEqual([hash, hash]);
    });
    expect(acts).toBeGreaterThan(20);
  }, 60000);

  it.each(games)('go on the same when the peers take turns at being host, each from what it has: %s', (_, s, seed) => {
    const alone: number[] = [];
    botGame(s, seed, (sim) => alone.push(sim.hash()));
    const peers = [createSim(s, seed), createSim(s, seed), createSim(s, seed)];
    alone.forEach((hash, i) => {
      const commands = i === 0 ? allBots(s) : [];
      const host = peers[i % 3]!;
      host.step(commands);
      const sent = overWire(host.acted);
      for (const p of peers) if (p !== host) p.step(commands, sent);
      expect(peers.map((p) => p.hash())).toEqual([hash, hash, hash]);
    });
  }, 60000);

  it('never act for a seat that a player holds, whoever sends it', () => {
    const [a, b] = [createSim(corridor, 1), createSim(corridor, 1)];
    a.step([]);
    b.step([], [{ command: { seat: corridor.seats[1]!.id, round: 0, type: 'ready', stage: b.state.clock.stage } }]);
    expect(b.hash()).toBe(a.hash());
  });
});

describe('the worker', () => {
  it.each(games)('leaves the state on the page as the sim would, in the same object, turn for turn: %s', (_, s, seed) => {
    const thread = new StandIn();
    const { engine } = openWorker(() => thread);
    const mirror = createSim(s, seed);
    const { state } = mirror;
    const e = engine(mirror, s, () => {});
    const hashes: number[] = [];
    botGame(s, seed, (sim) => hashes.push(sim.hash()));
    hashes.forEach((hash, i) => {
      e.play([{ commands: i === 0 ? allBots(s) : [], bots: null, hash: true }]);
      expect(e.take()).toBeNull();
      thread.run();
      expect(e.take()![0]!.hash).toBe(hash);
      expect(mirror.hash()).toBe(hash);
    });
    expect(mirror.state).toBe(state);
  }, 60000);

  const world = (thread: Thread): { sim: Sim; link: ReturnType<typeof openWorker>; engine: ReturnType<ReturnType<typeof openWorker>['engine']> } => {
    const link = openWorker(() => thread);
    const sim = createSim(corridor, 1);
    return { sim, link, engine: link.engine(sim, corridor, () => {}) };
  };

  it('answers the newest question of a slot, and lets a turn go before those that wait', () => {
    const thread = new StandIn();
    const { sim, link, engine } = world(thread);
    const got: string[] = [];
    const ask = (slot: string, name: string): void => link.asker.ask<'compare'>(slot, { kind: 'compare', terms: null }, (a) => { expect(a).toEqual(compareDraft(sim.state, corridor, null)); got.push(name); });
    ask('a', 'a1');
    ask('a', 'a2');
    ask('b', 'b1');
    ask('a', 'a3');
    engine.play([{ commands: [], bots: null, hash: false }]);
    expect(thread.inbox.map((m) => m.t)).toEqual(['open', 'ask', 'play']);
    thread.run();
    expect(engine.take()).toHaveLength(1);
    thread.run();
    thread.run();
    expect(got).toEqual(['a1', 'b1', 'a3']);
    const draft = desk(corridor.seats[0]!.id);
    link.asker.ask<'plan'>('p', { kind: 'plan', draft }, (cards) => { expect(cards).toEqual(previewPlan(sim.state, corridor, draft)); got.push('plan'); });
    thread.run();
    expect(got.at(-1)).toBe('plan');
  });

  it('throws what the sim threw where a sim on the page would have thrown it', () => {
    const thread = new StandIn();
    const { engine } = world(thread);
    engine.play([{ commands: null as never, bots: null, hash: false }]);
    thread.run();
    expect(() => engine.take()).toThrow(TypeError);
  });

  it.each(['at once', 'later'])('goes on in this thread where no worker runs, and loses no turn (known %s)', async (when) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const thread = new StandIn();
    const link = openWorker(() => { if (when === 'at once') throw new Error('no workers'); return thread; });
    const s = new OfflineSession(Game.start({ createSim, findScenario: () => corridor, engine: link.engine }, corridor.key, 1, corridor.seats.map((x) => ({ seat: x.id, name: '', line: x.openingLine, bot: x.id !== 0 }))), corridor.seats[0]!.id, []);
    s.update(0.2);
    if (when === 'later') thread.onerror!({ message: 'blocked' } as ErrorEvent);
    for (let i = 0; i < 20; i += 1) s.update(0.2);
    expect(link.runs).toBe(false);
    const again = Game.replay({ createSim, findScenario: () => corridor }, overWire(s.replay()));
    expect(again.sim.hash()).toBe(s.save('').hash);
    expect(again.turns).toBeGreaterThan(18);
    const answer = await new Promise((done) => { link.asker.ask<'compare'>('x', { kind: 'compare', terms: null }, done); });
    expect(answer).toEqual(compareDraft(s.update(0).state, corridor, null));
    warn.mockRestore();
  });
});
