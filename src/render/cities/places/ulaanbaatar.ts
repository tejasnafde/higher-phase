import { of } from '../kind';
import people from '../kinds/people';
import cottage from '../kinds/cottage';
import ger from '../kinds/ger';
import hall from '../kinds/hall';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { plots } from '../streets/plots';
import { ring } from '../streets/ring';
import { yards } from '../streets/yards';
import plotWall from '../kinds/wall';
import { wallOf } from '../town';
import broad from '../trees/broad';
import fir from '../trees/fir';
import steppe from '../woods/steppe';

const poplar = of(broad, 3, { form: 'slim', w: [3.5, 5.5], high: [8, 13], leaf: ['#7f8f48', '#8f9a50'], bark: '#b9b2a0' }), larch = of(fir, 1, { w: [3.5, 5], high: [7, 12], leaf: '#5d6f3c' }), lamp = of(pole, 1, { high: 9 });
const house = of(cottage, 1, { w: [6.5, 9.5], d: [5.5, 7.5], of: ['boards', 'brick', 'plaster'], roof: ['gable', 'hip', 'hip', 'mansard'], cover: 'sheet', pitch: [0.3, 0.45], porch: [true, false] }, { roof: ['#3f7a5c', '#2f6f8c', '#a33d30', '#3b5f94', '#7c3a34', '#5f8f86', '#8f8a80', '#b5673a'], wall: ['#d9cdb4', '#b98a66', '#c9b48c', '#e3dccb', '#a9806a', '#9fb0a8'] });

