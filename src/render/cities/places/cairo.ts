import { of } from '../kind';
import brickframe from '../kinds/brickframe';
import courthouse from '../kinds/courthouse';
import hall from '../kinds/hall';
import mosque from '../kinds/mosque';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import citadel from '../landmarks/citadel';
import pyramid from '../landmarks/pyramid';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { ring } from '../streets/ring';
import { rows } from '../streets/rows';
import broad from '../trees/broad';
import palm from '../trees/palm';
import desert from '../woods/desert';

const date = of(palm, 2, { high: [8, 14], lean: 0.03, droop: 0.35, leaves: 11, leaf: '#6f7f4c', bark: '#7a6449', thick: 0.34, w: 7 }), ficus = of(broad, 3, { w: [5, 9], high: [6, 10], leaf: ['#55693a', '#637642'] });
const lamp = of(pole, 1, { high: 8 }), stalls = of(stall, 2, { cart: [true, false] }), bus = of(tram, 0.5, {}, { accent: ['#b8392c', '#d8d0bd', '#3f6f86'] });
const brick = { wall: ['#9c6f56', '#94674f', '#a87a60', '#987058', '#8a614c', '#a98468'] }, sand = { wall: ['#d3bb92', '#c9ae84', '#dcc8a2', '#bfa67e', '#d8c4a0', '#c7b596'] };
const small = of(mosque, 0.07, { minaret: 'ringed', w: [17, 21], d: [17, 21], high: [30, 42], dome: [3.5, 5] }, { wall: ['#d3bb92', '#c9b08a'], trim: ['#dcc8a2', '#c2a67c'] });

