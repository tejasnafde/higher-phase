# I would not build this version.
The same fuel can run two works, and both can claim the output.
The goal judge cannot even tell whether meals are free.
Three decisions must come before engine code.
1. Decide who gets each scarce thing before anyone spends it.
   Give each delivery, hour and person one place in the books.
2. Write down what proves a win and what a delegation can change.
   Try a fixed plan and a silent table against that proof now.
3. Specify which turn owns each decision and what survives a save.
   Require a newcomer to finish a disputed delivery exactly as the host does.

## Findings, worst first

Lines refer to ENGINE.md at dfdb5a0 unless named. C means CAMPAIGN.md, J means JOB-10-TRUST.md.
Tool references are under tools/engine-measure unless marked review. Run the probes from the repo root on Node 24.
High means a contradiction or reproducible result. Medium means the result depends on a stated interpretation.
All examples are test inputs unless sourced. The experiments test rules and proxies, never a shipped engine.

### 1. Production can finish before its inputs are refused. High

Sections 3-5, 182-183, 250-268, 301-304, 313, 319, 329, 340. See layout.ts:106-143.
Give E and a steel mill the same 58 t of coal. E makes 100 MWh and reports 110 t CO2.
W sees the same opening 58 t and runs. S can grant only 58 of 116 at step 6.
Reject the mill's debit but keep its steel and even the coal ledger balances. Reject E and the mill may already have used its power.
There is no return pass to cancel either output. A zero balance cannot prove a recipe ran.

1. H at 2 sends hands to W, L, B and T. E needs hands at 3 but gets no H grant.
   W, L, T and N ask E at 4, 5, 7 and 9. A pump demanding 10 MWh cannot compete with the mill at 3.
   E sends current to W and N only. W reads council but lacks choice, where C puts decisions.
2. Give two river towns 100 units upstream and a request for 80 each.
   D computes the downstream 20 at 13, after both harvests. L reads opening ground and W lacks that read.
   E can dispatch river power before either claim. A fixed river order alone cannot ration those uses.
3. S last settles at 10. B takes 6 t of steel at 11 and R raids stores at 15.
   Start with 6, put 6 in a site, leave 6 in stock and line 494 sees 12. Direct subtraction breaks one writer.
   A delayed debit needs a reserved balance across the boundary. No row holds that box.
4. S at 329 has no lost term for V damage. Open 10, lose 2 in a flood, eat 8. The stock formula leaves 2.
   The goods ledger counts those 2 plus 8 eaten and 2 lost. Add a loss posting distinct from use.
   Count opening stores, transit and sites together. A 10 t load still travelling at both boundaries cancels exactly once.
5. R sends deaths after P, O sends a trust change after U, M sends hours after H.
   G books paths after T, though 362 says immediately. A load promised in the open part can already be gone.
   A short load reaches S at 8 and N also gets a near-load message. Treating both as supply doubles it.
   A 30-day load can feed N but cannot mend W at 4. Say which pin each use has.

**Repair.** Collect requests first, including cooling, traction, care, guard and mending.
Resolve shared limits on opening lots by one priority rule. Grant complete recipes, release unused inputs and retry rejected claims in a fixed order.
Run only granted work. Post once by transfer ID. Distinguish old, local harvest, near arrival and next-round output.
Make the T message to N a receipt only. Settle late claims with their owner or reserve and date them for next round.
Give every send a producing phase, consuming phase, rejection path and save rule. Fail a test on an undated or undrained box.

### 2. Identical inputs to Goals can describe a win and a loss. High

Sections 2, 3, 5 and 9, 88-92, 104-110, 113-119, 137-144, 189, 331-367, 505-511.
Compare C:107-130, 380-381, 398 and layout.ts:127. Keep all Z reads identical and flip the free-food bit in Q.rule.
Everybody ate in both worlds. In one they paid. Only one qualifies. Z reads neither rule nor a payment record.
The other goals also need explicit evidence throughout the common year.

| Goal | Pair or boundary to test | Smallest evidence Z needs |
|---|---|---|
| Short day | 240 min and 240 min 59 s both display 240. A group that changes standing can disappear from the old row. | Compare exact work to 240 times adult-days in minutes before rounding. Keep exposure through moves and changes of group. |
| Needs free | A legally free clinic can still demand payment (J:121-123). A hungry first month and two full ones can share a quarter total with three adequate months if surplus counts. | Rule plus actual unpaid access, unmet counts and worst month. Line 557 promises that month but gives no calculation. |
| Planet healing | Same final soil 600,000 after rising from 599,999 or falling from 600,001. No regional ground history or opening damage mask is specified. | Record opening damage, annual changes, net removals and veil use. Define the first five years and zero damaged places. The 24 heat samples suffice later. |
| Good places | Ten want to go, three homes. Capping chosen moves at three loses seven unless recorded as held. | Count requests before the shared home cap, then held and forced, with explicit gap limits. |
| Old powers gone | A power ends at 19 just before Z at 20. Four consecutive one-round powers could all be invisible to an end-state check. | Latch compulsory use and actual successor function throughout each quarter, including orders under another name. |
| Peace | Two fed rounds, recallable militia, no levy or outside column satisfy 353 with an armed core still supplied. | Test live arms and separate forces independently of the district label. Define disarmament. |
| People govern | Eight groups log the same meeting time. In one world seven were observers. Z sees regional checks and hours, no group acts. | Record access and exercise by group, including proposal and recall rights. Require no contrived recall. |

