import { of } from '../kind';
import people from '../kinds/people';
import church from '../kinds/church';
import cottage from '../kinds/cottage';
import hall from '../kinds/hall';
import pole from '../kinds/pole';
import slab from '../kinds/slab';
import tenement from '../kinds/tenement';
import tower from '../kinds/tower';
import tram from '../kinds/tram';
import { place } from '../place';
import { estate } from '../streets/estate';
import { green } from '../streets/more';
import { plots } from '../streets/plots';
import { ring } from '../streets/ring';
import { wallOf } from '../town';
import broad from '../trees/broad';
import fir from '../trees/fir';
import pine from '../woods/pine';

const linden = of(broad, 3, { w: [6, 9], high: [9, 13], leaf: ['#64803f', '#728c47'] }), birch = of(broad, 3, { form: 'slim', w: [4, 6], high: [10, 15], bark: '#dedace', leaf: ['#7f9a4c', '#8fa556'] }), scots = of(fir, 4, { head: 'cloud', stem: 0.45, w: [5, 7], high: [13, 19], leaf: '#546a42', bark: '#a5673f' }), spruce = of(fir, 1, { w: [4, 5.5], high: [11, 17], leaf: '#3c5436' });
const lamp = of(pole, 1, { high: 8 }), tramcar = of(tram, 0.5, { w: 24, cars: 3, high: 3.3, pole: true }, { accent: ['#4f7a5a', '#4f7a5a', '#d9a441'] });

