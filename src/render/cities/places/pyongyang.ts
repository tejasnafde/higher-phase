import { of } from '../kind';
import hall from '../kinds/hall';
import harmonica from '../kinds/harmonica';
import pastel from '../kinds/pastel';
import people from '../kinds/people';
import pole from '../kinds/pole';
import tenement from '../kinds/tenement';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { rows } from '../streets/rows';
import { yards } from '../streets/yards';
import broad from '../trees/broad';
import fir from '../trees/fir';
import pinehills from '../woods/pinehills';

const ginkgo = of(broad, 3, { form: 'slim', w: [4, 6], high: [8, 13], leaf: ['#7f9f4c', '#8cab52'] }), willow = of(broad, 2, { form: 'umbrella', w: [7, 10], high: [8, 11], leaf: ['#8aa653', '#7b9a4b'] }), pine = of(fir, 2, { head: 'cloud', stem: 0.3, w: [4, 6], high: [6, 10], leaf: '#4d6a3d', bark: '#a0613f' });
const lamp = of(pole, 1, { high: 10 }), walkers = of(people, 4, { what: ['walk', 'walk', 'talk', 'bicycle', 'bicycle'], many: [2, 4], skin: ['#c9a07c', '#b98a66'] }, { wall: ['#3f4a58', '#4a4f48'], trim: ['#e0dccf'], accent: ['#a8485a', '#5f7f9a'] }), trolley = of(tram, 0.7, { w: 18, cars: 2, high: 3.2, pole: true }, { accent: ['#b8392c', '#3f7a5c', '#3f6f9a'] });
/** One house, one colour: each list is for one whole block of the town. */
const fresh = { wall: ['#e3b39a', '#a9cdb4', '#e6cf94', '#a8c6d6', '#dca8a4', '#c9d3a0', '#d9c0dc', '#e3c4a0'], trim: ['#f0ece2', '#eae6da'], accent: ['#5f9a84', '#c9785c', '#d9b25c', '#6a94ae'], roof: ['#4f7a6c'] };
const nursery = of(tenement, 1, { storeys: 3, w: [36, 48], d: 14, roof: 'hip', cover: 'tile', shops: false, dormers: false, balconies: 0 }, { wall: ['#e6d9b4', '#d9c9dc', '#bcd6c4'], roof: ['#4f7a6c', '#5a6a70'] });

