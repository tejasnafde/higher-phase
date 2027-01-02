import { of } from '../kind';
import people from '../kinds/people';
import boat from '../kinds/boat';
import bungalow from '../kinds/bungalow';
import church from '../kinds/church';
import hall from '../kinds/hall';
import mosque from '../kinds/mosque';
import plothouse from '../kinds/plothouse';
import pole from '../kinds/pole';
import portal from '../kinds/portal';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { plots } from '../streets/plots';
import { ring } from '../streets/ring';
import { rows } from '../streets/rows';
import { wallOf } from '../town';
import broad from '../trees/broad';
import palm from '../trees/palm';
import rainforest from '../woods/rainforest';

const coco = of(palm, 3, { high: [9, 15], lean: 0.1 }), mango = of(broad, 3, { w: [6, 10], high: [6, 10], leaf: ['#4f6d34', '#5c7a3a'] }), almond = of(broad, 1, { form: 'layers', w: [6, 9], high: [7, 10], leaf: '#66803a' });
const rust = { roof: ['#8a5a42', '#7a4a38', '#96664a', '#6f4a3c', '#a07a5c', '#8f8478', '#7f5644', '#b0a594'] }, lamp = of(pole, 1, { high: 8, wires: 4, lamp: false }), danfo = of(tram, 2, { w: 5.5, d: 2, high: 2.3 }, { accent: ['#e0b020', '#dca818'] }), stalls = of(stall, 2, { cart: false });
const faith = of(church, 0.05, { top: 'gable', of: 'plaster', w: 15, d: 28 }), pray = of(mosque, 0.05, { minaret: 'slim', high: [20, 27], w: 15, d: 15, dome: 3 }, { wall: ['#e6e0d0', '#cfdccb'], trim: ['#4f8f6a', '#d9b04a'] });