const walkers = of(people, 2, { what: ['walk', 'walk', 'bicycle', 'talk'], many: [2, 4], skin: ['#d1a98a', '#c49a78'] }, { wall: ['#3f4a58', '#6a6f6c'], trim: ['#b9b2a0'], accent: ['#a8483c', '#4f7f9a', '#c9a84c'] });
/** Helsinki on its rocks: tall plastered blocks under sheet roofs, wooden streets, slabs set among pines, and water at the end of each street. */
export default place({
  id: 'helsinki', name: 'Helsinki', region: 'finland-lapland', at: [24.9450, 60.1720],
  inks: { wall: ['#e3cf9c', '#d9b98a', '#dcc9b0', '#c9b9a8', '#e6dcc4', '#c9a48c', '#b9c0b0', '#d3bfa0', '#c48f78', '#d8d2c4'], roof: ['#7a3f36', '#4f6a5c', '#3f4446', '#8a4a3c', '#5a5f60', '#6f7a72', '#47524f'], trim: ['#ece6d6', '#d8d0bf', '#c9bfa9'], accent: ['#5a4636', '#3f5a4a', '#7a3f36', '#46586a'] },
  age: [0.05, 0.35], grid: { turn: -19, crooked: 0.12, main: 24, minor: 15, every: 3 },
  quarters: [
    { name: 'blocks', share: 5, where: [0.45, 1], ground: '#a29c90', road: '#7c7975', roadFloor: 'cobble', streets: ring({ side: 84, lane: 14, deep: 14, full: 0.995, green: true, court: '#8d9268', inside: [of(tenement, 1, { storeys: 4, w: 14, d: 10, balconies: 0, shops: false })], filled: 0.45, square: 16 }), mix: [of(tenement, 7, { storeys: [5, 7], w: [17, 28], d: [12, 14], roof: ['gable', 'mansard', 'mansard', 'hip'], cover: 'sheet', bayWindow: [true, false], balconies: [0, 0.25], arch: [0, 0, 0.7] }), of(church, 0.0012, { top: 'spire', of: 'brick', high: 60, w: 18, d: 14 }, { wall: ['#a05a44'], roof: ['#4f6a5c'] })], plants: [linden], green: 6, things: [walkers, lamp, lamp, lamp, tramcar], each: 30 },
    { name: 'wooden', share: 1, where: [0.3, 0.7], ground: '#94966c', streets: ring({ side: 62, lane: 12, deep: 11, gap: [1.5, 5], back: 0.5, green: true, court: '#889660' }), mix: [of(cottage, 1, { storeys: 2, w: [14, 21], d: [9, 10.5], of: 'boards', porch: false, pitch: 0.36 }, { wall: ['#c9a04a', '#b8705a', '#8fa08a', '#d8c08a', '#a9b4b0', '#a04a38', '#cfc6b0'], trim: ['#efe9da'], roof: ['#3f4446', '#7a3f36', '#4f5a56'] })], plants: [linden, birch], green: 28, things: [walkers, lamp], each: 32 },
    { name: 'forest suburb', share: 3, where: [0, 0.5], ground: '#84895c', streets: estate({ long: 74, deep: 48, way: 7, across: 0.35, lawn: '#82905a' }), mix: [of(slab, 3, { storeys: [3, 4], w: [40, 56], d: 12, skin: 'plaster', front: 'loggias', glazed: 0.9, stairs: 3 }, { wall: ['#dcd4c0', '#d8c49c', '#c9c4b8', '#e3dccb'] }), of(slab, 2, { storeys: [7, 8], w: [44, 60], d: 13, skin: 'panel', front: 'loggias', glazed: 0.9 }, { wall: ['#d8d4c8', '#c2beb2', '#cfc4ac'], trim: ['#b0553f', '#4f6f82', '#8f8a7e'] }), of(tower, 0.5, { storeys: [8, 12], foot: 0, w: 20, d: 20, wings: false, crown: 'plain' })], plants: [scots, scots, birch, spruce], green: 95, things: [walkers, lamp], each: 36 },
    { name: 'villas', share: 1.6, where: [0, 0.42], ground: '#84895c', streets: plots({ wide: 25, deep: 32, lane: 7, yard: '#829058', yardFloor: 'grass', fence: wallOf({ of: 'hedge', high: 1.2 }), second: [of(cottage, 1, { w: [5, 6.5], d: [4, 5], porch: false }, { wall: ['#9a4434'] })], both: 0.4, trees: 3 }), mix: [of(cottage, 1, { storeys: [1, 2], w: [9, 12], d: [8, 9.5], of: ['boards', 'boards', 'plaster'] }, { wall: ['#9a4434', '#d8c08a', '#dcd6c6', '#a9b4a4', '#c9a04a', '#8f9ca0'], trim: ['#efe9da'], roof: ['#3f4446', '#7a3f36', '#8a4a3c'] })], plants: [birch, scots, spruce, linden], green: 30, things: [walkers, lamp], each: 36 },
    { name: 'harbour', share: 0.6, where: [0, 0.9], on: { shore: 360 }, ground: '#98938a', streets: estate({ long: 66, deep: 44, way: 11, lawn: '#9a968c', lawnFloor: 'paving' }), mix: [of(tenement, 2, { storeys: [6, 8], w: [30, 40], d: 14, roof: 'flat', skin: 'brick', shops: false, dormers: false, balconies: 0.8 }, { wall: ['#a06450', '#b5836a', '#cfc8ba', '#7f5a4c'] }), of(hall, 1, { w: [44, 58], d: [20, 30], roof: 'gable', of: 'brick' })], plants: [birch, linden], green: 18, things: [walkers, lamp], each: 34 },
    { name: 'park', share: 0.5, where: [0, 1], ground: '#82905a', streets: green({ colour: '#84935a', trees: 62, paths: 3 }), mix: [of(cottage, 1)], plants: [linden, birch, scots], green: 50, things: [walkers, lamp], each: 36 },
  ],
  known: [{ quarter: 'blocks', at: [24.9480, 60.1670], round: 1150 }, { quarter: 'park', at: [24.9370, 60.1780], round: 380 }, { quarter: 'wooden', at: [24.9540, 60.1960], round: 420 }, { quarter: 'blocks', at: [24.9520, 60.1850], round: 560 }, { quarter: 'park', at: [24.9560, 60.1570], round: 260 }],
  wood: pine,
  work: { estate: of(slab, 1, { storeys: 4, w: 48, d: 12, skin: 'plaster', front: 'loggias', glazed: 0.9 }), kitchen: of(cottage, 1, { w: 22, d: 11, of: 'boards' }), school: of(tenement, 1, { storeys: 3, w: 46, d: 14, roof: 'hip', shops: false, balconies: 0, dormers: false }) },
  sketch: {
    water: [[[24.60, 59.95], [25.40, 59.95], [25.40, 60.40], [24.60, 60.40]]],
    isles: [[[24.60, 60.42], [24.60, 60.1600], [24.7600, 60.1500], [24.8300, 60.1600], [24.8500, 60.1850], [24.8680, 60.2050], [24.8780, 60.1900], [24.9000, 60.1840], [24.9130, 60.1760], [24.9050, 60.1640], [24.9150, 60.1560], [24.9320, 60.1530], [24.9500, 60.1540], [24.9610, 60.1575], [24.9540, 60.1640], [24.9560, 60.1670], [24.9640, 60.1660], [24.9760, 60.1660], [24.9730, 60.1700], [24.9610, 60.1715], [24.9620, 60.1780], [24.9680, 60.1830], [24.9850, 60.1870], [25.0050, 60.1850], [25.0500, 60.1900], [25.1000, 60.1800], [25.40, 60.2000], [25.40, 60.42]], [[24.9800, 60.1430], [24.9900, 60.1420], [24.9930, 60.1480], [24.9850, 60.1510], [24.9790, 60.1470]], [[25.0000, 60.1620], [25.0400, 60.1600], [25.0600, 60.1680], [25.0300, 60.1760], [25.0080, 60.1720]], [[24.8700, 60.1560], [24.8950, 60.1570], [24.8930, 60.1680], [24.8750, 60.1700]], [[24.9420, 60.1420], [24.9500, 60.1410], [24.9490, 60.1460], [24.9430, 60.1470]]],
    rivers: [{ line: [[24.9400, 60.1790], [24.9370, 60.1810], [24.9330, 60.1850]], wide: 210 }],
    hills: [[24.9500, 60.1860, 18, 900], [24.9560, 60.1570, 16, 500], [24.9200, 60.2050, 26, 1900], [24.9600, 60.2150, 30, 2200]], town: 8, street: [24.9420, 60.1620, 20], hill: [24.9500, 60.1690, 1500, 350, 15],
  },
  air: '#d3d8d8',
});
