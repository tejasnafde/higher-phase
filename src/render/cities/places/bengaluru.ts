import { of } from '../kind';
import people from '../kinds/people';
import bungalow from '../kinds/bungalow';
import hall from '../kinds/hall';
import lanehouse from '../kinds/lanehouse';
import plothouse from '../kinds/plothouse';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { plots } from '../streets/plots';
import { rows } from '../streets/rows';
import { wallOf } from '../town';
import broad from '../trees/broad';
import palm from '../trees/palm';
import monsoon from '../woods/monsoon';

const rain = of(broad, 4, { form: 'umbrella', w: [13, 20], high: [11, 16], leaf: ['#56703a', '#627a3e'] }), pink = of(broad, 1, { w: [7, 10], high: [8, 11], leaf: ['#cf93a8', '#b98ac0'] }), gold = of(broad, 0.8, { w: [7, 10], high: [8, 12], leaf: ['#6b8040', '#b0702f'] }), neem = of(broad, 3, { w: [7, 11], high: [8, 13], leaf: ['#5d7838', '#6f8540'] }), coco = of(palm, 1.2, { high: [9, 14] });
const colours = { wall: ['#e6dcc4', '#e9c9a0', '#d98f6c', '#c9d1a4', '#e6b4a0', '#a9c4c4', '#efe6d2', '#d8b06a', '#c9a0a8', '#dcd0b8', '#9fb59a', '#e8d4a8'], trim: ['#f0e8d6', '#d8c8a8', '#b06a4e', '#e6dcc4'], accent: ['#8a4a34', '#4f6a72', '#3f5f4a', '#7a6a58', '#b5533c'] };
const lamp = of(pole, 1, { high: 7.5, wires: 2 }), bus = of(tram, 0.5, {}, { accent: ['#3f6f9a', '#4f7f5a'] });

