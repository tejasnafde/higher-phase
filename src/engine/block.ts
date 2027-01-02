// The state: one Int32Array, laid out from layout.ts. Within a table each field stands as a column, one cell a row; a two-word number is two columns.
import { cellsOf, fieldsOf, TABLES, WORDS } from './layout';
import { BASE, checked, lower, Stop, upper } from './whole';

export interface Block {
  readonly cells: Int32Array;
  /** While an attempt runs: cell, old value, cell, old value. Null when nothing can be undone. */
  undo: number[] | null;
}

/** One column: a field of a table, or one of several of the same name. */
export interface Col {
  table: string;
  name: string;
  rows: number;
  /** The first cell of the column, and of its upper words, or -1. */
  low: number;
  high: number;
  least: number;
  most: number;
}

const COLS: Record<string, Col[]> = {};
/** Where each table stands, in the order of the layout. */
export const SPANS: { table: string; from: number; cells: number; rows: number }[] = [];
{
  let from = 0;
  for (const t of TABLES) {
    const [table, , rows] = t, cells = cellsOf(t);
    SPANS.push({ table, from, cells, rows });
    for (const f of fieldsOf(t)) {
      const key = `${table}.${f.name}`;
      if (COLS[key]) throw new Stop(`${key} stands twice`);
      COLS[key] = Array.from({ length: f.many }, () => {
        const low = from, high = f.wide === 2 ? from + rows : -1;
        from += rows * f.wide;
        return { table, name: f.name, rows, low, high, least: f.least, most: f.most };
      });
    }
  }
}

/** The column of a field by the name it has in ENGINE-TABLES.md, and its number where there are several. Look it up once, when a file loads. */
export function col(table: string, field: string, i = 0): Col {
  const c = COLS[`${table}.${field}`]?.[i];
  if (!c) throw new Stop(`no field ${table}, ${field}, ${i}`);
  return c;
}
/** All columns of a field that stands several times. */
export function cols(table: string, field: string): Col[] {
  const c = COLS[`${table}.${field}`];
  if (!c) throw new Stop(`no field ${table}, ${field}`);
  return c;
}

export const newBlock = (): Block => ({ cells: new Int32Array(WORDS), undo: null });
export const copyOf = (block: Block): Block => ({ cells: block.cells.slice(), undo: null });

function inside(c: Col, row: number): void {
  if (!(row >= 0 && row < c.rows && Number.isInteger(row))) throw new Stop(`${c.table}, ${c.name}: there is no row ${row}`);
}

export function at(block: Block, c: Col, row: number): number {
  inside(c, row);
  return c.high < 0 ? block.cells[c.low + row]! : block.cells[c.high + row]! * BASE + block.cells[c.low + row]!;
}

function write(block: Block, cell: number, value: number): void {
  block.undo?.push(cell, block.cells[cell]!);
  block.cells[cell] = value;
}

/** Writes one value. Stops when it does not belong there, because an Int32Array would wrap without a word. */
export function put(block: Block, c: Col, row: number, value: number): void {
  inside(c, row);
  const v = checked(value, c.least, c.most, `${c.table}, ${c.name}, row ${row}`);
  if (c.high < 0) { write(block, c.low + row, v); return; }
  write(block, c.low + row, lower(v));
  write(block, c.high + row, upper(v));
}

export function add(block: Block, c: Col, row: number, change: number): void {
  put(block, c, row, at(block, c, row) + change);
}

/** Does all of something or nothing of it. The work gives a reason when it cannot be done, and then every cell is as it was. */
export function attempt(block: Block, work: () => string | null): string | null {
  const outer = block.undo, log = outer ?? [], mark = log.length;
  let done = false;
  block.undo = log;
  try {
    const why = work();
    done = why === null;
    return why;
  } finally {
    // Also when the work threw: whoever catches it finds the block as it was.
    if (!done) {
      for (let i = log.length - 2; i >= mark; i -= 2) block.cells[log[i]!] = log[i + 1]!;
      log.length = mark;
    }
    block.undo = outer;
  }
}

/** The first row that holds too little or too much, or -1. Two plain loops, because a save looks at three million cells. */
function oneWord(cells: Int32Array, low: number, rows: number, least: number, most: number): number {
  for (let i = low, end = low + rows; i < end; i++) { const x = cells[i]!; if (x < least || x > most) return i - low; }
  return -1;
}
function twoWords(cells: Int32Array, low: number, high: number, rows: number, least: number, most: number): number {
  for (let row = 0; row < rows; row++) {
    const a = cells[low + row]!, b = cells[high + row]!;
    if ((a | b) === 0) continue;
    const x = b * BASE + a;
    if (a < 0 || a >= BASE || x < least || x > most) return row;
  }
  return -1;
}
/** Stops when a cell holds what `put` would not have written. For a block that comes out of a save. */
export function checkCells(block: Block): void {
  for (const key of Object.keys(COLS)) for (const c of COLS[key]!) {
    const row = c.high < 0 ? oneWord(block.cells, c.low, c.rows, c.least, c.most) : twoWords(block.cells, c.low, c.high, c.rows, c.least, c.most);
    if (row >= 0) throw new Stop(`${c.table}, ${c.name}: row ${row} cannot hold ${c.high < 0 ? block.cells[c.low + row]! : block.cells[c.high + row]! * BASE + block.cells[c.low + row]!}`);
  }
}

// Lists: tables whose rows are taken and given back. A row is free while its first named field is nought. Only acts take rows, and an act can be refused.
// A fact never needs one: hunger, loss, blame, meetings, standing plant and doors have a fixed place for each region.
const LISTS = [['load', 'state'], ['project', 'state'], ['pledge', 'state'], ['mandate', 'which']] as const;
export type List = (typeof LISTS)[number][0];
const FREE = cols('head', 'free rows');
const numberOf = (list: List): number => LISTS.findIndex((l) => l[0] === list);
/** The field that is nought while a row is free. */
export const inUse = (list: List): Col => col(list, LISTS[numberOf(list)]![1]);

/** The lowest free row, cleared, or -1 when the list is full. The caller must write its state. */
export function takeRow(block: Block, list: List): number {
  const used = inUse(list), hint = FREE[numberOf(list)]!;
  // Every row below the hint is in use.
  let row = at(block, hint, 0);
  while (row < used.rows && block.cells[used.low + row] !== 0) row++;
  const full = row === used.rows;
  put(block, hint, 0, full ? row : row + 1);
  return full ? -1 : row;
}

/** Stops when a free row stands below the hint, which `takeRow` would never find again. */
export function checkLists(block: Block): void {
  LISTS.forEach(([list], i) => {
    const used = inUse(list), hint = at(block, FREE[i]!, 0);
    if (hint > used.rows) throw new Stop(`${list}: there is no row ${hint}`);
    for (let row = 0; row < hint; row++) if (block.cells[used.low + row] === 0) throw new Stop(`${list}: row ${row} is free and nobody knows`);
  });
}

export function freeRow(block: Block, list: List, row: number): void {
  const used = inUse(list), span = SPANS.find((s) => s.table === list)!, hint = FREE[numberOf(list)]!;
  inside(used, row);
  for (let cell = span.from + row; cell < span.from + span.cells; cell += span.rows) if (block.cells[cell] !== 0) write(block, cell, 0);
  if (row < at(block, hint, 0)) put(block, hint, 0, row);
}
