// What each kind of works, service, home and line looks like on the map. A complex in the engine is a whole site of 250 m
// and more, so it is put together here from the houses this repo has, with something of its own where none was there: the
// shape alone has to say what it is, also from so far off that one sees a mark and no longer a yard. Pure of any GPU.
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three';
import { KINDS, OTHER } from '../../engine/data';
import { builtKey } from '../models/built';
import type { Plume } from '../models/campaign';
import { modelOf, type ModelKey } from '../registry';
import { Solid } from '../solid';
import type { Yard } from './yards';
import { CELL_METRES } from '../../ground/real';

const RED = '#a3121a', CREAM = '#e6dcc2', CONCRETE = '#b8ae9c', BRICK = '#a5674c', STEEL = '#767b80', TEAL = '#3b625d', OCHRE = '#c88a3a', DARK = '#3a3633', WATER = '#3f6f78', GREEN = '#7c8a4a', PALE = '#d4cab6', COAL = '#2b2a2b', OXIDE = '#7c4236', COPPER = '#5f8f7c';

/** A model of this repo that stands in the complex: its place, turn and size. */
type Part = readonly [key: ModelKey, x: number, z: number, turn?: number, size?: number];
interface Look {
  parts?: readonly Part[];
  /** What is made here for it alone. */
  draw?(g: Solid): void;
  /** What its yard is paved with. */
  yard: string;
  /** The yards of a site that has several: west, north, across and deep, in quarters of a cell from its corner. Without them the whole site is one yard. */
  yards?: readonly (readonly [west: number, north: number, across: number, deep: number])[];
  plumes?: readonly Plume[];
}
const smoke = (x: number, y: number, z: number, size = 26, ink: readonly [number, number, number] = [0.9, 0.88, 0.84]): Plume => ({ x, y, z, size, rise: 7, thick: 0.5, life: 14, many: 7, ink });
const grid = (nx: number, nz: number, dx: number, dz: number, x0 = 0, z0 = 0): readonly (readonly [number, number])[] => Array.from({ length: nx * nz }, (_, i) => [x0 + ((i % nx) - (nx - 1) / 2) * dx, z0 + (Math.floor(i / nx) - (nz - 1) / 2) * dz] as const);
const many = (key: ModelKey, at: readonly (readonly [number, number])[], turn = 0, size = 1): Part[] => at.map(([x, z]) => [key, x, z, turn, size]);
const whole = (sort: string): ModelKey => builtKey(sort, 'whole');

