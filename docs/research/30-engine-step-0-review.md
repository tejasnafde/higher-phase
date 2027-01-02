# Step 0 review, 2 January 2027

I found 8 blockers, 17 issues to fix and 3 notes at b299ccc. Fix the blockers before attaching the twenty systems.
Paths below start at `src/engine/`. The examples are in `tests/engine/review.test.ts`.
A blocker changes an ordinary decision, breaks a resource limit or can stop or corrupt a turn.
The notes concern interfaces and extreme inputs that the trial world does not generate.

## Blockers

1. **Equal shares can go entirely to one claim.** grant.ts:75-78,143.
   Two claims need three units each and there are two in store. They get 2 and 0.
   Each is entitled to exactly one before priority matters. The engine and its old twin both truncate 1/3 to 333 thousandths.
   Compare whole units against the exact ratio, using `mulDivRem` for large products.

2. **One trip spends downstream water twice.** trip.ts:137-148.
   A drains into B. Each has one water. Noon traction takes one at A, evening one at B.
   The train is accepted with two reserved at B. It must be refused with nothing reserved.
   Expand the river and sum by region and thing once per fare before checking, holding or charging it.

3. **A refused load can leave goods promised.** trip.ts:178-184, block.ts:90-99.
   Reserve one tonne of steel, then ask for 2 trillion kg of grain on the same single slot.
   Writing 2,000,000,001 tonnes throws before the capacity test. The grain stays promised.
   Refuse the grain and keep just the steel. Check room before writing and unwind the undo log on exceptions too.

4. **Food is routed against the wrong deadline.** trip.ts:386-395,375.
   A and D have three rations each. B and C need one each month. AB, AC, DB, DC take 1, 29, 29, 31 days.
   The search accepts 1+31 as timely against 90 days. C misses month one. Both can eat via 29+29.
   Pass each want's actual due tick into timely, including departure and leg rounding. This case needs no crowded routes.

5. **A shipment to oneself fulfils another seat's pledge.** acts.ts:103-116, trip.ts:295.
   West offers East 1,000 kg of steel at B. East agrees. West sends it to its own C against that row.
   The pledge records 1,000 arrived. It should record zero and reject the send.
   Check destination ownership against the receiver and keep the promised endpoints to check the named place.

6. **Bot orders survive loss of the seat.** turn.ts:73-76,89-92.
   Give East to a player at tick 1, then supply East's old speed 4 at 150. The next tick is 154 instead of 151.
   A bot can also change West from player to bot. Apply the picture and live seat checks to supplied orders too.
   Reject control parts from bots and confine each local bot's output to its own seat.

7. **A fractional good stops a turn.** acts.ts:64-65,101, turn.ts:76.
   A send of good 0.5 to B throws on want row 16.5 during ranking, after work has run.
   Return a refusal. Use the same whole-number guard before reading a want as before sending.

8. **A damaged picture becomes live state.** save.ts:33-45.
   In a valid save change steel's low word from 1,000 to -1. Loading succeeds with negative stock.
   Refuse it and leave the live session intact. Check the payload for corruption and validate column bounds,
   canonical word pairs, clock, list and route invariants before replay. Length alone only detects truncation.

## Should fix

1. **Zero costs still compete.** grant.ts:104-108,142.
   Two claims for two share two. Add a zero water cost to the second and a third claim for one unavailable water.
   Result 2,0,0 instead of 1,1,0. Skip zero amounts before adding a resource or marking its source.

2. **Large exact halves shrink.** grant.ts:78.
   Two asks of 100 million units at 100,000 minutes each, 10 trillion minutes free.
   Result 50,100,000 and 49,900,000 instead of 50 million apiece. Even 500 thousandths is exact here.
   Remove the approximate division by 1,024 when implementing blocker 1.

3. **Hand work is ordered while its need is zero.** round.ts:163,178-179,250.
   Two services fail for lack of power. One minute can replace one unit. Swap the shortages 1 and 2.
   Meals win twice. The one short by two should win each time. Order rank 2 after filling its units.

4. **Last round's protection stops the next booking.** trip.ts:83, whole.ts:27-28.
   200 million adults have 12 trillion minutes. After a clinic uses 10 trillion, a one-minute steel trip throws
   on multiplying by 1,100. It should fit above 11 trillion protected. Use exact multiply-divide or add a floored tenth.

5. **A mill can run into a full yard.** round.ts:160,201.
   A mill with one minute makes one kg of steel beside 2 trillion kg already stored. Post throws.
   Reserve output space in Grant so the mill runs zero units and spends nothing when storage is full.

6. **A stopped set can be sent out again.** trip.ts:127-128,276-277,329-338.
   Stop a one-day train at 594 until absolute tick 690. Next opening offers 29 cycles despite at least 13 days stopped.
   On a ten-day line, stop at 540 until 1,020. At reopening a fresh trip is accepted with only 27 days left
   and about 20 already owed. Refuse it. Extend occupied set-days through stops, once per shared trip.

7. **The queue misses a reopening.** trip.ts:305-322, round.ts:122-124.
   Shut a booked bridge at 40 until 301. B is waiting. A fresh equal-rank request to C at 302 gets all 2 million kg.
   B should get it. Trigger queue service when the line becomes usable, before the next act.

8. **Chip counts are compared with kilograms.** trip.ts:365-375, acts.ts:158.
   B needs 10 million fine chips from A on one 2,080 t train. Automatic booking sends only 4,155,000 over two bookings.
   All 20 t fit. Convert free tonnes to each good's units for searches and displacement tests, as reserve does.

9. **A row number decides displacement.** trip.ts:430-432.
   Two equal steel loads to B then C fill two paths. A grain load needs one. Reversing region rows changes
   which load is pushed out. C came last in both. Keep booking order for equal ranks and use stable names for ties.