**Consequence.** A cheap false finish is to declare services free, let powers lapse before each check and count attendance.
This defeats those proxies in an otherwise qualifying year. It is no demonstration of a winning economy.
On paper the goals can coincide. Give every group 220 minutes of work and a real meeting with proposals and recall.
Serve all six needs without payment. Give every place equal access and all movers a voluntary destination.
End every mandate, disarm the bands and dissolve the standing force. Use the fast path below with no veil.
Raise soil, water and cover in every damaged region. Hold this through four quarters.
This is a witness for the predicates only. There is no complete account of the hours, materials and removals needed to get there.
Conversely a strict check with missing evidence can reject every road.
**Repair.** Give every predicate a passing and a one-unit failing year, then intersect four consecutive quarters.
Define the denominator for empty groups, opening people, deaths and departures. Record defeat streaks too.
One hungry quarter in eight differs from eight consecutive ones below the defeat floor. Neither the seven goal rows nor year summaries specify that clock.

### 3. The state cannot represent some legal rounds. High

Sections 2, 5, 8 and 9, 62-109, 142, 299-340, 356-359, 478, 494-510. Run `node tools/engine-review/checks.mjs`.

- H promises exact hours. One adult in 90 days has 1,440. Twelve whole thousands can never sum to that.
  Two million adults saving one hour daily for five ordinary years put 3,650,000,000 hours in one freed cell.
  This exceeds 2,147,483,647 before a leap day. The map's largest row is 110.9 million people.
  Use two words for exact group hours and carry fractions by activity. Count asked as a tag on work or exclude it from the work column.
  An extra eight hours on a site is eight, never eight building plus eight asked.
- N at 9/10 met gives floor zero unless multiplied by 1,000. Worse, carry the remainder as required at 66 and 299
  and 9,999 of 10,000 meals every quarter scores 999 then 1,000 for four straight quarters.
  The coverage check passes while people miss meals. Carry physical fractions only. Judge ratios on exact counts, with an explicit zero-demand rule.
- A 101 MWh coal run uses 58.58 t. Flooring 160 times books 9,280 t against 9,372.80.
  stockRest is for spoilage, workRest for wear. Neither holds fuel, chip yield or output fractions.
  Even 110 t CO2 every round for 160 rounds rounds down to zero in whole Mt each time.
  Aggregate in small units before conversion. Save a remainder per independent flow with a fixed denominator.
- The two-factor bound works. The formulas do not enforce it. With 1,999,999,999 robots or job units and
  three factors of 999, a direct JS product is nine below the exact integer. This is a range probe, not a fleet forecast.
  Even 1,000,000 lines times 1,000 times 10,000,000 units exceeds the safe bound before division.
  Specify physical maxima and staged multiply-divide with a wide reference. Check sums before typed-array writes, including scratch.
- All-full stock at 2 billion plus one arrival violates the advertised range. Give dispatch a receiving limit and a waiting siding.
  Section 8 cannot turn every rate into a daily integer. One death per 10,000 per year divided by 365 becomes zero.
  Date annual rates and use elapsed days with a common denominator. Keep votes and harvests on their calendar.

### 4. The central transfer loses its identity and sometimes the entire works. High

Sections 1-5 and 9, 53-59, 77-84, 97-103, 203, 301-308, 494-499. C:171-175, 490-503.
W makes kits for S to hold, yet no kit is one of the 16 goods. layout.ts:131 sends finished kits directly to B.
There is no unassigned purpose-specific kit inventory. Two mill kits and two kitchen kits cannot share an anonymous quantity.
One perfectly practised crew moves one line. Floor of 0.95 delivers zero. Move 20 together and 19 arrive.
A common carry across projects would let one town's loss complete a stranger's line. Steel scrap needs a mass per lost line.

Idle is a subset of stand. Open ten, shut two, build none. Line 498 counts ten plus two unless standing means eight active.
Even with that fix, stand 2, idle 1, small 1 cannot say which way is running.
Two lines at repair 299 and 701 have the same mean as two at 500. One stops in the first pair, neither in the second.
New chip lines at 30% and trained lines also share a row. No age since opening or teacher history by vintage survives.

**Repair.** Keep purpose, way, condition, commissioning cohort and location in lots, including idle and in transit.
Bind four distinct answers and their conditions to one move. Reserve its lot on acceptance.
Move the line whole with a missing-parts bill or move divisible subassemblies. Count scrap once at recovery.
Use disjoint states in the plant ledger. A stopped project keeps delivered materials until consumed, salvaged or lost.

### 5. The nearest train can leave a district hungry when both could eat. High

Sections 4-6, 242-244, 257, 274, 319-327, 362, 413. Review checks.mjs enumerates all 16 path subsets.
Take the line B to X to A to Y. Costs are 2, 1, 2. Each stretch has one slot shared both ways.
B and A have one ration each. X and Y need one each. All trips fit the deadline.
A to X wins at cost 1. B's only path to Y crosses the full middle stretch. One fed.
B to X and A to Y feed two. No residual path remains after the greedy choice, so test 1 can pass either outcome.
For independent directions use one-way arcs A to U, B to U, U to V, V to X, V to Y, A to Y
with costs 1, 2, 1, 1, 2, 5 and unit slots. A to X blocks B. B to X plus direct A to Y works.

- Track capacity is multiplied by fleet size. With 22 trains/day for 90 days and seven sets (brief 15:117,272),
  line 327 gives 28,828,800 t. Even unlimited sets can take only 1,980 slots or 4,118,400 t at 2,080 t each.
  With a five-day cycle seven sets make 126 trips, 262,080 t. Use the minimum of paths, feasible set trips, crews and berths.
  Store set origin, route, return date and empty repositioning. rolling.away alone loses the return date.
