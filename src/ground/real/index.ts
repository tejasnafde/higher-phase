// Real ground: the four places as they lie on the Earth, in cells of 250 m. This file only turns bytes into arrays and answers questions about them:
// no DOM, no three.js, whole numbers alone. How the files are made is in assets/map/real_ground.py; what is measured in them and what is estimated is
// in docs/open-ground/REAL-GROUND.md.

/** What a cell is. Land outside the place has its kind too, so that the country can be drawn past the border. */
export const KIND = { water: 0, field: 1, town: 2, trees: 3, open: 4, marsh: 5 } as const;
export type Kind = (typeof KIND)[keyof typeof KIND];

/** The places, by the names of their files: `<id>.ground` beside this one. */
export const PLACES = ['faridabad', 'malwa', 'mumbai', 'rewari'] as const;
export type PlaceId = (typeof PLACES)[number];

/** Metres along one side of a cell. */
export const CELL_METRES = 250;
/** Outlines and quarters are written in this many parts of a cell. */
export const PARTS = 16;
/** Degrees are written in parts of this size, so that they stay whole. */
export const PER_DEGREE = 1_000_000_000;

/** Where a cell's byte holds what: three bits for its kind, one for inside, two for its slope. */
const KIND_BITS = 7, INSIDE = 8, SLOPE_AT = 4;

export interface Quarter {
  readonly name: string;
  /** From the north-west corner, in sixteenths of a cell. Always on a town cell. */
  readonly x: number;
  readonly y: number;
  /** An estimate for 2030, of the quarter and the country round it. All quarters together are the whole place. */
  readonly people: number;
}

export interface RealGround {
  readonly id: PlaceId;
  readonly name: string;
  readonly cols: number;
  readonly rows: number;
  /** The north-west corner and the size of a cell, in billionths of a degree. A cell's column depends on the longitude alone and its row on the latitude. */
  readonly west: number;
  readonly north: number;
  readonly stepEast: number;
  readonly stepSouth: number;
  /** Row by row from the north-west. Read them with kindAt, isInside and slopeAt. */
  readonly cells: Uint8Array;
  /** Height is `floor + rise * heights[i]` metres above the sea. */
  readonly heights: Uint8Array;
  readonly floor: number;
  readonly rise: number;
  readonly quarters: readonly Quarter[];
  /** Closed lines of x, y, x, y and so on in sixteenths of a cell; the last corner joins the first. A line within a line is a hole or an island in one. */
  readonly outline: readonly Int32Array[];
}

/** Reads one `.ground` file. Throws on a file that is cut short, too long or of another version. */
export function readGround(bytes: Uint8Array): RealGround {
  let at = 0;
  const bad = (why: string): never => { throw new Error(`Real ground: ${why} at byte ${at}`); };
  const byte = (): number => (at < bytes.length ? bytes[at++]! : bad('the file is cut short'));
  /** Groups of seven bits, the lowest first. Degrees pass 32 bits, so this multiplies and does not shift. */
  const whole = (): number => {
    for (let value = 0, unit = 1; ; unit *= 128) {
      const b = byte();
      value += (b & 127) * unit;
      if (value > Number.MAX_SAFE_INTEGER) bad('a number is too large');
      if (b < 128) return value;
    }
  };
  const signed = (): number => { const n = whole(); return n % 2 ? -(n + 1) / 2 : n / 2; };
  const count = (most: number): number => { const n = whole(); return n <= most ? n : bad('a count is too large'); };
  const text = (): string => {
    let out = '';
    for (let n = count(200); n > 0; n--) out += String.fromCharCode(byte());
    return out;
  };
  const plane = (size: number): Uint8Array => {
    const out = new Uint8Array(size), end = whole() + at;
    let to = 0;
    while (at < end) {
      const head = whole(), n = Math.floor(head / 2);
      if (to + n > size) bad('a layer is too long');
      if (head % 2) {
        if (at + n > bytes.length) bad('the file is cut short');
        out.set(bytes.subarray(at, at + n), to);
        at += n;
      } else out.fill(byte(), to, to + n);
      to += n;
    }
    if (at !== end || to !== size) bad('a layer does not fill the grid');
    return out;
  };

  if (text4() !== 'HPG1') bad('not a ground of version 1');
  const cols = count(4096), rows = count(4096), west = whole(), north = whole(), stepEast = whole(), stepSouth = whole(), floor = whole(), rise = whole();
  const named = text(), id = PLACES.find((p) => p === named) ?? bad('an unknown place'), name = text();
  const quarters = Array.from({ length: count(16) }, (): Quarter => ({ name: text(), x: whole(), y: whole(), people: whole() }));
  const outline = Array.from({ length: count(1000) }, (): Int32Array => {
    const line = new Int32Array(count(100_000) * 2);
    for (let i = 0, x = 0, y = 0; i < line.length; i += 2) {
      line[i] = x += signed();
      line[i + 1] = y += signed();
    }
    return line;
  });
  const cells = plane(cols * rows), heights = plane(cols * rows);
  if (at !== bytes.length) bad('the file goes on past its end');
  // Heights are written as the step from the cell to the west.
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0, h = 0; x < cols; x++, i++) heights[i] = h = (h + heights[i]!) & 255;
  return { id, name, cols, rows, west, north, stepEast, stepSouth, cells, heights, floor, rise, quarters, outline };

  function text4(): string { return String.fromCharCode(byte(), byte(), byte(), byte()); }
}

/** The place of a cell in `cells` and `heights`, or -1 off the sheet. */
export const indexAt = (g: RealGround, x: number, y: number): number => (x >= 0 && y >= 0 && x < g.cols && y < g.rows ? y * g.cols + x : -1);

const cellAt = (g: RealGround, x: number, y: number): number => {
  const i = indexAt(g, x, y);
  if (i < 0) throw new Error(`Real ground: ${x}, ${y} is off the sheet of ${g.id}`);
  return i;
};
export const kindAt = (g: RealGround, x: number, y: number): Kind => (g.cells[cellAt(g, x, y)]! & KIND_BITS) as Kind;
/** False for land and water outside the place, and off the sheet. */
export const isInside = (g: RealGround, x: number, y: number): boolean => { const i = indexAt(g, x, y); return i >= 0 && (g.cells[i]! & INSIDE) !== 0; };
/** 0 flat, 1 from 3 in 100, 2 from 8 in 100, 3 from 15 in 100. From heights about 460 m apart, so a short steep bank does not show. */
export const slopeAt = (g: RealGround, x: number, y: number): number => (g.cells[cellAt(g, x, y)]! >> SLOPE_AT) & 3;
/** Metres above the sea. */
export const heightAt = (g: RealGround, x: number, y: number): number => g.floor + g.rise * g.heights[cellAt(g, x, y)]!;

/** The cell that holds a point given in billionths of a degree. It may lie off the sheet. */
export const cellOf = (g: RealGround, east: number, north: number): { x: number; y: number } =>
  ({ x: Math.floor((east - g.west) / g.stepEast), y: Math.floor((g.north - north) / g.stepSouth) });