/** Pyongyang: avenues as broad as a river with towers in peach, mint and sky blue standing to attention, white balconies all alike, and behind that screen rows of low white houses, tiles and vegetables; willows and the Taedong through the middle. */
export default place({
  id: 'pyongyang', name: 'Pyongyang', region: 'northern-korea', at: [125.7480, 39.0290],
  inks: fresh, age: [0, 0.14], grid: { turn: -14, crooked: 0.22, main: 56, minor: 12, every: 3, alike: 0.78 },
  quarters: [
    { name: 'great avenues', share: 2, where: [0.36, 1], on: { flat: 0.08 }, ground: '#97a065', streets: yards({ plans: { rows: 2, round: 2 }, gap: [14, 26], apart: [22, 34], deep: 12, cut: [1, 1], common: [nursery], lawn: '#86a055', way: 5, wayColour: '#b0a99a', screen: [of(pastel, 4, { storeys: [14, 24], w: [44, 72], d: [14, 17] }, fresh), of(pastel, 0.8, { plan: 'round', storeys: [22, 30], w: 25, d: 25 }, fresh), of(pastel, 1, { storeys: [25, 38], w: [28, 34], d: [20, 24], wing: 0.5 }, fresh)] }), mix: [of(pastel, 2, { storeys: [5, 9], w: [46, 66], d: 12.5 }, fresh), of(harmonica, 2, { w: [24, 38] }, { wall: ['#e9e4d6', '#dcd6c4'], roof: ['#6f7478', '#8a5a48', '#5f666a'], accent: ['#5f8a94', '#8a6a50'] })], plants: [ginkgo, willow, pine], green: 90, things: [lamp, walkers, walkers, trolley], each: 26 },
    { name: 'slabs', share: 3.5, where: [0.1, 1], on: { flat: 0.08 }, ground: '#97a065', streets: yards({ plans: { rows: 4, round: 2 }, gap: [14, 20], apart: [26, 36], deep: 13, cut: [1, 2], common: [nursery], lawn: '#8a9f58', wayColour: '#b0a488' }), mix: [of(pastel, 1, { storeys: [5, 10], w: [44, 70], d: 12.5, wing: [0.3, 0.6] }, fresh)], plants: [ginkgo, pine], green: 80, things: [lamp, walkers], each: 32 },
    { name: 'low rows', share: 3, where: [0, 0.9], ground: '#a89c74', road: '#b5a684', roadFloor: 'earth', streets: rows({ long: 72, deep: 30, lane: 5, across: 5, askew: 0.12, gap: [3, 7], back: 1.5, full: 0.94 }), mix: [of(harmonica, 1, { w: [18, 34], d: [6, 7.2] }, { wall: ['#d9d6cc', '#c4c1b8', '#b5b2aa', '#dcd6c4'], roof: ['#6f7478', '#8a5a48', '#5f666a', '#9a6a54'], accent: ['#5f8a94', '#8a6a50'] })], plants: [pine, willow, ginkgo], green: 26, things: [of(pole, 1, { high: 7.5, wires: 2, lamp: false }), walkers], each: 32 },
    { name: 'works', share: 0.7, where: [0.1, 0.7], on: { flat: 0.05 }, ground: '#a49c88', streets: estate({ long: 88, deep: 54, way: 11, lawn: '#9c9c74' }), mix: [of(hall, 1, { w: [54, 76], d: [26, 36], roof: ['gable', 'vault'], of: 'concrete', stack: [0, 0, 70] }, { wall: ['#d9cdb0', '#bcd0c0'], roof: ['#5f8a94', '#4f7a6c'] })], plants: [ginkgo], green: 30, things: [lamp], each: 40 },
    { name: 'park', share: 1.1, where: [0, 1], ground: '#84a052', streets: green({ colour: '#86a255', trees: 95, paths: 4 }), mix: [of(harmonica, 1)], plants: [pine, willow, ginkgo], green: 90, things: [lamp, walkers], each: 34 },
  ],
  known: [{ quarter: 'park', at: [125.7600, 39.0440], round: 700 }, { quarter: 'great avenues', at: [125.7400, 39.0240], round: 850 }, { quarter: 'great avenues', at: [125.7700, 39.0130], round: 600 }, { quarter: 'great avenues', at: [125.7420, 39.0530], round: 520 }],
  wood: pinehills,
  work: { estate: of(pastel, 1, { storeys: 9, w: 60, d: 13 }), kitchen: of(harmonica, 1, { w: 30, d: 11 }), school: of(tenement, 1, { storeys: 3, w: 48, d: 14, roof: 'hip', cover: 'tile', shops: false, dormers: false, balconies: 0 }) },
  sketch: {
    rivers: [{ line: [[125.860, 39.100], [125.820, 39.073], [125.793, 39.056], [125.774, 39.042], [125.762, 39.029], [125.757, 39.015], [125.752, 39.000], [125.738, 38.987], [125.705, 38.975], [125.660, 38.970]], wide: 470 }, { line: [[125.760, 39.075], [125.745, 39.060], [125.726, 39.047], [125.729, 39.034], [125.717, 39.020], [125.712, 39.005], [125.700, 38.978]], wide: 75 }],
    isles: [[[125.788, 39.0555], [125.778, 39.048], [125.771, 39.0395], [125.774, 39.0395], [125.784, 39.047], [125.792, 39.0535]], [[125.7545, 39.008], [125.7530, 38.999], [125.7480, 38.994], [125.7515, 38.9935], [125.7560, 38.999], [125.7570, 39.007]]],
    hills: [[125.7610, 39.0450, 62, 800], [125.7850, 39.0850, 110, 2600], [125.8300, 39.0200, 50, 2200], [125.6900, 39.0500, 60, 2200], [125.7200, 39.0900, 90, 3000]], half: 9500, town: 8.5,
    street: [125.7420, 39.0200, 330], hill: [125.7440, 39.0220, 1700, 50, 15], yard: [125.7330, 39.0200, 420, 40, 14],
  },
  air: '#dadccf',
});
