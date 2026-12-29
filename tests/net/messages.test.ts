import { expect, test } from 'vitest';
import type { Command } from '../../src/shared/commands';
import { isCommand } from '../../src/net/check-command';
import { fromBase64, toBase64, toUtf8 } from '../../src/net/bytes';
import { createFakeSim } from '../../src/net/dev/fake-sim';
import { Game } from '../../src/net/game';
import { cleanName, decodeFromGuest, decodeFromHost, encode, MAX_GUEST_BYTES } from '../../src/net/messages';
import { find, line, reasons, said, seat, speed, Table } from './table';

const deps = { createSim: createFakeSim, findScenario: find };
const json = (v: unknown): Uint8Array => toUtf8(JSON.stringify(v));

const good = [
  speed(seat(1)),
  { seat: 0, round: 2, type: 'setRuns', site: 1, process: 2, byRound: [1000, 0, 0, 500] },
  { seat: 0, round: 2, type: 'setOrder', order: 0, terms: { kind: 'delivery', good: 0, from: 0, to: 3, service: 1, byRound: [3000, 3000, 2000, 0] } },
  { seat: 0, round: 2, type: 'appeal', about: { pledge: 4 } },
  { seat: 0, round: 2, type: 'vote', ballot: 'finalVote', choice: null },
  { seat: 0, round: 2, type: 'offerReconvene' },
  {
    seat: 1, round: 3, type: 'tableDraft', role: 'repair', draft: {
      title: 'The kitchen first', pledges: [{
        giver: 0, recipient: 3, dueRound: 5, thing: { kind: 'goods', good: 0, amount: 1000, from: 0, to: 3, service: 1 }, fallback: { kind: 'firstAppeal' },
      }],
      changes: [{ order: null, terms: { kind: 'votingRule', rule: 'byPopulation' }, giver: 1, recipient: null, firstRound: 4, lastRound: null }],
      burdens: [{ seat: 2, group: null, shifts: 0, goods: [{ good: 1, amount: 500 }] }],
    },
  },
  { seat: 0, round: 1, type: 'placeBuilding', building: 0, spot: { ground: 0, x: 10, y: 11, turn: 3 }, start: true, crews: [{ group: 1, sex: 'men', shifts: 6000 }] },
  { seat: 0, round: 1, type: 'placeLineWork', work: 0, place: { kind: 'ground', spot: { ground: 0, x: 10, y: 10, turn: 0, length: 7 } }, start: false, crews: [] },
  { seat: 3, round: 1, type: 'placeLineWork', work: 1, place: { kind: 'stretch', stretch: 1 }, start: true, crews: [] },
  { seat: 0, round: 1, type: 'demolish', what: { kind: 'track', track: 0 } },
  { seat: 0, round: 1, type: 'assignCrews', project: 0, group: 1, sex: 'women', shifts: 2000 },
  { seat: 0, round: 1, type: 'setBuildingUse', building: 0, use: null },
  { seat: 3, round: 1, type: 'setRoute', service: 0, route: [1, 3] },
  { seat: 1, round: 1, type: 'askForTrain', service: 0, wish: { runs: true, window: 1, priority: true, route: [1, 3] } },
  { seat: 3, round: 1, type: 'answerTrain', service: 0, from: 1, agree: true },
  { seat: 0, round: 1, type: 'askForGoods', project: 0, from: 2, good: 7, amount: 1000 },
] as unknown as Command[];

test('commands of every depth pass, and lose their pass with any field broken', () => {
  for (const c of good) {
    expect(isCommand(c), c.type).toBe(true);
    // Take each value anywhere in it, and put something else there.
    const spoil = (at: Record<string, unknown>): void => {
      for (const key of Object.keys(at)) {
        const was = at[key];
        for (const bad of [undefined, NaN, 0.5, 'x'.repeat(5000), {}, () => 1]) {
          at[key] = bad;
          expect(isCommand(copy), `${c.type}.${key}`).toBe(false);
        }
        at[key] = was;
        if (typeof was === 'object' && was !== null) spoil(was as Record<string, unknown>);
      }
    };
    const copy = structuredClone(c) as unknown as Record<string, unknown>;
    spoil(copy);
    expect(isCommand(copy)).toBe(true);
  }
  for (const bad of [null, 1, 'ready', [], {}, { type: 'ready' }, { seat: 0, round: 0, type: 'toString' }, { seat: 0, round: 0, type: '__proto__' }]) {
    expect(isCommand(bad)).toBe(false);
  }
});

test('a kit and a rota line may name a project, and no other sort of thing', () => {
  const kit = { seat: 2, round: 3, type: 'setKit', order: 2, site: 1, technique: 1, way: 'fitter', custody: 'commonPlan', service: 3 };
  const rota = (project: unknown) => ({ seat: 0, round: 1, type: 'setRota', group: 0, week: [{ sex: 'men', kind: 'assigned', site: 1, process: null, shifts: 1000, project }] });
  expect([kit, { ...kit, project: 4 }, rota(undefined), rota(0)].every(isCommand)).toBe(true);
  for (const bad of [null, -1, 0.5, '4', {}]) expect(isCommand({ ...kit, project: bad }) || isCommand(rota(bad))).toBe(false);
  expect(isCommand({ seat: 0, round: 1, type: 'placeBuilding', building: 0, spot: { ground: 0, x: 0, y: 0, turn: 4 }, start: true, crews: [] })).toBe(false);
});

