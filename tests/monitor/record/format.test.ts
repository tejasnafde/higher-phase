// A short game of today is recorded, read back from its text and played again, from its seed and from the middle.
import { expect, test } from 'vitest';
import type { Command } from '../../../src/shared/commands';
import { grainLine } from '../../../src/shared/scenarios/grain-line';
import type { SaveFile } from '../../../src/shared/net';
import { createSim } from '../../../src/sim/clock';
import { createNet } from '../../../src/net';
import type { NetWatch } from '../../../src/net/game';
import { type Entry, FORMAT, type Head, MARK, playAgain, readRecording } from '../../../src/monitor/record/format';
import { open } from './open';

const none = { sent() {}, answered() {}, behind() {}, differ() {}, hide() {} };

/** Plays and writes down what src/net tells, as the recorder does. */
function recorded(turns: number, save: SaveFile | null = null): { text: string; save: SaveFile } {
  const lines: unknown[] = [];
  const watch: NetWatch = {
    ...none,
    begun(o, base) {
      lines.push({
        kind: MARK, format: FORMAT, game: '0'.repeat(16), id: '1'.repeat(16), made: '', seat: 0, version: '0', commit: '', rules: o.protocol, scenario: o.scenario, settings: {}, seed: o.seed,
        seats: o.seats.map((s) => ({ seat: s.seat, line: s.line, by: s.bot ? 'bot' : 'person' })),
      } satisfies Head);
      if (base) lines.push(['state', base.replay.turns, base.hash, base.snapshot] satisfies Entry);
    },
    played(turn, commands, bots, hash) {
      if (commands.length + bots.length > 0) lines.push(['turn', turn, [...commands], [...bots]] satisfies Entry);
      if (hash !== null) lines.push(['hash', turn + 1, hash] satisfies Entry);
    },
  };
  const net = createNet(createSim, () => grainLine, { watch });
  const seat = grainLine.seats[0]!.id;
  const session = save ? net.resumeOffline(save, seat) : net.playOffline({ scenario: grainLine, seed: 4711, seat, line: null });
  for (let i = 0; i < turns; i++) {
    const { clock } = session.update(0.2).state;
    if (i % 7 === 0) session.send({ seat, round: clock.round, type: 'setSpeed', speed: 3 } as Command);
    if (clock.phase !== 'dispatch') session.send({ seat, round: clock.round, type: 'ready', stage: clock.stage } as Command);
  }
  return { text: lines.map((l) => JSON.stringify(l)).join('\n') + '\n', save: session.save('') };
}

test('a recorded game plays again with the same hash at every checkpoint, also from a loaded save', () => {
  const first = recorded(420);
  const a = playAgain(readRecording(first.text), open);
  expect(a.differs).toBeNull();
  expect(a.checked).toBeGreaterThanOrEqual(16);
  const second = recorded(200, first.save);
  const b = playAgain(readRecording(second.text), open);
  expect(b.differs).toBeNull();
  expect(b.checked).toBeGreaterThanOrEqual(8);
  expect(b.turns).toBeGreaterThan(a.turns);
});

test('a changed order is found at the next checkpoint', () => {
  const { head, entries } = readRecording(recorded(420).text);
  const at = entries.findIndex((e) => e[0] === 'turn' && e[3].length > 0);
  const changed = entries.filter((_, i) => i !== at);
  expect(playAgain({ head, entries: changed }, open).differs).not.toBeNull();
});

test('a line that a crash cut off is left out, and anything else is refused', () => {
  const { text } = recorded(30);
  expect(readRecording(`${text}["turn",31,[{"se`).entries).toEqual(readRecording(text).entries);
  expect(() => readRecording(text.replace('"hash"', '"hush"'))).toThrow(/is not an entry/);
  expect(() => readRecording('{"kind":"save"}\n')).toThrow(/not a recording/);
});
