# 29. Open ground: real shapes, real cities, and a game worth playing

## 1. Blunt judgement

**No. As Faridabad, "Grain for Mumbai" is not a game.** It is a locked spreadsheet behind a 3D diorama that lies about what you can touch, freezes your city at 350 people and one kit a year, and punishes you in silence.

Three things stop it from being one:
1. **Fake ground and dead buttons.** Each district is a 32 by 20 rectangle (`src/shared/scenarios/grain-line-map.ts`) with 17 tiny buildable plots in all. Faridabad has two (`worksYard` 12x3, `worksCanteen` 4x4) where only three buildings fit (common kitchen, canteen, creche) plus a useless siding. Five of seven bottom-bar tabs lead nowhere, no new factory can be built, `jig` and `schoolWorkshop` are set `buildable: false`, and open farmland sits past a sharp square border you cannot touch.
2. **Silent traps that bots bypass.** A new creche sits idle (`noCrew`) forever until a player finds `setRota` in `Weeks`, while the pre-build forecast assumes staff and bots call `balanceRota`. Faridabad's year-1 kit waited seven rounds for a fitter because its own instructor silently took the one seat on the morning train every round; bots leave it free.
3. **Toy scale and zero growth.** Faridabad is frozen at 7 crews of 50 and a hard ceiling of 1 machine kit a year (`kitByHand` runs only once, in `season: [1]`), with no way to hire, educate locally, or scale output. Meanwhile `src/render/fold.ts` and `assets/map/region.py` (lines 136-150) blow a 3.2 km rectangle up to ~180 km on the globe and carve Mumbai's real coast into a giant rectangular slab.

---

## 2. Open ground

### The rule of land
A player may build on any cell inside their district's real outline whose terrain is `open`, `field`, `common`, `yard`, or cleared `built`. Water, active track, landslide slopes (brief 16), and occupied cells are off limits.

- **Farmland is buildable, and then gone.** Every `field` cell built over permanently deducts `6.25 ha` (one 250 m cell) from the district's sown crop area. Common land taken is entered in the minutes with the group that held it. Land has no price or rent; the cost is food lost, cement, steel, builders, and hours (Engels, *The Housing Question*, via Lenin, *The State and Revolution*, ch. 4, s. 1; brief 16).
- **No fixed plots.** The `outsidePlot` check in `src/shared/ground.ts` goes. Any valid cells inside the real district boundary take any building whose terrain and touch rules fit (a railhead touches track; a watercourse touches a canal).

### Placement creates the next problem: journey inside the working day
Every workplace and housing block stands at a real `(x, y)` cell. Each cohort lives in a quarter (existing town or player-built estate) and travels along the shortest path on the district's road/transit graph, falling back to straight-line walking across open ground.

| Mode | Speed | Overhead (wait + walk) | Comfortable range | Hard cap (90 min one-way) |
|---|---|---|---|---|
| On foot (unpaved / open) | 15 min/km (4 km/h) | 0 min | 1.5 km (22 min) | 6 km |
| Paved road (cycle / foot) | 6 min/km (10 km/h) | 2 min | 4.5 km (29 min) | 14 km |
| Bus line (road + stops) | 3 min/km (20 km/h) | 11 min | 12 km (47 min) | 26 km |
| Commuter rail / branch stop | 1.5 min/km (40 km/h) | 11 min | 30 km (56 min) | 52 km |

- **The journey counts inside the working day** (`docs/ENGINE.md`, section 5 H: `day = works + field + building + mending + home + care + journey`). Moving work 40 minutes farther adds 8 hours a week, nearly a full shift (brief 16, s. 3).
- **No homes or transit near a new works:**
  - **Over 90 min one-way:** Workers cannot take the shift. Posts stand empty, output falls in proportion, and the hall shows dark bays and a red clock pin (`420 of 1,200 unstaffed: no homes or line within 90 min`).
  - **30 to 90 min one-way:** Workers take the shift, but travel eats their daily hours, stretches the week, crowds out council meetings and study, and lowers trust after two rounds if unanswered.
  - **The Cities: Skylines chain (without money):** Place Heavy Works No. 2 five km east of Old Faridabad on farmland -> immediately you must lay a bus line or rail spur from the old town, or build a housing estate beside the works (which then needs a kitchen, creche, and clinic within 1 km), or run shuttle buses in Year 1 while homes go up in Year 2.

### First-version catalogue (9 buildings, 3 lines)
Housing materials match brief 16, s. 3 (165 kg cement and 54 kg steel/m2 at 45 m2 gross/home); other figures are tuning proposals.

