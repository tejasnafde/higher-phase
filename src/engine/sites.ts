// Beginning and giving up a site: the same for a seat's act and for a council's own choice. A building stands on real cells of the region, belongs to a
// quarter, and takes the field under it (ENGINE.md section 8).
import { nameOf, takesOf } from './asks';
import { add, at, type Block, freeRow, put, takeRow } from './block';
import { HOMES, isLineOf, KINDS, OFFICE, OTHER, type Other, TOOLS, WAYS, WORKSHOPS } from './data';
import { cannotStand, type Ground, groundOf, spotNear } from './ground';
import { metresBetween, metresOfLine } from './journey';
import { HEAD, L, LINE, PLOT, PROJECT, Q, QUARTER } from './tables';
import { metresOnFoot, NO_WAY } from './walk';
import type { Game } from './world';

export interface NewSite {
  r: number;
  kind: number;
  lines: number;
  /** The quarter it belongs to. With cells it may be another, or a new one. */
  quarter: number;
  cell?: readonly [east: number, north: number];
  /** The far end of a way, or the kind of works that gets better tools. */
  other?: number;
  /** It is made in rooms that stand empty in its quarter. */
  rooms?: boolean;
  /** The seat that asks, and one. Nought for a council. */
  by: number;
}
/** Metres on foot that a quarter reaches, twice as far as across its corner: what lies further round is another bank. */
const OTHER_BANK = 2 * metresBetween(0, 0, WAYS.apart, WAYS.apart);
export const groundAt = (game: Game, r: number): Ground => groundOf(game.world.life!.places[r]!);
/** Cells of a region that hold something new, by north * wide + east. */
export function takenCells(block: Block, r: number, ground: Ground): Set<number> {
  const taken = new Set<number>();
  for (let p = 0; p < PLOT.state.rows; p++) {
    if (block.cells[PLOT.state.low + p] === 0 || at(block, PLOT.region, p) !== r) continue;
    const east = at(block, PLOT.east, p), north = at(block, PLOT.north, p);
    for (let y = north; y < north + at(block, PLOT.deep, p); y++) for (let x = east; x < east + at(block, PLOT.wide, p); x++) taken.add(y * ground.wide + x);
  }
  return taken;
}
/** The cells a building takes. Several lines stand side by side, in rows that are as long as they are deep. */
export function sizeOf(kind: number, lines: number): readonly [wide: number, deep: number] {
  const [wide, deep] = (KINDS[kind] ?? (OTHER as unknown as Record<number, Other>)[kind]!).cells;
  let along = 1;
  while (along * along * wide < lines * deep) along++;
  return [wide * along, deep * Math.floor((lines + along - 1) / along)];
}
export const quartersOf = (block: Block, r: number): number[] => Array.from({ length: Q }, (_, q) => q).filter((q) => at(block, QUARTER.kind, r * Q + q) !== 0);