function tank(g: Solid, x: number, z: number, r: number, h: number, colour: string, dome = 0): void { g.paint(colour, 'enamel').lathe(x, 0, z, dome > 0 ? [[r, 0], [r, h], [r * 0.72, h + dome * 0.66], [0, h + dome]] : [[r, 0], [r, h], [0, h]], 20); }
function stack(g: Solid, x: number, z: number, h: number, r: number, bands = true): void {
  g.paint(CONCRETE, 'concrete').lathe(x, 0, z, [[r, 0], [r * 0.62, h], [0, h]], 14);
  if (bands) for (const k of [0.78, 0.9]) g.paint(RED, 'enamel').lathe(x, h * k, z, [[r * (1 - 0.38 * k) + 0.25, 0], [r * (1 - 0.38 * (k + 0.055)) + 0.25, h * 0.055]], 14);
}
function slab(g: Solid, x: number, z: number, w: number, d: number, h: number, wall: string, roof = CONCRETE, band?: string): void {
  g.paint(wall, 'windows').box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, 'ud').paint(roof, 'concrete').box(x - w / 2 - 0.6, h, z - d / 2 - 0.6, x + w / 2 + 0.6, h + 1.4, z + d / 2 + 0.6);
  if (band) g.paint(band, 'enamel').box(x - w / 2 - 0.3, h * 0.86, z - d / 2 - 0.3, x + w / 2 + 0.3, h * 0.94, z + d / 2 + 0.3, 'ud');
}
function shed(g: Solid, x: number, z: number, w: number, d: number, h: number, wall: string, roof: string, rise = 4): void {
  g.paint(wall, 'sheet').box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, 'ud').paint(roof, 'sheet').quad([x - w / 2 - 1, h, z + d / 2 + 1], [x + w / 2 + 1, h, z + d / 2 + 1], [x + w / 2 + 1, h + rise, z], [x - w / 2 - 1, h + rise, z]).quad([x + w / 2 + 1, h, z - d / 2 - 1], [x - w / 2 - 1, h, z - d / 2 - 1], [x - w / 2 - 1, h + rise, z], [x + w / 2 + 1, h + rise, z]);
  g.paint(wall, 'sheet').tri([x + w / 2, h, z + d / 2], [x + w / 2, h, z - d / 2], [x + w / 2, h + rise, z]).tri([x - w / 2, h, z - d / 2], [x - w / 2, h, z + d / 2], [x - w / 2, h + rise, z]);
}
/** The tower over a shaft, with its two wheels. */
function headframe(g: Solid, x: number, z: number, h: number): void {
  g.paint(RED, 'enamel');
  for (const a of [-7, 7]) { g.beam([x + a, 0, z - 6], [x + a * 0.5, h, z - 3], 1.8, 1.8).beam([x + a, 0, z + 6], [x + a * 0.5, h, z + 3], 1.8, 1.8).beam([x + a, 0, z + 34], [x + a * 0.5, h, z + 3], 2, 2); }
  for (const k of [0.3, 0.6, 1]) g.box(x - 7 + k * 3, h * k - 0.8, z - 5, x + 7 - k * 3, h * k + 0.4, z + 5, '');
  for (const a of [-2.4, 2.4]) g.paint(DARK, 'enamel').within(x + a, h + 4.5, z, 90, (s) => s.lathe(0, 0, 0, [[0, -0.5], [4.6, -0.5], [4.6, 0.5], [0, 0.5]], 16), 90);
}
function cooling(g: Solid, x: number, z: number, h: number): void {
  const r = h * 0.36;
  g.paint(PALE, 'concrete').lathe(x, 0, z, [[r, 0], [r * 0.8, h * 0.3], [r * 0.62, h * 0.68], [r * 0.6, h * 0.8], [r * 0.67, h], [r * 0.6, h], [r * 0.5, h * 0.8], [0, h * 0.78]], 24);
  g.paint(RED, 'enamel').lathe(x, h * 0.95, z, [[r * 0.655, 0], [r * 0.685, h * 0.045]], 24);
}
/** A hole dug in steps, seen as the ring of its banks and the dark of its floor. */
function pit(g: Solid, x: number, z: number, r: number, soil: string, floor: string): void {
  g.paint(soil, 'soil').lathe(x, 0, z, [[r * 1.14, 0], [r, 9], [r * 0.94, 9], [r * 0.86, 5.5], [r * 0.74, 5.5], [r * 0.67, 3], [r * 0.52, 3], [r * 0.46, 0.8]], 26).paint(floor, 'soil').lathe(x, 0.6, z, [[r * 0.48, 0], [0, 0.1]], 26);
}
const heap = (g: Solid, x: number, z: number, r: number, h: number, colour: string): Solid => g.paint(colour, 'soil').lathe(x, 0, z, [[r, 0], [r * 0.12, h], [0, h]], 18);