- kernel.ts:13-15 gives full capacity each way. Mark shared single track explicitly.
  A good in tonnes and chips in thousands cannot subtract the same number from room. Convert each lot to payload and slots.
  Convert wire MW to MWh per period too. Ten MW over 900 h supplies at most 9,000 MWh before loss.
- Give a promised steel load the last slot. Release it with grain waiting. Rebooking only steel leaves the slot empty.
  Insert urgent medicine instead and rebooking only medicine can leave a displaced steel reservation live.
  A one-day journey offered after its pin also needs a departure rule. Every load leaves at step 7 today.
  A promised load due in round 3 leaving in round 1 has zero arrived at the first close. Requeuing all undelivered goods then duplicates it.

**Repair.** Maximise timely food and medicine coverage first, then minimise cost. Allow rerouting within rank.
Check against an independent flow on small time-expanded graphs, with shared slots and deadlines.
Rebook the affected queue across goods, compare with full rebooking and freeze departures at their pins.
Keep promised, reserved, dispatched, arrived and released quantities apart. Requeue only the uncommitted balance.

### 6. Restoring just a cursor can change the next choice, and seat order can decide a promise. High

Sections 2, 4, 6-9, 64, 150-154, 235-244, 274, 423, 445-453, 472, 485, 505-509.
These are protocol conflicts or missing rules. There is no observed peer split.

- At pin 50, a packet reaches one machine in 50 and the other in 51. Local arrival gives different deliveries.
  Keep the existing host-stamped bundle (src/net/session.ts:495-522). Use the host turn even on replay.
  Two seats in that bundle each sign for the last set. Sequential immediate reservation makes the lower seat win.
  Renumber seats and the winner changes. Collect competing claims together before validating their grants.
- A throw keyed by both claims permits A over B, B over C, C over A. A reduction of A,B,C gives C, of B,C,A gives A.
  Sort by one seeded key per stable claim, then stable identity. Key weather by stable place too.
  A perfectly symmetric world with one indivisible line cannot end exactly equal. Test rotating access and cumulative waits.
- Save after 16 councils. If their choices overwrite the old rows, restoring and recomputing from those rows sees
  a new picture. If wishes lived only in scratch, resuming at 17 drops 16 bids. The same applies to route reservations.
  Store the immutable opening and accepted commands, rebuild to the cursor, or save the pending arrays.
  layout.ts:153 totals just the 72 tables. The 64-word header still needs space. Define whether ready or fast speed can skip unfinished turns.
- A hash requested after turn 25 is returned in that result today (src/shared/turns.ts:43-45).
  A hash finished at 49 cannot fill that field. A join at 37 lacks the old copy.
  Keep synchronous checkpoint hashes or send separately tagged results and restart pending work from the same image.
  Save and restore still need an immediate hash (src/net/game.ts:82-94,157-159).
- The second worker tries 32 rounds. A result returned either side of a pin changes host decisions even with fixed trial counts.
  This changes the authoritative log across runs. Guests following one log still agree.
  Give each job a snapshot turn, command revision, seat and fixed decision turn. Wait there or replay that job on host change.
  Discard obsolete previews. Never let previews or bots replay future hidden rolls or actual hidden stocks.
  Test migration, joining and worker fallback at each opening slice, with a pending offer and reversed completion order.
- src/shared/sim.ts:21-43 requires WorldState, Command, BotAct, events and acted. src/net/game.ts:149-150 reads seats directly.
  Four common method names do not adapt a flat block. Put the adapter and save schema in step 0.

### 7. A meeting can earn trust for an existing service while a real improvement cannot repay an order. High on conflict, medium on exploit

Sections 2, 4 and 5, 64, 74, 113-119, 284-285, 329, 340-347. J:40-95,186-192,232. C:38-39,57-66.
At 350, hold ten successive meetings promising nobody will miss a meal where all already eat and weeks are unchanged.
J allows one at a time and due dates one to eight rounds ahead. Even the stricter kept-word rule pays 40 each.
That reaches 750 without changing a meal. Paid meeting time still costs hours. A recurring promise becomes a way to unlock labour.
Line 346 says meeting held. J:56-61 requires delivery. J also ties volunteer shifts to a live project, shortest week and a ceiling.
Dropping those conditions turns trust into extra hands without taking time from anyone.

Conversely, an order takes 100 at 350. Lives clearly improve next round. J:69-79 requires 110 back at once.
The +80 cap gives 330 instead of 360. At 980 a nominal +80 gives only 20. Posting 80 breaks line 500.
Three losses of 100 capped at 150 must not later mend for half of 300.
At one unresolved loss per group per quarter, four quarters need 10,080 rows against 8,192.
An order's meal, burden and care baseline cannot fit in a single before value without another record.
No table specifies cleared cause sums. A full list must never refuse the fact that people went hungry.

**Repair.** Pay once for a named contested commitment, on verified delivery to the group that carried it.
Keep paid attendance, objections and the answer. Distinguish ordinary gains from reversals of actual losses.
Record applied amounts after caps, by affected group, with a persistent repair balance and before measures.
Preserve open causes, compact settled totals, and stress the unresolved maximum.
Specify which group's surplus can be held. With stock 100 and local need 90, at trust zero line 329 suggests 20 held,
J:85 at most 2 before its load cap. Keep held as a subset once. A missed need is no new reason to hide its own ration.

### 8. Age, skill and grievances can tell incompatible stories about the same people. High

Sections 2, 4, 5 and 9, 50-51, 99-106, 122-125, 263-265, 331-335, 352-354, 495-499.
One 25-year-old and one retiring adult have one trained fitter between them.
Swap which one is trained. age, crew and study stay identical. Next year one world has a fitter and the other none.
Two trades can also count one adult twice. Two source regions can each claim the same vacant home.
A group of 100 with two unresolved grievances each adds 200 followers if grievances are counted as persons.
An unanswered claim about land is not evidence that someone joined an armed band.
The rule cannot distinguish a complainant, a sympathiser and a recruit. This changes both hearings and the cost of force.

