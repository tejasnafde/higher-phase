# 31. Build the line, then see who gets home earlier

Draw Andheri, Thane, Navi Mumbai in one stroke. Let me open the first leg, try a shorter change at Thane and decide whether to dig under the creek. Keep the drawing even if I stop there.

Proposal against `afb0885`. **All new numbers are invented for play**, including costs, demand, schedules, limits and budgets. A round is 90 game days. A quarter here means a neighbourhood.

## What hurts most, in order

1. **I can't draw the trip I know.** In `src/engine/acts.ts` a `way` has two ends. In `sites.ts:beginSite` a bus needs no road.
   In `journey.ts:Ways.find` everyone can walk across water and each rail edge charges another 11 minutes. `window.ts:LOCAL.Mumbai` gives Andheri to Ghatkopar a bus and Thane to Navi Mumbai no direct service.
2. **A full platform can leave a factory running.** `journey.ts:journeys` counts a vacant post as `beyond` only if no inhabited quarter is in range. One resident beside the factory suffices.
   `asks.ts` limits output by that figure and regional trades separately. `commute` can show idle workers while the missing shift makes machines.
3. **Construction ends the decision.** `data.ts:WAYS, OTHER` and `systems.ts:finish` turn repeat builds into permanent capacity on `localLine`. Roads have unlimited room.
   Freight's `track` wears. Local trains never need current, drivers or repairs. `read.ts:lineViews` gets the busier direction in `riders`, losing who waited where.
4. **Where I put care scarcely matters.** `read.ts:quarterViews` shows installed capacity. `systems.ts:needsOf` pools service across a region. `movers` ranks homes by posts per resident. Neither tests the walk to a staffed school.
5. **I do the council's routine work.** `council.ts:wishes` leaves ways and advance training to the seat. `asks.ts` sets aside builders oldest site first, even for a site that will fail for want of steel.

## The opening is already busy

Seed paths, fleet, workers, power bills, wear and riders before the first act. Compress intermediate stations into running times. Keep separate stops at junctions inside one quarter. Sources for the inheritance follow.