const LOOKS: Readonly<Record<string, Look>> = {
  'farm machinery': { yard: '#b59f78', parts: [...many('rail.goodsShed', [[-58, -62], [40, -62]], 0, 1.3), ...many('machine.combine', grid(3, 2, 58, 62, 4, 40), 20, 4.2), ...many('machine.parkedTrolley', [[-98, 20], [-98, 62]], 0, 3.2)] },
  'grain stores': { yard: '#b3a78f', parts: [[whole('railhead'), 0, -46, 0, 0.6], [whole('coveredStore'), -52, 66, 0, 0.55], [whole('coveredStore'), 58, 66, 0, 0.55]] },
  // A site of these is a neighbourhood and no park: each house has its own paved yard, and the town goes on between them.
  kitchens: { yard: '#b3a58b', yards: [[1, 1, 3, 3], [8, 2, 3, 3], [5, 8, 3, 3], [5, 1, 2, 2], [1, 6, 2, 2], [5, 5, 2, 2], [9, 8, 2, 2], [1, 10, 2, 2]], parts: [...many(whole('commonKitchen'), [[-218.75, -218.75], [218.75, -156.25], [31.25, 218.75]], 0, 0.94), ...many(whole('canteen'), [[0, -250], [-250, 62.5], [0, 0], [250, 187.5], [-250, 312.5]], 0, 1.2)], plumes: [[-218.75, -218.75], [218.75, -156.25], [31.25, 218.75]].map(([x, z]) => smoke(x! + 80, 32, z! - 58, 20, [0.96, 0.96, 0.95])) },
  'water and sewers': { yard: '#a6a084', parts: [['mark.waterTank', 84, -76, 0, 2.2]], draw: (g) => { for (const [x, z] of [[-66, -58], [14, -58], [-66, 30], [14, 30]] as const) { g.paint(CONCRETE, 'concrete').lathe(x, 0, z, [[34, 0], [34, 5], [31, 5], [31, 3.4]], 26).paint(WATER, 'enamel').lathe(x, 3.4, z, [[31, 0], [0, 0.02]], 26).paint(OCHRE, 'enamel').beam([x - 31, 5.6, z], [x + 31, 5.6, z], 2.2, 0.8); } for (let i = 0; i < 4; i += 1) g.paint(CONCRETE, 'concrete').box(-96 + i * 44, 0, 82, -58 + i * 44, 4, 112).paint(WATER, 'enamel').box(-93 + i * 44, 4, 85, -61 + i * 44, 4.1, 109, 'dnsew'); slab(g, 90, 20, 34, 60, 12, CREAM, CONCRETE, TEAL); } },
  clinics: { yard: '#b9ad95', yards: [[1, 1, 6, 4], [0, 6, 2, 1], [3, 6, 2, 1], [6, 6, 2, 1]], parts: many('civic.clinic', [[-187.5, 156.25], [0, 156.25], [187.5, 156.25]], 0, 1.35), draw: (g) => { slab(g, 0, -40, 250, 30, 44, CREAM, PALE, RED); slab(g, 0, -120, 34, 130, 32, CREAM, PALE, RED); slab(g, 0, 20, 74, 90, 11, PALE, CREAM); g.paint(PALE, 'concrete').lathe(150, 0, -130, [[30, 0], [30, 1], [0, 1.1]], 24).paint(RED, 'enamel').box(146, 1.2, -148, 154, 1.5, -112).box(132, 1.2, -134, 168, 1.5, -126); } },
  'schools and creches': { yard: '#b7a88c', yards: [[1, 1, 2, 2], [5, 2, 2, 2], [2, 8, 2, 2], [6, 9, 2, 2], [7, 5, 2, 2], [11, 0, 4, 2], [10, 6, 5, 5]], parts: [...many('civic.school', [[-375, -250], [-125, -187.5], [-312.5, 187.5]], 0, 1.9), ...many(whole('creche'), [[-62.5, 250], [0, 0]], 0, 1.25)], draw: (g) => { g.paint('#b06a4e', 'paving').lathe(281, 0.6, 156, [[148, 0], [0, 0.1]], 40).paint(GREEN, 'grass').lathe(281, 1, 156, [[112, 0], [0, 0.1]], 40); g.paint(CREAM, 'windows').box(207, 0, -342, 417, 24, -282).paint(RED, 'enamel').box(205, 20, -344, 419, 24.6, -280, 'd'); } },
  'cloth and household': { yard: '#ab9a80', parts: [...many('port.mill', [[-120, -50], [70, -50]], 0, 1.7), ['port.stack', 196, 44, 0, 1.6]], draw: (g) => { for (let i = 0; i < 9; i += 1) g.paint([RED, OCHRE, TEAL, CREAM][i % 4]!, 'tarp').quad([-200 + i * 40, 2, 104], [-176 + i * 40, 2, 104], [-176 + i * 40, 15, 80], [-200 + i * 40, 15, 80]); }, plumes: [smoke(196, 70, 44, 22)] },
  'coal stations': { yard: '#8f877c', parts: [['power.coal', -40, -40, 0, 1.5]], draw: (g) => { heap(g, -210, 250, 80, 34, COAL); heap(g, -70, 265, 70, 28, COAL); cooling(g, 230, 180, 120); cooling(g, 70, 240, 104); }, plumes: [smoke(230, 120, 180, 90, [0.97, 0.97, 0.97]), smoke(70, 104, 240, 80, [0.97, 0.97, 0.97])] },
  'oil and gas stations': { yard: '#a39a88', draw: (g) => { for (const [x, z] of [[-150, -120], [-60, -120], [-150, -30]] as const) { g.paint(PALE, 'enamel').lathe(x, 6, z, [[0, 0], [24, 9], [34, 32], [24, 55], [0, 64]], 18); for (const a of [0, 1, 2, 3, 4, 5]) g.paint(STEEL, 'enamel').bar([x + Math.cos(a) * 31, 0, z + Math.sin(a) * 31], [x + Math.cos(a) * 31, 34, z + Math.sin(a) * 31], 1.3, 5); } for (const x of [60, 120, 180]) { shed(g, x, 30, 46, 110, 22, TEAL, STEEL, 5); stack(g, x, -60, 78, 7); } tank(g, -120, 130, 44, 24, CREAM, 6); tank(g, -10, 130, 44, 24, CREAM, 6); }, plumes: [smoke(60, 78, -60, 20), smoke(120, 78, -60, 20), smoke(180, 78, -60, 20)] },
  'sun and wind': { yard: '#a9a268', parts: [...many('power.solar', grid(14, 12, 62, 72, 0, 40), 0, 1.15), ...many('power.turbine', [[-380, -440], [0, -440], [380, -440]], 0, 1.5), ...many('power.rotor', [[-380, -435], [0, -435], [380, -435]], 0, 1.5)] },
  'firm clean stations': { yard: '#9f9a8b', draw: (g) => { for (const x of [-170, 0]) { g.paint(PALE, 'concrete').lathe(x, 0, -60, [[46, 0], [46, 48], [40, 66], [24, 80], [0, 86]], 26).paint(RED, 'enamel').lathe(x, 44, -60, [[46.5, 0], [46.5, 4]], 26); slab(g, x, 60, 120, 74, 34, CREAM, STEEL, TEAL); } cooling(g, 200, -150, 150); cooling(g, 210, 130, 150); slab(g, -250, 200, 60, 30, 18, BRICK); }, plumes: [smoke(200, 150, -150, 100, [0.97, 0.97, 0.97]), smoke(210, 150, 130, 100, [0.97, 0.97, 0.97])] },
  'power stores': { yard: '#a79f90', parts: [['power.battery', -40, -50, 0, 1.3], ['power.substation', 30, 62, 0, 1.25]] },
  'ore mines': { yard: '#a5654a', draw: (g) => { pit(g, -110, 30, 260, '#9a553c', '#6e3b2c'); headframe(g, 300, -250, 74); heap(g, 340, 120, 110, 52, '#8a4a35'); heap(g, 260, 320, 90, 40, '#9a5a42'); shed(g, 290, -90, 150, 60, 20, OXIDE, STEEL, 7); } },
  'coal pits': { yard: '#6f665d', draw: (g) => { headframe(g, -240, -220, 92); headframe(g, 40, -260, 92); heap(g, -210, 190, 180, 92, '#3b3736'); heap(g, 120, 230, 150, 74, COAL); for (const x of [-120, 180]) shed(g, x, -170, 120, 56, 22, BRICK, STEEL, 8); g.paint(STEEL, 'sheet').beam([180, 20, -140], [130, 70, 200], 9, 7); } },
  'oil and gas wells': { yard: '#b09c72', draw: (g) => { for (const [x, z] of [[-150, -130], [20, -150], [160, -90]] as const) { g.paint(RED, 'enamel'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.beam([x + a * 16, 0, z + b * 16], [x + a * 3, 86, z + b * 3], 2, 2); for (const k of [0.25, 0.5, 0.75, 1]) { const r = 16 - 13 * k; g.box(x - r, 86 * k - 1, z - r, x + r, 86 * k + 0.6, z + r, ''); } } for (const [x, z] of [[-130, 60], [-10, 90], [110, 50]] as const) { g.paint(OCHRE, 'enamel').beam([x - 26, 24, z], [x + 24, 34, z], 4, 5).beam([x, 0, z - 9], [x, 29, z], 3, 3).beam([x, 0, z + 9], [x, 29, z], 3, 3).paint(DARK, 'enamel').box(x - 30, 14, z - 3, x - 23, 30, z + 3).box(x + 16, 0, z - 6, x + 30, 9, z + 6); } tank(g, 180, 180, 32, 20, CREAM); tank(g, 100, 190, 32, 20, CREAM); } },
  steel: { yard: '#8d8379', parts: [['heavy.steel', -60, -130, 0, 1.45], ['heavy.steel', 60, 190, 0, 1.3]], plumes: [smoke(-190, 110, -190, 60, [0.74, 0.68, 0.63]), smoke(-60, 110, 140, 50, [0.74, 0.68, 0.63])] },
  cement: { yard: '#b5ab9b', parts: [['move.cementStands', -20, -10, 0, 2]], draw: (g) => { heap(g, 250, 130, 84, 40, '#cabfab'); heap(g, 120, 180, 66, 30, '#bdb3a1'); } },
  copper: { yard: '#95897a', parts: many('works.sawHall', grid(5, 1, 24, 0, -90, 90), 0, 1), draw: (g) => { stack(g, 150, -130, 150, 12); shed(g, -60, -70, 220, 80, 30, COPPER, '#7fae97', 12); shed(g, -60, 20, 220, 50, 20, COPPER, '#7fae97', 8); for (const x of [90, 130, 170]) tank(g, x, 80, 16, 18, '#7fae97', 3); g.paint(STEEL, 'sheet').beam([40, 34, -80], [148, 40, -128], 8, 8); }, plumes: [smoke(150, 150, -130, 50, [0.93, 0.9, 0.78])] },
  fertiliser: { yard: '#a09a80', draw: (g) => { g.paint(CREAM, 'concrete').lathe(-130, 0, -110, [[19, 0], [19, 104], [25, 104], [25, 116], [0, 118]], 20).paint(TEAL, 'enamel').lathe(-130, 92, -110, [[19.4, 0], [19.4, 8]], 20); for (const [x, z] of [[30, -110], [130, -110]] as const) g.paint(PALE, 'concrete').lathe(x, 0, z, [[44, 0], [42, 16], [30, 34], [14, 44], [0, 47]], 22); g.paint('#e7e1d2', 'sheet').sheet(8, 1, (u, v) => [-170 + v * 330, 46 * Math.sin(u * Math.PI), 90 - 56 * Math.cos(u * Math.PI)], 90, 330); for (let i = 0; i < 5; i += 1) tank(g, -70, -150 + i * 22, 8, 40 - i * 3, STEEL, 3); }, plumes: [smoke(-130, 118, -110, 34)] },
  'machine building': { yard: '#a3957f', parts: [...many('works.sawHall', grid(12, 2, 24.2, 41, -40, -92), 0, 1), ...many('works.hall', [[-90, 66], [60, 66]], 0, 1.5), ['works.chimney', 196, -96, 0, 1.7], ['works.office', 190, 60, 90, 1.6], ['mark.gate', 20, 200, 0, 2.6]], plumes: [smoke(196, 78, -96, 24)] },
  'parts and repair': { yard: '#a8997f', parts: [[whole('jig'), 0, -60, 0, 1.15], ...many('works.sawHall', grid(5, 1, 24.2, 0, -30, 52), 0, 1), ['works.lorrySteel', 72, 50, 30, 3]] },
  'plain chips': { yard: '#b2ab9a', parts: [['heavy.fab', 0, 0, 0, 1.35]] },
  'fine chips': { yard: '#b2ab9a', parts: [['heavy.fab', -60, -120, 0, 1.6]], draw: (g) => { for (const x of [-220, -80, 60]) { g.paint('#e9e5da', 'enamel').box(x - 62, 0, 120, x + 62, 40, 290).paint(TEAL, 'panes').box(x - 62.5, 27, 119.5, x + 62.5, 34, 290.5, 'ud'); } for (let i = 0; i < 6; i += 1) tank(g, 200 + (i % 2) * 44, 130 + Math.floor(i / 2) * 50, 15, 44, '#eef0ec', 5); } },
  medicine: { yard: '#aea78d', draw: (g) => { slab(g, -20, -60, 170, 46, 20, '#efe8d8', PALE, TEAL); slab(g, -60, 30, 60, 60, 13, '#efe8d8', PALE, TEAL); for (let i = 0; i < 6; i += 1) tank(g, 20 + (i % 3) * 28, 20 + Math.floor(i / 3) * 34, 10, 26, '#c9d2cf', 7); g.paint(TEAL, 'enamel').box(-30, 21.5, -74, -18, 24, -38).box(-42, 21.5, -62, -6, 24, -50); } },
  'rail shops': { yard: '#96897a', parts: [['heavy.repair', -90, 0, 0, 1.45], ['rail.engineShed', 130, -40, 0, 1.7], ...many('rail.loco', [[110, 70], [170, 70]], 90, 2.2)] },
  ports: { yard: '#a89f8f', parts: [...many('heavy.quay', [[-380, -60], [-130, -60], [120, -60], [370, -60]], 0, 1.24), ...many('heavy.quayCrane', [[-300, 120], [-60, 120], [180, 120], [400, 120]], 0, 1.3), ['heavy.boxShip', 60, 214, 90, 1.7], ...many('port.shed', [[-400, -200], [-200, -200], [0, -200], [200, -200], [400, -200]], 0, 1.5)] },
  'computing halls': { yard: '#9c9a90', draw: (g) => { for (const z of [-60, 30]) { g.paint('#4f555a', 'enamel').box(-95, 0, z - 32, 80, 17, z + 32).paint(RED, 'enamel').box(-95.4, 12.4, z - 32.4, 80.4, 14.2, z + 32.4, 'ud'); for (let i = 0; i < 12; i += 1) g.paint('#c5c7c3', 'enamel').lathe(-84 + (i % 6) * 30, 17, z - 15 + Math.floor(i / 6) * 30, [[10, 0], [10, 5], [7, 5], [6, 2.4], [0, 2.4]], 12); } for (let i = 0; i < 6; i += 1) g.paint(STEEL, 'enamel').box(90, 0, -80 + i * 26, 108, 9, -62 + i * 26); } },
  'robot works': { yard: '#a59a86', parts: [['move.hallAnew', -40, -70, 0, 1.6]], draw: (g) => { for (const x of [-130, -10, 110]) { g.paint(CREAM, 'enamel').lathe(x, 0, 120, [[46, 0], [46, 12], [38, 25], [20, 33], [0, 36]], 24).paint('#7d9193', 'panes').lathe(x, 4, 120, [[46.4, 0], [46.4, 6]], 24); } g.paint(OCHRE, 'enamel').beam([196, 0, -60], [196, 46, -60], 8, 8).beam([196, 46, -60], [150, 70, -60], 7, 7).beam([150, 70, -60], [120, 44, -60], 5, 5); } },
  'air works': { yard: '#98a06a', draw: (g) => { for (const z of [-150, -50, 50, 150]) { g.paint(STEEL, 'enamel').box(-210, 4, z - 9, 190, 48, z + 9, ''); for (let i = 0; i < 9; i += 1) for (const s of [1, -1]) g.paint(i % 2 ? CREAM : TEAL, 'enamel').within(-188 + i * 44.5, 26, z + s * 9.4, s > 0 ? 0 : 180, (k) => k.lathe(0, 0, 0, [[18, 0], [18, 2], [0, 2.4]], 16), 90); } slab(g, 214, 0, 30, 120, 22, BRICK); } },
  'pumps and drains': { yard: '#8b9459', parts: [[whole('rechargeWell'), -52, -40, 0, 1.2], [whole('rechargeWell'), 66, 50, 0, 1.2]], draw: (g) => { slab(g, 66, -66, 54, 34, 15, BRICK, CREAM); for (const x of [46, 62, 78]) g.paint(TEAL, 'enamel').beam([x, 2, -50], [x, 2, 6], 5, 5); } },
  'dykes and dams': { yard: '#7f8d5a', draw: (g) => { g.paint('#8b9459', 'grass').quad([-740, 0, 90], [740, 0, 90], [740, 26, 12], [-740, 26, 12]).paint(CONCRETE, 'concrete').quad([-740, 26, 12], [740, 26, 12], [740, 26, -12], [-740, 26, -12]).paint('#a39a88', 'concrete').quad([740, 0, -80], [-740, 0, -80], [-740, 26, -12], [740, 26, -12]); for (const x of [-480, 0, 480]) for (let i = 0; i < 4; i += 1) { g.paint(CREAM, 'concrete').box(x - 84 + i * 50, 0, -30, x - 70 + i * 50, 52, 30); if (i < 3) g.paint(RED, 'enamel').box(x - 70 + i * 50, 14, -6, x - 34 + i * 50, 42, 2); } } },
  forestry: { yard: '#6f8048', parts: [...many('tree.neem', grid(5, 3, 40, 36, 0, -50), 0, 1.5), ['rail.goodsShed', -50, 72, 0, 1.2]], draw: (g) => { for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3 - (i % 2); j += 1) g.paint(OCHRE, 'wood').within(40 + i * 18, 4 + j * 6, 74, 0, (s) => s.beam([0, 0, -22], [0, 0, 22], 7, 6)); } },
  'technical workshops': { yard: '#a79a80', parts: [[whole('schoolWorkshop'), -160, 0, 0, 1.9], [whole('schoolWorkshop'), 170, 0, 0, 1.9]], draw: (g) => { g.paint(CREAM, 'concrete').box(-10, 0, -60, 10, 62, -40).paint(RED, 'enamel').within(0, 54, -39.4, 0, (s) => { for (let i = 0; i < 8; i += 1) s.within(0, 0, 0, 0, (k) => k.box(-2, 6, 0, 2, 10.5, 1), 0, i * 45); s.lathe(0, 0, 0, [[8, 0], [8, 1.2], [0, 1.2]], 18); }, 0); } },
  builders: { yard: '#a98f6c', parts: [['site.crane', -60, -50, 20, 1.2], ['site.crane', 56, -20, 140, 1.2], ...many('site.masonry', grid(4, 2, 34, 30, -10, 70), 0, 2.6)], draw: (g) => { shed(g, 70, 84, 80, 30, 9, OCHRE, STEEL, 3); } },
  'offices, shops and all other work': { yard: '#a79c89', draw: (g) => { slab(g, -40, -50, 54, 24, 76, PALE, CREAM, RED); slab(g, 46, -40, 84, 22, 40, CREAM, PALE, TEAL); g.paint(CREAM, 'panes').box(-90, 0, 24, 90, 8, 76, 'ud').paint(CONCRETE, 'concrete').box(-94, 8, 20, 94, 10, 80); for (let i = 0; i < 6; i += 1) g.paint(i % 2 ? RED : OCHRE, 'tarp').quad([-88 + i * 30, 5, 86], [-62 + i * 30, 5, 86], [-62 + i * 30, 8, 77], [-88 + i * 30, 8, 77]); } },
  homes: { yard: '#a99c82', parts: [...many('home.walkupNorth', [[-76, -84], [2, -84], [-76, 28], [80, 28]], 0, 1.5), ...many('home.walkupSouth', [[80, -84], [-76, -28], [2, 28]], 0, 1.6), ...many('home.panel', [[2, -28], [80, -28], [-40, 86], [42, 86]], 0, 1.35), ...many('tree.neem', [[-38, -56], [42, -56], [-38, 2], [42, 2], [-88, 60], [4, 58], [90, 62]], 0, 1.3)] },
};
/** Kinds of the engine that stand on cells, and homes, which are 40. */
export const HOME_KIND = 40;
export const nameOfKind = (kind: number): string => (kind === HOME_KIND ? 'homes' : KINDS[kind]!.name);
export const cellsOf = (kind: number): readonly [number, number] => (kind === HOME_KIND ? OTHER[HOME_KIND] : KINDS[kind]!).cells;