const walkers = of(people, 5, { what: ['walk', 'walk', 'talk', 'cart'], many: [2, 4], skin: ['#4a3022', '#5a3b2a', '#6a452f'] }, { wall: ['#e0d8c4', '#3f6f9a'], trim: ['#d9a83c', '#c9584a'], accent: ['#3f8a6c', '#7a4f8a', '#d1703c'] });
/** Lagos between lagoon and sea: a brown sea of sheet roofs, yellow buses, towers on the island, houses over the water. */
export default place({
  id: 'lagos', name: 'Lagos', region: 'lagos-yoruba-lands', at: [3.3870, 6.4700],
  inks: { wall: ['#dcc9a0', '#c9b088', '#d9a98a', '#b9c4b0', '#e3d6b8', '#c98f6c', '#a9b8c0', '#d6c08c', '#bfae94'], ...rust, trim: ['#e6dcc4', '#8a6f54', '#cdbb98', '#5f7f86'], accent: ['#3f6f86', '#4f7f5a', '#a8503a', '#7a5a42'] },
  age: [0.4, 1], grid: { turn: -16, crooked: 0.45, main: 26, minor: 11, every: 4 },
  quarters: [
    { name: 'rooms', share: 6, where: [0, 0.9], ground: '#a07a58', road: '#9a7f62', roadFloor: 'earth', streets: rows({ long: 84, deep: 37, lane: 7.5, across: 7, askew: 0.3, gap: [1, 3.5], back: 1, full: 0.94 }), mix: [of(bungalow, 5, { w: [10, 14], d: [14, 17], cover: 'sheet', porch: ['none', 'posts'], pitch: [0.2, 0.28] }), of(bungalow, 3, { storeys: 2, w: [11, 15], d: [13, 17], cover: 'sheet', porch: ['posts', 'arches'], pitch: [0.2, 0.26] }), of(plothouse, 1.5, { storeys: [2, 4], w: [10, 13], d: [13, 16], tank: true, car: false }), faith, pray], plants: [mango, coco, almond], green: 7, things: [walkers, danfo, lamp, lamp, stalls, stalls], each: 23 },
    { name: 'compounds', share: 2, where: [0, 0.75], ground: '#a58a68', streets: plots({ wide: 24, deep: 30, lane: 9, yard: '#b09a7a', yardFloor: 'paving', fence: wallOf({ of: 'wall', high: [2.2, 2.6] }, { wall: ['#d6c6a4', '#c4b28e', '#b9a98c'] }), second: [of(bungalow, 1, { w: [10, 13], d: [6, 8], cover: 'sheet', porch: 'none' })], both: 0.5, trees: 1 }), mix: [of(bungalow, 3, { storeys: 2, w: [14, 17], d: [11, 14], cover: 'sheet', porch: ['arches', 'posts'], pitch: 0.3 }, { roof: ['#8a5a42', '#5f7f6a', '#7f3f38', '#4f6a86', '#96664a'] }), of(slab, 1, { storeys: [3, 4], w: 19, d: 12, skin: 'plaster', front: 'balconies', cap: 'hip', stairs: 1, glazed: 0 })], plants: [mango, coco, almond], green: 14, things: [walkers, lamp, danfo], each: 30 },
    { name: 'brazil', share: 1, where: [0.55, 1], ground: '#a58c6c', streets: ring({ side: 58, lane: 8, deep: 15, askew: 0.35, gap: [0, 1.5], inside: [of(bungalow, 1, { w: [8, 11], d: [8, 10], cover: 'sheet', porch: 'none' })], filled: 0.9 }), mix: [of(portal, 3, { storeys: [2, 2], w: [11, 15], d: [12, 15], cover: 'sheet', columns: false }, { wall: ['#d9a07c', '#dcc48c', '#b9c4a8', '#c9806a', '#e0d2b0'] }), of(plothouse, 3, { storeys: [3, 5], w: [10, 13], d: [12, 15], car: false }), pray], plants: [almond], green: 3, things: [walkers, stalls, danfo, lamp], each: 20 },
    { name: 'marina', share: 1.2, where: [0.6, 1], ground: '#a79a84', streets: estate({ long: 50, deep: 46, way: 10, across: 0.4, lawn: '#a89b84', lawnFloor: 'paving' }), mix: [of(tower, 3, { storeys: [9, 24], foot: [1, 3], w: [22, 32], d: [18, 24], crown: ['plain', 'tank'] }, { wall: ['#cfc4ac', '#b5a890', '#d8d0bd', '#a99a84'] }), of(tower, 1, { skin: 'glass', storeys: [12, 26], w: [22, 28], wings: false }, { wall: ['#4f6a74', '#6a7f80', '#5a6a5f'] }), of(slab, 2, { storeys: [5, 9], w: [34, 42], d: 15, skin: 'plaster', front: 'gallery', tanks: true })], plants: [coco, almond], green: 14, things: [walkers, lamp, danfo], each: 26 },
    { name: 'stilts', share: 0, where: [0, 1], ground: '#6b6450', road: '#3f5f5a', roadFloor: 'water', streets: rows({ long: 52, deep: 19, lane: 7, across: 6, askew: 0.5, gap: [1.2, 3], full: 0.86, canal: true }), mix: [of(bungalow, 5, { w: [6, 9.5], d: [6, 8.5], cover: ['sheet', 'sheet', 'thatch'], porch: 'posts', stilts: [1.6, 2.2], pitch: 0.3 }, { wall: ['#9a7f5f', '#8a6f52', '#7f8f8c', '#a89070', '#6f7f86'], roof: ['#8f8a80', '#8a5a42', '#a59a86', '#7a5a48'] })], things: [walkers, of(boat, 1, { w: [5, 8] }, { accent: ['#5f4a38', '#3f6f86', '#7a4a34', '#4f7f6a'] })], each: 11 },
    { name: 'port', share: 0.5, where: [0, 1], on: { shore: 340 }, ground: '#a08c72', streets: estate({ long: 88, deep: 50, way: 11, lawn: '#a5917a', lawnFloor: 'paving' }), mix: [of(hall, 1, { w: [56, 78], d: [26, 38], roof: ['gable', 'vault'], of: ['sheet', 'concrete'] })], green: 0, things: [walkers, lamp], each: 44 },
  ],
  known: [{ quarter: 'stilts', at: [3.3935, 6.4965], round: 560 }, { quarter: 'marina', at: [3.3880, 6.4515], round: 420 }, { quarter: 'brazil', at: [3.3950, 6.4580], round: 620 }, { quarter: 'port', at: [3.3640, 6.4400], round: 700 }, { quarter: 'compounds', at: [3.4330, 6.4540], round: 1500 }, { quarter: 'rooms', at: [3.3750, 6.4900], round: 1100 }],
  wood: rainforest,
  work: { estate: of(slab, 1, { storeys: 4, w: 36, skin: 'plaster', front: 'gallery', cap: 'hip' }, rust), kitchen: of(bungalow, 1, { w: 24, d: 14, cover: 'sheet', porch: 'posts' }), school: of(bungalow, 1, { w: 40, d: 11, storeys: 2, cover: 'sheet', porch: 'arches' }) },
  sketch: {
    water: [[[3.20, 6.30], [3.60, 6.30], [3.60, 6.65], [3.20, 6.65]]],
    isles: [[[3.18, 6.450], [3.340, 6.4380], [3.3600, 6.4300], [3.3720, 6.4370], [3.3730, 6.4550], [3.3800, 6.4690], [3.3880, 6.4850], [3.3925, 6.5000], [3.3980, 6.5150], [3.4000, 6.66], [3.18, 6.66]], [[3.3790, 6.4510], [3.3880, 6.4475], [3.4000, 6.4450], [3.4070, 6.4475], [3.4080, 6.4560], [3.4020, 6.4645], [3.3920, 6.4660], [3.3825, 6.4610]], [[3.4105, 6.4465], [3.4300, 6.4435], [3.4550, 6.4440], [3.4580, 6.4550], [3.4400, 6.4640], [3.4200, 6.4665], [3.4115, 6.4580]], [[3.3980, 6.4280], [3.4150, 6.4385], [3.4400, 6.4395], [3.4700, 6.4380], [3.62, 6.4380], [3.62, 6.4230], [3.4700, 6.4220], [3.4200, 6.4195], [3.4020, 6.4205]], [[3.28, 6.4300], [3.3900, 6.4180], [3.3950, 6.4130], [3.28, 6.4180]]],
    town: 10, street: [3.3720, 6.4880, 30], hill: [3.3935, 6.4575, 1500, 172, 15],
  },
  air: '#d2cdb8',
});
