import { of } from '../kind';
import hall from '../kinds/hall';
import hillslab from '../kinds/hillslab';
import cottage from '../kinds/cottage';
import people from '../kinds/people';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import wall from '../kinds/wall';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green, slope } from '../streets/more';
import { plots } from '../streets/plots';
import { ring } from '../streets/ring';
import { wallOf } from '../town';
import { yards } from '../streets/yards';
import broad from '../trees/broad';
import oakhills from '../woods/oakhills';

const oak = of(broad, 4, { w: [5, 8], high: [6, 10], leaf: ['#56743a', '#4c6a36', '#64803f'] }), elm = of(broad, 2, { w: [5, 7], high: [7, 11], leaf: ['#6f8b45'] });
const lamp = of(pole, 1, { high: 8 }), wires = of(pole, 1, { high: 8.5, wires: 3, lamp: false }), walkers = of(people, 2, { what: ['walk', 'walk', 'talk'], many: [2, 4], skin: ['#d1a98a', '#c49a78'] }, { wall: ['#4a5560', '#6f5a4a'], trim: ['#a59a86'], accent: ['#8a3a32', '#3f5f7f'] }), bus = of(tram, 0.5, { w: 11 }, { accent: ['#d8d4c8', '#3f7a5c', '#3f6f9a'] });
const shed = of(wall, 2, { w: [14, 34], d: 5.5, high: 2.3, of: 'brick' }), nursery = of(tenement, 1, { storeys: 2, w: 36, d: 13, roof: 'flat', shops: false, dormers: false, balconies: 0 });