The measured kernel already violates a simpler invariant. kernel.ts:61 with 10,000 aged 89 counts 1,980 dead.
It retains all 10,000 when adding survivors from age 88. At 263 a fourth-quarter baby ages immediately under the written birth-then-age order.
Choose an explicit annual cohort convention and close the oldest bin with its survivors.
**Repair.** Partition available adults by primary deployment and retirement cohort. Grant destination places and absences once.
Reconcile residents, visitors, teachers, guards, dead and returnees. Unanswered causes may expose people to recruiting.
Count actual followers separately, once per person, with exits. Keep hearing deadlines and the eight-round correction clock
(C:62-63, brief 25:156). Line 354 promises discovery eventually and sets no deadline.

### 9. Settling can cancel the only useful site and reward a place for a project it cannot start. High

Sections 4 and 6, 241, 294, 372-390, 394-421. councils.ts:27-49,52-72.
Give an island demand for nine parts and no open route. Across the ocean stand twelve units of output.
At 90% the prototype counts 10.8 against nine and refuses local parts lines while that ratio lasts.
Break two distant units. At exactly nine it admits the same bid despite the closed sea. This fails locality test 6.
Even with open routes a top bidder with zero cement adds its full planned increment at 49.
Line 60 then builds zero. A second town with cement has already been refused.
Equal bids sort by region number at 48. Repeat one scarce replacement every round with equal requests and the same place wins every time.
A first choice worth one also beats a second choice worth 999 because line 47 subtracts a million per rank.
The toy doubles the current score of the previous choice when KEEP is two. A switch needs no recorded cause.
Line 52 counts A,B,A but misses A,B,C. It ignores idle rounds and divides by all region-rounds.

**Repair.** Settle against deliverable output at the required date. Limit accepted starts by materials, hands and committed routes.
Return failed bids to the queue. Compare live alternatives by actual gain and record displacement as a cause.
Use cumulative unmet need and stable draws on exact ties. Test renumbering separately from changing the map.
Eight one-edge passes also cannot price a ninth edge. For two missing inputs each worth 10 against a joint benefit of 10,
the simultaneous residual update sends both to zero, then back to 10. A lone input produces nothing.
Test tied limits and route length against a small exhaustive allocation before trusting a marginal hour.

**Matched comparison.** Run `node tools/engine-review/councils.ts 6` and `node tools/engine-review/councils.ts 16`.
Both take the heavy lock themselves, as does freight.ts. A+ gives A's shortages the same settlement and fallback pass as B.
B keeps its factor of two. Same map and starting draws, 160 rounds. These are invented floating-point economies.
Global is the toy's sum of positive excess hours per day divided by four after averaging everyone.
Local takes the positive part per region first and weights by population. Equal regions at three and five score zero globally
and half an hour locally each quarter before annualising. Local still hides differences within a region.

| Goods and method | Global | Local | Food missing % | Regions over four at finish | Picks changed by reversing tied region order |
|---|---|---|---|---|---|
| 6 A | 7.57-9.32 | 11.61-14.60 | 0.0164-0.0246 | 16-249 | no settlement |
| 6 A+ | 3.93-4.42 | 9.25-11.08 | 0.0174-0.0250 | 33-45 | 7,399-8,799 |
| 6 B | 3.52-3.72 | 5.12-5.44 | 0.0037-0.0080 | 20-27 | 1,389-1,489 |
| 16 A+ | 4.70 | 10.32 | 0.0744 | 29 | 8,185 |
| 16 B | 4.31 | 6.19 | 0.0344 | 15 | 1,915 |
| 16 B, shock | 4.36 | 6.63 | 0.0344 | 15 | 1,550 |
| 16 B, shock and bad books | 4.36 | 6.30 | 0.0344 | 22 | 1,578 |

Six goods use seeds 1-3, ranges shown. Sixteen uses seed 1 only. Ten synthetic inputs have producers and uses.
Each active line needs both currents, bounded locally. Harvest multipliers are 0.5, 1, 1.5 and 1.
Shock halves evening capacity and harvest in alternate regions in quarters 41-44.
Bad books also report 80% of stock to planners then, with honest reports again at 45.
Against the identical shock, picks differ in 0 regions in quarter 40, 28 in 41, 142 in 44, 93 in 52 and 268 in 160.
That is lasting path dependence. It does not establish lasting harm or failure to read the corrected books.

Giving A settlement closes 80-94% of the global gap to B on paired seeds. B still wins on local waiting and food.
On 16 goods B ends at 3.09 hours globally. Looking away still leaves 15 regions above four. A+ had 642 zero industrial starts, B none.
B reached pass 24 with progress 94 times. That alone cannot show a reachable want remained.
Tie flips count changed assignments over 50,400 region-rounds with each wish list held fixed. They prove row dependence, not who benefits.
This test retains the toy's 24-pass freight cap, current-round fertiliser and immediate access to new building materials.
It omits full trust dynamics, wire routing, group divisions and human interventions. Food missing is a quantity share, not a starvation count.

### 10. The freight timing measures a different rule and a smaller job. High on workload, medium on budget

Sections 5-7, 322-325, 426-459. kernel.ts:22-45, kernel.c:11-27.
Both stop at 24 searches per good and serve multiple destinations along one search tree.
With sources A and B of one each and demands X,Y,Z of one each, use one-way edges
AX 1, AY 2, BY 3, BZ 4. A feeds X. The stale tree still assigns Y to empty A. B feeds Z.
Restarting after X sends B to Y. Removing the cap alone does not recover the written order.

