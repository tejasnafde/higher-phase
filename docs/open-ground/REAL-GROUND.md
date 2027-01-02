# The real ground of the four places

Data for the first window of the engine (`docs/ENGINE.md`, section 8). Made by `assets/map/real_ground.py` from `assets/map/real_places.json`,
read by `src/ground/real/index.ts`. Sources and licences are in `THIRD-PARTY.md`; all pages were read on 2027-01-02.

| Place | Cells of 250 m | Kilometres | File | With gzip | Read in Node 24, median of 30 | Picture |
|---|---|---|---|---|---|---|
| Faridabad | 176 x 160 | 44 x 40 | 35 KB | 18 KB | 1.0 ms | `faridabad-real.jpg` |
| Punjab's Malwa | 768 x 624 | 192 x 156 | 351 KB | 124 KB | 13 ms | `malwa-real.jpg` |
| Mumbai, Thane and the harbour | 160 x 224 | 40 x 56 | 41 KB | 24 KB | 1.1 ms | `mumbai-real.jpg` |
| Rewari | 240 x 240 | 60 x 60 | 59 KB | 27 KB | 1.9 ms | `rewari-real.jpg` |

**The sizes in brief 29 do not hold the places.** Faridabad is 39 km from west to east (the brief gives 32), Rewari 57 by 56 km (48), Mumbai with Thane
and Uran is more than the 48 km from north to south. For Malwa the brief gives none. Malwa is in two pieces because the district of Barnala lies between them.

## What a cell says
- **Kind:** water, field, town, trees, open, and one more than was asked for: **marsh**, which is mangrove and wetland. Thane Creek is lined with it,
  and it is neither woodland nor ground to build on.
- **Inside or outside** is a mark of its own. Land past the border keeps its true kind, so the country can be drawn without a square edge.
- **Slope:** 0 flat, 1 from 3 in 100, 2 from 8, 3 from 15. **Height** in metres, by steps of 1 m, in Mumbai 2 m.

From WorldCover's points of 10 m: a cell is water when 40% of it is, else town when 30% of its land is built up, else whatever most of the rest is.
The thresholds are ours. Columns follow the longitude and rows the latitude. So a cell is 250 m wide in the middle row only; at the
ends of Malwa it is 0.7% wider or narrower. The areas below allow for that.

## Areas against published figures, km2

| Place | Here | Published | Difference |
|---|---|---|---|
| Faridabad district | 766 | 741 (Wikipedia), 743 (district site) | +3% |
| Rewari district | 1,561 | 1,594 (Wikipedia), 1,513 (City Population) | -2%, +3% |
| Bathinda, Moga, Muktsar, Sangrur and Malerkotla | 11,846 | 11,875 (City Population, sum of 3,384, 2,234, 2,642, 2,935 and 681) | -0.2% |
| Greater Mumbai, both districts | 445 | 438 (municipal land), 498 (City Population), 603 (with water) | +2% on the first |
| Mumbai, Thane and the harbour, whole outline | 1,160, of it 869 dry | none: the outline is our own | |

Inside the outlines, km2:

| Place | Water | Field | Town | Trees | Open | Marsh |
|---|---|---|---|---|---|---|
| Faridabad | 10 | 435 | 188 | 37 | 96 | 0 |
| Malwa | 3 | 10,966 | 685 | 109 | 83 | 0 |
| Mumbai | 291 | 75 | 397 | 236 | 27 | 134 |
| Rewari | 2 | 1,354 | 137 | 19 | 49 | 0 |

## Outlines
- **Faridabad, Rewari, Malwa:** World Bank Official Boundaries, second level. The catalogue page says "This dataset is licensed under Creative Commons
  Attribution 4.0", with no terms added. Not known: where the Bank had its Indian lines from. Its dictionary allows two origins, the UN's SALB set or the
  Bank's own older one, and the columns that would name the source are empty for India. They are of medium resolution and have no legal standing.
- **Mumbai:** our own line, an approximation. The coast is what WorldCover shows. The land side follows Vasai Creek and the Ulhas, then the
  Parsik ridge and the hills behind Navi Mumbai, then round Uran. It is not the line of any authority. The water of Manori Creek is left outside.
- **Turned down:** geoBoundaries (ODbL for India), DataMeet (two licences), and FAO GAUL 2024: its page says CC BY 4.0, but its own list of sources gives
  the Survey of India for India ("Content owned and maintained by SOI") and sends the reader to that office's terms.

## People: our own estimate
Every quarter has the people of its census unit of 2011 times a growth to 2030 that is **our guess**. All the people of a place belong to one of its
quarters, so a quarter stands for the villages round it too.
- **From the census:** Mumbai by municipal wards (table of the municipal corporation; the wards add up to 12,442,373), Thane 1,841,488, Navi Mumbai 1,120,547,
  Mira-Bhayandar 809,378, Uran taluka 160,303; Malwa by tehsil; the totals of Faridabad (1,809,733) and of Rewari's three tehsils (900,332).
- **Guessed:** how Faridabad's total and Rewari's tehsils are shared among their quarters.

| Place | 2011 | Here, 2030 | Brief 29 |
|---|---|---|---|
| Faridabad | 1.81 M | 2.32 M | 2.31 M |
| Malwa | 4.94 M | 5.51 M | 6.8 M |
| Mumbai | 16.37 M | 18.27 M | 16.4 M |
| Rewari | 0.90 M | 1.11 M | 1.1 M |

Brief 29 looks wrong in two rows: its Mumbai is the count of 2011, and its Malwa would need growth of 38% in nineteen years.

GHSL and WorldPop were not used. The pages of GHSL were down until 4 January, so its licence could not be read. WorldPop is under CC BY 4.0, but its page
adds: "WorldPop datasets derived from OpenStreetMap, Microsoft Building Footprints or Microsoft Roads Detection are available under the Open Database
License (ODbL)", and we could not rule that out for its grids of people.

Positions come from Wikidata (CC0) and our own reading of the map, and each is moved onto the nearest town cell.

## The coast
`mumbai-coast.json` holds the shore from 18.6 to 19.6 N and 72.6 to 73.3 E as lines in steps of 1/100000 degree, land on the left: first a point, then
steps. A line that ends where it began is an island or a lagoon. Salsette with Bombay is one of them. It is simplified by 60 m. Gaps in the water of up to
about 90 m are closed, because bridges look like land from above; so a narrow dam or causeway may be missing. Nothing draws it yet.

## Not to be trusted
- The satellite saw 2021. What was built since, such as Navi Mumbai's airport, is not in it.
- The tide: the shore is where WorldCover puts lasting water.
- **The railway between the places on the map** (`src/render/place/rails.json`) is Natural Earth's (`assets/map/rails.py` picks its tracks). Two pieces are from general knowledge and not from a source, because Natural Earth has no track there or a poor one: the last stations into Bombay, south of Santacruz and Sion, good to about half a kilometre, and the freight corridor from Rewari past the south of Faridabad to Dadri, good to some kilometres.
- Canals and the smaller roads and rails are narrower than a cell. Canals in Malwa show as lines of trees, the Agra Canal hardly at all.
- Heights are from points about 460 m apart. Kanheri hill is 432 m here and 468 m in truth; short steep banks and quarry walls do not show.
- The Yamuna moves. District and river do not agree everywhere, and some of Faridabad lies on the far bank.

## To make them again
`python -I assets/map/real_ground.py <folder outside the repository> --fetch` loads about 270 MB, and needs 20 seconds and 650 MB of memory once that is done. Leave `--fetch` out after
the first time. A second run on the same Mac gave the same bytes; another machine was not tried.