| Thing | Size (250 m cells) | Output / capacity | Staff | Build cost & time | Read by looking (no text) |
|---|---|---|---|---|---|
| **Works** (foundry / kit hall) | 2x2 (25 ha) | +1 plant line (kits, steel, panels) | 1,200 | 8,000 t cement, 3,200 t steel, 1 kit, 3 rounds | Sawtooth roofs, brick stacks; dark roof & still cranes if unstaffed; lit bays & steam when running |
| **Technical School / Workshop** | 1x1 (6.25 ha) | Trains 600 fitters or medics/round | 120 (40 teachers) | 1,400 t cement, 450 t steel, 0.5 kit, 2 rounds | Glazed north-light hall & training yard; dark if lacking teachers |
| **Railhead / Freight Yard** | 4x1 (along track) | +3 grain loads/round loading | 300 | 4,000 t cement, 1,800 t steel, 1 kit, 2 rounds | Concrete silos straddling siding; sack plinths clear once open |
| **Housing Estate** | 2x1 (12.5 ha) | 520 flats (~2,400 people, 1,400 adults) | 20 upkeep | 3,900 t cement, 1,300 t steel, 2 rounds | 5-storey courtyard blocks; lit windows for occupied flats, dark for empty; courtyard trees & roof tank |
| **Common Kitchen** | 1x1 | 4,000 meals/day (1 km walk / 2.5 km bus) | 60 | 900 t cement, 350 t steel, 1 round | Curved roof hall, steam vents; outdoor queue if overloaded |
| **Creche & Primary School** | 1x1 | 800 children (1 km walk) | 80 | 800 t cement, 200 t steel, 1 round | Red-brick courtyard & awning; quiet yard + red badge if short of staff |
| **Clinic** | 1x1 | 10,000 people (2 km walk / 5 km bus) | 90 (15 medics) | 1,100 t cement, 300 t steel, 1 round | White cross-wing, red roof stripe, ambulance bay |
| **Covered Store / Silo** | 1x1 | 50,000 t (1 load) | 40 | 1,200 t cement, 400 t steel, 1 round | Twin concrete drums beside road or siding |
| **Water / Recharge Works** | 1x1 or 4x1 | Slows aquifer fall or raises supply | 30 | 1,400 t cement, 200 t steel, 1 round | Blue tiled recharge basin or stone-lined canal strip |
| **Paved Road** | 1-cell strip | Unlocks bus lines; 6 min/km cycle | 0 | 500 t cement/km, 0.25 round | Pale-grey tarmac strip with roadside trees |
| **Bus Line** | Painted on roads | 2,000 riders/hr per 10-min line | 12/line | 6 buses from pool, immediate | Animated buses; dashed route ribbon & stop queues in Transit lens |
| **Branch Rail & Stop** | 1-cell strip | 8,000 riders/hr + freight spur | 40/stop | 450 t steel + 900 t cement/km, 1 round | Double ballast track, masts, canopy platform, moving rakes |

### Visual cues and keeping a 2-minute round fast
Holding any ghost paints three commute/service halos: **green** (<=20 min), **amber** (20-45 min), **red** (45-90 min), plus a dashed tether to the nearest quarter (`16 min bus` or `74 min walk`) and any farmland lost (`-25 ha wheat`). Players place **anchors**; the district council automatically lays internal streets and pipes (within 1 km of mains), assigns Rank-1 service staff, allocates empty flats from the public need list, and proposes a feeder bus whenever >200 commuters walk over 30 minutes (one click to accept).

---

## 3. Real shapes

### Why borders are square and Mumbai looks broken today
`grain-line-map.ts` stamps four 32x20 ASCII boxes (`3.2 x 2.0 km`) onto a folded map (`src/render/fold.ts`) that shrinks 1,500 km of India by ~60x without shrinking the boxes, so each 3.2 km square covers ~180 km of country. `assets/map/region.py` (lines 136-150) then carves three giant sea rectangles around Mumbai's box and `src/render/earth.ts` (lines 158-165) blends that carved `region.png` shore onto the globe. Meanwhile `src/render/planet/shapes.json` (Natural Earth 1:10m, simplified in `world.py`) leaves only 10 vertices for the whole Mumbai-Thane coast, erasing Salsette Island and Thane Creek.

