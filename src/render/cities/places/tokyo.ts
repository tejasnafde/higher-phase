import { of } from '../kind';
import people from '../kinds/people';
import hall from '../kinds/hall';
import pencil from '../kinds/pencil';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import tokyohouse from '../kinds/tokyohouse';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { ring } from '../streets/ring';
import { rows } from '../streets/rows';
import broad from '../trees/broad';
import fir from '../trees/fir';
import warmwood from '../woods/warmwood';

const cherry = of(broad, 2, { w: [6, 9], high: [6, 9], leaf: ['#e6c3c8', '#dcb0b8', '#ecd3d4'], bark: '#4b3c38' }), zelkova = of(broad, 3, { w: [7, 10], high: [9, 14], leaf: ['#66834a', '#749150'] }), ginkgo = of(broad, 2, { form: 'slim', w: [4, 6], high: [9, 14], leaf: ['#7f9a4a', '#8ca352'] }), pine = of(fir, 1.5, { head: 'cloud', stem: 0.35, w: [5, 7], high: [7, 11], leaf: '#3f5a3c', bark: '#6a5140' });
const wires = of(pole, 1, { high: 10, wires: 6, lamp: false }), bus = of(tram, 0.25, { w: 10 }, { accent: ['#4f8a5a', '#d8d4c8', '#3f6f9a'] });
const greys = { wall: ['#dedad0', '#cfcbc2', '#c2beb4', '#d9cdb8', '#b5b3ac', '#e6e2d8', '#bcae98', '#a7a49c', '#c9c4ba'], roof: ['#5b6268', '#4f565c', '#666a6c', '#6d5f58', '#50585f', '#7a7d7e', '#57524e'] };