10. **Conflicting duplicates are order dependent.** acts.ts:56,71-77.
    Same seat and number, speed 4 and speed 9. Reversing the packets gives ticks 4 and 9.
    Reject both conflicting acts before sorting. Identical repeats can still count once.

11. **Minus one buys pledge priority.** acts.ts:65,103-108.
    A send with pledge -1 is ranked as promised, then accepted without any pledge.
    Refuse the bad row. Validate the supplied index before adding one or using it for rank.

12. **The replay log borrows the caller's array.** turn.ts:79.
    Play speed 4 after opening and empty the input array. Restoring a save loses the change and alters the hash.
    Preserve the executed turn. Copy both lists and their parts on entry to the log.

13. **A missing log field causes new bot decisions.** save.ts:37-44, turn.ts:73.
    Rename `bots` to `lost` in the tick 600 log. Restore asks the bot once instead of rejecting the missing record.
    Require arrays for both lists and validate each replay turn before passing it to step.

14. **Equal checkpoints can hide different bot inputs.** index.ts:53, turn.ts:83,91.
    West is ready at opening on just one peer. At tick 1 West and South both say ready on both peers.
    Live hashes both read 3307182402. A bot that reads West's earlier readiness issues speed 4 on just one new host.
    Include a cached digest of the bot picture in the session comparison. The live block alone is identical.

15. **Incomplete needs evidence can win or cancel a loss.** goals.ts:124,168-171.
    Remove all eight counts from the only populated group in a winning world. It still wins.
    With seven hungry quarters and [50,0] of 100, the absent third month makes the maximum NaN and resets hunger.
    Require eight counts per group. A known half hungry already proves the eighth failure.

16. **The five-year baseline can be absent.** goals.ts:152-158.
    Delete the sixth year end and a win still passes. In year five a zero spare slot lets 499,999 pass
    against opening soil 500,000. Use opening in year five. Require both dated readings thereafter.

17. **An old pass survives contrary evidence.** goals.ts:163-176.
    Judge a passing December again with one missed person. Needs is breached but still has 15 and the game wins.
    Mask the previous bits to quarters strictly before this one. Tie the standing to the year when validating saves.

## Notes

1. **The track field is narrower than the formula.** layout.ts:49, trip.ts:127.
   One day, 34,000 sets and crews, 1,000,001 double-track paths. Opening throws instead of recording
   1,000,001 trips. Either reject impossible data when building the world or widen the trip and tonne fields together.

2. **A ledger sum can hide one kg.** post.ts:137-138.
   2,300 sites hold 4.6 quadrillion kg of steel. Set made to the same amount, used to one less.
   Balance succeeds despite one missing kg. Use BigInt for the final sums or stop at an unsafe intermediate.
   This is a constructed field-limit test. I did not reach that flow through ordinary play.

3. **The last bot list disappears at a picture boundary.** turn.ts:78-85, save.ts:20,44.
   Save after a speed order by the bot at 150 and restore. `acted` is empty instead of that last list.
   Keep the list with the picture if consumers can read it after loading. The next turn still agrees.

## Two readings for the owner

**Opened damaged.** Mark each region's soil, wells and cover separately in 2030 if it falls below the local level needed to sustain use without further loss.
Keep those marks fixed so later damage cannot change who counts, and a naturally dry place need not become wetter to qualify.

**Hunger.** Take the largest of the three monthly world totals and count that quarter once if at least half the people missed food in that month.
This catches a widespread failure even if supplies arrive later, without adding people who went hungry in different months as if they had all missed the same meal.

## What I tried and could not break

- I wrote the grant answer before reading the old twin's algorithm. It builds a bill per unit,
  tests each whole unit by cross multiplication, then pays for leftovers one at a time in the supplied tie order.
  It follows section 13 when one region advances its noon or evening source. It makes no search for a better pair.
  In seeds 1 to 5,000, **499 worlds differed** in awards or remaining resources. Each has three regions and two tributaries.
  The generator varies supplies, noon and evening demand, ties, zero amounts and priority order.
  Restrict the same seeds to positive listed costs and zero to two requested units, so halves are exact.
  **All 5,000 controls agreed.** The two small cases isolate rounding and zero costs. I did not classify all 499.
- At 0, 300, 450, 599 and 600 I tried a trip costing five minutes, one wire unit and two kg of remote coal.
  The first four bookings charged once, even across the close. The last was refused without a debit.
  I found no ordinary duplication of goods, fuel, wire room or hands in these traces.
- A guest, an uninterrupted host and a fresh host from a save agreed before and after opening, ordinary play,
  all four bot points and closing. A bot packet at 151 was refused without advancing the clock.
  I found no play write outside PLAY by inspection or by comparing the other tables at the turn boundaries.
  Cached and whole hashes agreed. Ten stock transfers around the two-word carry, Int32 and yard limits had distinct hashes.
- With complete evidence, one person missed in any of eight slots, one voter short and one excess minute in a
  product above 2^53 all counted. The incomplete arrays and repeated December are direct calls to judge.
  I did not see those shapes in a normal closing. Fixed columns alone cannot distinguish zero from a missing report.

## Limits

I tested Node on this Mac, in one process. I did not test Windows, browser, Electron, workers, real network timing,
the twenty unwritten systems or a full campaign win. I used selected damaged bytes and orders, not exhaustive fuzzing.
I ran no benchmarks, build or tests outside tests/engine. The shared lock covered installation and each run.
All 33 examples failed first as ordinary tests. With those marked `it.fails`, `corepack pnpm test tests/engine`
gave 141 passes, 33 expected failures and one skipped benchmark. `corepack pnpm typecheck` passed.
