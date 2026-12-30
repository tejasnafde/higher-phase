// What stands where on the bench of the campaign's pieces.
import { damValley, type DamValley } from '../grounds/made/dam';
import { flat, INK, rails } from '../models/campaign';
import type { wires } from '../models/landmarks';
import { COATS, COUNTRY, type CountryName } from '../models/country';
import { WASHES, type HomeName } from '../models/homes';
import { pieceOf, type PieceKey } from '../models/pieces';
import { PYLON_HANGS, POLE_HANGS, strung, turnOfLine } from '../models/power';
import { JOURNEYS, type Stage } from '../models/moving';
import { LENGTH } from '../models/rail';
import { TREES } from '../models/trees';
import type { ModelKey } from '../registry';
import type { Stand } from '../scatter';
import type { Solid } from '../solid';

export interface Put extends Stand { key: ModelKey; tag?: boolean; dark?: boolean }
export interface Scene {
  stands: readonly Put[];
  look: readonly [x: number, z: number, distance: number, heading: number, slant?: number];
  ground(g: Solid): void;
  water?(g: Solid): void;
  /** Land with heights, its waters and its picture, in the place of a flat one. */
  valley?: DamValley;
  spans?: Parameters<typeof wires>[0];
  said?: string;
}
/** The land round about, wide enough that its edge lies in the haze. */
const land = (g: Solid, colour: string, y = 0): void => { flat(g.paint(colour, colour === GREEN ? 'grass' : 'soil'), -9000, -9000, 9000, 9000, y); };
const GREEN = '#6d7348';
const RED_EARTH = '#997150';

const SAID: Record<Stage, string> = {
  stands: '1. It stands and works', down: '2. It is taken down', empty: '3. What is left', rail: '4. By rail', ship: '5. By sea', up: '6. It goes up again', anew: '7. In its new place',
};
const rows = (key: ModelKey, list: readonly (readonly [x: number, z: number, size?: number])[]): Put[] => list.map(([x, z, size = 1], i) => ({ key, x, z, size, turn: (i * 97) % 360, own: (i * 0.37) % 1 }));

export function journeyScene(plant: 'hall' | 'cement', stage: Stage): Scene {
  const keys = JOURNEYS[plant][stage].map((n) => `move.${n}` as const);
  const said = SAID[stage];
  if (stage === 'ship') return { said, look: [0, 0, 215, -52, 27], stands: [{ key: keys[0] as ModelKey, x: 0, z: 0, turn: 90 }], ground: (g) => { flat(g.paint('#20303a', 'plain'), -9000, -9000, 9000, 9000, -12); }, water: (g) => { flat(g, -9000, -9000, 9000, 9000, 0); } };
  if (stage === 'rail') {
    const pitch = LENGTH.wagon;
    const start = (keys.length * pitch) / 2;
    return {
      said, look: [16, 0, 125, -24, 24], ground: (g) => { land(g, GREEN); flat(g.paint('#8d8172', 'ballast'), -900, -3, 900, 3, 0.02); rails(g, -400, 400, 0, true); },
      stands: [{ key: 'rail.loco', x: start + pitch / 2 + 4, z: 0, y: 0.32, turn: -90 }, ...keys.map((key, i): Put => ({ key, x: start - i * pitch, z: 0, y: 0.32, turn: -90, tag: keys.indexOf(key) === i })), ...rows('tree.poplar', Array.from({ length: 26 }, (_, i) => [-200 + i * 15, -34 - (i % 3) * 3, 0.9 + (i % 4) * 0.08] as const)), ...rows('tree.bush', Array.from({ length: 16 }, (_, i) => [-150 + i * 21, 14 + (i % 5) * 4, 1] as const))],
    };
  }
  const far = stage === 'up' || stage === 'anew';
  return {
    said, look: plant === 'hall' ? [0, 2, 235, -30, 33] : [-4, -10, 330, -30, 30],
    stands: [{ key: keys[0] as ModelKey, x: 0, z: 0 }, ...rows(far ? 'tree.neem' : 'tree.shisham', Array.from({ length: 34 }, (_, i) => { const a = i * 2.4; const r = 105 + ((i * 37) % 90); return [Math.cos(a) * r * 1.15, Math.sin(a) * r - 18, 0.8 + (i % 4) * 0.1] as const; }))],
    ground: (g) => { land(g, far ? RED_EARTH : GREEN); flat(g.paint('#7b746a', 'asphalt'), -9000, 60, 9000, 69, 0.03); g.paint(INK.cream, 'plain'); for (let x = -200; x < 200; x += 12) flat(g, x, 64.3, x + 5, 64.6, 0.05); },
  };
}


