# Cities: how the world is filled

`src/render/cities/` draws towns, woods and landmarks. A **place is data** and a **kind of house is one function in its own file**. Everything that
stands is drawn in one draw call, its shadows in a second, the streets in a third, whatever the mix. So nobody has to fear a new kind.
Look at it: `corepack pnpm dev`, then `dev/cities.html?place=mumbai&view=street` (`yard`, `hill`, `high`), `?sheet=kinds&kind=chawl,slab`, `?region=kanto`,
and four next to each other: `?side=moscow,vladivostok,pyongyang,beijing&view=yard`. If two of them could be swapped, one is not done.

**Files are found by themselves.** Put a file in a folder and it is there; there is no list to enter it in. So ten people never touch the same file.

| To add | Write | Name of the file |
|---|---|---|
| a kind of building, or a thing in the street | `kinds/<name>.ts` | the name of the kind |
| a place | `places/<id>.ts` | its `id` |
| a landmark | `landmarks/<name>.ts`; it says itself where it stands | the name of the kind |
| a tree, a wood | `trees/<name>.ts`, `woods/<name>.ts` | its name |

Shared, and changed only by the keeper of the kit: `mason`, `glsl`, `kind`, `place`, `town`, `block`, `stock`, `draw`, `answer`, `streets/`.

## A kind
```ts
// kinds/granary.ts
import { kind } from '../kind';
/** A store for millet on stones, with a hat of straw. */
export default kind({
  name: 'granary', says: 'A store for millet on stones, with a hat of straw', size: 'hut',
  base: { w: 3, d: 3, high: 3 },                       // w is the front, d the depth; both are always there
  make(m, p) {
    m.paint('wall', 'plaster').lathe(0, 0.4, 0, [[1.1, 0], [1.3, p.high]], m.near ? 10 : 4);
    m.paint('roof', 'thatch').lathe(0, 0.4, 0, [[1.9, p.high], [0, p.high + 1.6]], m.near ? 10 : 4);
    if (m.near) m.paint('#5b4a3a', 'boards').block(0, 0, 0, 2, 0.4, 2);
  },
});
```
- The middle of the foot is at 0, metres, y up, **the front looks south (+z)**. Stay within `w` by `d`; eaves may reach 1.6 m past it (`over` allows more).
- `make` runs twice. With `m.near` false lay only what the outline needs: walls with their windows, and the roof.
- **Paint** with the four inks `wall`, `roof`, `trim`, `accent`, which each building gets from its place, or with a colour of its own. Then the same
  kind is at home in Lagos and in Lima. Finishes: plaster, brick, concrete, panel, stone, sheet, tile, slate, thatch, boards, planks, glass, patched, felt, lattice, rail, sign.
- **Windows are not geometry.** Give a wall a `Front`: `m.paint('wall', 'plaster', { bay: 3, storey: 3.2, w: 1.2, h: 1.5, shutters: 0.5 })`. It can
  have arches, panes, frames, shutters, ledges, mouldings, rails, coolers. Lay by hand only what stands out by more than a hand.
- Every number a place may want to turn goes into `base`. Use `m.r` for chance, never `Math.random`.

**Budget of one kind, in triangles** (a test checks it at its base and at what each place asks for):

| Size | Near | Far | For |
|---|---|---|---|
| hut, tree | 128 | 16 | a hut, a ger, a stall, a pole, a tree |
| house | 300 | 16 | one house |
| block | 840 | 32 | flats, a school, a mosque |
| great | 1,600 | 64 | a tower, a works |
| landmark | 8,000 | 960 | one of its sort |
| site | 16,000 | 2,400 | a landmark of many houses: a citadel, a palace |

## A place
Copy the place that is most like yours. `mumbai.ts` (crowded, sea), `ulaanbaatar.ts` (slabs and plots, hills). What to fill in:
1. `region`: an id of `regions.json`. One place speaks for its region; a second town there, or a single spot, says `speaks: false`.
2. `inks`: 5 to 12 colours each. They are seen in the sun and through air: choose them duller than in a photograph.
3. `quarters`: each has a `share`, `where` it lies from 0 (edge) to 1 (middle), `on` (near the shore, on a slope, only flat), a pattern of `streets`,
   a `mix` such as `of(chawl, 3, { storeys: [3, 5] })`, `plants` with `green` trees on a hectare, `things` in the street.
   In a wish, two numbers are two ends, anything else in brackets is a list to choose from. Each part is made six times.
4. `known`: quarters whose place you know, in degrees. This is what makes a town true. `marks`: landmarks in degrees, `turn` 0 looks south, 90 west.
5. `work`: what the player's work builds here (estate, kitchen, school), in the walls and roofs of the place.
6. `grid`: `turn` in degrees, `crooked`, widths, `rings` (0 to 1: cross streets bend round the middle, as in Moscow), `alike` (0 to 1: houses of one
   street share a colour, as in Pyongyang).
7. `sketch`: a rough shore, rivers and hills, for the page only. The game has the real ground.

**Patterns:** `rows` (a grid, or a medina with `askew: 1`; `canal: true` makes the lanes water), `ring` (blocks round a court), `estate` (free in the green),
`yards` (slabs round a yard, in combs, in ranks or loose; `screen` sets tall ones along the big roads), `plots` (a fence round each), `ribbon` (one road), `slope` (rows along the hill), `green` (a park).

