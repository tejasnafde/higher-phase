import { of } from '../kind';
import chawl from '../kinds/chawl';
import farmhouse from '../kinds/farmhouse';
import hall from '../kinds/hall';
import haveli from '../kinds/haveli';
import mandir from '../kinds/mandir';
import people from '../kinds/people';
import plothouse from '../kinds/plothouse';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import stall from '../kinds/stall';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { plots } from '../streets/plots';
import { rows } from '../streets/rows';
import { wallOf } from '../town';
import broad from '../trees/broad';
import wheatplain from '../woods/wheatplain';

const neem = of(broad, 4, { w: [7, 11], high: [8, 13], leaf: ['#5d7838', '#68803f', '#557034'] }), gum = of(broad, 2, { form: 'slim', w: [4, 5.5], high: [12, 18], bark: '#cfc4ae', leaf: ['#7c9160', '#6f8a52'] }), flame = of(broad, 0.5, { w: [7, 10], high: [7, 9], leaf: ['#b4572e', '#c9a83c'] });
const wires = of(pole, 2, { high: 8, wires: 4, lamp: false }), stalls = of(stall, 1.5, { cart: [true, false] });
const walkers = of(people, 4, { what: ['walk', 'walk', 'talk', 'bicycle', 'cart'], many: [2, 4], skin: ['#8f6546', '#a5795a', '#7a5238'] }, { wall: ['#e6e0d0', '#6f8aa0'], trim: ['#d9c8a0', '#8a8f94'], accent: ['#c9782c', '#b0483a', '#3f7a6c', '#b05a7f'] });
const brickWall = wallOf({ of: 'brick', high: 2 }, { trim: ['#b0694c', '#a86048'] });
/** Rewari: a junction where seven lines of railway meet, and an old town of brass workers by its tank: small brick, carved stone gates, flat roofs to sleep on, and the fields at the end of each road. */
export default place({
  id: 'rewari', name: 'Rewari', region: 'malwa-sutlej', speaks: false, at: [76.6170, 28.1930],
  inks: { wall: ['#b8785a', '#c9a27c', '#dccdb0', '#a9654a', '#d8bf98', '#c2b296', '#b9c0ae', '#dca890'], roof: ['#a39a8a', '#8f8d86'], trim: ['#d9c4a0', '#c9a884', '#e0d6c0'], accent: ['#4f6f6a', '#5f86a0', '#a8643c', '#b98a3c'] },
  age: [0.3, 0.85], grid: { turn: -6, crooked: 1, main: 22, minor: 8, every: 3 },
  quarters: [
    { name: 'old', share: 3, where: [0.72, 1], ground: '#9f8c70', road: '#978b78', roadFloor: 'paving', streets: rows({ long: 44, deep: 36, lane: 3, across: 3, askew: 1, gap: 0, full: 0.98 }), mix: [of(haveli, 6, { w: [8, 14], d: [13, 17], storeys: [2, 3], bay: [true, true, false] }), of(plothouse, 3, { storeys: [2, 3], w: [4.5, 8], d: [12, 16], car: false }), of(mandir, 0.06)], plants: [neem], green: 4, things: [wires, walkers, walkers, stalls], each: 20 },
    { name: 'town', share: 4, where: [0.2, 0.92], ground: '#a8946e', streets: rows({ long: 74, deep: 30, lane: 6, across: 6, askew: 0.4, gap: [0, 2], full: 0.88 }), mix: [of(plothouse, 1, { storeys: [1, 3], w: [6, 10], d: [11, 13.5], car: [true, false], tank: true })], plants: [neem, gum], green: 12, things: [wires, walkers, stalls], each: 28 },
    { name: 'brass and grain', share: 0.8, where: [0.3, 0.9], ground: '#a39478', streets: estate({ long: 64, deep: 44, way: 9, lawn: '#a89a7c', lawnFloor: 'earth', askew: 0.3 }), mix: [of(hall, 1, { w: [34, 56], d: [20, 30], high: 6, roof: ['gable', 'saw'], of: ['brick', 'sheet'] })], plants: [neem, gum], green: 14, things: [walkers], each: 38 },
    { name: 'village', share: 3, where: [0, 0.4], ground: '#ab9870', road: '#b39e78', roadFloor: 'earth', streets: plots({ wide: 19, deep: 25, lane: 5, askew: 0.7, yard: '#b39d76', yardFloor: 'earth', fence: brickWall, trees: 1, full: 0.9 }), mix: [of(farmhouse, 1, { w: [13, 17], d: [18, 22], storeys: [1, 1, 2], ball: false })], plants: [neem, neem, gum], green: 14, things: [wires, walkers], each: 34 },
    { name: 'park', share: 0.25, where: [0, 1], ground: '#8f9152', streets: green({ colour: '#8f9454', trees: 45, paths: 2 }), mix: [of(mandir, 1)], plants: [neem, flame], green: 40, things: [walkers], each: 40 },
  ],
  known: [{ quarter: 'old', at: [76.6190, 28.1920], round: 900 }],
  wood: { ...wheatplain, ground: ['#9c9a56', '#c4a878'], crops: ['#d2bb48', '#a9b452', '#c9b06a', '#b8a866', '#93a54c', '#c2a674'] },
  work: { estate: of(slab, 1, { skin: 'brick', storeys: 3, w: 36, front: 'balconies', tanks: true }), kitchen: of(chawl, 1, { w: 24, storeys: 1, roof: 'flat', shops: false }), school: of(chawl, 1, { w: 30, storeys: 2, roof: 'flat', shops: false }) },
  sketch: { water: [[[76.6130, 28.1880], [76.6150, 28.1880], [76.6150, 28.1895], [76.6130, 28.1895]]], hills: [[76.5300, 28.1300, 70, 2600]], half: 8000, town: 3.2, street: [76.6190, 28.1935, 20], hill: [76.6180, 28.1910, 1500, 20, 16], yard: [76.6200, 28.1930, 300, 30, 18],
    ways: [{ line: [[76.5500, 28.1700], [76.6000, 28.1990], [76.6200, 28.2030], [76.6800, 28.2300]], wide: 62, rail: true }, { line: [[76.5600, 28.2500], [76.6000, 28.2050], [76.6090, 28.2010]], wide: 20, rail: true }] },
  air: '#dad0b8',
});
