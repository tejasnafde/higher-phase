// The country round the town: villages where the ground is dry, fields as
// tenure and water made them, commons, woods and what is left bare.
import { mix, swell, type Dice } from './dice';
import { STEEP } from './land';
import type { GroundProfile } from './profiles';
import { ALL, apart, cellsOf, get, grow, isEdge, ofTerrain, placeBox, spread, where, xOf, yOf, type Sheet } from './sheet';
import { fromRoads, pave, reach } from './ways';
import type { Town } from './town';

export function farm(s: Sheet, p: GroundProfile, d: Dice, t: Town): void {
  const { terrain, mark, flood, slope, soil, kept } = s;
  const salt = d.below(1 << 30);
  const chance = (i: number, most: number): number => mix(i, salt) % most;
  const bare = (i: number): boolean => terrain[i] === 'open' && mark[i] === ' ' && get(kept, i) === 0;
  const wet = spread(ofTerrain(s, 'water', 'canal'));

  // ---------------------------------------------------------------- villages
  const estate = p.tenure === 'estate';
  const lived = (): Int32Array => spread(ofTerrain(s, 'built', 'yard'));
  for (let n = 0; n < p.settlement.villages; n += 1) {
    const off = lived();
    const roads = fromRoads(s);
    // As far from each other as they can be, near water and on dry ground; a road passes by, or will.
    let [to, least] = [-1, Infinity];
    for (const i of ALL) {
      if (!bare(i) || get(flood, i) === 1 || get(slope, i) > 70 || get(off, i) < 5 || isEdge(i)) continue;
      const v = -Math.min(get(off, i), 11) * 6 + Math.min(get(wet, i), 9) * 2 + Math.min(get(roads, i), 9) - get(soil, i) * 3 + chance(i, 18);
      if (v < least) { least = v; to = i; }
    }
    if (to < 0) break;
    const size = estate ? d.span(3, 5) : d.span(6, 12);
    // On the banks of a delta a village is a string of houses. Elsewhere it grows along the road that passes, or along the water, or lies round its well.
    const shape = p.water === 'delta' ? 'water' : get(roads, to) <= 4 ? 'road' : get(wet, to) <= 4 && chance(to, 2) === 0 ? 'water' : 'well';
    const pull = (i: number): number => (shape === 'water' ? get(wet, i) * 14 : shape === 'road' ? get(roads, i) * 13 : 0) + apart(i, to) * (shape === 'road' ? 1 : 4);
    const cells = grow([to], size, (i) => (bare(i) && !isEdge(i) && get(flood, i) === 0 && get(slope, i) < STEEP ? pull(i) + chance(i, 6) : null));
    for (const i of cells) { terrain[i] = 'built'; mark[i] = estate ? 'p' : 'v'; }
    if (estate) {
      // The house stands by itself, and those who work the land live in a row out of its sight.
      const house = placeBox(2, 2, (i) => (bare(i) && !isEdge(i) && get(flood, i) === 0 && get(slope, i) < 60 ? 0 : null), (b) => { const m = cellsOf(b)[0] as number; const a = apart(m, to); return a < 4 || a > 9 ? null : -get(s.height, m) + chance(m, 20); });
      if (house) { const own = cellsOf(house); for (const i of own) { terrain[i] = 'built'; mark[i] = 'g'; } t.spots.push({ key: `house${n}`, name: 'Estate house', kind: 'office', mark: 'g', folk: 'comfortable', cells: own, why: 'One family held all that can be seen from here.' }); }
      t.spots.push({ key: `village${n}`, name: 'Labourers\' row', kind: 'homes', mark: 'p', folk: 'landless', cells, why: 'Those who work the estate were given a row of rooms and no ground.' });
    } else {
      t.spots.push({ key: `village${n}`, name: 'Village', kind: 'homes', mark: 'v', folk: 'growers', cells, why: p.water === 'delta' ? 'The bank of the channel is the only ground that stays dry.' : p.terrain === 'valley' ? 'It stands on the edge of the fields, so as not to waste them.' : 'It lies in the middle of its own fields.' });
      const green = placeBox(2, 2, (i) => (bare(i) ? get(soil, i) * 2 : null), (b) => { const a = Math.min(...cells.map((i) => apart(i, cellsOf(b)[0] as number))); return a > 3 ? null : a * 4; });
      if (green) for (const i of cellsOf(green)) terrain[i] = 'common';
    }
    if (p.tenure === 'cooperative') {
      const yard = placeBox(3, 2, (i) => (bare(i) && get(flood, i) === 0 && !isEdge(i) ? 0 : null), (b) => { const a = Math.min(...cells.map((i) => apart(i, cellsOf(b)[0] as number))); return a > 5 ? null : a * 4; });
      if (yard) { const own = cellsOf(yard); for (const i of own) terrain[i] = 'yard'; t.spots.push({ key: `yard${n}`, name: 'Co-operative yard', kind: 'farm', mark: ' ', folk: 'growers', cells: own, why: 'Stores and machines of the fields round it.' }); }
    }
  }
  // A village has its lane to the world before the fields are laid out.
  for (const v of t.spots.filter((k) => k.key.startsWith('village'))) {
    const off = fromRoads(s);
    const near = [...v.cells].sort((a, b) => get(off, a) - get(off, b) || a - b)[0];
    if (near !== undefined && get(off, near) > 1) { const cells = pave(s, t.lay, [near], (i) => terrain[i] === 'road', 'lane', 14); v.cells = v.cells.filter((i) => !cells.includes(i)); }
  }

  // ---------------------------------------------------------------- fields
  const people = spread([...where((i) => mark[i] === 'v'), ...t.spots.filter((k) => k.key.startsWith('yard') || k.key === 'oldTown').flatMap((k) => k.cells)]);
  const seed = d.below(1 << 30);
  for (const i of ALL) {
    if (terrain[i] !== 'open' || (get(kept, i) > 0 && get(kept, i) !== 2 && get(kept, i) !== 3)) continue;
    if (mark[i] !== ' ') continue;
    const luck = (swell(xOf(i), yOf(i), 6, seed) * 100) >> 10;
    const worth = p.climate === 'savanna'
      // Near the village the land is sown every year; further out it rests for ten under bush.
      ? get(soil, i) === 3 || get(people, i) <= 4 || (get(people, i) <= 8 && luck > 58)
      : p.climate === 'cold' ? get(soil, i) >= 1 && get(people, i) <= 9
      : luck < p.sown && get(soil, i) > 0;
    if (!worth || get(slope, i) >= STEEP) continue;
    terrain[i] = 'field';
    if (p.terrain === 'valley' && get(slope, i) >= 40) mark[i] = 'a';
  }

  // ---------------------------------------------------------------- lanes
  const wide = { small: 4, cooperative: 6, estate: 8 }[p.tenure];
  reach(s, t.lay, (i) => {
    const k = terrain[i];
    if (k === 'built') return mark[i] === 'v' ? 2 : mark[i] === 'm' ? 4 : 2;
    if (k === 'yard') return 3;
    // A piece kept whole gets its lane to one side of it, when the plots are cut.
    if (get(kept, i) > 0) return 999;
    if (k === 'field' || k === 'common') return mark[i] === 'a' ? wide + 2 : wide;
    return mark[i] === 'u' ? 2 : 999;
  });
}