const walkers = of(people, 3, { what: ['walk', 'walk', 'bicycle', 'bicycle'], many: [2, 4], skin: ['#c9a07c', '#bd9270'] }, { wall: ['#3f4650', '#8a8f94'], trim: ['#e0dcd0', '#b9ae9a'], accent: ['#5f7f9a', '#a86a5a'] });
/** Tokyo: small grey houses an arm's length apart to the edge of sight, narrow towers of signs at each station, wires over every lane. */
export default place({
  id: 'tokyo', name: 'Tokyo', region: 'kanto', at: [139.7700, 35.6900],
  inks: { ...greys, trim: ['#b5b2aa', '#8f8d86', '#d9d5cb', '#9a8f80'], accent: ['#b8392c', '#2f5f86', '#e0b83c', '#3f7a5c', '#d8d4c8', '#26292c'] },
  age: [0.05, 0.5], grid: { turn: 9, crooked: 0.4, main: 30, minor: 9, every: 3 },
  quarters: [
    { name: 'houses', share: 6, where: [0, 0.8], ground: '#a19d94', road: '#7f7d7a', streets: rows({ long: 62, deep: 20.5, lane: 4.2, across: 4.2, askew: 0.3, gap: [0.5, 1], full: 0.97, park: 34 }), mix: [of(tokyohouse, 9, { w: [5.2, 8.5], d: [8, 9.8], storeys: [2, 3], roof: ['gable', 'hip', 'cut', 'flat'], cover: ['tile', 'tile', 'slate'], of: ['plaster', 'plaster', 'boards', 'sheet'], car: [true, false] }), of(slab, 0.8, { storeys: [3, 4], w: [14, 20], d: 8.6, front: 'gallery', stairs: 1, skin: 'plaster' })], plants: [zelkova, pine, cherry], green: 7, things: [walkers, wires, wires, wires, wires, bus], each: 32 },
    { name: 'station', share: 1.8, where: [0.3, 1], ground: '#9b9892', streets: ring({ side: 48, lane: 9, deep: 17, askew: 0.15, full: 0.99, inside: [of(pencil, 1, { storeys: [4, 6], w: [6, 8], d: [9, 11], signs: 0.2 })], filled: 0.9 }), mix: [of(pencil, 5, { storeys: [5, 11], w: [5, 11], d: [12, 16], skin: ['concrete', 'plaster', 'glass'] }), of(slab, 0.6, { storeys: [8, 11], w: [18, 26], d: 15, front: 'gallery', stairs: 1, skin: 'plaster' })], plants: [ginkgo], green: 2, things: [walkers, of(pole, 1, { high: 7 }), bus], each: 22 },
    { name: 'mansions', share: 1.4, where: [0.1, 0.9], ground: '#a3a096', streets: estate({ long: 44, deep: 30, way: 7, across: 0.4, lawn: '#9f9d92', lawnFloor: 'paving' }), mix: [of(slab, 1, { storeys: [7, 14], w: [24, 40], d: 13, front: 'gallery', stairs: 1, skin: 'plaster' }, { wall: ['#d6c9b4', '#b98a70', '#e0dcd2', '#a89f94', '#c9b8a0'], trim: ['#dcd8ce', '#c9c4b8'] })], plants: [zelkova, ginkgo], green: 26, things: [walkers, wires], each: 32 },
    { name: 'danchi', share: 0.8, where: [0, 0.6], ground: '#98997a', streets: estate({ long: 60, deep: 34, way: 8, lawn: '#8a985c' }), mix: [of(slab, 1, { storeys: 5, w: [44, 56], d: 10, front: 'gallery', stairs: 3, skin: 'plaster' }, { wall: ['#e0dbcd', '#d6cdb8', '#d9c4a8'] })], plants: [cherry, zelkova, cherry], green: 52, things: [walkers, of(pole, 1, { high: 7 })], each: 34 },
    { name: 'offices', share: 1.6, where: [0.72, 1], ground: '#a5a298', streets: estate({ long: 62, deep: 54, way: 13, across: 0.4, lawn: '#a8a59b', lawnFloor: 'paving' }), mix: [of(tower, 3, { skin: 'glass', storeys: [9, 38], foot: [1, 2], w: [34, 46], d: [30, 38], wings: false, crown: ['plain', 'tank'] }, { wall: ['#5f7a86', '#6f838a', '#4f646e', '#8a958f', '#76808a'], trim: ['#c9c5ba', '#a9a59a'] }), of(slab, 1, { storeys: [8, 10], w: [40, 52], d: 24, front: 'plain', skin: 'panel', stairs: 2 })], plants: [ginkgo, zelkova], green: 20, things: [walkers, of(pole, 1, { high: 8 }), bus], each: 24 },
    { name: 'bay', share: 0.8, where: [0, 1], on: { shore: 420 }, ground: '#a09c90', streets: estate({ long: 84, deep: 56, way: 12, lawn: '#a29e92', lawnFloor: 'paving' }), mix: [of(hall, 2, { w: [60, 76], d: [34, 42], roof: 'gable', of: 'sheet' }, { roof: ['#7d8f96', '#8f8d86', '#6f8a7c'] }), of(tower, 1, { storeys: [28, 46], foot: 2, w: [32, 38], d: [30, 34], crown: 'plain' })], plants: [ginkgo], green: 10, things: [walkers, of(pole, 1)], each: 40 },
    { name: 'garden', share: 0.3, where: [0.2, 1], ground: '#7b8a55', streets: green({ colour: '#7f9058', trees: 74, paths: 2 }), mix: [of(tokyohouse, 1)], plants: [pine, zelkova, cherry, pine], green: 60, each: 60 },
  ],
  known: [{ quarter: 'garden', at: [139.7530, 35.6850], round: 820 }, { quarter: 'offices', at: [139.7640, 35.6810], round: 620 }, { quarter: 'station', at: [139.7720, 35.7010], round: 520 }, { quarter: 'garden', at: [139.7725, 35.7145], round: 440 }, { quarter: 'houses', at: [139.7640, 35.7220], round: 950 }, { quarter: 'houses', at: [139.7960, 35.7200], round: 900 }],
  wood: warmwood,
  work: { estate: of(slab, 1, { storeys: 5, w: 48, d: 11, front: 'gallery', skin: 'plaster' }), kitchen: of(tokyohouse, 1, { w: 18, d: 12, storeys: 1, roof: 'hip', car: false }), school: of(slab, 1, { storeys: 3, w: 56, d: 12, front: 'plain', skin: 'plaster' }) },
  sketch: {
    water: [[[139.7770, 35.6560], [139.7650, 35.6420], [139.7550, 35.6200], [139.7480, 35.5800], [139.95, 35.5800], [139.95, 35.6400], [139.8600, 35.6430], [139.8200, 35.6480], [139.7930, 35.6520]], [[139.7455, 35.6790], [139.7500, 35.6755], [139.7590, 35.6780], [139.7600, 35.6790], [139.7500, 35.6775], [139.7465, 35.6800]]],
    rivers: [{ line: [[139.8100, 35.7800], [139.8060, 35.7350], [139.8010, 35.7150], [139.7940, 35.7000], [139.7890, 35.6850], [139.7860, 35.6700], [139.7770, 35.6530]], wide: 150 }, { line: [[139.7450, 35.7020], [139.7600, 35.7000], [139.7740, 35.6970], [139.7890, 35.6960]], wide: 24 }, { line: [[139.95, 35.6950], [139.8400, 35.6960], [139.7900, 35.6970]], wide: 26 }],
    hills: [[139.7330, 35.7060, 24, 2600], [139.7350, 35.6600, 24, 2400], [139.60, 35.66, 90, 7000]], town: 12, street: [139.7665, 35.7195, 40], hill: [139.7700, 35.7120, 1800, 205, 15],
  },
  air: '#d6d8d4',
});
