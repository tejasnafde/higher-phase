import { of } from '../kind';
import people from '../kinds/people';
import bungalow from '../kinds/bungalow';
import church from '../kinds/church';
import deco from '../kinds/deco';
import hall from '../kinds/hall';
import pole from '../kinds/pole';
import portal from '../kinds/portal';
import slab from '../kinds/slab';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { plots } from '../streets/plots';
import { ring } from '../streets/ring';
import { wallOf } from '../town';
import broad from '../trees/broad';
import palm from '../trees/palm';
import savanna from '../woods/savanna';

const royal = of(palm, 3, { high: [13, 19], lean: 0, bark: '#c9c4b6', thick: 0.42, w: 6.5, droop: 0.55, leaves: 10, leaf: '#5f7f3c' }), ficus = of(broad, 3, { w: [8, 13], high: [8, 12], leaf: ['#55703a', '#5f7a3e'] }), flame = of(broad, 1, { form: 'umbrella', w: [9, 12], high: [7, 9], leaf: '#b8502f' });
const pastel = { wall: ['#e3c48c', '#d99a7c', '#a9c4b8', '#e6d4a8', '#9fb8c4', '#dcb0a0', '#c9c48c', '#e9dfc4', '#c98a72', '#b5b8a0', '#d8c9a8', '#8fb0a8'], trim: ['#efe8d4', '#e6dcc0', '#dcd0b0'], accent: ['#3f6f86', '#4f7f6a', '#7a5a42', '#5f8f94', '#8a4a34', '#dcd0b0'] };
const lamp = of(pole, 1, { high: 7 }), bus = of(tram, 0.4, { w: 12 }, { accent: ['#3f6f9a', '#b5533c'] });