Run `node tools/engine-review/freight.ts`. Apple M1, 8 GB, Node 24.22.1, load averages 32.21 / 78.07 / 57.90
at both ends. Same 339 nodes, 900 stretches. Three warmups then 15 timed runs per case, alternating case order.
Median / worst ms, search only, copies excluded. These are workload changes. No speedup or platform extrapolation.

| Work before and after | Before | After | What changed |
|---|---|---|---|
| 16 goods, capped batches to uncapped batches | 10.307 / 10.693 | 10.287 / 10.762 | Same 280 searches, 4,773 loads and residual checksum 1446231010 |
| 16 goods, uncapped batches to nearest restart | 10.287 / 10.762 | 85.351 / 98.935 | 4,781 searches, 4,765 loads. Both move 149,680,574 t. Residual checksum changes to 1365393271. |
| Two flows as a proxy for noon and evening, batch to restart | 1.308 / 1.699 | 10.397 / 12.572 | 36 to 606 searches, before wire loss or dispatch. The latter exceeds the 2 ms allowance fivefold. |
| First good, one search to whole rebooking | 0.045 / 0.049 | 0.618 / 0.674 | 1 to 17 searches. One search is no bound for a command. |
| One hub, 314 sources of 100 t, 24 passes to uncapped | 0.625 / 0.840 | 9.255 / 12.407 | 2,400 to 31,400 t, 315 searches. One good alone misses the 4 ms turn. |

The 4,773 bookings exceed the 4,096 consignment rows at 98 by 677 if all are live. The next round may still have two-round loads.
Size by peak live bookings, test two waves, and reject an optional booking before promising it. Never drop a mandatory arrival.
The 32 bot trials and 1,500-turn catch-up inherit the choice of routing algorithm. Neither whole operation was timed.

**Repair.** Choose the service rule, then measure that exact path with return trips, losses, shared slots and reservations.
Split expensive work by a fixed count with saved continuation. No silent food cap. Compare final arrays and named deliveries.
Budget hash work explicitly. At speed 1, 600 turns contain 24 checkpoints.
At line 445's own estimate that is 24 times (0.2 + 24 times 0.1) = 62.4 ms before councils or close.
The listed low estimates already sum to 119.4 ms with this work. This is arithmetic on the budget, no wall-clock prediction.
The join needs transport too. A 4,544,700-byte block alone becomes 6,059,600 base64 bytes before the log
(src/net/game.ts:157-159). A one-second transfer needs over 48 Mbit/s before processing.

### 11. Several feedback loops have a limit in prose and no way to enforce it. High on missing rules, medium on trajectories

Sections 4-5, 280-296 and the lines below. These are one-step tests to run before tuning a forty-year curve.

| Loop line | Probe and consequence | Minimum rule |
|---|---|---|
| 280 savings | At 301 choose half speed on ten lines of 100. With all shares at 1,000, ran is 1,000 and made 1,000 instead of 500. The choice drops out. At zero demand share can divide by zero. | Include run and demand in the cap. Compute input needs from recipes, grant actual units and round once. |
| 281 parts | 274 ranks food before mending. Give the last part to a kitchen and a parts line at 300 can fall below the restart threshold. Small means half steel at 303, no stated parts saving. | Specify protected restart inputs and whether idle works can be repaired. |
| 282 coal | One coal train needs traction from the empty station it feeds. First priority generates no power. | Reserve black-start energy or show a dated outside rescue. |
| 283 office | At 343 ten two-hour tasks and twelve public hours leave eight to the office. No task list tells which four, who can object or who provided child care. | Attach hours and recall access to named acts before departure. |
| 284 hoarding | The fifth is bounded. At trust 0, stock 100, outside obligation 90, no local need, only 80 reported. A broken promise keeps trust at zero. | Specify access to the hidden surplus and a feasible repair, as in finding 7. |
| 285 help | Ten routine meetings reach two shifts. No decay or further threshold after 750. | Link the shift to a live commitment and charge that group's week. |
| 286 bands | At 352 a band with one round of stores, no door and no new grievance has no specified debit. Its follower count stays fixed. | Debit rations, date dispersal and disarmament separately. |
| 287 force | Raising a force uses 2,000 hands against 400 for guard at 353. Neither figure says whose land, custody or error opens a cause. | Record an act, a hearing and a remedy. Test when guarding protects people and when it recruits. |
| 288 cooling | At 317 start with 300 hot minutes. One degree gives 480 additive or 537 compounded, past the row cap. Nothing maps either to evening demand. | Define a bounded exposure response, cooling load and unmet heat after dispatch. |
| 289 wells | At 313 start 5, rain 1, pump 9. The formula gives -3. Clamping after irrigation gives three free units. | Grant six before harvest, charge depth and post actual recharge. |
| 290 fire | Equal cover can mean new trees or mature forest. One cover scalar cannot time a 20-year return or price the next fire. | Keep burn cohorts and biomass, cap each burn by living mass. |
| 291 reports | At 214 and 356 a dry well is filled from last year. reported holds only stock and lines. C reads actual ground and stock directly. | Add dated well reports, restrict planning reads and schedule the hand audit. |
| 292 skill | At 356 full use saves hours with no skill transition. Skill 200 and 1,000 can give the same saving. | Specify practice loss, supervised teaching, the floor and its effect on checking. |
| 293 moves | At 332 two equal destinations each with gap equal to the constant can each request all 100 eligible adults. | Match once at both ends and carry unfilled requests. |
| 294 herding | A cut-off island loses its project every round. | Settle by dated reachability, finding 9. |
| 295 sowing | At 311 tonnes of grain and thousands of chips cannot be subtracted. Even a normalised surplus of 100 gives +25 per adjustment. From 500 two adjustments reach 550. | Compare fulfilment of agreed bundles. State the season and the surplus needed for recovery. |
| 296 custom | At 349 no example anywhere means no first adopter even after 12 rounds. Line 373 reserves the start to a seat but gives it no pilot rule. | Permit a locally agreed trial to supply the first example. |

