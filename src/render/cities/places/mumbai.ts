import { of } from '../kind';
import people from '../kinds/people';
import chawl from '../kinds/chawl';
import deco from '../kinds/deco';
import hall from '../kinds/hall';
import lanehouse from '../kinds/lanehouse';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { ring } from '../streets/ring';
import { rows } from '../streets/rows';
import broad from '../trees/broad';
import palm from '../trees/palm';
import monsoon from '../woods/monsoon';

const rain = of(broad, 3, { form: 'umbrella', w: [11, 16], high: [10, 14], leaf: ['#58703a', '#667d40'] }), almond = of(broad, 2, { form: 'layers', w: [6, 9], high: [7, 11], leaf: '#6c7f3c' }), coco = of(palm, 2, { high: [10, 17] });
const lamp = of(pole, 1, { high: 8 }), stalls = of(stall, 2, { cart: [true, false] });

const walkers = of(people, 5, { what: ['walk', 'walk', 'talk', 'cart', 'bicycle'], many: [2, 4], skin: ['#7a5238', '#8f6546', '#a5795a'] }, { wall: ['#e6e0d0', '#5f7f9a'], trim: ['#d9c8a0', '#c9784c'], accent: ['#b0483a', '#d19a3a', '#3f7a6c'] });
/** Bombay island from Colaba to Mahim. Outline by our own reading of the map. */
export default place({
  id: 'mumbai', name: 'Mumbai', region: 'konkan', at: [72.8290, 18.9580],
  inks: { wall: ['#e2d3b0', '#d9c39a', '#cfc4a8', '#e6dcc4', '#c9b48c', '#b9c0b0', '#d9b79a', '#bcae95'], roof: ['#8d5a46', '#7d4f40', '#96694f', '#6f4b3f', '#6e5f54', '#8a7462'], trim: ['#7d6148', '#6d7f74', '#8a7a62', '#5f7f86', '#d6cbb4'], accent: ['#3f6f86', '#b5533c', '#c9a04a', '#4f8070', '#8a4a5a'] },
  age: [0.35, 1], grid: { turn: 12, crooked: 0.42, main: 24, minor: 11, every: 3 },
  quarters: [
    { name: 'chawls', share: 3, where: [0.2, 1], ground: '#a08f78', road: '#7a7168', streets: rows({ long: 84, deep: 38, lane: 7, across: 6, askew: 0.35, gap: [0.5, 3] }), mix: [of(chawl, 5, { storeys: [3, 5], w: [18, 34], rail: ['rail', 'rail', 'boards'] }), of(chawl, 4, { roof: 'flat', storeys: [3, 5], w: [16, 28] }), of(tower, 0.25, { storeys: [9, 20], foot: 2, w: [15, 18], d: [14, 17] }), of(slab, 1, { skin: 'plaster', storeys: [4, 7], w: [20, 32], d: 12, front: ['gallery', 'balconies'], tanks: true }), of(tenement, 1.5, { roof: 'flat', storeys: [3, 5], w: [12, 18], d: [11, 14], shutters: 0.4, balconies: 0.6 })], plants: [almond, coco, rain], green: 20, things: [walkers, lamp, stalls, stalls], each: 21 },
    { name: 'marine', share: 1.2, where: [0, 1], on: { shore: 260, flat: 0.05 }, ground: '#aba08a', road: '#6f6c69', streets: ring({ side: 80, lane: 14, deep: 18, gap: [3, 9], back: 2.5, green: true, court: '#87905c', square: 14 }), mix: [of(deco, 1, { storeys: [4, 6], w: [17, 26] }, { wall: ['#eadfc2', '#e6d3a6', '#e9d9c0', '#d9cfb4', '#ecd9b6'], accent: ['#c98f5a', '#8fa79a', '#d9a87c', '#5f8f94', '#e0c27a'], trim: ['#f0e9d6', '#e8dcc0'] })], plants: [coco, rain], green: 16, things: [walkers, lamp], each: 30 },
    { name: 'fort', share: 1, where: [0.35, 1], ground: '#a99d88', streets: ring({ side: 66, lane: 11, deep: 16, inside: [of(tenement, 1, { w: 12, d: 10, storeys: 3, roof: 'hip', cover: 'tile' })], filled: 0.5 }), mix: [of(tenement, 3, { skin: 'stone', arch: 0.9, storeys: [3, 5], roof: ['hip', 'gable'], cover: 'tile', w: [18, 28], d: [13, 16], balconies: 0.5 }, { wall: ['#b7a27a', '#a98f68', '#c7b48c', '#9d8a6c'] }), of(deco, 1, { storeys: [4, 6] })], plants: [rain], green: 10, things: [walkers, lamp, stalls], each: 24 },
    { name: 'lanes', share: 1.6, where: [0, 0.75], ground: '#95836c', road: '#9d8f7a', roadFloor: 'paving', streets: rows({ long: 46, deep: 15.5, lane: 2.3, across: 2.6, askew: 1, gap: [0, 0.3] }), mix: [of(lanehouse, 5, { storeys: [2, 2], w: [3.6, 6.2], d: [5.5, 7.6], roof: ['sheet', 'sheet', 'patched'], upper: ['same', 'same', 'sheet'] }, { roof: ['#8f9496', '#a8876a', '#7a6a5c', '#9a9a92', '#6d7f8a', '#8c5f48'], wall: ['#d8c49c', '#8fb0ae', '#d9a98a', '#c8c0a8', '#9fb58c', '#b98a66', '#c2b7a0', '#a7a9a2'] }), of(lanehouse, 2, { storeys: [1, 3], roof: 'flat', w: [4, 7], d: [6, 7.6] }), of(chawl, 0.15, { storeys: 3, w: 18, d: 8 })], plants: [almond, coco], green: 3, things: [walkers, stalls], each: 60 },
    { name: 'estates', share: 2, where: [0, 0.9], ground: '#a89c80', streets: estate({ long: 62, deep: 36, way: 7, across: 0.25, lawn: '#8f8f5e', every: 9 }), mix: [of(slab, 2, { skin: 'plaster', storeys: [4, 7], w: [34, 52], front: ['balconies', 'loggias', 'gallery'], tanks: true, glazed: 0.7, d: 12 }), of(tower, 1, { storeys: [12, 24], foot: [0, 3], w: [20, 26], d: [19, 23] })], plants: [rain, coco, almond], green: 40, things: [walkers, lamp], each: 34 },
    { name: 'towers', share: 1.3, where: [0.1, 0.85], ground: '#a79c84', streets: estate({ long: 66, deep: 62, way: 9, lawn: '#a39a80', lawnFloor: 'paving' }), mix: [of(tower, 5, { storeys: [24, 52], foot: [4, 8], w: [24, 30], d: [22, 28], crown: ['tank', 'frame', 'frame'] }, { wall: ['#dcd6c6', '#cfc8b6', '#d9cdb0', '#b9bcb4', '#c9b9a0'], trim: ['#b0a896', '#8f8a7e'] }), of(tower, 1, { skin: 'glass', storeys: [20, 34], foot: 2, wings: false }, { wall: ['#4d6a70', '#5a6f6c', '#3f5a66'] })], plants: [coco, rain], green: 30, things: [walkers, lamp], each: 36 },
    { name: 'docks', share: 0.6, where: [0, 1], on: { shore: 380 }, ground: '#9c8f7c', streets: estate({ long: 78, deep: 48, way: 9, lawn: '#a39580', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [48, 70], d: [24, 38], roof: ['gable', 'saw', 'vault'], stack: [0, 0, 34], of: ['brick', 'sheet'] }, { roof: ['#8b8a84', '#7d6a5c', '#8c5a48'] })], plants: [almond], green: 4, things: [walkers, lamp], each: 40 },
    { name: 'maidan', share: 0.35, where: [0, 1], ground: '#8d8c58', streets: green({ colour: '#9a955e', trees: 6, paths: 2 }), mix: [of(stall, 1)], plants: [coco, rain], green: 6, things: [walkers, lamp], each: 30 },
  ],
  known: [
    { quarter: 'marine', at: [72.8258, 18.9375], round: 240 }, { quarter: 'marine', at: [72.8248, 18.9425], round: 200 }, { quarter: 'maidan', at: [72.8297, 18.9330], round: 300 }, { quarter: 'fort', at: [72.8345, 18.9320], round: 560 }, { quarter: 'chawls', at: [72.8215, 18.9560], round: 700 }, { quarter: 'chawls', at: [72.8400, 18.9900], round: 900 },
    { quarter: 'docks', at: [72.8470, 18.9560], round: 520 }, { quarter: 'lanes', at: [72.8530, 19.0420], round: 950 }, { quarter: 'towers', at: [72.8280, 18.9990], round: 620 }, { quarter: 'lanes', at: [72.8290, 18.9740], round: 420 },
  ],
  wood: monsoon,
  work: { estate: of(slab, 1, { skin: 'plaster', storeys: 5, w: 44, front: 'gallery', cap: 'hip', d: 12 }), kitchen: of(hall, 1, { w: 34, d: 18, high: 5, roof: 'gable', of: 'brick' }, { roof: ['#9c4f38'] }), school: of(chawl, 1, { storeys: 3, w: 40, shops: false }) },
  sketch: {
    water: [[[72.70, 18.80], [73.0, 18.80], [73.0, 19.12], [72.70, 19.12]]],
    isles: [[[72.8065, 18.8925], [72.8130, 18.9080], [72.8190, 18.9250], [72.8228, 18.9300], [72.8235, 18.9440], [72.8190, 18.9520], [72.8130, 18.9545], [72.8020, 18.9500], [72.7945, 18.9435], [72.7970, 18.9530], [72.8035, 18.9660], [72.8080, 18.9740], [72.8120, 18.9840], [72.8150, 18.9900], [72.8145, 19.0050], [72.8165, 19.0230], [72.8270, 19.0180], [72.8360, 19.0270], [72.8390, 19.0400], [72.8300, 19.0480], [72.8200, 19.0500], [72.8220, 19.1100], [72.9100, 19.1100], [72.8800, 19.0300], [72.8580, 18.9980], [72.8520, 18.9750], [72.8490, 18.9600], [72.8420, 18.9450], [72.8370, 18.9300], [72.8352, 18.9212], [72.8280, 18.9110], [72.8160, 18.8960]]],
    hills: [[72.8035, 18.9560, 48, 1100], [72.8420, 18.9640, 14, 700]],
    town: 11, street: [72.8212, 18.9562, 20], hill: [72.8262, 18.9420, 2300, 38, 17],
  },
  air: '#d9cdb4',
});