### Files, datasets, and verified licences (read on their own pages, 2027-01-02)
| Layer | Dataset and file role | Licence (verified) | `THIRD-PARTY.md` status |
|---|---|---|---|
| **Globe & 315 regions** | Natural Earth 1:10m (`src/render/planet/shapes.json`, `regions.json`) | **Public Domain** (`naturalearthdata.com/about/terms-of-use/`) | Already in repo |
| **10 m real coastlines, rivers, farmland, urban** | **ESA WorldCover 2021** (10 m raster: water=80, urban=50, crops=40, trees=10) | **CC BY 4.0** (`esa-worldcover.org/en/data-access`) | **Allowed now** |
| **Elevation & slopes** | NOAA **ETOPO 2022** (in repo); **Copernicus DEM GLO-30** (30 m) | ETOPO: **CC0 1.0**; GLO-30: **Full, Free & Open** (DLR/Airbus notice, `dataspace.copernicus.eu`) | ETOPO in repo; record GLO-30 notice |
| **India district outlines** | **DataMeet India** `Districts/Census_2011/2011_Dist.shp` (`github.com/datameet/maps`) | Repo README: **CC BY 4.0**; `Districts/README.md`: **CC BY 2.5 India** | Confirm 2.5 IN with owner, or use ODbL pack |
| **Global ADM2 outlines** | **geoBoundaries `gbOpen`** (`geoboundaries.org/#usage`) | Mixed **CC BY 4.0** and **ODbL 1.0** (`IND/ADM2` API reports **ODbL 1.0**) | ODbL countries need owner's yes & separate file |
| **Vector coasts & rails (optional)** | OSM Water Polygons (`osmdata.openstreetmap.de/data/water-polygons.html`) & OSM rail | **ODbL 1.0** | Needs owner's yes; separate ODbL pack |
| **Population & vital rates** | **GHSL** (`human-settlement.emergency.copernicus.eu`, **CC BY 4.0**), **WorldPop** (**CC BY 4.0**), **UN WPP** (**CC BY 3.0 IGO**) | Attribution-only open licences | GHSL/WorldPop allowed; confirm CC BY 3.0 IGO |

**Zero-ODbL baseline:** ESA WorldCover (CC BY 4.0) gives true 10 m coastlines (Salsette Island, Back Bay, Thane Creek, Vasai Creek, Elephanta, Uran), rivers (Yamuna, Ulhas), farmland, and urban towns across the whole Earth under one clean licence.

### Grid under an irregular outline, honest scale, and cost budget
Kill `fold.ts`. Place every district at true latitude, longitude, and true metre scale on a local tangent plane with **250 m x 250 m cells** (`6.25 ha`, 4 cells = 1 km):
- **Faridabad** (741 km2): **128 x 128** (16,384 cells; ~11,850 inside mask between the Aravalli ridge and the Yamuna).
- **Mumbai + Thane/Harbour** (~45 x 30 km): **160 x 192** (30,720 cells; ~18,000 land cells, rest sea and creeks).
- **Rewari** (1,594 km2): **192 x 192** (36,864 cells; ~25,500 inside mask).
- Cells outside the polygon carry `OUTSIDE_MASK`: unbuildable, **but rendered seamlessly as real neighbouring farms, hills, and coast** behind a thin constructivist ink boundary (never a square cutout). Camera zooms continuously from `0.5 km` (250 m grid + 3D buildings) through `40-400 km` (true-scale corridor, real rail curves) into `src/render/planet/globe.ts` (`>400 km`) with a high-res coastal polyline LOD so Mumbai keeps its real peninsula at every height.

