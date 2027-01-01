// The hash of the state is a hash of the tables' hashes, so that in play only the tables that play can write are worked again.
import { type Block, SPANS } from './block';
import { PLAY } from './layout';

/**
 * One table. The shift lets a high bit reach the low ones: without it two changes of a top bit could cancel.
 * Four steps are written out in a row because V8 copies a short loop into its caller and then leaves it in slower code; `| 0`
 * because a number over 2^31 would be worked as a fraction. Together 17 ms became 6, with the same value.
 */
function tableHash(cells: Int32Array, from: number, n: number): number {
  const end = from + n, fours = end - (n & 3);
  let h = 0x811c9dc5 | 0, i = from;
  for (; i < fours; i += 4) {
    h = Math.imul(h ^ cells[i]!, 0x01000193); h ^= h >>> 15;
    h = Math.imul(h ^ cells[i + 1]!, 0x01000193); h ^= h >>> 15;
    h = Math.imul(h ^ cells[i + 2]!, 0x01000193); h ^= h >>> 15;
    h = Math.imul(h ^ cells[i + 3]!, 0x01000193); h ^= h >>> 15;
  }
  for (; i < end; i++) { h = Math.imul(h ^ cells[i]!, 0x01000193); h ^= h >>> 15; }
  return h;
}

const IN_PLAY = SPANS.map((s) => PLAY.includes(s.table));

export class Hasher {
  private readonly kept = new Int32Array(SPANS.length);
  private whole = true;

  /** After a closing, an opening or a load any table may have changed. */
  closed(): void {
    this.whole = true;
  }

  hash(block: Block): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < SPANS.length; i++) {
      if (this.whole || IN_PLAY[i]) this.kept[i] = tableHash(block.cells, SPANS[i]!.from, SPANS[i]!.cells);
      h = Math.imul(h ^ this.kept[i]!, 0x01000193);
      h ^= h >>> 15;
    }
    this.whole = false;
    return h >>> 0;
  }
}

/** Every table worked. What the parts must give. */
export const fullHash = (block: Block): number => new Hasher().hash(block);