/** One complex as one mesh: `position`, `normal`, `tone` (paint by its root, and what it is made of) and how open it is to the sky. */
export interface Shape { geometry: BufferGeometry; /** The same without what is too small to be seen from far off. */ far: BufferGeometry; plumes: readonly Plume[]; wide: number; deep: number; high: number; /** What it takes of its site, from its middle. Between several yards the town goes on. */ yards: readonly Yard[] }
const made = new Map<string, Shape>();
/** Everything this many metres off is drawn in the form that its model keeps for there. */
const FROM = 950;

export function shapeOf(kind: number): Shape {
  const name = nameOfKind(kind), known = made.get(name);
  if (known) return known;
  const look = LOOKS[name], [w, d] = cellsOf(kind), wide = w * CELL_METRES, deep = d * CELL_METRES;
  if (!look) throw new Error(`no shape for ${name}`);
  const own = new Solid().grounded(5), part = CELL_METRES / 4;
  const yards: readonly Yard[] = look.yards?.map(([x, z, a, b]) => ({ x0: x * part - wide / 2, z0: z * part - deep / 2, x1: (x + a) * part - wide / 2, z1: (z + b) * part - deep / 2 })) ?? [{ x0: -wide / 2, z0: -deep / 2, x1: wide / 2, z1: deep / 2 }];
  for (const y of yards) {
    const m = look.yards ? 4 : 7, x0 = y.x0 + m, z0 = y.z0 + m, x1 = y.x1 - m, z1 = y.z1 - m, mid = (x0 + x1) / 2;
    own.paint(look.yard, 'paving').box(x0, 0, z0, x1, 0.5, z1, 'd');
    // A wall round it with a gate to the south, so that it reads as one thing among houses.
    own.paint(CREAM, 'plaster').box(x0, 0, z0, x1, 2.6, z0 + 1.4).box(x0, 0, z0, x0 + 1.4, 2.6, z1).box(x1 - 1.4, 0, z0, x1, 2.6, z1).box(x0, 0, z1 - 1.4, mid - 14, 2.6, z1).box(mid + 14, 0, z1 - 1.4, x1, 2.6, z1);
  }
  look.draw?.(own);
  const parts: { g: BufferGeometry; m: Matrix4 }[] = [{ g: own.build(), m: new Matrix4() }];
  // Trees in the corners of each small yard; a whole yard has them painted along its wall.
  const shade: Part[] = look.yards ? yards.flatMap(({ x0, z0, x1, z1 }) => many('tree.neem', [[x0 + 15, z0 + 15], [x1 - 15, z0 + 17], [x0 + 16, z1 - 15], [x1 - 15, z1 - 16]], 0, 1.3)) : [];
  for (const [key, x, z, turn = 0, size = 1] of [...(look.parts ?? []), ...shade]) {
    const { lods } = modelOf(key), lod = lods.find((l) => l.until >= FROM) ?? lods.at(-1)!;
    parts.push({ g: lod.geometry, m: new Matrix4().makeTranslation(x, 0.4, z).multiply(new Matrix4().makeRotationY((-turn * Math.PI) / 180)).multiply(new Matrix4().makeScale(size, size, size)) });
  }
  const geometry = joined(parts);
  geometry.computeBoundingBox();
  const shape = { geometry, far: coarse(geometry, look.yards ? Math.max(...yards.map((y) => y.x1 - y.x0)) * 1.7 : Math.max(wide, deep)), plumes: look.plumes ?? [], wide, deep, high: geometry.boundingBox!.max.y, yards };
  made.set(name, shape);
  return shape;
}

