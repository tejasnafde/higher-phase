import { of } from '../kind';
import hall from '../kinds/hall';
import people from '../kinds/people';
import pole from '../kinds/pole';
import siheyuan from '../kinds/siheyuan';
import sunslab from '../kinds/sunslab';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { rows } from '../streets/rows';
import { wallOf } from '../town';
import { yards } from '../streets/yards';
import broad from '../trees/broad';
import fir from '../trees/fir';
import plainfields from '../woods/plainfields';

const scholar = of(broad, 4, { w: [7, 10], high: [9, 14], leaf: ['#5f7f42', '#6b8a49', '#577740'] }), poplar = of(broad, 2, { form: 'slim', w: [3.5, 5], high: [13, 18], bark: '#b9b4a2', leaf: ['#708c4a', '#7d974f'] }), cypress = of(fir, 1, { w: [3, 4], high: [7, 12], leaf: '#445f40' });
const lamp = of(pole, 1, { high: 9 }), walkers = of(people, 4, { what: ['walk', 'bicycle', 'bicycle', 'bicycle', 'talk', 'cart'], many: [2, 4], skin: ['#c9a07c', '#b98a66'] }, { wall: ['#3f4a58', '#58606a'], trim: ['#d8d4c8'], accent: ['#b0483a', '#4f7f9a', '#d9b25c'] }), bus = of(tram, 0.7, { w: 18, cars: 2, high: 3.1 }, { accent: ['#3f7f5c', '#b8392c', '#d8d4c8'] });
const nursery = of(tenement, 1, { storeys: 3, w: [34, 46], d: 13, roof: 'flat', shops: false, dormers: false, balconies: 0 }, { wall: ['#d9c9a8', '#c98f74'] }), gate = wallOf({ of: 'brick', high: 2.2 });
const plain = { wall: ['#c9beaa', '#b9b2a4', '#d3c7ac', '#c4a890', '#b0735c', '#bcb9b0', '#cfc9bc'], trim: ['#dedbd0', '#c9c4b8'], accent: ['#4f6f8f', '#9a4a3c', '#5f7f86', '#7f8a8c'], roof: ['#74787a', '#6a6f72', '#7f807c'] };

