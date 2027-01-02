# City atlas, regions 0 to 104

Notes for `atlas-1.json`: North America, Europe, Russia, Central Asia, China and
Taiwan, in the order of `regions.json`. Check the file from the repo root with
`python3 docs/cities/atlas-1-check.py`.

## How to read it

- `builds[].what` opens with what is particular to the town. Where that was short,
  a description of the general kind follows it. If the two disagree, the opening
  words win.
- `builds[].kind` is an extra field. Builds with the same `kind` can share one base
  model, changed by the opening words, the heights and the town's colours. A build
  without a `kind` is local: make it for that place.
- `share` is an estimate by eye of how much of the town's buildings are of this sort.
  It is not a count from a census or a map.
- `placed: "by hand, not checked"` marks a point that was set by hand. All other
  coordinates come from Wikidata (CC0).
- A "town" such as "Jincheng and castle villages" stands for a group. Its point is
  one member of the group.
- Colours are chosen by judgement, not measured from photographs.

## What was hard

- **The common blocks.** Five and nine storey panel and brick blocks house a large
  part of the towns from Minsk to Anadyr, and walk-ups and high slabs do so across
  China. The entries say so. What separates these towns is the colour of the brick,
  the balconies, the ground, the trees and what stands between the blocks.
- **Old houses are fewer than their fame.** Tulou, diaolou, sunken yards, seaweed
  roofs and the sunken houses of Lanyu were cut back to smaller shares after a second
  look. They are still easy to overdo in villages that are kept for visitors.
- **Large regions.** Three to six towns cannot show all of Hunan or the Urals. Each
  entry takes the main city, a works town or second city, and a small place.
- **Places hit by war or earthquake** are described as people built and build there,
  not as ruins. Kharkiv, Grozny and others are changing, and the entries
  may be behind.
- **Designers.** Names and years of death come from Wikidata where it has them. For
  old or much rebuilt works it may name only one of several hands, or a restorer.

## How sure the entries are

- `high` (42): a page on a main house type of the region was opened and agrees, and
  the rest is widely documented.
- `middling` (56): pages on the towns, or none on housing, were opened; the house types
  rest on general knowledge.
- `low` (7): `hudson-shield`, `north-caucasus`, `bering-okhotsk`, `caspian-kazakhstan`,
  `ferghana-pamir`, `jiangxi`, `guangdong-uplands`. The smaller places there rest mostly
  on general knowledge.

`high` does not mean that every line was checked. `sources` lists the Wikipedia pages
that were read and the Wikidata items behind the coordinates, not a source for each
statement.

## Where to begin modelling

The kinds that come back most, by number of entries in `builds` (regions in brackets).
Counts cover only builds that carry a `kind`.

1. `su-five-nine`, five to nine storey panel or lime-brick block: 121 (30)
2. `eu-panel`, free-standing European slab: 68 (27)
3. `eu-town-block`, closed street block with shops: 60 (25)
4. `stalin-block`, plastered street block: 59 (24)
5. `su-private-house`, one-storey house with hipped roof and metal gate: 43 (18)
6. `cn-walkup`, Chinese walk-up without a lift: 38 (15)
7. `eu-house`, plastered single or paired house: 34 (16)
8. `cn-row-house`, Chinese one-family house in a row: 34 (13)
9. `us-tower`, North American office or flat tower: 31 (20)
10. `cn-slab`, Chinese high slab: 30 (15)

The ten most unusual, each to be made for its place: trullo (Itria valley), sunken
pit yard (Shanzhou), tulou (Nanjing county), seaweed-roofed house (Rongcheng), Svan
house with tower (Ushguli), Pamiri house with its stepped skylight, Gulf house
(Greetsiel), pit house of the Tao (Lanyu), Sassi house (Matera), felt yurt camp (Tuva).

## What a reader from the place should check

- **Shares**, first of all in the outer quarters and the small towns.
- **Small peoples' homes**: Haida, Cree, Navajo, Hopi, the towns of Nunavik and
  Greenland, Sámi, Tao, Li, Dong, Zhuang, Tuvan, Sakha, Chukchi, Udege, Hutsul, Roma and Crimean Tatar. Check
  which forms are lived in, which are for gatherings, and which should not be used
  as scenery at all.
- **North Caucasus**: yards, gates and brick in Chechnya, Ingushetia and Dagestan. A
  search found reports on rebuilding but no good description of the houses.
- **Budjak**: the long house with its end to the street. Studies exist but were not
  read in full.
- **Lanyu**: a 2016 newspaper report, seen only as a search result, speaks of 41 old
  dwellings left. The share of 6 per cent rests on that.
- **Leizhou**: the red-brick village house and its share.
- **Small towns of Central Asia and inner China**: roof shape, gate and yard.
- **Local names** of house types, and their spelling in Latin letters.

## Not checked

- No entry was compared with photographs or street views.
- Points marked `by hand` were not compared with a source.
- Landmark heights and building dates were compared with Wikidata only where it
  holds a date, and differences were judged by eye.