**Missing loops.** Success creates more business for offices (C:210-211). Give the same governing hours to ten then twenty live projects.
If tasks never increase, capture via expansion disappears. Capture should also be able to seed a new armed core (brief 25:65,200).
Make the custody of arms and failed recall observable. A second loop runs through the books.
An optimistic draft books a nonexistent shipment, a missed pledge lowers trust, more is hidden, and the next draft fills the gap.
A physical yard check must cancel affected reservations, tell the receiver and name the error before a fresh promise.

### 12. Several quantities change unit between systems. High

Sections 2, 5 and 9, 86-94, 301-319, 329-359, 494-500. Small input checks follow. The last column gives the fix or control.

| Rule | Worked test and effect | Make explicit |
|---|---|---|
| W wear, 303 | With life 80, losing a fraction of remaining repair leaves about 366 after 80 runs. Losing 1/80 of full repair stops after 57. | Specify which base, utilisation and idle wear. |
| B costs, 306 | 60 square metres cost 9,900 kg cement and 3,240 kg steel. Ten separately floored homes consume 90 t and 30 t against 99 t and 32.4 t. | Book kg by project, pool only identical material. |
| L yield, 310 | 1,000 ha at 4 t/ha, soil 800,000 millionths, full water and will, no fertiliser, +1 degree maize, 90% retained gives 1,733.472 t. Reading soil as thousandths inflates it a thousandfold. | Specify conversion and that loss is retention. Define the yield year and season. |
| K carbon, 316 | Dig 58 t coal and store it. No CO2 yet. Burn it later for 110 t CO2. Line 497 has no unburnt fuel term if digging counts, no explicit sink flows or embedded carbon origin for traded steel. | Separate fuel inventory, net emitted CO2 for heat and physical transfers among reservoirs. Carry embodied emissions by lot for final use. |
| E storage, 319 | Charge 100 MWh. A battery returns 85, a lake 72 to 78. Only a lake has a state cell. | Specify capacity, charge, discharge, loss and whether batteries empty by dusk. |
| N manual work, 340 | Four missed services at three hours cost twelve hours. With six safe hours left only two can be covered. | Grant the two at H before counting delivery. Mark which services have no manual substitute. |
| M, 356 | 100 office hours, use 500, quality 800 gives 40 h. Ten gaps at that use and checking 600 hide two. Raw products give 40 million and two million. | Scale both factors. Cap robot substitution by suitable work. Debit fitters as people times hours. Require a human signer and appeal for personal decisions (C:416). |
| V, 359 | At 1/200 the failure threshold is 5,000 in a million. Three neutral 1,000 factors must leave it there. Multiplying raw makes failure certain. A repaired dam gives 500. | Normalise at each factor and bound odds. Use one maker key for common faults, not independent place draws. |

### 13. The build proves that a world runs before it tests why a player should intervene. High

Sections 6, 9-10, 372-373, 410-423, 511, 536-547. C:456-485, 545-563.
A council can already send surplus, ask for goods and answer the unattended card.
If today's only issue is a spare and one open path, signing the same shipment changes nothing.
Brief 23:8-11 measured 1.4% then 7% less waiting with talk, short of 10%. C:478-485 reports the calendar still competes.
Waiting for step 5 to test this risks rebuilding the command, report, settlement and preview interfaces after the first globe.

**One decision to test now.** A donor has one idle pump and one departure. Its neighbour has one fitter. East can save 100 hours now.
West can save 160 only if its neighbour releases the fitter before harvest, otherwise 40.
A binding yes switches the best move from East to West. A one-hour change does not.
Show the local refusal, the alternative lost at the pin, the actual hours by group and the cause if it failed.
Without a real veto and a dated counteroffer this collapses back to sorting projects.
A council cannot offer this transfer under 373. Test both answers, then let the players stand aside for five years.

**Repair the order.** Before step 0 write the passing and failing years, ownership phases, pin trace and comparison measures.
In step 0 run a nonempty disputed turn through two peers, save mid-opening and resume under a new host.
In step 1 keep all 20 systems, with one real path through each, and try the pump dispute on 16 regions.
Run C tests 1-3, 5, 8, 11 and 13 then, alongside an exhaustive small oracle. Compare a calendar, silence, councils, bots and responding seats.
Keep the 25% waiting and 10% talk marks fixed. Repeat at 315 before deepening or tuning.
Step 2 covers only council tests 1-6. Assign 7-9 explicitly, including the hidden-book recovery test and unseen seeds.
A ten-year play in step 3 cannot establish the 2050 margin or 2070 finish.

Do not gate every link on changing 16 of 160 choices. A five-year Congress has eight scheduled turns.
A rare court remedy or last appeal can decide the game once. Test these on eligible disputes and count prevented harms.
Candidates for noise include festivals changing with heat (211) with no festival state, and a forecast warning (224)
that arrives after orders are frozen. Require a changed action before its pin or leave it in the account.

## What I tried to break and could not

- The layout has 72 tables and 1,136,175 cells before the header. Its name and reader checks pass.
  The stated two-factor product is below 2^52. A 315-region sum of 2 billion per good fits two base-billion words.