const walkers = of(people, 3, { what: ['walk', 'walk', 'talk', 'bicycle'], many: [2, 4], skin: ['#7a5238', '#8f6546', '#6a452f'] }, { wall: ['#e6e0d0', '#6f8aa0'], trim: ['#d9c8a0'], accent: ['#b0483a', '#d19a3a', '#7a4f7f'] });
/** Bengaluru on its plateau: low and middling, every house another colour, under the crowns of rain trees. */
export default place({
  id: 'bengaluru', name: 'Bengaluru', region: 'karnataka', at: [77.5900, 12.9700],
  inks: { ...colours, roof: ['#a8583c', '#9a5038', '#b0664a', '#8a4a38'] },
  age: [0.1, 0.65], grid: { turn: -8, crooked: 0.34, main: 22, minor: 11, every: 3 },
  quarters: [
    { name: 'layout', share: 5, where: [0, 0.95], ground: '#a8927a', streets: rows({ long: 92, deep: 29, lane: 8, across: 8, askew: 0.16, gap: [0.3, 1.3], back: 1, full: 0.94, park: 18 }), mix: [of(plothouse, 6, { storeys: [2, 4], w: [6.5, 10.5], d: [10.5, 13], tank: true, car: [true, false], grille: [true, true, false] }), of(bungalow, 0.5, { w: [9, 11], d: [10, 12], porch: 'monkey' })], plants: [rain, neem, pink, gold, coco], green: 15, things: [walkers, lamp, lamp, lamp, bus], each: 32 },
    { name: 'pete', share: 1.6, where: [0.6, 1], ground: '#9c8a74', streets: rows({ long: 60, deep: 31, lane: 5, across: 5, askew: 0.6, gap: 0, full: 0.97 }), mix: [of(plothouse, 5, { storeys: [3, 5], w: [5.5, 9], d: [12, 15], car: false, grille: [true, false] }), of(bungalow, 0.8, { w: [8, 11], d: [12, 14], storeys: [1, 2], porch: 'posts' })], plants: [neem, coco], green: 3, things: [walkers, lamp, of(stall, 2, { cart: [true, false] })], each: 24 },
    { name: 'bungalows', share: 1.1, where: [0.3, 0.95], ground: '#98966a', streets: plots({ wide: 27, deep: 34, lane: 8, yard: '#88935a', yardFloor: 'grass', fence: wallOf({ of: 'wall', high: 1.5 }, { wall: ['#d9ccb0', '#cdbfa4'] }), second: [of(plothouse, 1, { storeys: [2, 3], w: [8, 10], d: [9, 11] })], both: 0.3, trees: 3 }), mix: [of(bungalow, 3, { porch: ['monkey', 'posts', 'arches'], w: [14, 18], d: [11, 14] }, { wall: ['#eee4cc', '#e6d4b0', '#d9a08a', '#efe8d8'] }), of(plothouse, 1, { storeys: 3, w: [12, 15], d: [12, 14] })], plants: [rain, rain, pink, gold, coco], green: 30, things: [walkers, lamp], each: 30 },
    { name: 'flats', share: 1.3, where: [0, 0.8], ground: '#a29878', streets: estate({ long: 52, deep: 36, way: 8, across: 0.3, lawn: '#8c9358' }), mix: [of(slab, 3, { skin: 'plaster', storeys: [4, 6], w: [30, 42], d: 14, front: 'balconies', tanks: true, glazed: 0.15, stairs: 2 }), of(tower, 1, { storeys: [10, 19], w: [20, 26], foot: 0 })], plants: [rain, coco, pink], green: 46, things: [walkers, lamp], each: 34 },
    { name: 'works of thought', share: 0.7, where: [0, 0.55], ground: '#a09a84', streets: estate({ long: 78, deep: 62, way: 12, across: 0.3, lawn: '#8a985a' }), mix: [of(tower, 1, { skin: 'glass', storeys: [5, 12], foot: 0, w: [40, 62], d: [24, 32], wings: false, crown: 'plain' }, { wall: ['#4f7480', '#5f8088', '#6f7f78', '#46606c'], trim: ['#cfc9bb', '#b5533c'] })], plants: [rain, coco, gold], green: 50, things: [walkers, lamp], each: 36 },
    { name: 'lanes', share: 0.6, where: [0, 0.8], ground: '#97836a', road: '#a39378', roadFloor: 'paving', streets: rows({ long: 46, deep: 16, lane: 2.8, across: 3, askew: 0.8 }), mix: [of(lanehouse, 1, { storeys: [1, 2], roof: ['flat', 'flat', 'sheet'], w: [4, 6.5], d: [6, 7.6] })], plants: [neem, coco], green: 8, each: 60 },
    { name: 'works', share: 0.35, where: [0, 0.5], ground: '#a08f78', streets: estate({ long: 80, deep: 50, way: 10, lawn: '#a39878', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [44, 68], d: [26, 38], roof: ['gable', 'saw'], of: ['brick', 'sheet'] }, { roof: ['#8b8a84', '#7d6a5c', '#9a5038'] })], plants: [rain], green: 20, each: 40, things: [walkers, lamp] },
    { name: 'park', share: 0.5, where: [0, 1], ground: '#7f8a4c', streets: green({ colour: '#7f8f4c', trees: 62, paths: 3 }), mix: [of(bungalow, 1)], plants: [rain, rain, pink, gold, neem], green: 60, each: 40, things: [walkers, lamp] },
  ],
  known: [{ quarter: 'park', at: [77.5945, 12.9765], round: 620 }, { quarter: 'park', at: [77.5850, 12.9500], round: 560 }, { quarter: 'pete', at: [77.5770, 12.9660], round: 760 }, { quarter: 'bungalows', at: [77.6030, 12.9900], round: 560 }],
  wood: { ...monsoon, thick: 40, ground: ['#8a8c50', '#b08a5c'], rock: '#9a8672', crops: ['#a8774e', '#9a9a52', '#b98a5c', '#7f9148', '#a06a46'] },
  work: { estate: of(slab, 1, { skin: 'plaster', storeys: 4, w: 42, front: 'balconies', tanks: true }), kitchen: of(bungalow, 1, { w: 26, d: 15, porch: 'posts' }), school: of(bungalow, 1, { w: 38, d: 13, storeys: 2, porch: 'arches' }) },
  sketch: { water: [[[77.6165, 12.9770], [77.6215, 12.9775], [77.6230, 12.9850], [77.6190, 12.9885], [77.6165, 12.9840]], [[77.5860, 12.9440], [77.5885, 12.9450], [77.5880, 12.9475], [77.5862, 12.9468]], [[77.5690, 12.9890], [77.5730, 12.9880], [77.5740, 12.9920], [77.5700, 12.9930]]], hills: [[77.5650, 12.9430, 26, 1500], [77.5880, 13.0050, 22, 1900]], town: 7.5, street: [77.5835, 12.9765, 20], hill: [77.5850, 12.9640, 1500, 20, 17] },
  air: '#d3d3c4',
});