// ---- Plots ------------------------------------------------------------------
type Spans = Parameters<typeof wires>[0][number][];
const washed = (key: PieceKey, i: number): { colour?: string } => { const list = key.startsWith('home.') ? (WASHES[key.slice(5) as HomeName] ?? COATS[key.slice(5) as CountryName]) : undefined; return list ? { colour: list[i % list.length] as string } : {}; };
/** Pieces side by side with their fronts on one line, and the ground each stands on. */
function row(keys: readonly PieceKey[], z: number, gap: number, facing: 0 | 180 = 0, from?: number): Put[] {
  const wide = keys.map((k) => pieceOf(k).w);
  let x = from ?? -(wide.reduce((a, b) => a + b, 0) + gap * (keys.length - 1)) / 2;
  return keys.map((key, i) => {
    const p = pieceOf(key);
    const put: Put = { key, x: x + p.w / 2, z: facing === 0 ? z - p.d / 2 : z + p.d / 2, turn: facing, ...washed(key, i), tag: keys.indexOf(key) === i };
    x += p.w + gap;
    return put;
  });
}
const plots = (g: Solid, puts: readonly Put[], colour: string, rim = 3): void => { g.paint(colour, 'soil'); for (const s of puts) { const p = pieceOf(s.key as PieceKey); flat(g, s.x - p.w / 2 - rim, s.z - p.d / 2 - rim, s.x + p.w / 2 + rim, s.z + p.d / 2 + rim, 0.02); } };
function road(g: Solid, z: number, half: number, w = 7): void {
  flat(g.paint('#7b746a', 'asphalt'), -half, z - w / 2, half, z + w / 2, 0.035);
  g.paint(INK.cream, 'plain');
  for (let x = -half; x < half; x += 12) flat(g, x, z - 0.12, x + 5, z + 0.12, 0.05);
}
/** Masts at points with their wires between, each turned halfway from one stretch to the next. */
function line(key: PieceKey, hangs: typeof POLE_HANGS, at: readonly (readonly [x: number, z: number])[], thick: number, spans: Spans, land?: (x: number, z: number) => number): Put[] {
  const feet = at.map(([x, z], i) => { const p = at[Math.max(0, i - 1)] as readonly [number, number]; const q = at[Math.min(at.length - 1, i + 1)] as readonly [number, number]; return { x, z, ...(land ? { y: land(x, z) - 0.2 } : {}), turn: turnOfLine({ x: p[0], z: p[1] }, { x: q[0], z: q[1] }) }; });
  for (let i = 1; i < feet.length; i += 1) spans.push(...strung(hangs, feet[i - 1] as (typeof feet)[number], feet[i] as (typeof feet)[number], thick));
  return feet.map((f, i) => ({ key, ...f, tag: i === 0 }));
}

