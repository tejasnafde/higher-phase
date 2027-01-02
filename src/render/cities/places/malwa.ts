import { of } from '../kind';
import chawl from '../kinds/chawl';
import farmhouse from '../kinds/farmhouse';
import gurdwara from '../kinds/gurdwara';
import hall from '../kinds/hall';
import haveli from '../kinds/haveli';
import lanehouse from '../kinds/lanehouse';
import people from '../kinds/people';
import plothouse from '../kinds/plothouse';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { ribbon } from '../streets/more';
import { plots } from '../streets/plots';
import { rows } from '../streets/rows';
import broad from '../trees/broad';
import wheatplain from '../woods/wheatplain';

const neem = of(broad, 4, { w: [7, 11], high: [8, 13], leaf: ['#5d7838', '#68803f', '#557034'] }), gum = of(broad, 2, { form: 'slim', w: [4, 5.5], high: [12, 18], bark: '#cfc4ae', leaf: ['#7c9160', '#6f8a52'] }), flame = of(broad, 0.5, { w: [7, 10], high: [7, 9], leaf: ['#b4572e', '#c9a83c'] });
const wires = of(pole, 2, { high: 8, wires: 4, lamp: false }), stalls = of(stall, 1.5, { cart: [true, false] }), bus = of(tram, 0.3, { w: 11 }, { accent: ['#3f7a4f', '#a8483c', '#d8d4c8'] });
const walkers = of(people, 4, { what: ['walk', 'walk', 'talk', 'bicycle', 'cart'], many: [2, 4], skin: ['#8f6546', '#a5795a', '#7a5238'] }, { wall: ['#e6e0d0', '#6f8aa0'], trim: ['#d9c8a0', '#8a8f94'], accent: ['#c9782c', '#b0483a', '#3f7a6c', '#b05a7f'] });
/** The Malwa of Punjab, round Bathinda: brick towns with painted parapets at the knots of canal and railway, and across the whole plain round villages of farmhouses with a white gurdwara and a pond, wheat to the edge of sight. */
export default place({
  id: 'malwa', name: 'Malwa of Punjab', region: 'malwa-sutlej', at: [74.9500, 30.2070],
  inks: { wall: ['#c9794f', '#e9dfc8', '#dcb98e', '#bf7d58', '#e3c9a4', '#b9c4a4', '#d9a890', '#cfd2c4'], roof: ['#a89e8c', '#8f8d86'], trim: ['#e6dcc4', '#d9c178', '#d8ccb6'], accent: ['#3f7a6c', '#5f86a8', '#b9543c', '#d1a33c'] },
  age: [0.15, 0.6], grid: { turn: 4, crooked: 0.7, main: 24, minor: 9, every: 3 },
  quarters: [
    { name: 'bazaar', share: 1.5, where: [0.72, 1], ground: '#a3907a', streets: rows({ long: 58, deep: 32, lane: 5, across: 5, askew: 0.5, gap: 0, full: 0.97 }), mix: [of(plothouse, 5, { storeys: [2, 4], w: [5, 9], d: [12, 15], car: false }), of(haveli, 1, { w: [8, 12], d: [13, 15] }), of(gurdwara, 0.02)], plants: [neem], green: 4, things: [wires, walkers, walkers, stalls], each: 22 },
    { name: 'town', share: 4, where: [0.15, 0.9], ground: '#a8966f', streets: rows({ long: 80, deep: 31, lane: 7, across: 7, askew: 0.25, gap: [0, 1.5], full: 0.92, park: 12 }), mix: [of(plothouse, 1, { storeys: [1, 3], w: [7, 12], d: [11, 14], car: [true, true, false], tank: true }), of(gurdwara, 0.008)], plants: [neem, gum, flame], green: 15, things: [wires, walkers, bus], each: 30 },
    { name: 'grain and cotton', share: 1, where: [0.2, 0.85], ground: '#b3a88f', streets: estate({ long: 78, deep: 52, way: 12, lawn: '#b0a68e', lawnFloor: 'paving' }), mix: [of(hall, 1, { w: [44, 70], d: [22, 32], high: 7, roof: ['gable', 'vault'], of: ['brick', 'sheet'] }, { roof: ['#9aa0a0', '#8f8d86', '#a8b0b0'] })], plants: [gum], green: 10, things: [walkers], each: 40 },
    { name: 'village', share: 4, where: [0, 0.35], ground: '#ab9a6c', road: '#b09c74', roadFloor: 'paving', streets: plots({ wide: 23, deep: 27, lane: 5, askew: 0.6, yard: '#b39a74', yardFloor: 'earth', trees: 1, full: 0.94 }), mix: [of(farmhouse, 8, { w: [17, 21], d: [22, 25], storeys: [1, 1, 2], ball: [true, false] }), of(gurdwara, 0.12, { w: 20, d: 22 })], plants: [neem, neem, gum], green: 16, things: [wires, walkers], each: 34 },
    { name: 'labour side', share: 0.9, where: [0, 0.4], ground: '#a8946e', road: '#b09c74', roadFloor: 'earth', streets: rows({ long: 48, deep: 20, lane: 3.5, across: 4, askew: 0.5, gap: [0, 1], full: 0.95 }), mix: [of(lanehouse, 1, { storeys: 1, w: [4.5, 7], d: [6, 8], roof: 'flat' }, { wall: ['#b8704c', '#c98a60', '#d8c4a0'] })], plants: [neem], green: 10, things: [wires, walkers], each: 30 },
    { name: 'farms', share: 0.5, where: [0, 0.15], ground: '#a0a05a', streets: ribbon({ lane: 5, deep: 28, gap: [14, 50] }), mix: [of(farmhouse, 1)], plants: [gum, neem], green: 18, each: 40 },
  ],
  known: [{ quarter: 'bazaar', at: [74.9480, 30.2090], round: 750 }],
  wood: wheatplain,
  work: { estate: of(slab, 1, { skin: 'brick', storeys: 3, w: 36, front: 'balconies', tanks: true }), kitchen: of(chawl, 1, { w: 28, storeys: 1, roof: 'flat', shops: false }), school: of(chawl, 1, { w: 32, storeys: 2, roof: 'flat', shops: false }) },
  sketch: { rivers: [{ line: [[74.86, 30.27], [74.92, 30.235], [74.99, 30.235], [75.05, 30.20]], wide: 30 }], half: 9000, town: 4.2, street: [74.9485, 30.2050, 15], hill: [74.9490, 30.2050, 1500, 15, 16], yard: [74.9000, 30.1700, 380, 30, 17],
    ways: [{ line: [[74.87, 30.19], [74.94, 30.2000], [74.97, 30.2110], [75.04, 30.24]], wide: 48, rail: true }] },
  air: '#dcd4bc',
});