/** Cairo on both banks of the Nile: bare red brick to the edge of the fields, the town of the khedives, and the city of a thousand minarets. */
export default place({
  id: 'cairo', name: 'Cairo', region: 'nile-delta', at: [31.2440, 30.0470],
  inks: { ...sand, roof: ['#b5a384', '#a89678', '#c2b090'], trim: ['#e0cfac', '#cbb48c', '#b59a72'], accent: ['#5f7a5a', '#7a5a3f', '#4f6f82', '#8a4a34'] },
  age: [0.35, 0.95], grid: { turn: 24, crooked: 0.5, main: 26, minor: 9, every: 4 },
  quarters: [
    { name: 'brick', share: 6, where: [0, 0.74], ground: '#a99474', road: '#a8977a', roadFloor: 'earth', streets: rows({ long: 72, deep: 25, lane: 4.5, across: 5, askew: 0.16, gap: [0, 0.3], full: 0.98 }), mix: [of(brickframe, 8, { storeys: [4, 10], w: [8, 13], d: [11, 12.5], plastered: [false, false, false, true], loft: [false, false, false, false, true], dishes: [1, 5] }, brick), small], plants: [date, ficus], green: 2, things: [stalls, lamp, bus], each: 34 },
    { name: 'khedives', share: 1.6, where: [0.68, 1], ground: '#b0a184', streets: ring({ side: 62, lane: 13, deep: 18, askew: 0.3, full: 0.99, inside: [of(brickframe, 1, { storeys: [3, 5], w: [9, 11], d: [9, 10] })], filled: 0.4 }), mix: [of(tenement, 6, { storeys: [5, 8], roof: 'flat', w: [18, 28], d: [14, 18], shutters: 0.7, balconies: 0.9, arch: [0, 0.5], dormers: false }, sand), of(tower, 0.6, { storeys: [11, 17], foot: 1, w: [18, 22], d: [16, 18] }), small], plants: [ficus], green: 4, things: [lamp, stalls, bus], each: 26 },
    { name: 'old', share: 1.4, where: [0.45, 0.95], ground: '#b39f7c', road: '#b0a082', roadFloor: 'cobble', streets: rows({ long: 54, deep: 31, lane: 3.6, across: 3.4, askew: 1, gap: 0, full: 0.97 }), mix: [of(courthouse, 5, { w: [11, 17], d: [13, 15.5], storeys: [2, 3], of: ['plaster', 'stone'] }), of(brickframe, 2, { storeys: [3, 5], w: [8, 11], d: [11, 14] }, brick), { ...small, share: 0.16 }], plants: [date], green: 2, things: [stalls], each: 26 },
    { name: 'estates', share: 1.5, where: [0, 0.6], ground: '#b8a684', streets: estate({ long: 52, deep: 32, way: 9, across: 0.3, lawn: '#b5a27c', lawnFloor: 'sand' }), mix: [of(slab, 1, { storeys: [5, 6], w: [34, 46], d: 12, skin: 'plaster', front: 'balconies', glazed: 0.5, stairs: 2 }, { wall: ['#d9c49c', '#cfae86', '#c9b48c'], accent: ['#b5835a'] })], plants: [ficus, date], green: 18, things: [lamp], each: 34 },
    { name: 'corniche', share: 1.2, where: [0.3, 1], on: { shore: 330 }, ground: '#b0a184', streets: estate({ long: 46, deep: 42, way: 10, lawn: '#8a9455' }), mix: [of(tower, 1, { storeys: [14, 28], foot: [1, 2], w: [22, 30], d: [18, 24] }, sand), of(tenement, 1, { storeys: [7, 9], roof: 'flat', w: [22, 28], d: 18, shutters: 0.5, balconies: 1, dormers: false }, sand)], plants: [date, ficus], green: 34, things: [lamp], each: 26 },
    { name: 'works', share: 0.5, where: [0, 0.5], ground: '#aa9878', streets: estate({ long: 84, deep: 54, way: 10, lawn: '#b0a080', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [50, 74], d: [28, 42], roof: ['saw', 'vault'], of: ['brick', 'concrete'], stack: [0, 0, 52] })], plants: [ficus], green: 3, things: [lamp], each: 44 },
    { name: 'garden', share: 0.3, where: [0.4, 1], ground: '#8a9455', streets: green({ colour: '#87954f', trees: 46, paths: 3 }), mix: [of(stall, 1)], plants: [date, ficus], green: 40, things: [lamp], each: 34 },
  ],
  known: [{ quarter: 'khedives', at: [31.2420, 30.0490], round: 760 }, { quarter: 'old', at: [31.2610, 30.0470], round: 950 }, { quarter: 'garden', at: [31.2235, 30.0440], round: 460 }, { quarter: 'brick', at: [31.2050, 30.0500], round: 900 }, { quarter: 'brick', at: [31.1600, 30.0000], round: 2600 }],
  wood: desert,
  marks: [
    { kind: citadel, at: [31.2599, 30.0287], turn: -60, free: 130, ground: '#c2ab80' },
    { kind: pyramid, at: [31.1342, 29.9792], turn: 0, free: 520, how: { h: 139, w: 230, d: 230 }, ground: '#d0b688' }, { kind: pyramid, at: [31.1308, 29.9761], turn: 0, free: 420, how: { h: 136, w: 215, d: 215, cap: true }, ground: '#d0b688' }, { kind: pyramid, at: [31.1282, 29.9725], turn: 0, free: 300, how: { h: 61, w: 104, d: 104 }, ground: '#d0b688' },
  ],
  work: { estate: of(slab, 1, { storeys: 5, w: 42, skin: 'plaster', front: 'balconies' }, sand), kitchen: of(courthouse, 1, { w: 26, d: 22, storeys: 1, lattice: false }), school: of(courthouse, 1, { w: 38, d: 30, storeys: 2, lattice: false }) },
  sketch: {
    rivers: [{ line: [[31.2140, 29.9300], [31.2200, 29.9700], [31.2265, 30.0100], [31.2305, 30.0350], [31.2300, 30.0550], [31.2325, 30.0700], [31.2380, 30.0850], [31.2400, 30.1300]], wide: 380 }, { line: [[31.2265, 30.0220], [31.2195, 30.0300], [31.2150, 30.0450], [31.2165, 30.0600], [31.2235, 30.0720], [31.2330, 30.0770]], wide: 130 }],
    hills: [[31.2860, 30.0180, 150, 2900], [31.3020, 30.0400, 140, 2900], [31.2610, 30.0285, 44, 700], [31.1300, 29.9740, 46, 2400], [31.1000, 29.9600, 70, 4200]],
    half: 14_500, town: 9.6, street: [31.2085, 30.0530, 30], hill: [31.2540, 30.0340, 1900, 318, 15],
  },
  air: '#dccdae',
});