- The narrow freight proof at 323 works on fixed positive integral capacities, complete searches and no reversals.
  Each augmentation exhausts a source, sink or directed arc. With 315 source-or-sink nodes and 1,800 arcs that is at most 2,115 loads.
- The heat coefficient at 316 gives +0.45 degrees per 1,000 Gt CO2. With unchanged methane and haze this gives 1.95.
  Dropping the haze target to zero first adds 0.020 degrees. The fast path in brief 21:145-154, linearly interpolated
  each quarter, gives 1.706 in 2040, peak 1.748 and 1.663 at the end against 1.691 five years earlier.
  Net emissions are negative then. The global climate tests can coincide. Regional repair still needs proof.
- The four-hour estimate at 336 nearly adds up. Taking half of 37, 44 and 85 from 243 leaves 160 minutes per person,
  or 208 per adult at 77%. Only 32 minutes remain for additional duties. Brief 19:112-125 and 19c:124 use distinct categories.
  The 94 at 523 includes paid work (21b:109). Do not add all 94 to 158. A mean cannot prove the longest group's day.
- At 16 hours daily and four hours per repair, 1,000 robots require 46.72 or 4.672 fitter-years of 1,000 hours
  at 500 or 5,000 hours between failures (19c:50,190). Rounding up gives 47 and 5.
- Host-only bots are compatible with replay. src/net/game.ts:97-105,137-145 logs acts and reuses them without asking bots again.

## What I did not check

No production campaign exists. I did not prove a winning road, a universal cheap plan, real council quality, player enjoyment,
the no-hall guarantee, eight-round recovery in the full model, or all 242 link removals.
I did not validate opening data, licences, mortality schedules, external research or climate science.
No Windows, Electron, browser, live multiplayer, GPU, native compiler parity, full worker or end-to-end join measurement.
I left src/ and tests/ alone and skipped the repository typecheck, test and build gates as authorised.

## Second pass

**No to step 0 as written.** Its grant, save format and required verdict fixtures still have conflicting answers.
Lines below refer to ENGINE.md at 4689b97. T means ENGINE-TABLES.md. C means CAMPAIGN.md.
Run `node tools/engine-review/second-pass.ts`. It copies round.ts:85-100. The other traces model the written rules.
High means a contradiction or counterexample. Medium means a permitted reading or a sensitivity test.

### Blockers before step 0

**1. A train can arrive before it has permission to run. High.** Sections 4-5, 207-215, 223, 239-245, 258, 344. T:132-137.
A rank 3 steel train leaves at tick 50 and arrives at 90. At closing one MWh remains.
A rank 1 clinic and traction ask for one each. The grant gives 1 and 0. No later refusal can undo the delivery.
If the train had priority through an earlier reservation, the clinic gets zero instead. The two rules give opposite answers.
The same problem lets a fuel train bring the coal that generates its own traction.
Reserve a complete trip before its pin, including crew minutes, energy and the return.
Charge it once on departure. Subtract committed inputs from closing supply. Do not ask again.
Test a failed departure and a successful one through the same close. A refused trip must never earn a receipt.

**2. Rank zero can spend drinking water for a mill, or reserve hands for power nobody can use. High.**
Section 4, 215-230, section 5, 294, 316. The grant only subtracts. It never produces current or releases a grant.
One unit of water can cool a station for one MWh or supply drinking water. Only a rank 5 mill wants current.
The station takes the water at rank 0. Drinking gets zero. The mill runs. Even a perfect refund of unused fuel cannot help.
Now give one available worker to a generator and a powered kitchen needing one worker each. A manual meal needs just that worker.
The provisional order gives generator 1, kitchen 0, manual 0. With no storage, export or other demand,
generation must equal kitchen use. The only feasible powered pair is 0,0. Repeating the same asks stalls forever.
round.ts:91-99 never increases availability. Its second pass cannot revive an infeasible unit.
Make generation and wire use conditional parts of the consuming claim at its rank. Keep a bounded restart reserve apart.
Commit only complete bundles. Generate manual replacements after actual rank 1 awards, before rank 3.

**3. The message schedule has impossible deliveries and the save omits decisions still in force. High.**
Sections 4, 210-213, 235-239, 247-270 and 9.3, 558-561. T:10-11, 31-32, 85-94, 159, 174-183, 195, 212.
- Reaction judges before offices and Congress. Both send it a same-close word afterwards. Move the receiver or date the effect.
  Blows creates losses payable now under 235, next opening under T:91. A flood taking 3 of 10 leaves either 7 or 10 for Books.
  Give opening damage its own immediate posting before Books. Let Books read actual stock and wells there only.
  T:212 forbids both reads and no message supplies them. A first hand count cannot distinguish a full yard from an empty one.
- Two equal loads for different pledges take parallel routes through North and South. Swap their paths.
  Same endpoints, pins, amounts, arrival dates and aggregate track usage. Save after closing. North washes out at opening.
  Which pledge waits? No consignment field says. Keep route and progress, or specify an exact reconstruction from the log.
- With A and B equally entitled to the last set, fixed draws 17 and 42 give A in either lobby order, taking lower first.
  Add a joint request. One seat sends Y then X for separate sets. A second asks for both. Give X rank 1, joint rank 3 and Y rank 5.
  Sending order puts Y before X under 264. This cycle survives any draw. Resolve each connected conflict together by one total key.
- Commands at closing run after Prove, though acts are Play-only. A mandate accepted then can miss that turn's hash.
  Fix one boundary for commands, then hash. A bot due at 250 uses the picture at 100. A save or migration at 180
  after a new offer at 150 must reconstruct 100 or explicitly replan on every path. A full log can do this. A fresh picture cannot.
  Include a fast turn crossing a bot point and Ready crossing all four in the pin trace.