/** Beijing: a palace, grey lanes of court houses under trees, and round them ring after ring of walled estates, every house in ranks that face the south sun, every balcony a room with a cage and a cooler. */
export default place({
  id: 'beijing', name: 'Beijing', region: 'beijing-hebei', at: [116.3972, 39.9100],
  inks: plain, age: [0.15, 0.6], grid: { turn: 0, crooked: 0.04, main: 46, minor: 11, every: 3 },
  quarters: [
    { name: 'hutong', share: 1.5, where: [0.84, 1], ground: '#9a968c', road: '#8d8a84', streets: rows({ long: 84, deep: 50, lane: 6, across: 5, askew: 0.06, gap: 0, full: 0.97 }), mix: [of(siheyuan, 6, { w: [15, 22], d: [21, 25], filled: [0.3, 0.9] }), of(tenement, 0.3, { storeys: [3, 4], w: [20, 28], d: 13, roof: 'flat', shops: true, dormers: false, balconies: 0 }, { wall: ['#a8a49a', '#b5a58c'] })], plants: [scholar], green: 26, things: [of(pole, 1, { high: 7.5, wires: 3, lamp: false }), walkers, walkers], each: 22 },
    { name: 'six floors', share: 5, where: [0.1, 1], ground: '#969270', streets: yards({ plans: { rows: 1 }, gap: [9, 13], apart: [19, 23], deep: 12, cut: [1, 1], common: [nursery], lawn: '#8b9162', way: 4, wall: gate }), mix: [of(sunslab, 6, { storeys: [5, 6, 6], w: [52, 74], stairs: 4, skin: ['plaster', 'plaster', 'brick', 'panel'], cap: ['flat', 'flat', 'flat', 'sheet'] })], plants: [scholar, poplar], green: 60, things: [lamp, walkers, walkers], each: 28 },
    { name: 'towers', share: 3.2, where: [0, 0.97], ground: '#969270', streets: yards({ plans: { rows: 3, free: 1 }, gap: [20, 34], apart: [44, 60], deep: 20, cut: [1, 1], common: [nursery], lawn: '#87935f', wall: gate }), mix: [of(tower, 3, { storeys: [18, 28], foot: [0, 0, 1], w: [28, 36], d: [18, 22], crown: ['plain', 'tank'], wings: [true, false] }, { wall: ['#c9b49a', '#d6cfc0', '#a86a54', '#b9b5ac', '#cbbfa4'], trim: ['#e0dcd0'] }), of(sunslab, 2, { storeys: [11, 14], w: [54, 70], d: 14, skin: ['panel', 'plaster'], stairs: 3, cages: 0.15 })], plants: [scholar, cypress, poplar], green: 70, things: [lamp, walkers, bus], each: 34 },
    { name: 'offices', share: 1, where: [0.5, 1], ground: '#a29d92', streets: estate({ long: 74, deep: 66, way: 14, across: 0.3, lawn: '#a39e92', lawnFloor: 'paving' }), mix: [of(tower, 3, { skin: 'glass', storeys: [14, 32], foot: [1, 3], w: [36, 52], d: [30, 40], wings: false, crown: 'plain' }, { wall: ['#5f7580', '#4f646e', '#73858a', '#8a7a64'] })], plants: [scholar], green: 24, things: [lamp, bus, walkers], each: 30 },
    { name: 'works', share: 0.8, where: [0, 0.5], ground: '#a39a86', streets: estate({ long: 84, deep: 52, way: 11, lawn: '#a59c88', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [54, 78], d: [28, 40], roof: ['gable', 'saw'], of: ['brick', 'sheet'] }, { roof: ['#4f7596', '#8f8d86', '#4f7596'] })], plants: [poplar], green: 16, things: [lamp], each: 40 },
    { name: 'village', share: 1, where: [0, 0.3], ground: '#a89c80', road: '#a39a88', streets: rows({ long: 90, deep: 32, lane: 5, across: 5, askew: 0.1, gap: [0, 0.4], full: 0.96 }), mix: [of(siheyuan, 1, { w: [12, 15], d: [14, 15.5], tree: false, filled: 0.9 }, { roof: ['#74787a', '#9a5a48', '#4f7596'] })], plants: [poplar], green: 14, things: [of(pole, 1, { high: 7.5, wires: 3, lamp: false }), walkers], each: 30 },
    { name: 'park', share: 0.6, where: [0, 1], ground: '#7f9058', streets: green({ colour: '#80925a', trees: 110, paths: 3 }), mix: [of(siheyuan, 1)], plants: [cypress, scholar], green: 90, things: [walkers], each: 36 },
  ],
  known: [{ quarter: 'six floors', at: [116.3500, 39.9600], round: 520 }, { quarter: 'hutong', at: [116.3860, 39.9350], round: 560 }, { quarter: 'hutong', at: [116.4120, 39.9330], round: 620 }, { quarter: 'hutong', at: [116.3900, 39.8930], round: 420 }, { quarter: 'park', at: [116.4070, 39.8820], round: 850 }, { quarter: 'park', at: [116.3960, 39.9250], round: 330 }, { quarter: 'hutong', at: [116.3720, 39.9200], round: 380 }, { quarter: 'offices', at: [116.4580, 39.9120], round: 850 }],
  wood: plainfields,
  work: { estate: of(sunslab, 1, { storeys: 6, w: 62, cages: 0 }), kitchen: of(siheyuan, 1, { w: 24, d: 26, filled: 0 }), school: of(tenement, 1, { storeys: 4, w: 52, d: 14, roof: 'flat', shops: false, balconies: 0, dormers: false }) },
  sketch: {
    water: [[[116.3825, 39.9200], [116.3875, 39.9210], [116.3880, 39.9300], [116.3845, 39.9320], [116.3820, 39.9270]], [[116.3800, 39.9100], [116.3850, 39.9110], [116.3855, 39.9190], [116.3810, 39.9190]], [[116.3890, 39.9330], [116.3920, 39.9370], [116.3830, 39.9440], [116.3770, 39.9460], [116.3790, 39.9410]]],
    hills: [[116.2050, 39.9950, 380, 5600], [116.2200, 39.9300, 160, 3600], [116.3966, 39.9252, 42, 260]], half: 14_000, town: 15,
    ways: [{ line: [[116.3490, 39.9490], [116.4340, 39.9490], [116.4340, 39.8715], [116.3490, 39.8715], [116.3490, 39.9490]], wide: 62 }, { line: [[116.3050, 39.9670], [116.4610, 39.9670], [116.4610, 39.8570], [116.3050, 39.8570], [116.3050, 39.9670]], wide: 66 }, { line: [[116.2400, 39.9075], [116.5500, 39.9075]], wide: 74 }, { line: [[116.3220, 39.8950], [116.3000, 39.8800], [116.2500, 39.8500]], wide: 52, rail: true }, { line: [[116.4270, 39.9030], [116.4500, 39.8930], [116.5400, 39.8800]], wide: 40, rail: true }],
    street: [116.4110, 39.9340, 0], hill: [116.3972, 39.9110, 1900, 0, 16], yard: [116.3500, 39.9600, 420, 340, 14],
  },
  air: '#d8d4c4',
});