## A landmark
```ts
// landmarks/gateway.ts
export default landmark({
  name: 'gateway', says: '...', over: 1, base: { w: 48, d: 25, h: 26 },
  stands: [{ at: [72.8347, 18.9220], turn: 292, free: 70, ground: '#b5ab94' }],   // degrees; turn 0 looks south, 90 west
  make(m, p) { /* as a kind */ },
});
```
It appears in every place whose ground reaches it. `free` is the round that stays clear in metres, or `square: [wide, deep]`. Several of one sort are
several `stands`, each with its own `how`. `size: 'site'` is for many houses in one. `lies: true` lets each corner follow the ground (at most 600 m
wide), as on the ridge of Machu Picchu. **Not** for a building whose designer is alive or died less than 70 years ago: put it on the list below.

## A wood
Data: its trees, how many on a hectare, the ground in the wet and the dry months, rock, `steps` for terraces, `snow` from a height on, fields and crops.

## Regions without a place
`answerFor(region)` gives the region's own place, else that of the most similar region by latitude, height, dryness, sea and distance. A test asks all 315.

## Speed, measured and not yet enough
At 1080p on an Apple M1 with 8 GB and other agents at work, 300 frames a run, three runs a view, whole page with its own ground, 4 draw calls
(2027-01-02, medians of the three runs in ms): Mumbai street 5.1 to 5.6; Mumbai hill 9.9 to 13.5; Pyongyang hill 8.6 to 11.9; Ulaanbaatar hill 8.8 to
11.6; Moscow between the slabs 8.6 to 12.2; Moscow from high up 12.5 to 18.1. The worst frame was 15 to 52. **The goal of 8.3 ms is met in the street
only.** With the houses hidden, Mumbai from the hill takes 4.1 to 5.3, so the houses are the cost. Writing the lists took 3 to 4.5 ms in every fourth
frame; spread over several frames it takes under 1. Leaving out what is under 3 points (`least`) saves a sixth of the faces and no time one can be sure of.

## To join it to the map (`src/render/place/`)
Not done. What is ready, and what is open:
1. **Ground.** Give a `Land`: `high`, `town`, `central`, `shore`, `wood`, `taken` at a point. `taken` must read both channels of the clear mask: red is
   ground that is kept free, green is where a town has grown round a work, which counts for `town`.
2. **Origin.** The kit counts metres from `at` of the place, x east and z south; the map from its north-west corner. Take the place of `at` on the sheet
   off every point on the way in, and off `uEye`; add it in `highAt`. Nothing in the kit has to change.
3. **Building.** After a work is built or cleared call `city.change(x, z, round)`: those pieces are laid anew when next asked for. A test checks it.
4. **Streets, one answer.** Both cut the land in pieces of 250 m with the same bend. The map leads on that grid, for its roads, lines and works lie on
   it: pass `streets(turn, knots)` of `place/index.ts` as `Land.streets`, and the kit lays its pieces there. The kit leads inside a piece: which quarter
   it is, its lanes and its colours. Open: the picture from above must ask the kit. Plan: one small texture a place, a point for each piece, with the
   quarter and its colour of roofs and ground, written from `quarterOf`; and one picture of 256 points for each quarter, drawn from the patches
   of `layTile`. Then a street cannot jump at 6 km.
5. **Which place.** Faridabad, Rewari and the Malwa lie in one region, so the map asks `PLACES[id]` first and `answerFor(region)` after.
6. **Time.** 3 ms is the share of the kit. It needs about a third of today's faces on a hill: the near form to about 300 m and not 600, beyond 1.5 km
   one box for each row of houses in place of each house, and nothing but the ground's picture from 3.5 km. Open.
7. `city.ensure(x, z, reach, 3)` and `city.turn(eye, shift, all, px, dt)` each frame. The renderer needs a stencil: a shadow falls once.
   `stock.ts` of the map keeps its works; the kit draws no works of the player, only `work` in the look of the place.

## Landmarks not modelled, for the lead to decide
The rule: no close model when the designer lives or died less than 70 years ago (before 1957 is free in 2027), or when we do not know.

| Place | Landmark | Designer | Why it waits |
|---|---|---|---|
| Bengaluru | Vidhana Soudha (1956) | B. R. Manickam, died 1964 | under 70 years |
| Cairo | Cairo Tower (1961) | Naoum Shebib, died 1985 | under 70 years |
| Lagos | Cathedral Church of Christ (1946) | Bagan Benjamin | year of death not found |
| Lagos | National Theatre (1976) | not confirmed | too young in any case |
| Tokyo | Tokyo Tower (1958) | Tachu Naito, died 1970 (from memory) | under 70 years |
| Havana | Capitolio (1929) | Eugenio Rayneri Piedra, died 1960; Raul Otero, year not found | under 70 years |
| Moscow | The seven tall buildings (1947 to 1957) | among others Chechulin (1981), Posokhin (1989), Minkus (1971), Gelfreikh (1967), Mordvinov (1964), Abrosimov (1961), Polyakov (1960), Dushkin (1977); from memory | each has a designer under 70 years |
| Moscow | Mausoleum (1930) | Shchusev, died 1949 (from memory) | free, not yet made |
| Pyongyang | Juche Tower, Ryugyong Hotel, Arch of Triumph | not looked up | too young |
| Vladivostok | Golden Bridge (2012) | not looked up | too young |
| Ulaanbaatar | Zaisan memorial; the front of the Government Palace | not looked up | not known |

Modelled, with years from memory unless a file says more: Gateway of India (Wittet, 1926), CSMT (Stevens, 1900), Gandan (1913), Giza, the mosque of Muhammad
Ali, the Marunouchi station (Tatsuno, 1919), El Morro, Helsinki cathedral (Engel, 1840), Uspenski (Gornostaev, 1862), Saint Basil's (1561), the Kremlin, the palace of Beijing (1420), the Potong gate, the Sphinx, Machu Picchu, the glass house of Lalbagh (1889).
The temple tower of Bengaluru, the temple of Tokyo and the bridge of Lagos are of a type, not portraits.
