// A save is the picture from the last bot point and the turns since, as one row of bytes. Loading plays those turns again, so the bots' picture is
// rebuilt and never replaced by a later one.
import { newBlock } from './block';
import { WORDS } from './layout';
import { begin, type Running, step, type Turn } from './turn';
import { checked, Stop } from './whole';
import { ENGINE_VERSION } from './world';

/** "HPCE": the campaign engine of Higher Phase. */
const MARK = 0x45435048;
const HEAD = 16;

/** Cells are written as the machine holds them, and every machine the game runs on puts the low byte first. */
function lowFirst(): void {
  if (new Uint8Array(Int32Array.of(1).buffer)[0] !== 1) throw new Stop('this machine puts the high byte first');
}

export function snapshot(run: Running): Uint8Array {
  lowFirst();
  const text = new TextEncoder().encode(JSON.stringify({ world: run.game.world.key, since: run.since }));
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
  const { world, since } = JSON.parse(new TextDecoder().decode(bytes.subarray(end))) as { world: string; since: Turn[] };
  if (world !== run.game.world.key) throw new Stop(`this save is of another world: ${world}`);

  const next = begin(run.game.world, 0, run.think), picture = newBlock();
  new Uint8Array(picture.cells.buffer).set(bytes.subarray(HEAD, end));
  next.picture = picture;
  next.game.block.cells.set(picture.cells);
  for (const { acts, bots } of since) step(next, acts, bots);
  return next;
}