/** Begins a site, or says why not. It may leave things half done when it refuses: callers wrap it in `attempt`. */
export function beginSite(game: Game, site: NewSite): string | null {
  const { block, world } = game, { r, kind, lines } = site, life = world.life!, quarters = quartersOf(block, r);
  const no = (what: string, amount: number, why: string, quarter?: number): string => { game.lack = { what, amount, at: world.places[r]!, ...(quarter === undefined ? {} : { quarter }) }; return why; };
  let { quarter } = site, metres = 0;
  const inRooms = site.rooms ? lines * OFFICE.rooms : 0, hasPlace = !site.rooms && (kind < KINDS.length || kind === HOMES);
  if (site.rooms) {
    if (kind !== HOMES && kind !== WORKSHOPS) return 'only homes and workshops fit in such rooms';
    if (!quarters.includes(quarter)) return 'there is no such quarter';
    const empty = at(block, QUARTER.rooms, r * Q + quarter);
    if (empty < inRooms) return no('empty rooms, in lines of offices', inRooms - empty, 'there are not so many empty rooms', quarter);
    put(block, QUARTER.rooms, r * Q + quarter, empty - inRooms);
  }
  if (hasPlace) {
    const ground = groundAt(game, r), taken = takenCells(block, r, ground), [wide, deep] = sizeOf(kind, lines), isTaken = (x: number, y: number) => taken.has(y * ground.wide + x);
    /** Near as the crow flies, and a long way round: the other bank. */
    const across = (q: number, x: number, y: number): boolean => {
      const east = at(block, QUARTER.east, r * Q + q), north = at(block, QUARTER.north, r * Q + q);
      return Math.max(Math.abs(east - x), Math.abs(north - y)) <= WAYS.apart && metresOnFoot(ground, east, north, x, y) > OTHER_BANK;
    };
    let cell = site.cell;
    if (!cell) {
      if (!quarters.includes(quarter)) return 'there is no such quarter';
      const spot = spotNear(ground, at(block, QUARTER.east, r * Q + quarter), at(block, QUARTER.north, r * Q + quarter), wide, deep, (x, y) => isTaken(x, y) || across(quarter, x, y), WAYS.apart);
      if (!spot) return no('open ground', wide * deep, 'there is no open ground for it', quarter);
      cell = spot;
    } else {
      const why = cannotStand(ground, cell[0], cell[1], wide, deep, isTaken);
      if (why !== null) return no('ground', wide * deep, why);
      const far = (q: number) => (across(q, cell![0], cell![1]) ? NO_WAY : Math.max(Math.abs(at(block, QUARTER.east, r * Q + q) - cell![0]), Math.abs(at(block, QUARTER.north, r * Q + q) - cell![1])));
      quarter = quarters.reduce((best, q) => (far(q) < far(best) ? q : best), quarters[0]!);
      if (far(quarter) > WAYS.apart) {
        // Out in the fields: a quarter of its own, where nobody lives yet. What stands here needs homes, or a line.
        quarter = Array.from({ length: Q }, (_, q) => q).find((q) => !quarters.includes(q)) ?? -1;
        if (quarter < 0) return no('quarters', 1, 'this place has as many quarters as it can have');
        put(block, QUARTER.kind, r * Q + quarter, 1); put(block, QUARTER.east, r * Q + quarter, cell[0]); put(block, QUARTER.north, r * Q + quarter, cell[1]); put(block, QUARTER.name, r * Q + quarter, at(block, ROUND, 0) + 1);
      }
    }
    const plot = freePlot(block);
    if (plot < 0) return no('rows', 1, 'too many buildings');
    for (const [c, v] of [[PLOT.region, r], [PLOT.kind, kind], [PLOT.quarter, quarter], [PLOT.east, cell[0]], [PLOT.north, cell[1]], [PLOT.wide, wide], [PLOT.deep, deep], [PLOT.state, 1]] as const) put(block, c, plot, v);
    site.cell = cell;
  }
  if (isLineOf(kind)) {
    const other = site.other ?? -1;
    if (!quarters.includes(quarter) || !quarters.includes(other) || quarter === other) return 'there are no such quarters';
    metres = metresOfLine(kind, ...pointOf(block, r, quarter), ...pointOf(block, r, other));
    let room = false;
    for (let l = 0; l < L; l++) { const row = r * L + l, a = at(block, LINE.a, row), b = at(block, LINE.b, row); if (at(block, LINE.kind, row) === 0 || (at(block, LINE.kind, row) === kind && ((a === quarter && b === other) || (a === other && b === quarter)))) room = true; }
    // Lines that are being laid will want a row too.
    let laid = 0, free = 0;
    for (let l = 0; l < L; l++) if (at(block, LINE.kind, r * L + l) === 0) free++;
    for (let row = 0; row < PROJECT.state.rows; row++) if (block.cells[PROJECT.state.low + row] !== 0 && at(block, PROJECT.region, row) === r && isLineOf(at(block, PROJECT.kind, row))) laid++;
    if (!room || laid >= free) return no('lines', 1, 'this place has as many lines as it can have');
  }
  if (kind === TOOLS && !(site.other !== undefined && site.other >= 0 && KINDS[site.other]?.staff)) return 'there are no such works';
  const row = takeRow(block, 'project');
  if (row < 0) return no('rows', 1, 'too many sites');
  const takes = takesOf(kind, lines, metres, site.rooms), round = at(block, ROUND, 0);
  for (const [c, v] of [
    [PROJECT.state, 1], [PROJECT.region, r], [PROJECT.kind, kind], [PROJECT.lines, lines], [PROJECT.quarter, quarter], [PROJECT.other, site.other ?? 0], [PROJECT.due, metres], [PROJECT.begun, round], [PROJECT.earliest, round + takes.rounds],
    [PROJECT.needed, takes.minutes], [PROJECT.by, site.by], [PROJECT.rooms, inRooms],
  ] as const) put(block, c, row, v);
  if (hasPlace) for (let p = 0; p < PLOT.state.rows; p++) if (at(block, PLOT.state, p) === 1 && at(block, PLOT.project, p) === 0) put(block, PLOT.project, p, row + 1);
  game.events.push({ type: 'begun', at: life.places[r]!.at, what: nameOf(kind), quarter, lines });
  return null;
}
const ROUND = HEAD.round;
const pointOf = (block: Block, r: number, q: number): [number, number] => [at(block, QUARTER.east, r * Q + q), at(block, QUARTER.north, r * Q + q)];
function freePlot(block: Block): number {
  for (let p = 0; p < PLOT.state.rows; p++) if (block.cells[PLOT.state.low + p] === 0) return p;
  return -1;
}

/** Gives a site up. What was brought goes back to the yard; the work is lost, and the cells are free again. */
export function giveUp(game: Game, row: number): void {
  const { block, postings } = game, r = at(block, PROJECT.region, row), goods = [9, 7, 8, 12];
  PROJECT.goods.forEach((c, i) => { const kg = at(block, c, row); if (kg > 0) postings.book(block, `given up ${row} ${i} ${at(block, HEAD.accepted, 0)}`, goods[i]!, { at: 'site', row }, { at: 'yard', row: r }, kg); });
  for (let p = 0; p < PLOT.state.rows; p++) if (at(block, PLOT.state, p) !== 0 && at(block, PLOT.project, p) === row + 1) for (const c of Object.values(PLOT)) put(block, c, p, 0);
  const rooms = at(block, PROJECT.rooms, row);
  if (rooms > 0) add(block, QUARTER.rooms, r * Q + at(block, PROJECT.quarter, row), rooms);
  freeRow(block, 'project', row);
}