const walkers = of(people, 2, { what: ['walk', 'walk', 'talk'], many: [2, 4], skin: ['#b98a66', '#a87a58'] }, { wall: ['#3f4a58', '#5a4a44'], trim: ['#a59a86'], accent: ['#2f5f8a', '#8a3a3a', '#3f6a4c'] });
/** Ulaanbaatar in the valley of the Tuul: panels on the flat, fenced plots with gers and bright roofs up every side valley. */
export default place({
  id: 'ulaanbaatar', name: 'Ulaanbaatar', region: 'eastern-mongolia', at: [106.9170, 47.9180],
  inks: { wall: ['#dcd5c4', '#cfc6b2', '#d9c7a2', '#c9cbc2', '#d8b9a0', '#b9c4c0'], roof: ['#3f7a5c', '#2f6f8c', '#a33d30', '#7c3a34', '#8f8a80'], trim: ['#a8875f', '#8f7f6a', '#c9bda4', '#7d7468', '#b59a72'], accent: ['#b9765a', '#5f8294', '#6f8f7c', '#a8604f', '#c9ab6c', '#c9bda4', '#b5a78c'] },
  age: [0.15, 0.7], grid: { turn: 4, crooked: 0.12, main: 34, minor: 14, every: 3 },
  quarters: [
    { name: 'centre', share: 1, where: [0.78, 1], ground: '#a8a08c', streets: ring({ side: 104, lane: 12, deep: 15, gap: [8, 22], back: 4, green: true, court: '#9a9a66' }), mix: [of(tenement, 3, { storeys: [3, 4], roof: ['hip', 'flat'], cover: 'sheet', w: [26, 40], d: [13, 15], arch: 0.3, balconies: 0.3, dormers: false }, { wall: ['#dcb98a', '#d9a58a', '#e0d2b4', '#c98f78', '#cfc6a4'], roof: ['#7c3a34', '#5f7f6a', '#6d6a64'] }), of(tower, 1, { skin: 'glass', storeys: [12, 22], w: [24, 30], foot: 1, wings: false }, { wall: ['#4f7584', '#5b7f8c', '#44606c'] })], plants: [poplar, larch], green: 25, things: [walkers, lamp], each: 34 },
    { name: 'panels', share: 3, where: [0.42, 0.92], on: { flat: 0.05 }, ground: '#a49d86', streets: yards({ plans: { round: 4, comb: 2, free: 2, rows: 1 }, gap: [12, 34], apart: [34, 66], deep: 15, cut: [1, 1], lawn: '#a19d6c', common: [of(tenement, 1, { storeys: 2, w: 44, d: 14, roof: 'flat', shops: false, dormers: false })], small: [of(plotWall, 1, { w: [14, 30], d: 5.5, high: 2.3, of: 'brick' })] }), mix: [of(slab, 3, { storeys: 9, w: [58, 78], front: ['loggias', 'balconies'], painted: [true, false], glazed: 0.8 }), of(slab, 2, { storeys: 5, w: [52, 70], front: 'balconies', glazed: 0.7 }), of(slab, 1, { storeys: 12, w: [28, 36], d: 15, front: 'loggias', stairs: 2, painted: true })], plants: [poplar, larch], green: 24, things: [walkers, lamp], each: 40 },
    { name: 'new towers', share: 0.8, where: [0.4, 0.95], on: { flat: 0.05 }, ground: '#a49d86', streets: yards({ plans: { free: 3, round: 1 }, gap: [16, 40], apart: [30, 60], deep: 24, cut: [1, 2], lawn: '#a59f78' }), mix: [of(tower, 1, { storeys: [14, 20], foot: [0, 2], w: [22, 28], d: [19, 23], crown: ['plain', 'hip'] }, { wall: ['#b07f5f', '#d9cdb4', '#a0685a', '#c9a678', '#c9c2b2'], roof: ['#7c3a34', '#2f6f8c'] })], plants: [poplar], green: 14, things: [walkers, lamp], each: 40 },
    { name: 'ger', share: 5, where: [0, 0.44], ground: '#b3a27c', road: '#bba986', roadFloor: 'earth', streets: plots({ wide: 23, deep: 27, lane: 7, askew: 0.35, yard: '#b09d75', fence: wallOf({ of: 'boards', high: [1.7, 2.1] }, { trim: ['#8a7a64', '#9c8a6e', '#6f665a', '#7d8f86', '#a58c68'] }), second: [of(ger, 1, { w: [5.8, 6.6] }, { accent: ['#c9622c', '#b8392c', '#2f6f8c'] })], both: 0.72, trees: 0 }), mix: [{ ...house, share: 3 }, of(ger, 2, {}, { accent: ['#c9622c', '#b8392c'] })], plants: [poplar], green: 1, things: [walkers, of(pole, 1, { high: 7.5, wires: 2, lamp: false })], each: 34 },
    { name: 'works', share: 0.6, where: [0.25, 0.6], on: { flat: 0.05 }, ground: '#a2937a', streets: estate({ long: 88, deep: 56, way: 10, lawn: '#a89b80', lawnFloor: 'earth' }), mix: [of(hall, 1, { w: [50, 74], d: [26, 40], roof: ['gable', 'saw'], of: ['concrete', 'brick', 'sheet'], stack: [0, 0, 46] }, { roof: ['#8b8a84', '#4f7a8c', '#7d6a5c'] })], green: 0, things: [walkers, lamp], each: 44 },
    { name: 'park', share: 0.25, where: [0.3, 1], on: { flat: 0.05 }, ground: '#9a9a62', streets: green({ colour: '#9c9c64', trees: 34, paths: 4 }), mix: [of(ger, 1)], plants: [poplar, larch], green: 30, things: [walkers, lamp], each: 34 },
  ],
  known: [{ quarter: 'ger', at: [106.8960, 47.9290], round: 620 }, { quarter: 'centre', at: [106.9170, 47.9190], round: 520 }],
  wood: steppe,
  work: { estate: of(slab, 1, { storeys: 5, w: 60, front: 'loggias', painted: true }), kitchen: of(hall, 1, { w: 34, d: 18, high: 5, roof: 'gable', of: 'brick' }, { roof: ['#3f7a5c'] }), school: of(tenement, 1, { storeys: 3, w: 46, d: 15, roof: 'hip', shops: false, dormers: false }) },
  sketch: {
    rivers: [{ line: [[107.06, 47.905], [107.0, 47.893], [106.95, 47.889], [106.91, 47.8845], [106.86, 47.885], [106.80, 47.876], [106.74, 47.872]], wide: 90 }],
    ways: [{ line: [[106.80, 47.906], [106.86, 47.9085], [106.885, 47.9075], [106.93, 47.9035], [106.98, 47.9055], [107.05, 47.915]], wide: 44, rail: true }, { line: [[106.79, 47.914], [106.88, 47.9155], [106.9170, 47.9168], [106.96, 47.917], [107.03, 47.922]], wide: 46 }],
    hills: [[106.99, 47.818, 760, 7600], [106.86, 47.822, 620, 6400], [106.92, 47.985, 420, 4800], [106.855, 47.965, 300, 3600], [106.985, 47.962, 330, 3800], [106.79, 47.945, 260, 3000]],
    town: 7.2, street: [106.8962, 47.9286, 160], hill: [106.9040, 47.9230, 2100, 160, 15],
  },
  air: '#d6d2c2',
});
