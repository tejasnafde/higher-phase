// The hash of the state is a hash of the tables' hashes, so that in play only the tables that play can write are worked again.
import { type Block, SPANS } from './block';
import { PLAY } from './layout';

/** One table. The shift lets a high bit reach the low ones: without it two changes of a top bit could cancel. */
function tableHash(cells: Int32Array, from: number, n: number): number {
  let h = 0x811c9dc5;
  for (let i = from; i < from + n; i++) {
    h = Math.imul(h ^ cells[i]!, 0x01000193);
    h ^= h >>> 15;
  }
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