| Budget | 4 districts (Grain for Mumbai) | 315 regions (Campaign) | Target |
|---|---|---|---|
| **Static terrain** (read-only, not saved) | 128 KB raw (~25 KB gzip) | ~10 MB on disk (~2 MB gzip), <0.5 MB loaded near camera | Trivial |
| **Mutable sim state** (buildings, lines, cell-taken bitset) | **~36 KB** (~9 KB/district) | **~2.8 MB** worst-case (12 MB total with `ENGINE.md`'s 9.2 MB) | < 200 MB |
| **Network sync per act** | 24 bytes per command | Same | Lockstep safe |
| **Commute recompute** (integer Dijkstra on <=256 quarter/stop hubs, only on build/line change) | < 0.08 ms | < 0.08 ms per changed district | < 4 ms/turn |
| **GPU draw cost** (1 ground DataTexture + instanced buildings, borders, vehicles) | **< 40 draw calls**, ~150k tris, ~1.5 MB VRAM/district | **7 draw calls** on globe (`globe.ts`), < 40 zoomed in | **120 fps** (< 8.3 ms) |

---

## 4. Numbers of people

Replace ten 50-person crews with whole-number cohorts matching `docs/ENGINE.md` (sections 2 & 5 P):
- **Real starting scale (2030 estimates, briefs 09, 16, `regions.json`):** Faridabad ~2.31M, Mumbai-Thane harbour basin ~16.4M, Punjab Malwa (5 districts) ~6.8M (+350k seasonal workers), Rewari ~1.1M.
- **Tracked by single-year age (0 to 99), sex, quarter (6 to 16 named neighbourhoods plus player-built estates), and trade in 4 age bands** (apprentice 16-24, prime 25-49, senior 50-64, retired 65+): farming, heavy/engineering, building, transport, care & kitchen, teaching & medicine, general.
- **Thousands in the plan, a few by name:** 6 to 12 named residents per district (`person` rows) attached to real quarters and works (*"Sunita Devi, lathe operator, Neharpar Block 2, 9 min walk, 2 children in creche"*).

### Working week and automatic Rank-1 staffing
Players never balance rotas by hand. Three district levers replace `setRota`: **target paid day** (starts 8 h/day; goal pushes total day toward 4 h in campaign or cuts the longest week by 6 h in scenario), **work priority order** (Rank 1 = Food, Water, Kitchens, Creches, Clinics; Rank 2 = Transport & Power; Rank 3 = Essential Works & Harvest; Rank 4 = Construction & Training), and **training intake**.

Because Creches, Kitchens, and Clinics sit at **Rank 1**, the council **automatically draws their 80 staff** the turn they open (from underemployed hands and freed domestic hours first, then lower-rank shifts). If a building truly lacks skilled staff (e.g., 15 medics) or reachable workers within 90 min, both the pre-build ghost and the finished building put a red pin directly on the map with a one-click remedy. Passenger train seats are pooled by priority rank so a waiting kit's fitter beats a routine trip and any blocked traveller raises a station pin.

---

## 5. Growth: making more machines and more workers

The owner asked how to get more workers, educate people, build a new factory, and scale machine output, and whether today's dead-end is just how the scenario was built. **Yes: Faridabad's fixed 7 crews and 1-kit/year cap are hardcoded scenario limits (`season: [1]`, `runs: 1`, `buildable: false` on jig/workshop), not campaign limits.**

### Six ways to scale, and what each costs people
| Way to grow | Needs first | Time (4-yr scenario / 40-yr campaign) | Cost to people |
|---|---|---|---|
| **1. Extra shifts in existing works** | Coal/power, raw steel, workers' consent | Immediate (0 rounds) | +2 h/day longer week (+25% output); eats rest, study, and council time; faster plant wear; cuts trust if ordered without consent |
| **2. Better tools / jigs (`Jig Shop`)** | 1 machine kit, 1 round fitting, fitters | 2 rounds / 2 rounds | That kit does not go to Mumbai's kitchen or Punjab's railhead this year (Department I vs II trade-off; Stalin, *Economic Problems*, Yaroshenko I; brief 07); cuts kit labour 20% forever |
| **3. Second line in existing yard** | Cement, steel, 1 machine kit, +600 trained fitters | 3 rounds / 3 rounds | Crowds old-town roads and water mains; raises output +1 kit/year once staffed and mastered |
| **4. New factory on open ground** | 25 ha land, cement, steel, 1 kit, rail spur, +1,200 staff, nearby homes or transit | 4-6 rounds (pays off in Year 3-4) / 4-8 rounds | Takes farmland (`-25 ha`); pulls builders from housing; requires homes + creche + kitchen or causes long commutes |
| **5. Free hands & train workers** | Creches/kitchens (frees unpaid hours) + **Technical School** + teachers + study hours | 1 round (unpaid freed), 2-4 rounds (fitters/care), 8-12 rounds (medics/engineers) | Teachers leave the factory floor today so twice as many skilled workers exist next year |
| **6. Grow the district's workforce (migration)** | Open sound housing estates + transit + clinics + jobs | 2-3 rounds (voluntary move-in) | Uses steel/cement for homes first; draws workers from rural/surplus districts or settles seasonal workers permanently |

### One chain you can see on the map
Every link shows as a clickable chain directly on the map: **Kit output short -> Heavy Works No. 2 needs 1,200 fitters -> Technical School needs 40 teachers & 500 trainees -> Neharpar Estate needs 520 flats for trainees -> Flats need 3,900 t cement on the Rewari line.** Nothing hides in a nested table.

### Check against `docs/ENGINE.md` (section 5: W, B, P, H)
- **Already there:** `W` has `run` rate (extra shifts), wear by running, learning curves (`16` rounds alone / `8` with a teacher), and `ran` listing the exact shortage (*"Missing: 14 fitters. They live in Ludhiana"*). `B` builds new lots of any of 32 plant kinds (including `machine building`) and moves whole lines across regions. `P` has single-year ages, trades by age band, `study` for training, and `move` matching wishes to empty sound homes. `H` puts `works`, `building`, `learning`, `home`, `care`, and `journey` in one minute budget so kitchens literally free hours for schools and factories.
- **Missing from `docs/ENGINE.md` (add in step 1/2):**
  1. **Spatial siting & commutes:** `B` adds lines to a region total, not a `quarter`, so new factories do not trigger local commutes or housing/transit demand (closed by section 7 below).
  2. **Technical-school gate (`P`/`W`):** `schools and creches` lumps child care and adult trade training together; split out **technical workshops** with an explicit teacher-to-trainee ratio (e.g., 1 teacher trains 15 apprentices/round) and equipment need, so training visibly pulls skilled workers off the floor today.
  3. **Consent on extra shifts (`W`/`H`/`U`):** Add an explicit overtime/extra-shift act that raises `run` past the target day at a visible Trust and wear cost unless backed by a council vote.

---

## 6. Change over time and borders

### Demographic and urban change (quarterly in `Live`)
- **Births, ageing, retirement:** Quarterly integer rates (`persons x rate / 10,000,000` with carried remainder, `ENGINE.md` section 2). At Q4, everyone ages 1 year: 15-year-olds enter school/apprenticeship, 65-year-olds retire to the common fund (Marx, *Critique of the Gotha Programme*, Part I, s. 3).
- **Voluntary migration and growing towns:** Families move when **both sound homes and reachable work** exist, matched by public need list (danger slopes and longest commutes first). Seasonal workers settle permanently when permanent homes and off-season work exist. Towns expand strictly where councils and players build estates, kitchens, clinics, and transit, narrowing town and country without speculative sprawl (Marx, *Capital* vol. 1, ch. 15, s. 10; brief 03).

### Borders: three options and one recommendation
| Option | Gameplay value | Cost |
|---|---|---|
| **A. Fixed 315 geographic shapes + delegation transfer by vote/Congress + cross-border commuter sheds** | Models national self-determination (right to leave or join a neighbour; Lenin, *Letter to the Workers and Peasants of the Ukraine*, 1919; brief 08) AND lets metro belts (Faridabad-Delhi-Palwal, Mumbai-Thane) commute and plan rail across borders | **Near zero.** `SEAT_OF[region]` and `globe.ts` line 54 already recolour seat borders dynamically; `localLine` supports border portals |
| **B. Merge/split along pre-baked ADM2 counties** | Lets players redraw planning regions by county | **High.** Forces `ENGINE.md`'s 315-row flat arrays to expand to ~3,000 counties (10x sim cost) |
| **C. Freehand polygon reshaping** | Almost none: rivers, coasts, and junctions do not move | **Extreme.** Breaks baked `shapes.json` triangulations, masks, watersheds, and deterministic saves |

**Recommendation: Option A.** Keep geographic polygons fixed, let regions vote to change delegation (or leave/rejoin), and allow cross-border commuting and shared lines.

---

## 7. One ground for both games (changes to `docs/ENGINE.md`)

Replace `docs/ENGINE.md` section 8's "Plots stay a layer of the scenario" with **one shared Open Ground layer**:
- Every region stores a compact spatial graph of up to **16 quarters** (`(x, y)`, homes, service caps, workplace anchors) and **24 local lines** (road, bus, commuter rail). Zooming into any region (or playing the 4 districts of Grain for Mumbai) opens its 250 m masked ground sheet over real ESA WorldCover terrain; building there writes straight back to `quarter`, `localLine`, `area`, and `home`. Distant regions run the exact same commute math on their `quarter` graph without loading 250 m tiles.
- **Minimal delta to `docs/ENGINE.md`:**
  1. **Section 2:** Add `quarter` (`315 x 16 = 5,040` rows, ~160 KB), `localLine` (`315 x 24 = 7,560` rows, ~240 KB), `commute` (`315 x 8`, ~20 KB), and per-active-district `cellDelta` (~9 KB). Total addition: **< 0.5 MB** (block stays under 10 MB).
  2. **Section 5:** `B` deducts occupied `field` hectares from `L.area` (fixing section 3's admitted weak spot: *"building does not seal soil except by taking land"*); `P` keeps `home` per `quarter`; `H` computes `journey` from `quarter` + `localLine` with the 90-min refusal cap; `W`/`P` split technical workshops with a teacher ratio; `C` auto-staffs Rank-1 services and proposes feeder buses.
  3. **Section 8:** Scenarios and campaign share `GroundMask` + `quarter` + `localLine`; "Grain for Mumbai" is simply a 4-district window with 250 m grounds open from minute zero.

---

## 8. `src/sim` vs `src/engine`, order of work, and what to throw away

### Do not retrofit `src/sim`: fix its traps in 2 days, build Open Ground + Growth once in `src/engine`
**Recommendation:** Give `src/sim` **only a small trap-fix patch**, and build Open Ground, real shapes, real populations, and growth **once, in `src/engine`**, then remake "Grain for Mumbai" as the first playable scenario on `src/engine`.
- **Why:** `src/sim` hardcodes 50-person crews, manual `RotaLine` shifts, 17 `PlotDef` cages, 32x20 ASCII grids, single-run `season: [1]` kits, and object-graph cloning that stalls past 16 regions (brief 12). Bolting factories, technical schools, demographics, and 250 m commutes onto `src/sim` builds the game twice and throws the first copy away. Meanwhile `src/engine` already has single-year ages, trades, `study`, `move`, multi-line `lot` building, and Rank-1 grants in flat arrays.
- **What `src/sim` gets right now (1-2 days):** (a) auto-staff player creches/kitchens via `balanceRota` (or put a clear "Assign staff" pin on idle buildings), (b) reserve the morning-train fitter seat when a kit is waiting, (c) hide dead build tabs in Faridabad so the UI stops lying.

### Throw away when moving to `src/engine`
- `src/render/fold.ts` (thin-plate spline warp) and the rectangular sea-carving in `assets/map/region.py` (lines 136-150) and `src/render/earth.ts` (lines 158-165).
- Fixed buildable `plots` (`outsidePlot` in `src/shared/ground.ts`, 17 plot rects) and 32x20 ASCII `rows`.
- Manual `setRota` shift tables and silent `noCrew` states.

### Order of work (on `src/engine` + renderer)
1. **Step 1 (Smallest playable build answering all his complaints):** On `src/engine` step 1 (with `quarter`, `localLine`, `commute`, and technical workshops added), bake real 250 m masked grounds for Faridabad, Mumbai, Rewari, and Malwa from ESA WorldCover (CC BY 4.0) + real outlines on true Earth coordinates. Open the 9 buildings + 3 lines anywhere valid (deducting farmland), wire commute hours + 90-min cap + placement halos, Rank-1 auto-staffing, and real growth (extra shifts, jig shop, second line, new factory, technical school, housing-led migration).
   - *Risk:* Running the 4-district scenario on `src/engine` requires tuning starting cement, steel, and cohort counts so a 4-year game still has sharp choices (building a new works in Year 1-2 pays off in Year 3-4, not Year 6).
2. **Step 2 (One globe, true zoom from 500 m to 8,000 km):** Retire `earth.ts` and `fold.ts`; route corridor zoom straight into `src/render/planet/globe.ts` with a high-res coastal polyline LOD so Mumbai keeps Salsette Island and Thane Creek at every altitude.
   - *Risk:* Seamless visual cross-fade between 250 m terrain meshes and `globe.ts` relief around 80-150 km altitude.
3. **Step 3 (315-region ground baker & delegation votes):** Automate on-demand 250 m ground baking for all 315 campaign regions from ESA WorldCover + Copernicus DEM, wire cross-border commuter portals, and wire delegation-transfer votes at Congress.
   - *Risk:* Automated baking across 315 regions needs QA on small islands, deltas, and steep mountain valleys.

## Visual mockups
- [Faridabad in its real outline](../open-ground/faridabad-open-ground.jpg) (source: [faridabad-open-ground.html](../open-ground/faridabad-open-ground.html)): Heavy Works No. 2 built on eastern farmland across the Agra Canal, with Neharpar housing estate, auto-staffed creche and kitchen, technical school, rail spur, bus line, and commute halos.
- [Mumbai from high up with its real coast](../open-ground/mumbai-real-coast.jpg) (source: [mumbai-real-coast.html](../open-ground/mumbai-real-coast.html)): Salsette Island, Back Bay, Thane Creek, Vasai Creek, Elephanta, and Uran/JNPT at true scale (110 km height), with no rectangular stamp.