function power(): Scene {
  const spans: Spans = [];
  const field = Array.from({ length: 12 }, (_, i): Put => ({ key: i === 5 ? 'power.solarHouse' : 'power.solar', x: 380 + (i % 4) * 50, z: -80 + Math.floor(i / 4) * 50, tag: i === 5 || i === 8 }));
  const stands: Put[] = [
    { key: 'power.coal', x: -250, z: -110 }, { key: 'power.coalShut', x: 130, z: -110 }, ...field,
    { key: 'power.battery', x: 240, z: 100 }, { key: 'power.substation', x: 90, z: 110 },
    ...[[-120, -420], [120, -470], [360, -430], [600, -480]].map(([x, z], i): Put => ({ key: 'power.turbine', x: x as number, z: z as number, turn: -20, own: i * 0.31, idle: i === 1, tag: i === 0 })),
    ...line('power.pylon', PYLON_HANGS, [[60, 38], [-60, 78], [-330, 130], [-600, 150]], 0.05, spans),
    ...line('power.poleWood', POLE_HANGS, [[40, 168], [0, 172], [-40, 172], [-80, 172]], 0.02, spans),
    ...line('power.poleConcrete', POLE_HANGS, [[-130, 176], [-170, 176], [-210, 178]], 0.02, spans),
    { key: 'power.poleTransformer', x: -250, z: 179, turn: 90 },
  ];
  return { look: [90, 20, 860, -24, 24], stands, spans, ground: (g) => { land(g, GREEN); road(g, 190, 2000); } };
}
/** The dam in the valley made for it; the line from its powerhouse goes off over the hills. */
function dam(): Scene {
  const spans: Spans = [];
  const valley = damValley();
  return {
    look: [-10, 40, 620, -30, 15], valley, spans,
    stands: [{ key: 'power.dam', x: 0, z: 0 }, ...valley.trees.map((t): Put => ({ key: t.bush ? 'tree.bush' : t.own < 0.5 ? 'tree.shisham' : 'tree.neem', x: t.x, y: t.y, z: t.z, size: t.bush ? t.size * 1.5 : t.size, own: t.own, turn: t.own * 360 })), ...line('power.pylon', PYLON_HANGS, [[-236, -30], [-330, 120], [-420, 330], [-470, 580], [-560, 850], [-700, 1120]], 0.05, spans, valley.at).map((p) => ({ ...p, tag: false }))],
    ground: valley.road,
  };
}
function homes(): Scene {
  const north = row(['home.panel', 'home.walkupNorth', 'home.tenement', 'home.timber', 'home.timber', 'home.timber'], -62, 12);
  const south = row(['home.walkupSouth', 'home.selfBuilt', 'home.selfBuilt', 'home.selfBuilt', 'home.selfBuilt', 'home.informal', 'home.villa'], 6, 9);
  const west = row(['home.walkupWest', 'home.compound', 'home.compound', 'home.hotel'], 82, 12);
  return { look: [0, 10, 330, -24, 32], stands: [...north, ...south, ...west], ground: (g) => { land(g, GREEN); flat(g.paint(RED_EARTH, 'soil'), -400, -44, 400, 400, 0.01); plots(g, [...north, ...south, ...west], '#a08c6c'); for (const z of [-52, 17, 93]) road(g, z, 400); } };
}
/** The houses of the made grounds, each of its own country, in three rows. */
function countries(): Scene {
  const keys = Object.keys(COUNTRY).map((n) => `home.${n}` as PieceKey);
  const rows3 = [0, 1, 2].map((r) => row(keys.filter((_, i) => i % 3 === r), -38 + r * 40, 8));
  const all = rows3.flat();
  return { look: [0, 4, 165, -20, 30], stands: all, ground: (g) => { land(g, GREEN); plots(g, all, '#a08c6c', 1); for (const z of [-32, 8, 48]) road(g, z, 400, 5); } };
}
/** Every tree and beast there is, in lines. */
function growth(): Scene {
  const trees = Object.keys(TREES).map((n, i): Put => ({ key: `tree.${n}` as ModelKey, x: -66 + (i % 10) * 14.5, z: Math.floor(i / 10) * 24 - 18, own: 0.5, tag: false }));
  const beasts = (['buffalo', 'cow', 'cowPied', 'zebu', 'sheep', 'llama', 'camel', 'woodpile', 'granary'] as const).map((n, i): Put => ({ key: `yard.${n}`, x: -30 + i * 7, z: 26, turn: 60, tag: false }));
  return { look: [0, 4, 120, -12, 14], stands: [...trees, ...beasts], ground: (g) => { land(g, GREEN); } };
}
function civic(): Scene {
  const back = row(['civic.school', 'civic.council', 'civic.kitchen'], -30, 14);
  const front = row(['civic.creche', 'civic.clinic'], 40, 18);
  return { look: [0, 0, 235, -22, 33], stands: [...back, ...front], ground: (g) => { land(g, GREEN); plots(g, [...back, ...front], '#a3947a', 5); for (const z of [-18, 52]) road(g, z, 400); } };
}
function works(): Scene {
  const back = row(['heavy.steel', 'heavy.fab'], 0, 60);
  const front = row(['heavy.repair', 'move.hallStands', 'move.cementStands'], 170, 40);
  return { look: [0, 0, 900, -22, 30], stands: [...back, ...front], ground: (g) => { land(g, GREEN); road(g, 14, 2000); road(g, 184, 2000); } };
}
function harbour(): Scene {
  return {
    look: [0, 40, 330, 28, 26],
    stands: [{ key: 'heavy.quay', x: 0, z: 0 }, { key: 'heavy.quay', x: -200, z: 0, tag: false }, { key: 'heavy.quay', x: 200, z: 0, tag: false }, { key: 'heavy.quayCrane', x: -34, z: 79 }, { key: 'heavy.quayCrane', x: 22, z: 79, tag: false }, { key: 'heavy.quayCrane', x: 170, z: 79, tag: false }, { key: 'heavy.boxShip', x: 0, z: 101, y: -4, turn: 90 }],
    ground: (g) => { flat(g.paint('#a08c6c', 'soil'), -9000, -9000, 9000, 84.5, 0); flat(g.paint('#20303a', 'plain'), -9000, 84, 9000, 9000, -16); }, water: (g) => { flat(g, -9000, 84.4, 9000, 9000, -4); },
  };
}
/** One street that no town has: north, south Asia and west Africa along it, so that they can be told apart at a glance. */
function street(): Scene {
  const spans: Spans = [];
  const up = (keys: readonly PieceKey[], from: number): Put[] => row(keys, -9, 7, 0, from);
  const down = (keys: readonly PieceKey[], from: number): Put[] => row(keys, 9, 7, 180, from);
  const sides = [
    ...up(['home.tenement', 'home.walkupNorth', 'home.timber', 'home.timber', 'home.walkupSouth', 'home.selfBuilt', 'home.selfBuilt', 'home.selfBuilt', 'civic.school', 'home.walkupWest', 'home.compound', 'civic.clinic'], -232),
    ...down(['home.panel', 'civic.creche', 'home.informal', 'civic.kitchen', 'home.selfBuilt', 'home.selfBuilt', 'home.compound', 'home.compound', 'civic.council'], -200),
  ];
  const trees = ([[-214, 'poplar'], [-110, 'poplar'], [-60, 'neem'], [20, 'neem'], [86, 'neem'], [140, 'shisham'], [200, 'shisham']] as const).flatMap(([x, sort]): Put[] => [{ key: `tree.${sort}`, x, z: -6.6, size: 0.75, own: 0.3 }, { key: `tree.${sort}`, x: x + 17, z: 6.8, size: 0.7, own: 0.8 }]);
  const folk = Array.from({ length: 26 }, (_, i): Put => ({ key: 'crew.walks', x: -210 + i * 17, z: i % 2 ? 5 : -5, turn: i % 3 ? 90 : 270, colour: ['#b5482f', '#c88a3a', '#39506a', '#cfc6b0', '#5f7f7a'][i % 5] as string, own: (i * 0.31) % 1, walk: [14, 1.2, (i * 0.17) % 1, 1.4] }));
  return {
    look: [-40, 0, 170, -74, 15], spans,
    stands: [...sides.map((s) => ({ ...s })), ...trees, ...folk, ...line('power.poleConcrete', POLE_HANGS, Array.from({ length: 13 }, (_, i) => [-216 + i * 36, 6.2] as const), 0.02, spans).map((p) => ({ ...p, tag: false }))],
    ground: (g) => { land(g, GREEN); flat(g.paint('#a08c6c', 'soil'), -300, -110, 300, 110, 0.01); flat(g.paint(RED_EARTH, 'soil'), 60, -110, 300, 110, 0.015); road(g, 0, 700); g.paint('#b0a28a', 'paving'); flat(g, -260, -8, 260, -4, 0.04); flat(g, -260, 4, 260, 8, 0.04); },
  };
}
export const VIEWS: Record<string, () => Scene> = { street, homes, countries, growth, civic, works, harbour, power, dam };