/** Vladivostok: brick of 1900 at the foot of the hills, and over it slabs that climb them, each balcony closed in another way, oak scrub between, cranes and ships below, sea at the end of each street. */
export default place({
  id: 'vladivostok', name: 'Vladivostok', region: 'liaoning-jilin', speaks: false, at: [131.8900, 43.1180],
  inks: { wall: ['#c9c4b6', '#b9b5a8', '#d3c8b0', '#a9aca6', '#c4b296', '#b5846c'], roof: ['#6a5a50', '#5f6f6a', '#7a4438', '#5a6a78'], trim: ['#d9d5c8', '#b9b9b0', '#a8a498'], accent: ['#5f7f93', '#a5604a', '#8fa08a', '#c9b088'] },
  age: [0.35, 0.95], grid: { turn: 12, crooked: 0.95, main: 20, minor: 10, every: 3 },
  quarters: [
    { name: 'brick', share: 1, where: [0.78, 1], ground: '#98917f', streets: ring({ side: 66, lane: 11, deep: 14, askew: 0.5, gap: [0, 8], full: 0.93, inside: [nursery], filled: 0.2, green: true, court: '#858d60' }), mix: [of(tenement, 5, { storeys: [2, 4], w: [16, 32], d: [12, 15], skin: ['brick', 'brick', 'plaster'], roof: ['hip', 'gable'], cover: 'sheet', arch: [0, 0.7], balconies: [0, 0.2], dormers: [true, false] }, { wall: ['#9a5a45', '#a8674e', '#8a5444', '#cdb78c', '#a9b5a4'], trim: ['#ddd5c2'] })], plants: [elm], green: 20, things: [lamp, walkers, bus], each: 24 },
    { name: 'climbing', share: 6, where: [0, 0.94], on: { slope: 0.07 }, ground: '#7f8a58', road: '#7c7870', streets: slope({ deep: 46, lane: 8, gap: [9, 30], full: 0.86, askew: 0.9 }), mix: [of(hillslab, 5, { w: [52, 88], sections: [3, 5], storeys: [9, 10], rise: [0.9, 2.2], own: [0.7, 0.95] }), of(hillslab, 3, { w: [42, 64], sections: [3, 4], storeys: 5, rise: [0.8, 1.8], own: 0.8, skin: ['panel', 'brick'] }, { wall: ['#b0a898', '#b98a70', '#c4bba6'] }), of(tower, 1, { storeys: [16, 24], foot: [0, 1], w: [22, 26], d: [19, 22], crown: ['plain', 'hip'], wings: [true, false] }, { wall: ['#c9a888', '#b0705a', '#d3cdbe', '#8fa0a8'] })], plants: [oak, oak, elm], green: 110, things: [lamp, wires, walkers], each: 30 },
    { name: 'flat slabs', share: 2, where: [0, 0.8], on: { flat: 0.08 }, ground: '#838b5c', streets: yards({ plans: { free: 3, comb: 2, round: 1 }, gap: [10, 26], apart: [24, 44], deep: 13, cut: [1, 2], common: [nursery], small: [shed, shed], lawn: '#7f8a56' }), mix: [of(hillslab, 3, { w: [50, 80], sections: [3, 5], storeys: [5, 9], rise: [0, 0.9], own: 0.85 }), of(slab, 2, { storeys: 5, w: [50, 66], skin: 'brick', front: 'balconies', glazed: 0.6 }, { wall: ['#b5846c', '#c4bba6'] })], plants: [oak, elm], green: 70, things: [lamp, walkers, bus], each: 32 },
    { name: 'own houses', share: 1.4, where: [0, 0.6], on: { slope: 0.09 }, ground: '#7f8a56', road: '#8f8672', roadFloor: 'earth', streets: plots({ wide: 19, deep: 24, lane: 5, askew: 0.7, yard: '#7f8c54', fence: wallOf({ of: 'boards', high: 1.5 }, { trim: ['#8a7a64', '#6f7f86', '#7d6a58'] }), second: [of(cottage, 1, { w: [4, 5], d: [3, 4], porch: false })], both: 0.4, trees: 2 }), mix: [of(cottage, 1, { w: [6, 9], d: [6, 8], of: ['boards', 'plaster', 'brick'] }, { wall: ['#7f9a8a', '#b9a888', '#a8b4b8', '#a5705a'], roof: ['#6f7f86', '#7a4438', '#8a8a82'] })], plants: [oak], green: 30, things: [wires], each: 34 },
    { name: 'port', share: 2.4, where: [0, 1], on: { shore: 260, flat: 0.07 }, ground: '#9a9488', streets: estate({ long: 74, deep: 40, way: 12, lawn: '#9d978b', lawnFloor: 'paving', askew: 0.4 }), mix: [of(hall, 2, { w: [54, 78], d: [22, 32], roof: 'gable', of: ['concrete', 'sheet', 'brick'] }, { roof: ['#7d8f96', '#8a5a48', '#8f8d86'] })], green: 0, things: [lamp], each: 40 },
    { name: 'park', share: 0.4, where: [0, 1], ground: '#708548', streets: green({ colour: '#74884a', trees: 150, paths: 1 }), mix: [of(cottage, 1)], plants: [oak], green: 150, each: 50 },
  ],
  known: [{ quarter: 'brick', at: [131.8850, 43.1165], round: 620 }, { quarter: 'port', at: [131.8800, 43.1090], round: 300 }, { quarter: 'port', at: [131.9250, 43.1120], round: 330 }],
  wood: oakhills,
  work: { estate: of(hillslab, 1, { w: 66, sections: 4, storeys: 6, own: 0.2 }), kitchen: of(tenement, 1, { storeys: 2, w: 30, d: 14, skin: 'brick' }), school: of(tenement, 1, { storeys: 3, w: 48, d: 14, skin: 'brick', shops: false }) },
  sketch: {
    water: [[[131.70, 42.95], [132.10, 42.95], [132.10, 43.27], [131.70, 43.27]]],
    isles: [[[131.905, 43.25], [131.918, 43.18], [131.905, 43.150], [131.884, 43.130], [131.873, 43.119], [131.8745, 43.108], [131.864, 43.098], [131.850, 43.086], [131.845, 43.074], [131.857, 43.075], [131.867, 43.087], [131.8765, 43.096], [131.8815, 43.106], [131.885, 43.1135], [131.896, 43.1140], [131.912, 43.1125], [131.934, 43.1135], [131.940, 43.1075], [131.925, 43.1060], [131.905, 43.1058], [131.893, 43.1030], [131.889, 43.096], [131.905, 43.091], [131.925, 43.083], [131.935, 43.093], [131.960, 43.095], [131.975, 43.080], [131.990, 43.10], [132.00, 43.14], [132.05, 43.18], [132.06, 43.25]], [[131.80, 43.035], [131.84, 43.05], [131.88, 43.055], [131.92, 43.06], [131.95, 43.04], [131.95, 42.98], [131.80, 42.98]]],
    hills: [[131.8985, 43.1200, 165, 1150], [131.9060, 43.1370, 170, 1900], [131.9300, 43.1260, 175, 1700], [131.9130, 43.0980, 85, 900], [131.8600, 43.0910, 55, 700], [131.9550, 43.1420, 210, 2300], [131.9250, 43.1620, 190, 2200], [131.8700, 43.0200, 170, 3000], [131.9700, 43.1000, 120, 1600]],
    half: 9500, town: 9, steep: 0.5, street: [131.9080, 43.1300, 60], hill: [131.8960, 43.1140, 1700, 35, 14], yard: [131.9060, 43.1290, 420, 60, 12],
    ways: [{ line: [[131.8800, 43.1060], [131.8790, 43.1130], [131.8790, 43.1230], [131.8960, 43.1400], [131.9120, 43.1560], [131.9210, 43.1800]], wide: 26, rail: true }],
  },
  air: '#cfd6d6',
});
