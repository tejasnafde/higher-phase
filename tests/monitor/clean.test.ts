import { expect, test } from 'vitest';
import { clean } from '../../desktop/clean.mjs';
// @ts-expect-error The shell's own file, in plain JavaScript.
import { stripPaths } from '../../desktop/report.mjs';

test('addresses, rooms and folders go, and the place in a script stays', () => {
  for (const [from, to] of [
    ["WebSocket connection to 'wss://signal.example.com/higher-phase/room/KX7M2Q?id=ab&token=cd' failed", "WebSocket connection to '<address>' failed"],
    ['at step (http://192.168.1.5:5299/src/sim/clock.ts?t=17:12:5)', 'at step (/src/sim/clock.ts:12:5)'],
    ['at a (https://play.example.com/assets/index-Ab_9.js:3:1200)', 'at a (/assets/index-Ab_9.js:3:1200)'],
    ['at a (app://game/assets/index-Ab_9.js:3:1200)', 'at a (app://game/assets/index-Ab_9.js:3:1200)'],
    ['no answer from 10.0.0.12:8787 or fe80::1c2:3 or mac-of-ana.local', 'no answer from <address> or <address> or <address>'],
    ['stun:stun.example.com:3478 timed out', '<address> timed out'],
    ['open /Users/Ana Maria/Secret Plans/game.log', 'open <folder>/game.log'],
    ['open C:\\Users\\Ana Maria\\AppData\\game.log', 'open <folder>/game.log'],
    ['home is /home/ana', 'home is <folder>/<user>'],
    ['D:\\games\\x.js:4:1', '<folder>/x.js:4:1'],
    [`Unexpected token 'a', "{"name":"Ana"..." is not valid JSON`, "Unexpected token 'a', <text> is not valid JSON"],
    ["Cannot read properties of undefined (reading 'seat')", "Cannot read properties of undefined (reading 'seat')"],
    ['Higher Phase 0.1.0, Electron 45.8.2, at 10:11:12', 'Higher Phase 0.1.0, Electron 45.8.2, at 10:11:12'],
  ] as const) expect(clean(from)).toBe(to);
});

test('after the shell has taken out the folders it knows, no folder below them is left', () => {
  const both = (text: string): string => clean(stripPaths(text, ['/Users/ana/Library/Application Support/Higher Phase', '/Users/ana']));
  expect(both('error in /Users/ben/Secret Plans/a.ts')).toBe('error in <folder>/a.ts');
  expect(both('open /Users/ana/Secret Plans/two/a.ts')).toBe('open <folder>/a.ts');
  expect(both('file:///Users/ana/Library/Application%20Support/Higher%20Phase/window.json')).not.toMatch(/ana|Library/);
});

test('names and codes go as whole words, whatever is in them', () => {
  expect(clean('ANA (host) and Ana Maria, not banana', ['Ana', 'Ana Maria', ' '])).toBe('<hidden> (host) and <hidden>, not banana');
  expect(clean('room KX7-M2Q', ['KX7-M2Q'])).toBe('room <hidden>');
  expect(clean('Жанна (x+y) left', ['Жанна', '(x+y)'])).toBe('<hidden> <hidden> left');
});