**4. Legal values do not fit the block. High on widths, medium on peak rows.** Sections 2 and 10, 94-107, 589. T:11-19, 35-48.
A yard can hold 2 trillion kg. One site for 220,000 homes of 60 square metres takes 2,178,000,000 kg of cement.
That exceeds signed Int32 in both the single report cell and a project's delivered amount if kept in kg.
The listed project fields already need 17 cells in a row of 16, even packing all four answers together.
Held tonnes cannot encode 200 kg held from a 1,000 kg surplus. A chip is a piece in stock but pledges say kg.
Study keeps thousand hours. One pupil learning 90 hours loses the whole quarter if floored. Keep exact minutes.
Use matching two-word units end to end or prove smaller caps and split before admission. Define packing in the layout.
One held adjustment per region and good makes 5,040 late messages for 4,096 slots before any raid.
Use fixed per-cell deltas for these facts. Prove the remaining bound. A full list cannot erase a loss.
At 308 let the sole adult be a fitter ageing across a band. A fifteenth rounds to zero. The old band now has one fitter and no adult.
Move crews with the actual cohort crossing, including deaths. Keep trade by group for 517. T:35 distinguishes sex but loses town and standing.

**5. Two required verdict fixtures have no distinguishing evidence. High.** Sections 9.1 and 10, 510-525, 563, 589. T:76-80, 160, 196.
- Compare a dormant power ending on December's last tick with one ending in January. Neither compels anybody.
  Q sends identical acts, free rules and participation. Neither the open power nor the reason for ending reaches Z.
  Line 521 demands opposite results. Send active powers at year end and a count of improper endings. Test both.
- Of 1,000 adults, 25 vote each quarter. Rotate the names and 100 took a turn. Repeat the same 25 and only 25 did.
  The four counts and proposals match. Keep a yearly count of distinct participants via a rotation roster,
  carrying participation through moves. Give credit once per person. Do not substitute a count of meetings.
Write these distinctions into the eleven pairs before generating the block. A failed-quarter bit merely records a decision.

### What may wait until step 1 or later

**Exact zeros, medium.** At 527 let p be the chance at least one person still lacks a basic service in a region-quarter
after relief. Assume independent region-quarters for this sensitivity test. A clean year has probability (1-p)^(4 x regions).
At p = 0.005 that is 72.56% on 16 regions and 0.181% on 315. In ten otherwise eligible years the latter gives only 1.79%
for even one clean year. At p = 0.001 it gives 96.43%. These are conditional counts, not estimated disaster rates.
No impossibility follows. Keep zero. Test 315 early with paired shocks and a fully provisioned plan. If unavoidable misses persist,
give players a costed emergency response inside the affected month. Never let late relief erase an actual missed month.
Save the monthly balance too. Deliver 90 rations on day 1 or day 89. The closing yard can look identical.
T:32 keeps the arrival date only while that row exists. Retain receipts through Prove or accumulate dated deficits at each month end.

**Finding 5, mixed. High.** Sections 5, 297-304, 432, 641. Stretch pools can wait for detailed timetables. Deadlines cannot.
With four days left, unit sources A,B and wants X,Y, travel days AX 1, AY 4, BX 4, BY 5, ample room.
Least total days chooses 1+5. One arrives in time. The 4+4 pairing feeds both. Maximise timely coverage before tonne-days.
One set on a two-day stretch makes 18 round trips in 90 days. With ten single-track paths shared both ways,
302 permits ten loaded trips but only five can return empty. On double track do not give the same 18 cycles to each direction.
Debit occupied paths on both legs and one shared set budget. More detailed timetables can follow a failed test.
At tick 301 release the last slot while an equal-rank claim waits. At 302 a favoured partner takes it under 304.
Repeat after every second booking and the queue can lose 160 times. Refill from the standing queue first as C:274 requires.

**Findings 9 and 10, high.** Keeping S provisional and dropping nearest-first restarts are reasonable (418-425, 645-646).
S+ trades more missing food for less waiting. But councils.ts:269-282 gives each good fresh room.
One bridge with one slot can justify both a steel site and a parts site. Use shared capacity as actual carriage does at 374.
Batching is now the stated rule. The checkpoint benchmark still omits head and stock despite ticks changing both
(round.ts:142-144, T:10-12,135). It hashes only the subset. Compare a full hash with recombined cached table hashes after delivery.

**The game gate, medium.** Section 10, 598-604. Give one seat a signal telling it which route is open. Its sole useful reply
reveals that route at no cost. Over two complementary worlds any fixed calendar guesses wrong half the time.
At 40 hours of waiting a year plus 20 per mistake, the automatic reply averages 1,600 versus 2,000 over forty years.
That clears both margins. Flip the signal in ten years and the best route changes in a quarter of years. A one-hour change does nothing.
Even the pump's 100 versus 160 or 40 can be answered mechanically if the fitter has no competing job.
The other tests constrain outcomes and variety, but three viable builds can all use the same automatic reply.
Add a truthful automatic exchange with the same information, acts and time. Require a recurring dispute where both sides
have viable alternatives and changing the sender's cost changes the agreement. Four seats cannot establish the ten-seat result.

### What holds

High confidence on the isolated grant. With demand for 100 MWh, 58,000 kg goes to power and none to steel.
Two towns asking 80 each of 100 receive 50 each. The single contested set and a simple boundary save also work.
Save next=open, 10 in stock and one late raid for 3. Both uninterrupted and restored traces consume it once and leave 7.
These are small traces. No live peers, campaign win, timing run or repository gates were run in this pass.
