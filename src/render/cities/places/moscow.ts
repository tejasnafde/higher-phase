import { of } from '../kind';
import church from '../kinds/church';
import hall from '../kinds/hall';
import p44 from '../kinds/p44';
import people from '../kinds/people';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stalinhouse from '../kinds/stalinhouse';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import wall from '../kinds/wall';
import { place, roundWay } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { ring } from '../streets/ring';
import { yards } from '../streets/yards';
import broad from '../trees/broad';
import fir from '../trees/fir';
import mixedwood from '../woods/mixedwood';

const lime = of(broad, 4, { w: [6, 9], high: [10, 16], leaf: ['#64803f', '#5b783b', '#708b46'] }), birch = of(broad, 3, { form: 'slim', w: [4, 6], high: [11, 17], bark: '#dedace', leaf: ['#7f9a4c', '#8ba352'] }), spruce = of(fir, 1, { w: [4, 5.5], high: [10, 17], leaf: '#3c5436' });
const lamp = of(pole, 1, { high: 9 }), walkers = of(people, 3, { what: ['walk', 'walk', 'talk'], many: [2, 4], skin: ['#d1a98a', '#c49a78'] }, { wall: ['#4a5560', '#6f5a4a'], trim: ['#a59a86'], accent: ['#8a3a32', '#3f5f7f', '#d8d0be'] }), trolley = of(tram, 0.5, { w: 18, cars: 2, high: 3.2, pole: true }, { accent: ['#3f6f9a', '#b8392c', '#d8d4c8'] });
const nursery = of(tenement, 1, { storeys: 2, w: [34, 46], d: 14, roof: 'flat', shops: false, dormers: false, balconies: 0 }, { wall: ['#e3d6b0', '#d9c4a0'] }), shed = of(wall, 2, { w: [18, 42], d: 5.5, high: 2.4, of: 'brick' });