const walkers = of(people, 3, { what: ['walk', 'talk', 'talk', 'bicycle'], many: [2, 4], skin: ['#6a452f', '#a5795a', '#c49a78', '#4a3022'] }, { wall: ['#e6e0d0', '#7fa3b9'], trim: ['#d9c8a0'], accent: ['#c9584a', '#d1a33c', '#4f8a7c'] });
/** Havana on its bay: arcades in every colour the sun has washed, flat roofs, royal palms, and the sea wall. */
export default place({
  id: 'havana', name: 'Havana', region: 'cuba-jamaica', at: [-82.3640, 23.1330],
  inks: { ...pastel, roof: ['#a8644a', '#96583f', '#b0785c'] },
  age: [0.4, 1], grid: { turn: 14, crooked: 0.14, main: 22, minor: 10, every: 3 },
  quarters: [
    { name: 'old', share: 2, where: [0.7, 1], ground: '#ab9c80', road: '#8f8878', roadFloor: 'cobble', streets: ring({ side: 62, lane: 7, deep: 19, full: 0.99, court: '#a89a7e', inside: [of(portal, 1, { storeys: 2, w: [9, 11], d: [9, 11], arches: false })], filled: 0.35, square: 15 }), mix: [of(portal, 6, { storeys: [2, 3], w: [10, 19], d: [15, 19], arches: [true, true, false], columns: [true, false] }), of(portal, 1.5, { storeys: [3, 4], w: [14, 20], d: [15, 18] }), of(church, 0.025, { top: 'towers', of: 'stone', high: 30, w: 17, d: 19 }, { wall: ['#c9b48c'], trim: ['#b5a07a'] })], plants: [royal], green: 5, things: [walkers, lamp, lamp, bus], each: 26 },
    { name: 'centro', share: 3, where: [0.35, 0.95], ground: '#a89a80', streets: ring({ side: 76, lane: 10, deep: 18, full: 0.98, filled: 0.7, inside: [of(portal, 1, { storeys: [1, 2], w: [9, 12], d: [9, 12], arches: false, columns: false })] }), mix: [of(portal, 5, { storeys: [2, 3], w: [9, 15], d: [14, 18], arches: [false, false, true], columns: [true, true, false] }), of(deco, 1.4, { storeys: [3, 6], w: [13, 18], d: [14, 17] })], plants: [royal, ficus], green: 4, things: [walkers, lamp, bus], each: 28 },
    { name: 'vedado', share: 3, where: [0, 0.75], ground: '#8f9460', streets: plots({ wide: 25, deep: 36, lane: 11, yard: '#84925a', yardFloor: 'grass', fence: wallOf({ of: 'rail', high: 1.3 }), second: [of(bungalow, 1, { w: [8, 11], d: [7, 9], cover: 'tile', porch: 'none' })], both: 0.2, trees: 3 }), mix: [of(portal, 2, { storeys: 2, w: [14, 18], d: [14, 17], arches: [true, false] }), of(bungalow, 2, { storeys: [1, 2], w: [13, 17], d: [12, 15], porch: ['arches', 'posts'], cover: 'tile' }), of(deco, 2, { storeys: [3, 5], w: [16, 20], d: [14, 17] }), of(tower, 0.7, { storeys: [10, 20], foot: 1, w: [18, 20], d: [18, 22], crown: 'plain' })], plants: [royal, ficus, flame], green: 30, things: [walkers, lamp, bus], each: 30 },
    { name: 'builders', share: 1.6, where: [0, 0.5], ground: '#9a9668', streets: estate({ long: 66, deep: 42, way: 8, across: 0.35, lawn: '#8a975a' }), mix: [of(slab, 1, { storeys: [5, 5], w: [44, 58], d: 11, skin: 'panel', front: ['balconies', 'gallery'], glazed: 0.1, painted: true }, { wall: ['#dcd2b8', '#cfc4a8', '#d8c4a0'], accent: ['#d99a5c', '#5f8f94', '#c9705a', '#d8c070'] })], plants: [royal, ficus, flame], green: 30, things: [walkers, lamp], each: 36 },
    { name: 'works', share: 0.5, where: [0, 0.6], ground: '#a39478', streets: estate({ long: 76, deep: 48, way: 10, lawn: '#a39a78', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [44, 64], d: [24, 36], roof: ['gable', 'saw'], of: ['brick', 'concrete'], stack: [0, 0, 40] }, { roof: ['#8b8a84', '#a8644a'] })], plants: [royal], green: 8, things: [walkers, lamp], each: 40 },
    { name: 'park', share: 0.3, where: [0.3, 1], ground: '#84925a', streets: green({ colour: '#84945a', trees: 40, paths: 4 }), mix: [of(bungalow, 1)], plants: [royal, ficus, flame], green: 40, things: [walkers, lamp], each: 28 },
  ],
  known: [{ quarter: 'old', at: [-82.3525, 23.1380], round: 640 }, { quarter: 'centro', at: [-82.3680, 23.1385], round: 700 }, { quarter: 'vedado', at: [-82.3930, 23.1370], round: 1300 }, { quarter: 'park', at: [-82.3585, 23.1370], round: 150 }, { quarter: 'builders', at: [-82.3250, 23.1600], round: 1200 }],
  wood: { ...savanna, thick: 30, trees: [royal, ficus, flame], ground: ['#8a9a50', '#b0a060'], rock: '#9a8a70', crops: ['#8fa24c', '#a3ad58', '#a8704c', '#7f9646'] },
  work: { estate: of(slab, 1, { storeys: 5, w: 50, d: 11, front: 'balconies', glazed: 0.1, painted: true }), kitchen: of(portal, 1, { w: 24, d: 15, storeys: 1 }), school: of(portal, 1, { w: 44, d: 16, storeys: 2, arches: false }) },
  sketch: {
    water: [[[-82.60, 23.40], [-82.60, 23.1160], [-82.4700, 23.1200], [-82.4150, 23.1310], [-82.4020, 23.1420], [-82.3850, 23.1445], [-82.3700, 23.1420], [-82.3600, 23.1465], [-82.3560, 23.1470], [-82.3535, 23.1455], [-82.3555, 23.1515], [-82.3300, 23.1620], [-82.20, 23.1720], [-82.20, 23.40]], [[-82.3480, 23.1390], [-82.3460, 23.1310], [-82.3520, 23.1230], [-82.3440, 23.1120], [-82.3250, 23.1160], [-82.3210, 23.1290], [-82.3340, 23.1390]]],
    rivers: [{ line: [[-82.3575, 23.1520], [-82.3540, 23.1470], [-82.3490, 23.1420], [-82.3440, 23.1370]], wide: 260 }],
    hills: [[-82.3430, 23.1480, 26, 900], [-82.3800, 23.1230, 30, 1500]], town: 7.5, street: [-82.3645, 23.1365, 70], hill: [-82.3590, 23.1405, 1500, 48, 15],
  },
  air: '#d8d6c4',
});