test('junk of every sort is dropped without a throw', () => {
  const junk: Uint8Array[] = [
    new Uint8Array(), new Uint8Array([0xff, 0xfe, 0x00]), toUtf8('{'), toUtf8('null'), toUtf8('[]'), toUtf8('[['.repeat(100_000)),
    json({}), json({ t: 'nonsense' }), json({ t: 'constructor' }), json({ t: ['turn'] }),
    json({ t: 'turn', n: -1, c: [] }), json({ t: 'turn', n: 1, c: {} }), json({ t: 'turn', n: 1, c: [{ seat: 0 }] }),
    json({ t: 'in', n: 1e300, c: [] }), json({ t: 'in', n: 1, c: Array(5000).fill(1) }), json({ t: 'hello', protocol: 1 }),
    json({ t: 'game', ask: 0, terms: [], members: [], save: { replay: {} } }), json({ t: 'refuse', problem: 'other' }),
    new Uint8Array(MAX_GUEST_BYTES + 1).fill(32),
  ];
  for (const bytes of junk) {
    expect(decodeFromGuest(bytes)).toBeNull();
    expect(decodeFromHost(bytes)).toBeNull();
  }
  expect(decodeFromGuest(encode({ t: 'bye' }))).toEqual({ t: 'bye' });
});

test('a peer that sends junk to everyone disturbs no one', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const real = encode({ t: 'in', n: 3, c: [line(seat(1), 'x')] });
  let k = 0;
  t.run(5000, () => {
    k++;
    // A true message with a byte changed, cut short, or repeated.
    const bent = real.slice(0, k % 3 === 0 ? k % real.length : undefined);
    if (bent.length > 0) bent[(k * 31) % bent.length] = k & 0xff;
    t.players[1]!.transport.send('all', bent);
    t.players[1]!.transport.send('all', json({ t: 'hash', n: k, h: 'no' }));
    t.players[1]!.transport.send('all', json({ t: 'members', members: [] }));
  });
  for (const p of t.players) expect(said(p, 'peerLeft')).toEqual([]);
  t.settle();
});

test('a peer that floods the host with commands is put out, and the game goes on', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const [ada, bela, cora] = t.players;
  const n = ada!.session.replay().turns;
  const c = Array.from({ length: 100 }, (_, i) => line(seat(1), `${i}`));
  for (let i = 0; i < 60; i++) bela!.transport.send('p1', encode({ t: 'in', n: n - 1, c }));
  t.run(5000);
  expect(said(bela!, 'problem')[0]).toEqual({ type: 'problem', problem: 'removed' });
  expect(ada!.sim.state.seats[1]!.control).toBe('botHolding');
  t.settle([ada!, cora!]);
  expect(reasons(cora!)).toEqual([]);
});

test('a damaged or foreign save is refused with a reason', () => {
  const seats = find('corridor')!.seats.map((s) => ({ seat: s.id, name: '', line: s.openingLine, bot: false }));
  const game = Game.start(deps, 'corridor', 1, seats);
  for (let i = 0; i < 30; i++) { game.play([{ commands: i % 5 === 0 ? [speed(seat(0), i % 4)] : [], bots: null, hash: false }]); game.take(); }
  const save = game.toSave('s', []);
  expect(Game.load(deps, save).turns).toBe(30);
  const load = (change: (s: typeof save) => void) => (): unknown => {
    const copy = structuredClone(save);
    change(copy);
    return Game.load(deps, copy);
  };
  expect(load((s) => (s.hash ^= 1))).toThrow('saveUnreadable');
  expect(load((s) => (s.snapshot = 'e30'))).toThrow('saveUnreadable');
  expect(load((s) => (s.snapshot = '***'))).toThrow('saveUnreadable');
  expect(load((s) => s.replay.log.reverse())).toThrow('saveUnreadable');
  expect(load((s) => (s.replay.seats[0]!.line = 99 as never))).toThrow('saveUnreadable');
  expect(load((s) => (s.replay.protocol = 0))).toThrow('saveOtherVersion');
  expect(load((s) => (s.replay.scenario.key = 'none'))).toThrow('saveOtherVersion');
  expect(load((s) => s.replay.scenario.version++)).toThrow('saveOtherVersion');
  expect(load((s) => delete (s as Partial<typeof save>).replay)).toThrow('saveUnreadable');
});

test('names and base64', () => {
  expect(cleanName('  Rosa\u0000\n  L. ')).toBe('Rosa L.');
  expect(cleanName('\u200b ')).toBe('Delegate');
  expect([...cleanName('\u{1F6A9}'.repeat(40))]).toHaveLength(24);
  const bytes = Uint8Array.from({ length: 30_000 }, (_, i) => (i * 7) & 0xff);
  expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  expect(fromBase64('%')).toBeNull();
});
