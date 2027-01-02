// A save is the picture from the last bot point and the turns since, as one row of bytes. Loading plays those turns again, so the bots' picture is
// rebuilt and never replaced by a later one.
import type { Act } from './acts';
import { at, type Block, checkCells, checkLists, col, newBlock } from './block';
import { GOALS } from './goals';
import { fullHash } from './hash';
import { WORDS } from './layout';
import { givesOf } from './life';
import { standingOf } from './round';
import { keyOf, mix } from './throws';
import { checkLoads, TICKS } from './trip';
import { begin, POINTS, type Running, step, type Turn } from './turn';
import { checked, Stop } from './whole';
import { CONTROLS, ENGINE_VERSION, OPEN, PLAY } from './world';

/** "HPCE": the campaign engine of Higher Phase. */
const MARK = 0x45435048;
const HEAD = 16;

/** What stands beside the picture. `acted` is what the bots did last, which a reader may ask for before the next turn. */
interface Log { world: string; acted: readonly Act[]; since: readonly Turn[] }

/** Cells are written as the machine holds them, and every machine the game runs on puts the low byte first. */
function lowFirst(): void {
  if (new Uint8Array(Int32Array.of(1).buffer)[0] !== 1) throw new Stop('this machine puts the high byte first');
}
/** One number for the picture and the log. It finds damage, and not somebody who means to deceive. */
const sumOf = (picture: Block, log: Log): number => mix(fullHash(picture), keyOf(JSON.stringify(log)));

export function snapshot(run: Running): Uint8Array {
  lowFirst();
  const log: Log = { world: run.game.world.key, acted: run.acted, since: run.since };
  const text = new TextEncoder().encode(JSON.stringify({ sum: sumOf(run.picture, log), log }));
  const bytes = new Uint8Array(HEAD + WORDS * 4 + text.length), view = new DataView(bytes.buffer);
  [MARK, ENGINE_VERSION, WORDS, text.length].forEach((n, i) => view.setInt32(i * 4, n, true));
  const { cells } = run.picture;
  bytes.set(new Uint8Array(cells.buffer, cells.byteOffset, cells.byteLength), HEAD);
  bytes.set(text, HEAD + WORDS * 4);
  return bytes;
}

/** The world a save leads to. The one that is running is not touched, so a damaged save harms nothing. */
export function restored(run: Running, bytes: Uint8Array): Running {
  lowFirst();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < HEAD || view.getInt32(0, true) !== MARK) throw new Stop('this is not a save of the campaign');
  if (view.getInt32(4, true) !== ENGINE_VERSION || view.getInt32(8, true) !== WORDS) throw new Stop('this save belongs to another version');
  const end = HEAD + WORDS * 4;
  checked(bytes.length, end + view.getInt32(12, true), end + view.getInt32(12, true), 'the length of the save');
  const picture = newBlock();
  new Uint8Array(picture.cells.buffer).set(bytes.subarray(HEAD, end));
  const { sum, log } = read(bytes.subarray(end));
  if (sum !== sumOf(picture, log)) throw new Stop('this save is damaged');
  if (log.world !== run.game.world.key) throw new Stop(`this save is of another world: ${log.world}`);

  const next = begin(run.game.world, 0, run.think, run.game.probe);
  next.picture = picture;
  next.game.block.cells.set(picture.cells);
  checkPicture(next);
  next.game.gives = givesOf(next.game);
  for (const { acts, bots } of log.since) step(next, acts, bots);
  next.acted = log.acted;
  return next;
}

/** Reads the log and stops when a list is missing. Without the bots' list a bot would be asked again, and might answer otherwise. */
function read(text: Uint8Array): { sum: number; log: Log } {
  const { sum, log } = JSON.parse(new TextDecoder().decode(text)) as { sum: number; log: Log };
  const isAct = (a: Act): boolean => typeof a === 'object' && a !== null && Number.isSafeInteger(a.seat) && Array.isArray(a.parts) && a.parts.every((p) => typeof p === 'object' && p !== null);
  const areActs = (list: readonly Act[]): boolean => Array.isArray(list) && list.every(isAct);
  if (!log || !areActs(log.acted) || !Array.isArray(log.since) || !log.since.every((t) => areActs(t?.acts) && areActs(t?.bots))) throw new Stop('a list of acts is missing from this save');
  return { sum, log };
}

/** Stops when a picture could not have come out of a game: a cell out of its bounds, a clock that is not at a point, a list or a load that is torn. */
function checkPicture({ game }: Running): void {
  const { block, world } = game, head = (field: string) => at(block, col('head', field), 0);
  checkCells(block);
  checkLists(block);
  const round = head('round'), tick = head('tick'), next = head('next turn (close, open, play)');
  // A picture is taken when a world begins, after an opening, and at every point but the last.
  const atPoint = next === PLAY ? tick === 0 || (tick < TICKS && (POINTS as readonly number[]).includes(tick)) : next === OPEN && round === 0 && tick === 0;
  if (!atPoint || head('bot point') !== tick) throw new Stop(`no bot point is at round ${round}, tick ${tick}`);
  world.seats.forEach((s, i) => { if (at(block, col('seat', 'who plays it'), i) >= CONTROLS.length) throw new Stop(`nobody like that can play ${s.name}`); });
  // Passes belong to quarters that have been judged this year.
  const judged = round === 0 ? 0 : 1 << ((round - 1) % 4 + 1);
  standingOf(block).passed.forEach((bits, goal) => { if (bits >= Math.max(1, judged)) throw new Stop(`${GOALS[goal]}: a pass of a quarter that has not been judged`); });
  checkLoads(game);
}
