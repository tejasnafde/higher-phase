import { of } from '../kind';
import chawl from '../kinds/chawl';
import hall from '../kinds/hall';
import haveli from '../kinds/haveli';
import lanehouse from '../kinds/lanehouse';
import mandir from '../kinds/mandir';
import people from '../kinds/people';
import plothouse from '../kinds/plothouse';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { rows } from '../streets/rows';
import { wallOf } from '../town';
import { yards } from '../streets/yards';
import broad from '../trees/broad';
import wheatplain from '../woods/wheatplain';

const neem = of(broad, 4, { w: [7, 11], high: [8, 13], leaf: ['#5d7838', '#68803f', '#557034'] }), gum = of(broad, 2, { form: 'slim', w: [4, 5.5], high: [12, 18], bark: '#cfc4ae', leaf: ['#7c9160', '#6f8a52'] }), flame = of(broad, 0.5, { w: [7, 10], high: [7, 9], leaf: ['#b4572e', '#c9a83c'] });
const wires = of(pole, 2, { high: 8, wires: 4, lamp: false }), lamp = of(pole, 1, { high: 8 }), stalls = of(stall, 1.5, { cart: [true, false] }), bus = of(tram, 0.3, { w: 11 }, { accent: ['#3f7a4f', '#a8483c', '#d8d4c8'] });
const walkers = of(people, 4, { what: ['walk', 'walk', 'talk', 'bicycle', 'cart'], many: [2, 4], skin: ['#8f6546', '#a5795a', '#7a5238'] }, { wall: ['#e6e0d0', '#6f8aa0'], trim: ['#d9c8a0', '#8a8f94'], accent: ['#c9782c', '#b0483a', '#3f7a6c', '#b05a7f'] });
const brickWall = wallOf({ of: 'brick', high: 2 }, { trim: ['#b0694c', '#a86048'] });
/** Faridabad: works with saw roofs along the railway and the road to Mathura, numbered towns of brick and plaster laid out for those who came in 1947, crooked colonies that families built floor by floor, old lanes round a mosque and a temple, new towers in the fields beyond the canal. */
export default place({
  id: 'faridabad', name: 'Faridabad', region: 'malwa-sutlej', speaks: false, at: [77.3100, 28.4000],
  inks: { wall: ['#b06a4c', '#c98f6b', '#d9cbb2', '#a9604a', '#cfc0a0', '#b8b0a0', '#d8b894', '#c4a68a', '#a9b0a4'], roof: ['#a39a8a', '#8f8d86', '#8a5a44'], trim: ['#d9cfb8', '#c9bda4', '#b0694c'], accent: ['#4f6a5a', '#5f7f93', '#8a4a34', '#a8864c'] },
  age: [0.2, 0.75], grid: { turn: -14, crooked: 1, main: 30, minor: 10, every: 3 },
  quarters: [
    { name: 'colony', share: 4, where: [0, 0.95], ground: '#a08c72', road: '#8f8474', streets: rows({ long: 62, deep: 26, lane: 4.5, across: 4.5, askew: 0.55, gap: 0, full: 0.97 }), mix: [of(plothouse, 6, { storeys: [2, 4], w: [4.5, 7.5], d: [10, 12], car: false, grille: [true, false], tank: true }), of(lanehouse, 1, { storeys: [1, 2], w: [4, 6], roof: ['flat', 'flat', 'sheet'] }, { wall: ['#b06a4c', '#a9604a', '#b8785a'] }), of(mandir, 0.01)], plants: [neem], green: 4, things: [wires, walkers, walkers, stalls], each: 22 },
    { name: 'numbered town', share: 3.4, where: [0.2, 1], ground: '#a3946f', streets: rows({ long: 90, deep: 30, lane: 8, across: 8, askew: 0.1, gap: [0, 0.6], back: 1, full: 0.96, park: 9 }), mix: [of(plothouse, 1, { storeys: [1, 4], w: [6, 10], d: [11, 13], car: [true, false], tank: true })], plants: [neem, neem, gum, flame], green: 17, things: [wires, walkers, stalls, bus], each: 28 },
    { name: 'works', share: 3, where: [0.15, 1], ground: '#9c907c', streets: estate({ long: 92, deep: 56, way: 11, lawn: '#a0937a', lawnFloor: 'earth', askew: 0.2 }), mix: [of(hall, 1, { w: [56, 84], d: [30, 44], roof: ['saw', 'saw', 'gable'], of: ['brick', 'brick', 'concrete'], stack: [0, 0, 0, 38] }, { roof: ['#8b8a84', '#7d6a5c', '#8f9a9c'] })], plants: [gum, neem], green: 18, things: [lamp, walkers, bus], each: 34 },
    { name: 'flats', share: 1.3, where: [0, 0.8], ground: '#a09670', streets: yards({ plans: { round: 3, free: 1 }, gap: [8, 18], apart: [20, 34], deep: 15, cut: [1, 2], lawn: '#8f955a', wall: brickWall }), mix: [of(slab, 1, { skin: ['brick', 'plaster'], storeys: [3, 4], w: [26, 42], d: 13, front: 'balconies', glazed: 0.1, tanks: true, stairs: 2 }, { wall: ['#b06a4c', '#cfc0a0', '#b8b0a0'] })], plants: [neem, gum, flame], green: 50, things: [lamp, walkers], each: 34 },
    { name: 'beyond the canal', share: 1.5, where: [0, 0.5], ground: '#a89c74', streets: yards({ plans: { free: 3, rows: 1 }, gap: [20, 36], apart: [34, 56], deep: 20, cut: [1, 1], lawn: '#959a5c', wall: brickWall }), mix: [of(tower, 1, { storeys: [14, 24], foot: [0, 1], w: [22, 28], d: [20, 24], crown: ['tank', 'frame'] }, { wall: ['#d9cbb2', '#c9a888', '#cfc9bd', '#b98a6c'] })], plants: [neem, gum], green: 30, things: [lamp, walkers, bus], each: 40 },
    { name: 'old', share: 0.001, where: [0, 1], ground: '#9c8a70', road: '#94897a', roadFloor: 'paving', streets: rows({ long: 46, deep: 34, lane: 3.2, across: 3.2, askew: 0.9, gap: 0, full: 0.98 }), mix: [of(haveli, 4, { w: [8, 13], d: [13, 16], storeys: [2, 3] }), of(plothouse, 4, { storeys: [2, 4], w: [4.5, 8], d: [12, 15], car: false }), of(mandir, 0.05)], plants: [neem], green: 4, things: [wires, walkers, walkers, stalls], each: 20 },
    { name: 'park', share: 0.3, where: [0, 1], ground: '#8a9050', streets: green({ colour: '#8a9452', trees: 55, paths: 3 }), mix: [of(mandir, 1)], plants: [neem, gum, flame], green: 50, things: [walkers], each: 40 },
  ],
  known: [{ quarter: 'old', at: [77.3160, 28.4300], round: 620 }, { quarter: 'numbered town', at: [77.2960, 28.3900], round: 1300 }, { quarter: 'works', at: [77.3120, 28.3800], round: 800 }, { quarter: 'works', at: [77.3130, 28.3550], round: 900 }, { quarter: 'colony', at: [77.2780, 28.4050], round: 1100 }, { quarter: 'old', at: [77.3250, 28.3420], round: 500 }, { quarter: 'beyond the canal', at: [77.3650, 28.3950], round: 1700 }],
  wood: wheatplain,
  work: { estate: of(slab, 1, { skin: 'brick', storeys: 4, w: 42, front: 'balconies', tanks: true }), kitchen: of(chawl, 1, { w: 26, storeys: 1, roof: 'flat', shops: false }), school: of(chawl, 1, { w: 34, storeys: 2, roof: 'flat', shops: false }) },
  sketch: { rivers: [{ line: [[77.335, 28.50], [77.345, 28.44], [77.335, 28.38], [77.345, 28.32]], wide: 42 }], hills: [[77.2500, 28.4200, 60, 2400], [77.2450, 28.3700, 50, 2200]], half: 10_000, town: 9, street: [77.2960, 28.3920, 340], hill: [77.3090, 28.3900, 1700, 335, 15], yard: [77.2780, 28.4050, 330, 20, 17],
    ways: [{ line: [[77.3000, 28.49], [77.3070, 28.43], [77.3110, 28.38], [77.3180, 28.31]], wide: 46 }, { line: [[77.3060, 28.49], [77.3115, 28.43], [77.3160, 28.38], [77.3230, 28.31]], wide: 34, rail: true }] },
  air: '#d6cfbc',
});