* [Central Railway, Mumbai Division map, 2022](https://rb.indianrailways.gov.in/uploads/directorate/civil_engg/pdf/2022/CR%20CSTM%20Mumbai%20Divn%20Map%202022.pdf)
  and [Harbour timetable](https://cr.indianrailways.gov.in/cris/uploads/files/1640850838696-3.%20DN%20Harbour.pdf).
  Keep Western via Dadar, Bandra, Andheri and Borivali, Central via Dadar, Kurla, Ghatkopar and Thane,
  Harbour via Kurla and Vashi towards Panvel and its western arm via Bandra to Goregaon. Keep the Uran branch.
* [Central Railway, Trans Harbour timetable, 13 January 2024](https://cr.indianrailways.gov.in/cris/uploads/files/1707135434187-TRANS%20HB%20PTT%20WEF%2013%20JAN%202024.pdf).
  Keep Thane through the eastern bank to Vashi and towards Panvel. One train leaves Thane at 16:07 and reaches
  Vashi at 16:36. That is a 29 minute ride. It says nothing about the walk home.
* [MMRDA, Line 1](https://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-1/overview?page=1).
  Keep Versova, Andheri, Marol Naka and Ghatkopar, with changes to Western and Central.
  The 11.40 km and 21 minutes cover the **whole** line from Versova.
* [MMRDA, April 2026 service](https://www.mmrda.maharashtra.gov.in/sites/default/files/2026-04/mumbai_metro_introduces_simplified_passenger-friendly_timetables_from_april_8.pdf)
  and [Line 2B](https://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-2b/overview).
  Keep 2A from Andheri West to Dahisar East, 7 running through onto 9 to Kashigaon, and 2B from Mandale to Chembur station.
* [Government of India, Line 3](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2176402&lang=2&reg=3)
  and [CIDCO, Performance Review 2025-26, Navi Mumbai Metro](https://cidco.maharashtra.gov.in/Upload/20260514103131997.pdf).
  Keep Cuffe Parade to Aarey JVLR and CBD Belapur to Pendhar. Belapur and Vashi need separate stops.
* Make [Line 6 via Powai](https://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-6/overview)
  and [4/4A towards Thane](https://mmrda.maharashtra.gov.in/sites/default/files/2026-12/thane_s_first_metro_connectivity_moves_a_step_closer_first_driverless_trainset_for_metro_lines_4_and_4a_rolls_out_and_is_dispatched_to_mumbai.pdf)
  inherited works in progress in this opening. Also test both running. The project description and first train dispatch
  don't establish a 2030 timetable. If those lines win the trip, shrink the new line's forecast.

Remove duplicate invented links. A fast and a slow service can share track. Transfer operators from existing occupations with age and group intact. Balance traction against generation before measuring the baseline.

## Draw it on our Mumbai

In [REAL-GROUND](../open-ground/REAL-GROUND.md) and `src/ground/real/mumbai.ground` there are 160 by 224 cells,
16 quarters and an estimated 18.27 million people. `window.ts:WHERE, SIZES` still has nine quarters on 160 by 192.
Use the real grid for both play and drawing. Redistribute each old works kind by named successor, splitting shared wards
by population with largest remainders. Preserve totals of works and stocks, rebuild homes, age and crew against the new population.
Use names for the conversion. All 16 slots are taken, so add new sites to the nearest connected quarter and keep their own door links. The Vashi side represents one part of Navi Mumbai.

I read the bytes with `readGround`. These are zero-based column,row from the **north-west**, quarter positions divided
by 16 and rounded down. Convert once to engine north with `223 - row`. Each step is nominally 250 m.
Bold points are Andheri (A), Thane (T) and the Navi Mumbai quarter (N). Other points bend the route or change construction.

| Leg | Stroke in map cells | What I found |
|---|---|---|
| A to T | **49,96** / 55,88 / 89,64 / **101,62** | 2,500 m raised, 10,404 m bored, 3,041 m raised. The hill reaches 232 m at 82,69 between portals at 32 and 34 m. |
| T to N | **101,62** / 99,64 / 99,68 / 111,76 / 112,89 / 116,106 / **113,117** | 707 + 1,000 m raised, 3,605 m bored under the creek, then 3,259 + 4,366 + 2,850 m raised. Water at 102,70 and 104,71, marsh at 103,71. |

Reproduce with integer square root of squared metre distance per straight, then sum. Sample the longer axis one cell
at a time, other coordinate rounded nearest, halves towards increasing coordinate. For construction also check every
cell touched, including both sides of a corner. The direct approach from 101,62 to 99,68 clips water at 101,64. The bend at 99,64 avoids it.
All raised sections now touch only town cells. The hill tunnel also clips water at 73,76. Survey that crossing too.
The [Thane Creek sanctuary management plan, §2.5](https://rsis.ramsar.org/RISapp/files/4831683/documents/IN2490_mgt220404__TCFS_MPlan.pdf)
describes the mangrove catchment. Marsh includes other wetland. A pixel cannot locate a sanctuary boundary or prove a bore safe.
Assume surveyed portals, dry station land and permitted underground passage **for this exercise**. Protect the surface.
If the survey fails, keep Trans Harbour or go round the hill. Never clear a strip through the mangroves automatically.

### What the stroke asks for

Sum metres by construction type within each opening leg and round each sum up to km for the estimate, including
approaches. Thus 31,732 m of drawn path becomes 17 + 17 km of track to build and operate. Use exact metres
for walking. Bill continuous works once, even if the player inserts bends. A new platform really does cost extra.

| Invented metro recipe | Steel t | Cement t | Copper t | Parts and machines t |
|---|---:|---:|---:|---:|
| Surface per km | 700 | 1,400 | 10 | 20 |
| Raised per km | 1,400 | 3,600 | 12 | 40 |
| Tunnel per km | 2,600 | 8,500 | 20 | 100 |
| Station with crossover | 1,200 | 4,000 | 20 | 60 |
| Depot with 24 bays | 2,400 | 6,100 | 32 | 160 |
| One train | 200 | 0 | 5 | 100 |
| A to T, 11 tunnel, 6 raised, two stations, depot, 12 trains | 44,200 | 129,200 | 424 | 2,820 |
| T to N, 4 tunnel, 13 raised, one station, 10 more trains | 31,800 | 84,800 | 306 | 1,980 |
| Full line | 76,000 | 214,000 | 730 | 4,800 |

1. Months 1 to 30, four teams of 1,000 builders from Andheri and Thane. Ten rounds including tests.
   Open A to T in round 11 with a depot at Thane, 11 trains out and one spare.
2. Months 25 to 42, five more teams from Navi Mumbai and Thane. Six rounds including tests.
   Two rounds overlap. Open through in round 15 of 16. Serial work needs all 16 rounds and carries nobody through within the window.
   Total 70,000 builder-rounds at 36,990 minutes each. This replaces the ordinary cement labour estimate for these two stages.
3. Mumbai supplies the civil goods and 3,600 t of machines from its yards, incoming goods and workshops.
   Faridabad sends 1,200 t of train equipment through Rewari, 600 for each leg before fitting.
   Count it inside the 4,800. If no substitute is available, a late load stalls fitting. No machines are created by drawing a train.
4. With only four teams spare, diverting them for two rounds
   costs 295.92 million builder minutes. Six estates need 257.4 million at `BUILD.minutes` and house 14,400 people.
   If those estates were ready, their residents wait. In Faridabad 1,200 t would equip twelve kitchen complexes
   under `data.ts:kitchens`, serving up to 600,000 given sites and staff. That is what the equipment could do elsewhere. No closure is assumed.
5. In fact `window.ts:EDGE.mumbai` alone brings 200,000 t steel, 620,000 t cement and 1,100 t machines **each round**.
   Don't script a shortage. Compare two reported plans, show the first actual displaced site's date or “No other site waits”.
   Test the tight case with other claims already booked. Grain has priority over the machine load at Rewari.

### Who gets the time

A hand test, **invented people and times**, holding homes and jobs fixed. Same five minute walk at each end,
same trip back, three hours of arrivals. Compare the quickest route with room, including Harbour via the south.
The 29 minute ride above is reused as a game assumption in both directions. Every other ride here is a guess.

| Workers going to a shift | Before, minutes one way including both walks | First leg open | Both open | Minutes back per workday each |
|---|---|---:|---:|---:|
| 24,000 Andheri to Thane workshops | 10 + 2 wait + 16 Line 1 + 5 change + 3 wait + 24 Central = 60 | 29 | 29 | 62 |
| 12,000 Andheri to Navi Mumbai workplaces | 10 + 5 wait + 57 via Harbour = 72 | 68 via Thane for 9,000, 72 for 3,000 | 47 | 50 |
| 18,000 Thane to Navi Mumbai services | 10 + 5 wait + 29 Trans Harbour = 44 | 44 | 29 | 30 |

Give the Thane service workers first claim under the needs rules. At six trains/hour Trans Harbour has 27,000 places.
The 18,000 local riders leave 9,000 for the change. The other 3,000 stay on Harbour. Assume room on the other services.
Leg one saves 26,000 hours per workday across the sample. Both save 43,800 before operating labour. Charge travel six days in seven. Losing a job earns no credit.
12,000 still exceed the 30 minute mark. A nearer workshop or a home someone wants can finish that job.

**Try stopping at Thane.** Shorten the change from five minutes to two and run Trans Harbour every four minutes.
T to N becomes 41 and A to N via T becomes 62. That wins another 4,600 hours per workday over leg one alone,
provided the suburban depot and paths can take it. The new bore then buys 13,200 more. Put that comparison on the creek.
Price the alternative too. A dedicated 68 minute Vashi cycle needs 7 active sets at 6/hour and 17 at 15/hour.
That is ten extra sets, nine more paths per hour and a covered walk. If no bays are free the change alone saves three minutes for each of the 9,000.

## The line the player draws and the service that runs on it

Drag through places or press once at each with a controller. Snap to platforms. Pause over a crossing to add a stop, drag a bend to go round, lift to preview, confirm once.
A crossing without a platform offers no change. Try compatible track first, then a new alignment. Repeat a stroke to use spare paths.
Hold a stop to turn back or skip it. Show the walks lost. Keep extensions dotted until approved.

Pull trains closer together to raise frequency. Start with the least service that clears the last queue. Show the next missing train, bay, path, crew or MWh.
Train markers repeat one peak, spaced by the actual interval. People alight before the queue boards. Animation never allocates a seat.

| Mode | Seconds/km, places per departure, maximum departures/hour each way | Where it earns its keep and what yields |
|---|---|---|
| Walk | 900, open | Paths to doors, ramps and footbridges. A fenced surface line cuts access until a crossing is built. |
| Cycle | 300, open | Take a road lane or build a path. Add two minutes to park. Steps break the ride, a ramp restores it. |
| Bus | 180 mixed or 120 in lane, 80, 60 | Uses a road. Reserve a lane to get past the queue and lose a delivery lane. |
| Tram | 120, 300, 30 | Rails in that lane, longer platforms, overhead current. Beats repeated buses when drivers run out. |
| Metro | 60, 1,200, 24 | Exclusive pair of tracks. Few calls give speed at the cost of longer walks. No goods trains. |
| Suburban | 90, 1,500, 20 | Existing or new branch rail, turnbacks and passing loops. A local and an express share slots. |
| Fast intercity | 24, 600, 8 | Station to station over named world stretches. New fast pair or two ordinary paths for an overtaking run. |
| Ferry | 180, 240, 6 | Two dry landings and a connected water path. Flood closure leaves a bus or rail detour. |
| Cable | 240, 20, 120 | Dry towers on a steep bank, one powered drive per line. A feeder over a barrier, poor on a trunk. |

Use connected dry paths. Keep the ten or fifteen minutes within a quarter only if connected. Link home and work clusters to the nearest two accessible stops.
Walk in four directions on 250 m cells, plus measured door links. Stairs double the walk. Route people needing step-free access separately. Lifts need power.
Surface rail needs a clear strip on slope class 0 or 1. Raised track can use streets with pier space and leaves paths open. A tunnel needs dry portals, a boring team, pumps and ventilation.
No fill, piers or spoil tips in marsh. Bridges need dry abutments and approved spans. Mark street space, protected land and available yards explicitly. Town pixels alone confer no consent.

**At a new stop** reserve a dry cell for the entrance. Look within ten minutes' walk for vacant sound homes and sites. Offer places first to households in danger, then those waiting longest.
Preview how many extra residents the school, pipe and feeder can serve. If full, propose the missing service before more flats. Keep the right to stay. Never demolish occupied homes to fit the line.

Start suburban surface and tram at the branch bill in `OTHER[43]`, double for fast rail. Scale structures by metro ratios per input, rounding up in kg.
Bus lanes and cycleways cost a tenth of `OTHER[41]` on existing streets, paths half that. Each ferry or cable landing costs a tenth of a station, towers a twentieth per km. Scale vehicles and bays by places. Elsewhere use ordinary builder minutes and a minimum of one round per started 5 km at grade, 3 raised or 2 bored, plus one fitting and one test round for rail.

### How many trains can run

* For a new leg take running seconds from the table plus 60 seconds per intermediate call. Inherited services may
  supply measured stop times instead. Add five minutes at **each** end to turn. At frequency f per hour,
  need `ceil(cycle seconds × f / 3600)` fit vehicles. Wait `ceil(1800 / f)` seconds on boarding.
  Stay aboard free of another wait. Changing adds the actual platform walk and a new wait. Zero frequency removes the ride.
* A depot has bays, a mode and access to a turnback. Each train belongs to one service at a time.
  Metro needs 12 operators and relief staff per train out plus 40 per open depot, drawn from the rail trade.
  Use two per bus or tram, six per vessel, one team of six per cable drive. Include maintenance shifts.
  Operators must reach the depot before service by foot, bike or a separately staffed feeder. Never assume the first train brings its driver.
* A to T takes 17 minutes. The whole ride takes 35. Cycles of 44 and 80 minutes give 11 and 20 active trains at 15/hour.
  Through service at this chosen four minute interval needs 280 people and two spares sit in the shed. A three-hour peak has 54,000 places per direction
  **on each leg**. Loads in the example are 36,000 then 30,000. The 12,000 staying aboard consume both.
* Model two three-hour peaks daily, the return booked with the outward trip. For metro, 10 kWh per train-km including
  station load, half at noon and half in the evening. Thus 90 circuits/day × 68 km × 90 days costs 5,508 MWh.
  Scale other electric modes by places, minimum 1 kWh/km. Allow 200 kWh per cable drive-hour.
  Round each period up to MWh. For oil buses and boats use 1 and 5 kg/km respectively. Ordinary daytime visits use spare places in these waves.
* Try whole frequencies in descending order within the request. Share paths, bays and trained people before promising them.
  With only 8 fit sets the full line runs 6/hour, 21,600 places, five minutes' wait. The short trip now takes 32.
  Keep the busiest section open if the far feeder fails. No traction or no tunnel pumps means no train there.
  Reroute before filling posts. Show those still left, including people whose only route now exceeds 90 minutes.
* Each round subtract 8 repair points on a running section, 2 idle, 12 per working fleet, 3 idle. Below 600 halve
  paths or fit sets, below 300 close. Count the worse of track and structure together. Rank 4 buys up to 60 points
  towards 900 at 10 kg parts per point per km or train and 10 minutes/kg. Aged past 80 rounds, double wear
  until overhaul at a depot or on closed track for one round with ten rounds' ordinary repair inputs.
  Opening condition and age vary. Rotating spares share fleet wear. Changing the service name never resets it.

**Where passengers and goods meet.** Count slots at a shared junction once. On double track a passenger frequency
of one per hour over six hours takes 540 round trips per round, on single track twice as many paths.
Convert only where a matching `track` really exists and seed gross paths including the inherited timetable.
Keep the Rewari trunk distinct from Mumbai's suburban lines. A port siding or terminal approach can link them.
Fixed passenger and freight reservations cannot be spent again. Give the next free slot to medicine, then food,
then agreed service, then extra trains. One mixed street lane passes 60 buses or 30 delivery runs per hour.
A reserved lane loses those deliveries. A warehouse without a last road or siding cannot unload.

Fast trains join two station nodes via `track`, with both ends and times in the pledge. Use them for visits, study,
relief and agreed travel by crews in `away`. Apply the 90 minute test door to door for daily workers even across a border.
No daily world-wide search. Only publish paired openings at named gateways with a return path and jobs reserved there.

## Which other things deserve to live on this map

Start with the trip a family makes. Then put the things that can interrupt it in their way.
The arrows below give the new reads and the owning writer. The letters follow ENGINE §1.
Each row replaces a shortcut. If two routes to help people never trade places in tests, cut the extra rule.

| What I see | Decision and rule | Reads to writes, and what goes |
|---|---|---|
| A queue at the tap, water rising at the subway entrance | Repair the main or clear the outfall. Served water is the least of source, treatment, pipe and local demand. Excess storm inflow over drain plus wetland storage closes low paths next opening. | D wells, W pumps, E current, V rain to D water balance, N served, T closures. Replace regional reach and a second independent flood roll. |
| Shaded walk, hot roof, empty afternoon yard | Trees or a cooled common room. Shade cuts outdoor minutes lost on that walk, cooling takes evening current. Apply only to people reached, bounded by heat already lost. | K hot, D cover, E grant to H available minutes and E use. Drop a uniform second heat penalty. |
| Lights out on one bank, trains turning short | Reinforce the feeder or store current near the clinic. Every local draw needs both regional supply and room on its quarter's wire in that period. | E power, wire, B plant to E local load, W and T grants. Replace perfect distribution. |
| Empty flats beside a crowded platform | Offer sound homes near the stop, build care there or move the workshop. Show the actual journey to work, school and clinic. Match one willing household group once, debit and credit its people and trades together. Keep the old home on refusal. | B quarter, H journey, N reach to P living, move and trade origins. Replace sorting by posts alone. |
| Pupils at a crossing, a workshop bench left empty | Open the nearer school or run a feeder. A child needs a staffed place within 20 minutes. A tutor leaves production while teaching up to 15 apprentices. | W ran, P crew, H paths to N school, H care, P study. Keep schools and trades separate. No instant skilled hires. |
| A clinic with beds across the creek and a queue here | Add a local shift or reserve accessible seats to the other clinic. Emergency cases need local care, routine cases can travel within 30 minutes. | W clinic, S medicine, T room to N care, P sick next round. Replace regional clinic coverage. No individual diagnoses. |
| A shed of broken motors | Repair this fleet or strip retired sets. One weighed tonne surrendered yields at most 600 kg steel. Sort kitchen waste for returned nutrients or lose it. | B retired mass, N meals, W repair to S salvage, L fertiliser demand. No separate rubbish industry or repeated salvage. |
| Grain under canvas, a cold stove | Roof the store or send grain sooner. Debit the monthly ration once, then split that food between reachable kitchens and home cooking. | L harvest, S spoilage, T arrival, W kitchens to N meals and H housework. Replace kitchen capacity counted without access. No menu tree. |
| A ship waiting beyond a full quay | Add cranes, a siding or a berth. Unload the least of berth, crew, yard space and onward room. A blocked berth holds its ship. | W ports, S stock, E power to T load, track and S receipts. Replace instant entry at a modelled port. No ship steering. |
| Frames piling up at a machine hall | Cut steel here, send frames to a fitter or teach one. One line-day each to cut, fit and test. Split the old inputs across them. Post good 12 only after the test. Rework costs another fitting day. | S steel and copper, W ran, P fitters, M learnt to W work in progress and S finished goods. Replace direct output of good 12 on converted lines. |
| A crane idle beside a second unfinished site | Finish a wing or open another front. One qualified gang and rig can work one front at a time. A missing input releases both to the next complete claim. | B rig, P crew, T delivery to B project and H building. Replace the oldest site's advance hold. |
| Two different motors on trial in depots | Spend a spare bay and tester shifts to try a repairable design. After two completed trials publish a recipe with half the repair parts but twice the fitting time. | W tested units, H learning, S inputs to M learnt and B repair asks. Leave out research points and a technology tree. |
| A lit hall after shift change, the last bus leaving | Move rehearsal or the return trip so carers can attend. Count voluntary attendance only where room, free time and a way home coincide. | H rest, N care, T seats to O example and C proposals. Replace an automatic example. No culture score or compulsory leisure. |
| Reeds returning along a flooded edge | Set aside connected wet ground or keep a yard. After four undisturbed rounds restored cells hold runoff. A broken connection loses that function. | B plots, L area, V floods to D cover and storage, then T risk. Replace credit for planting anywhere. No species census. |

The first three and housing can each reverse a transport decision. Give them priority. Keep science and culture
as choices inside a depot and a meeting place. Leave out a separate animation budget for every resident,
a universal happiness number, land values and a second set of victory points. None tells me whose day changed.

## What the player has to read

**“Do the builders finish the homes or start the hill tunnel?”** Point at both sites. In the tight case show “14,400 housed sooner” and “24,000 save 62 minutes a day from round 11”.
On each existing choice picture cross out the other site's date and show its new one. Forecasts in outline, results solid.

* Councils mend lines, train replacements, time connections, offer homes, clear drains and try small feeders within agreed limits.
  Residents can move a proposed stop or refuse a site. Draw their alternative and return the result. No quiet eviction, broken pledge or longer shift.
* Prompt once per seat at most. First a threatened need, then a promise due, then the longest day either choice can shorten. Tie by wait and place key.
  Otherwise protect floors, existing service and prior commitments. Disputed new work stays pencilled in.
* A queue left after departure marks crowding. Piers rise, a bore advances from its ends, a dark train turns at the last lit platform. Hatch inaccessible homes, light reachable doors.
* Keep Mumbai's creche and Faridabad's machine request first. Allow drawing immediately. Introduce travel when the first shift opens, a line on a queue, power on a short turn,
  repairs at first wear warning, housing on an offer, training on a vacant shift, restoration after a flood. Reveal the rest at first competing use. Veterans can expose all.
* Replace the local way buttons with the stroke. Trains swaps the freight stretch for the service. Weeks shows walk, wait and ride. Plan holds stages. A pin replaces the adviser prompt.
  Keep [FIRST-GAME](../FIRST-GAME.md) limits of 50 words at opening, 60 per first look, 110 for a choice and 100 across three report pictures. Details can trace a missed shift to a turbine.

## Engine contract for a future change

Extend the layout and mail permissions together. Keep `localLine` and `riders` only as summaries. Version worlds, saves and replays. Translate old ways in old scenarios only.
Hash ground and inherited paths with scenario data. The camera changes no rule. Use fixed slices of signed 32-bit cells holding nonnegative values. References start at one, zero absent.

| Owner and table | Rows per region × cells | Columns, one cell each unless counted |
|---|---:|---|
| B stop | 64 × 7 | kind including portal or depot, packed cell, quarter, access bits, change seconds, bays, project |
| B span | 96 × 16 | ends ×2, mode and structure bits, metres, paths, shared track, state, project, repair, age, ordered bend cells ×6 |
| T service | 24 × 16 | mode, depot, requested and actual frequency, sets owned, fit, out, repair, age, priority, first and last live call, turn seconds, cause, project, state |
| T call | 192 × 6 | stop, outgoing span list, running seconds, onboard load each direction ×2 on that leg, refused here |
| P origin | 16 × 35 × 8 | resident workers by home quarter, main trade and group, one count per row |
| H commute extension | 16 × 1 | high word of summed one-way minutes, low word in existing column |
| By owner below, local accounts | 16 × 24 | one row per quarter, split into separate owner tables |

* Local columns by writer. D main capacity, drain capacity, stored runoff, wet cells, recovery rounds, shaded cells.
  E noon and evening feeder limits and draws (4). N reached by school, clinic and kitchen (3).
  P applicants, accepted, still waiting (3). W cut frames, fitted frames, rejects (3).
  T berth slots, occupied slots, local delivery slots (3). B qualified gangs and rigs (2).
* Pack a cell as `1 + x + 4096 × y`, coordinates 0..4095. A call uses up to three directed span references
  in three bytes, low first, reverse bit 128. Split longer paths at a call. Up to eight calls per service.
  Max span 2,000 km, 120 departures/hour, 1,000 sets/service, 1,500 passengers/set, repair 0..1,000,
  age 0..1,000 rounds saturated. People <= 200 million per region. Local water in thousands of m³, energy in MWh,
  other local counts <= 2 billion. Keep kg and minutes in existing two-word accounts where large.
* Reuse `project` for each independently openable stage, including its four goods, progress, earliest date and minutes.
  Use its way and quarter fields for service and terminal references on transit jobs. Recipe and phase follow from kind,
  attached spans and progress. Keep references until testing passes. Existing 4,096 live sites worldwide.
  For an n-round rail job use the first n minus two rounds for structures, the next for fitting and the last for testing. Record 70, 99 and 100 percent at these milestones.
  Split the stage's labour equally by round. Charge structures and station shells first, trains and all machine inputs at fitting. Track each bill's own percentage from 0 to 100.
  Testing requires a continuous path, turnbacks, depot and one circuit's current. Open only the tested part next round.
  Bind footprint changes to `plot`, effects to `mark`, local policy to `choice`, agreements to `pledge`.
  On any limit refuse the **whole** act with the full resource and a remedy, before taking goods. Never evict a live row.
* Static data holds street and conservation masks, inherited vertices, recipe coefficients and accessible demand shares.
  Cache dry paths by changed footprint and closure set. Rebuild from saved rows after restore. One region of scratch
  at a time. Camera, draw paths and caches stay out of saved state.

In `read.ts` return calls in order with loads both ways, places, refusals and actual interval. A picked door shows reachable posts, access seconds and the binding limit.
Extend `ringsAt` with a toggle for the last actual queue versus empty vehicles. Never present the latter as a staffed shift.

**Acts.** `draw(place,mode,points,forms,calls,openTo,depot,sets,f)` creates one plan and its approved stages.
`extend(place,service,toCall)` starts a pencilled part. `serve(place,service,fromCall,toCall,f)` sets a target, zero parks.
`share(place,span,use)` changes a lane or slot at the next opening. `renew(place,row,kind)` books an overhaul.
Use `build`, `train`, `meet`, `offer/answer` and `giveUp` for the rest. Cancellation leaves built spans and consumed inputs.
Validate ownership, signatures, bounds, ground, access, compatible consecutive ends, turnbacks and rows in that order.
Use `playActs` ordering and rollback, including posts. Commands carry snapped coordinates and references, never mouse samples.
Ghost, bot and commit share the validator. Books drive previews. Actual stocks alone settle claims.

### One pass through a round

1. **Blows, Books, Choose, Settle.** Apply flood, failure and prior closures first. Count fit sets and connected depots.
   Councils draft from dated reports, checking the inherited service against last round's loads and unmet trips.
2. **Book.** After urgent freight, reserve service like a trip, whole, against `committed`, `aside`, crew, feeder,
   paths and actual generation inputs. Keep the same protection for ranks 0 to 2 as `trip.ts:free`.
   Stage the bundle in scratch and charge once when accepted. Book ordinary freight against what remains.
   Record charged crew minutes in H and subtract those hands from other jobs. Freeze service through the round.
3. **Play.** Run the existing 600 ticks, freight and monthly food checks. Edits affect the next opening.
   Draw the booked pattern now and label last closing's queues as such. Never advance passengers once per render frame.
4. **Ask.** Rebuild access. From each home scan all services in both directions for three passes, one more boarding
   per pass. Keep separate labels for staying aboard and changing. Relax walking links between passes.
   Keep the two fastest distinct routes per destination and access class, tying by changes, then permanent path key.
   No walk through a closed span. Mark an empty list as no route found. A third route can be missed, so say “No place on these routes”.
5. Match by trade from `origin`, excluding absent, sick, teachers and operators. Sum over homes must equal the
   corresponding resident `crew` across ages. Honour accepted placements first, then reachable posts by need rank,
   time and key. Reserve outward and return leg capacity together. Split tied claims proportionally with integer
   remainders. Spill once to the second route, then leave a visible queue. Reserve school and care trips at their
   need rank too. Count a rider once per traversed leg, a refusal only at the first blocked boarding.
6. **Grant, Run.** Cap each workplace's claim by matched people of its trade and their actual journey minutes.
   Grant by the existing ranks with feeder room and gangs as additional scarce inputs. Apply the following within each civil, fitting or test bill. A site takes cumulative
   `floor(total × newProgress / 100) - floor(total × oldProgress / 100)` of each input. Cap progress by elapsed fraction, leaving the final round for the trial. No partial bundle. Release unused ride reservations on failed shifts, no third pass.
   Count actual commutes only for shifts run. A booked train still costs current even if it ran empty.
7. **Post, Live, Judge, Prove.** Keep the order in ENGINE-TABLES. Read immutable grants even when the writer
   posts later. New track, repairs, graduates and moves affect the next opening. No second grant after a move.
   Compare the exact seconds to 1,800 and 5,400 before rounding each charged journey up to minutes.
   Use `whole.ts` checked division and `split`, base 1,000 million for two words. Bound intermediate products,
   never break ties by packet or screen order. Rehash every new table an act touches.

### Who can change what

| System | Reads | Writes or sends |
|---|---|---|
| W Works | origin matches, standing, lots, power and inputs granted | ran, frames, clinic and kitchen places, output postings |
| B Building | choice, living, hit, delivery, gangs granted | project, plot, stop, span, qualified gangs, land taken |
| L Land | plots taken, ground, heat, nutrients | area, field, harvest and runoff |
| D Ground | area, planted plots, water grants, flood | ground, wood, local water, shade and wet storage |
| K Sky | burnt fuel, wood and field emissions | sky, hot and emitted by use |
| E Power | generation inputs, feeder and traction commitments | power, wire and feeder draws |
| T Transport | spans, crew, power, ports, closures and matched trips | service, call, berth, track, load, committed |
| S Stores | unique posts for sites, trips, meals, scrap and output | stock and ledger alone |
| P People | homes, matched routes, school and care reach, training | living, origin, age, crew, study, away and move |
| H Hours | origin, service, grants, home care and return trips | commute, riders, use, freed and evidence of long trips |
| N Needs | monthly grain, delivered services and accessible places | reached, unserved and paid by group |
| C Councils | dated books, refused trips, proposals, waits | books at Books, choice, turn and site requests |
| Q Congress | contested pledges, votes, orders and evidence | rule, ballot, mandate and expiry |
| G Pledges | signatures, delivered equipment, away and openings | pledge, word and causes of delay |
| R Reaction | existing causes, neglect, provisions and actual track exposure | follower, door, strike and cases under existing rules |
| O Habits | actual means, participation, example and time | habit and question, including a failed trial |
| M Machines | trial grants, hand checks, faults and teacher time | machine, learnt and recipe availability |
| V Events | flood exposure, condition, heat and previous causes | hit, receipt, card and closure message |
| U Trust | answered meetings, promises, actual burden by group | trust, loss and judged, last in Judge |
| Z Goals | evidence messages only | proof, place, goal and waited, same seven tests |

### Cost and tests

[ENGINE-TABLES](../ENGINE-TABLES.md) counts 2,993,309 cells, 11.97 MB here. The older timing in ENGINE §7 used about 10 MB.
Add 8,400 cells × 315 × 4 bytes = 10,584,000 bytes, including 5,644,800 for origins. Block total 22,557,236 bytes.
Two blocks plus today's estimated 20 MB scratch and 12 MB new scratch come to 77.1 MB excluding static maps, renderer and network buffers.

A dense close scans 315 × 16 × 3 × 24 × 8 × 2 = 5,806,080 calls per access class before foot links. At an assumed 10 ns per visit, two classes cost 116 ms.
The 22,579,200 home, job, trade and group combinations cost another 226 ms at that rate. Allow 100 ms for added grants and posting.
Roughly 0.44 s extra for 315, 6 ms extra for four, **unmeasured**, excluding cold path searches. The brief's 0.1 s for four cannot predict world time. ENGINE's 100 ms close is at risk.
Cache by service and access changes, skip empty trades, reuse typed scratch. Compare cold and warm, four and 315, simultaneous floods, median and worst, identical hashes to full recomputation. Compile the measured bottleneck if needed.

| Fixture | Required result |
|---|---|
| Inherited Mumbai, no acts | Trans Harbour works. Line 1 changes to Central. No dry shortcut across Thane Creek. No double legacy service. |
| The stroke above | 31,732 m, 15 billed km bored, 19 raised. Slide the east portal into marsh and the entire act fails with unchanged block and postings. |
| Through ride and a change | 47 minutes A to N through, 68 with the first leg and old connection. No second wait at Thane. |
| 54,001 identical riders on an empty peak, no alternative | 54,000 board, one waits. A seat freed at Thane can carry another rider. The opposite direction retains its own capacity. |
| 1,800 / 1,801 / 5,400 / 5,401 seconds | Within mark / over / eligible but over / refused. One reachable clerk and no reachable fitters produce zero fitted units. |
| 20 trains but no evening current or no depot | Zero through trains. With 8 fit sets and ample power, 6/hour. Repair 299 closes tomorrow, 300 runs at half paths. |
| 541 double-track paths, one passenger pair per hour | One freight trip left. A train already out never loses its path. |
| One gang, first site lacks copper, next has all inputs | Only the second advances. A 101 kg bill completed in hundredths consumes exactly 101 kg. Save midway, reverse packet order, same final hash. |
| Two quarters, 100 pupils each, 200 staffed places across a closed creek from one | 100 unserved. Restore a 20 minute accessible route for 60, now 40 unserved. A declined move changes no resident count. |
| One frame, two fitters, no test current | One unfinished unit, zero parts issued. Scrap one eligible tonne twice, at most 600 kg steel posted once. |

## Trying to win cheaply on paper

* **Metro everywhere.** Free frequency and an uncapped road both won by construction. At 800 riders a bus every 15 minutes
  offers 960 places. On 2 km in a lane it takes four minutes plus access and waiting. Metro saves little and ties up a depot.
  At 36,000 riders even 60 buses/hour carry only 14,400. Test both cases and a third with idle suburban paths.
  At 10/hour the through metro carries all 36,000 on its busiest leg with 14 trains. It saves 1,836 MWh a round at the cost of two minutes a day per rider.
  If every council picks 15/hour regardless, check whether power and labour claims really displace anything.
* **The chore.** Requiring manual recovery would turn each power cut into a timetable exercise. Store the target. Councils restore it,
  charge for it and ask only if the recovery would break another commitment. Repeated unchanged queues keep one pin.
* **False depth.** Counting wear alone changes no choice. Cut individual vehicle histories.
  Keep fit sets and thresholds. Likewise cut a station attraction score. A stop changes which doors open within half an hour.
  Test closing every distant works to erase long trips. Report lost posts and broken needs beside the shorter week, never call dismissal a saving.

## Build in playable pieces

1. **Four places, one new stroke.** Load real Mumbai, seed compressed inherited services, keep the other three places' existing ways.
   Offer the three calls above with prepared bends, a Thane turnback and depot, plus the interchange option.
   Seed dry walks and transfer times at those stops. Let players pick 10 or 15 trains/hour. No general terrain search yet.
   Snap the stroke to those corridors. Use existing projects, four goods, rail crews, power and repair. Fit one service to two stages.
   Show the two queues, the displaced site and the change in Weeks. Use the current aggregate worker distribution for this slice,
   label results estimates and cap filled posts. The player can ride leg one in round 11 or finish the through line in round 15.
2. **Build anywhere.** Free bends, dry access, bus lanes, cycle, tram, ferry, cable, shared suburban paths, wear and depot expansion.
   Add origins, accessible journeys, voluntary housing and local schools and clinics. Play a new estate against a feeder.
3. **Keep it running through rain.** Local feeders, heat, water, drainage, habitat, repair, gang limits and kitchen reach.
   Play a monsoon twice, once with a bigger pump and once with restored storage.
4. **Connect the plans.** Ports, shared freight, fast rail, travelling teachers, staged machines, trials and evening life.
   Play a cross-seat promise through to delivery and test the 315-region budget before adding corridors.

## Three decisions for the owner

1. Should the first train I ride be one I inherited or one I helped finish?
2. Should a good change at Thane feel as satisfying as opening a new tunnel?
3. Should a quiet round pass without asking me anything when the councils have it in hand?