/** Many meshes as one, with what the shader of the works reads. */
export function joined(parts: readonly { g: BufferGeometry; m: Matrix4 }[]): BufferGeometry {
  const n = parts.reduce((s, p) => s + p.g.getAttribute('position').count, 0), faces = parts.reduce((s, p) => s + p.g.index!.count, 0);
  const at = new Float32Array(n * 3), normal = new Int8Array(n * 4), tone = new Uint8Array(n * 4), index = new Uint32Array(faces), v = new Vector3();
  let i = 0, f = 0;
  for (const { g, m } of parts) {
    const p = g.getAttribute('position'), q = g.getAttribute('normal'), t = g.getAttribute('tone').array as Uint8Array, start = i;
    for (let k = 0; k < p.count; k += 1, i += 1) {
      v.set(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(m);
      at.set([v.x, v.y, v.z], i * 3);
      v.set(q.getX(k), q.getY(k), q.getZ(k)).transformDirection(m);
      normal.set([v.x * 127, v.y * 127, v.z * 127], i * 4);
      tone.set(t.subarray(k * 4, k * 4 + 4), i * 4);
    }
    for (let k = 0; k < g.index!.count; k += 1) index[f + k] = g.index!.getX(k) + start;
    f += g.index!.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(at, 3));
  out.setAttribute('normal', new BufferAttribute(normal, 4, true));
  out.setAttribute('tone', new BufferAttribute(tone, 4, true));
  out.setIndex(new BufferAttribute(index, 1));
  return out;
}

/** Parts smaller than the first share of the whole are left out, and parts smaller than the second with many faces become boxes. */
const GONE = 0.045, BOXED = 0.24, MANY = 12;
/** So is a single face that looks down, or whose area is less than this share of the whole's side, squared: the edge of a slab, the lip of a roof. A mast stays. */
const SLIVER = 0.01;
/** A shape as it looks from far off. Its parts are the faces that hang together by their corners. */
export function coarse(from: BufferGeometry, long: number): BufferGeometry {
  const at = from.getAttribute('position').array as Float32Array, normal = from.getAttribute('normal').array as Int8Array, tone = from.getAttribute('tone').array as Uint8Array, index = from.index!.array as Uint32Array, n = at.length / 3;
  const up = new Int32Array(n).map((_, i) => i), known = new Map<string, number>(), top = (i: number): number => { let k = i; while (up[k] !== k) { up[k] = up[up[k]!]!; k = up[k]!; } return k; };
  // Corners in one spot are one corner, though each face has its own.
  for (let i = 0; i < n; i += 1) { const key = `${Math.round(at[i * 3]! * 10)} ${Math.round(at[i * 3 + 1]! * 10)} ${Math.round(at[i * 3 + 2]! * 10)}`, k = known.get(key); if (k === undefined) known.set(key, i); else up[top(i)] = top(k); }
  for (let f = 0; f < index.length; f += 3) { const a = top(index[f]!); up[top(index[f + 1]!)] = a; up[top(index[f + 2]!)] = a; }
  const parts = new Map<number, { faces: number[]; lo: number[]; hi: number[]; paint: Map<number, number> }>();
  for (let f = 0; f < index.length; f += 3) {
    const root = top(index[f]!);
    let p = parts.get(root);
    if (!p) parts.set(root, p = { faces: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], paint: new Map() });
    p.faces.push(f);
    for (let k = 0; k < 3; k += 1) { const c = index[f + k]!; for (let d = 0; d < 3; d += 1) { const v = at[c * 3 + d]!; p.lo[d] = Math.min(p.lo[d]!, v); p.hi[d] = Math.max(p.hi[d]!, v); } }
    const c = index[f]!, t = (tone[c * 4]! << 24) | (tone[c * 4 + 1]! << 16) | (tone[c * 4 + 2]! << 8) | tone[c * 4 + 3]!;
    p.paint.set(t, (p.paint.get(t) ?? 0) + 1);
  }
  const A: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [];
  for (const { faces, lo, hi, paint } of parts.values()) {
    const size = Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!);
    if (size < long * GONE) continue;
    if (size < long * BOXED && faces.length > MANY) {
      const t = [...paint].reduce((a, b) => (b[1] > a[1] ? b : a))[0], ink = [(t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255, t & 255], [x0, y0, z0] = lo as [number, number, number], [x1, y1, z1] = hi as [number, number, number];
      const side = (q: number[][], nx: number, ny: number, nz: number): void => { const s = A.length / 3; for (const c of q) { A.push(...c); N.push(nx, ny, nz, 0); T.push(...ink); } I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
      side([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 127, 0);
      side([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 0, 127); side([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0, 0, -127);
      side([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 127, 0, 0); side([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], -127, 0, 0);
      continue;
    }
    const own = new Map<number, number>();
    for (const f of faces) {
      const [a, b, c_] = [0, 1, 2].map((k) => index[f + k]! * 3) as [number, number, number], u = [0, 1, 2].map((d) => at[b + d]! - at[a + d]!) as [number, number, number], w = [0, 1, 2].map((d) => at[c_ + d]! - at[a + d]!) as [number, number, number];
      if (normal[index[f]! * 4 + 1]! < -90 || Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2 < (long * SLIVER) ** 2 && Math.abs(u[1]) + Math.abs(w[1]) < long * GONE) continue;
      for (let k = 0; k < 3; k += 1) {
        const c = index[f + k]!;
        let to = own.get(c);
        if (to === undefined) { own.set(c, to = A.length / 3); A.push(at[c * 3]!, at[c * 3 + 1]!, at[c * 3 + 2]!); N.push(normal[c * 4]!, normal[c * 4 + 1]!, normal[c * 4 + 2]!, 0); T.push(tone[c * 4]!, tone[c * 4 + 1]!, tone[c * 4 + 2]!, tone[c * 4 + 3]!); }
        I.push(to);
      }
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(A), 3));
  out.setAttribute('normal', new BufferAttribute(new Int8Array(N), 4, true));
  out.setAttribute('tone', new BufferAttribute(new Uint8Array(T), 4, true));
  out.setIndex(new BufferAttribute(new Uint32Array(I), 1));
  return out;
}