/** Moscow: rings round a red fortress, yellow houses of eight floors along avenues too wide to shout across, then seventeen floors of white panels with blue and brick-coloured bays, in birches, to the edge of the woods. */
export default place({
  id: 'moscow', name: 'Moscow', region: 'moscow-oka', at: [37.6175, 55.7520],
  inks: { wall: ['#dcc694', '#d8bf9a', '#cfc0a4', '#d9ab84', '#e3d9c0', '#c9b9a0'], roof: ['#5f6f64', '#6a6460', '#7a4a3c', '#55605c'], trim: ['#e6e0d0', '#d9d0bc'], accent: ['#6f8ea3', '#a8664c', '#c9a878'] },
  age: [0.05, 0.4], grid: { turn: 24, crooked: 0.3, main: 50, minor: 13, every: 4, rings: 0.85 },
  quarters: [
    { name: 'old', share: 2, where: [0.84, 1], ground: '#a09a8c', streets: ring({ side: 74, lane: 12, deep: 14, askew: 0.5, gap: [0, 9], full: 0.95, inside: [of(tenement, 1, { storeys: [2, 4], w: [12, 20], d: 11, shops: false, balconies: 0, roof: 'gable' })], filled: 0.7, green: true, court: '#8f9468' }), mix: [of(tenement, 6, { storeys: [3, 6], w: [16, 34], d: [12, 15], roof: ['hip', 'gable', 'flat'], cover: 'sheet', balconies: [0, 0.3] }), of(stalinhouse, 1.2, { w: [36, 52], storeys: [7, 9] }), of(church, 0.05, { top: 'domes', of: 'plaster', high: 36, w: 16, d: 30 }, { wall: ['#e3d9c4', '#c98f78', '#d9c27a'], accent: ['#d1a441', '#4f7a8c', '#4f7a5c'], roof: ['#5f7f6a'] })], plants: [lime], green: 14, things: [lamp, walkers, walkers, trolley], each: 24 },
    { name: 'avenue', share: 4, where: [0.56, 0.9], ground: '#9a9a78', streets: ring({ side: 150, lane: 16, deep: 18, gap: [8, 16], full: 0.97, green: true, court: '#82905a', inside: [nursery], filled: 0.5 }), mix: [of(stalinhouse, 5, { w: [38, 64], storeys: [7, 9], turret: [false, false, true], order: [true, true, false] }, { wall: ['#d9c08c', '#d8b48c', '#cfc2a4', '#c99f74', '#b98a68'] })], plants: [lime, birch], green: 70, things: [lamp, walkers, trolley], each: 28 },
    { name: 'five floors', share: 1.6, where: [0.2, 0.66], on: { flat: 0.07 }, ground: '#8b9262', streets: yards({ plans: { rows: 3, comb: 2, round: 1 }, gap: [12, 24], apart: [24, 42], deep: 12, cut: [1, 2], common: [nursery], small: [shed], lawn: '#7d8f55' }), mix: [of(slab, 5, { storeys: 5, w: [60, 80], d: 11.5, skin: ['panel', 'brick'], front: 'balconies', glazed: 0.75, stairs: 4 }, { wall: ['#d8d2c2', '#c9bfa8', '#b98a70', '#cfc9ba'], trim: ['#c9c2b2', '#8f9fa6', '#b5a488'] }), of(tower, 1, { storeys: 9, foot: 0, w: 22, d: 19, wings: false, crown: 'plain' }, { wall: ['#cbb79a', '#b98f72'] })], plants: [lime, birch, lime], green: 120, things: [lamp, walkers], each: 34 },
    { name: 'seventeen', share: 7, where: [0, 0.68], on: { flat: 0.07 }, ground: '#8b9262', streets: yards({ plans: { round: 5, free: 1, comb: 1 }, gap: [14, 34], apart: [52, 90], deep: 17, cut: [1, 1], common: [nursery], small: [shed], lawn: '#7f9157', way: 6 }), mix: [of(p44, 5, { sections: [2, 5], w: [56, 112], step: [0, 0, 3.5], storeys: 17, colour: ['bays', 'bays', 'ends'] }, { wall: ['#e0ddd2', '#d9d6cc', '#dcd0b8'], trim: ['#eceae2', '#d8d4c8'], accent: ['#6f93ae', '#a8664c', '#c08a5c', '#7f9fb0'] }), of(p44, 2, { sections: [1, 2], w: [26, 50], storeys: [22, 25], bays: false, colour: 'ends' }, { wall: ['#dcd9ce', '#c9a888'], accent: ['#b0553f', '#d1a860', '#5f8296'] }), of(slab, 2, { storeys: 9, w: [70, 96], front: 'loggias', glazed: 0.8 }, { wall: ['#dcd8cc', '#cfcabc'], trim: ['#b9c3c6', '#d8cdb4'] })], plants: [birch, lime, spruce, birch], green: 130, things: [lamp, walkers], each: 38 },
    { name: 'works', share: 0.8, where: [0.15, 0.75], on: { flat: 0.05 }, ground: '#9a9384', streets: estate({ long: 88, deep: 54, way: 11, lawn: '#a09a88', lawnFloor: 'earth', askew: 0.4 }), mix: [of(hall, 1, { w: [56, 78], d: [28, 42], roof: ['saw', 'gable'], of: ['brick', 'concrete'], stack: [0, 0, 60] })], plants: [birch], green: 14, things: [lamp], each: 44 },
    { name: 'park', share: 1, where: [0, 1], ground: '#7f9052', streets: green({ colour: '#7f9155', trees: 130, paths: 4 }), mix: [of(tenement, 1)], plants: [lime, birch, spruce], green: 110, things: [lamp, walkers], each: 40 },
  ],
  known: [{ quarter: 'seventeen', at: [37.5050, 55.6900], round: 900 }, { quarter: 'old', at: [37.6175, 55.7560], round: 1500 }, { quarter: 'park', at: [37.5600, 55.7080], round: 900 }, { quarter: 'park', at: [37.6000, 55.7270], round: 520 }, { quarter: 'avenue', at: [37.5800, 55.7100], round: 900 }, { quarter: 'avenue', at: [37.5550, 55.7450], round: 800 }, { quarter: 'works', at: [37.6950, 55.7450], round: 800 }],
  wood: mixedwood,
  work: { estate: of(p44, 1, { sections: 3, w: 78, storeys: 12 }), kitchen: of(stalinhouse, 1, { w: 36, storeys: 2, roof: 'sheet' }), school: of(stalinhouse, 1, { w: 54, storeys: 4 }) },
  sketch: {
    rivers: [{ line: [[37.450, 55.800], [37.470, 55.780], [37.505, 55.765], [37.535, 55.757], [37.546, 55.747], [37.553, 55.737], [37.543, 55.724], [37.552, 55.7125], [37.572, 55.7115], [37.590, 55.722], [37.598, 55.735], [37.608, 55.744], [37.6185, 55.7482], [37.632, 55.7478], [37.643, 55.742], [37.650, 55.730], [37.660, 55.718], [37.676, 55.706], [37.70, 55.690], [37.72, 55.665]], wide: 135 }],
    hills: [[37.545, 55.700, 62, 2300], [37.70, 55.78, 22, 3000]], half: 12_000, town: 12.5,
    ways: [{ line: roundWay([37.6175, 55.7540], 2.45), wide: 58 }, { line: roundWay([37.6150, 55.7500], 6.1), wide: 48 }, { line: [[37.6000, 55.7660], [37.5500, 55.8020], [37.4800, 55.8500]], wide: 64 }, { line: [[37.6130, 55.7290], [37.5700, 55.7000], [37.5000, 55.6500]], wide: 74 }, { line: [[37.6420, 55.7690], [37.6900, 55.8200]], wide: 54 }, { line: [[37.6550, 55.7760], [37.6900, 55.7960], [37.7700, 55.8200]], wide: 46, rail: true }, { line: [[37.5650, 55.7430], [37.5000, 55.7300], [37.4300, 55.7000]], wide: 34, rail: true }],
    street: [37.5780, 55.7080, 215], hill: [37.6215, 55.7512, 1500, 305, 16], yard: [37.5050, 55.6900, 420, 35, 14],
  },
  air: '#d2d6d6', snow: 0,
});
