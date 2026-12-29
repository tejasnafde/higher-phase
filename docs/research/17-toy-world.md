# 17. The toy world: does the theory of the campaign hold as a game?

**How to read this.** Everything here is measured in a small numeric model, `tools/toy-world/`. 77 of its 87 figures are
invented and 10 are sourced (some only for one seat of ten). So the numbers show how the *structure* of `docs/CAMPAIGN.md`,
version two, behaves. They are not forecasts, and they do not test the politics or the history. Run on 2026-12-29 and 30.

## Verdict
1. **Test 1 fails. One recipe is as good as a careful player.** Eight five-year plans, written before the game and never
   changed, give a longest day of 3.57 hours in the middle game of 40 unseen worlds. A player who looks every round gets
   3.61. Half an hour was asked.
2. **No single invented figure decides this.** With each of the 77 moved a third up and a third down, none turns test 1
   into a pass that survives a proper search.
3. **What reacting buys is insurance.** In 7 of 40 worlds the blind plan ends half an hour or more behind. The careful player
   never ends that far behind the plan.
4. **Of the three cures, only blows that last and differ help.** They open a gap of 0.30 hours. Sharper dependence between
   places and scarce parts and carriage do not.
5. **Two of eleven tests pass, eight fail, and one of the two passes nearly by definition** (see 8 and 11 below).
6. **The main cause is probably that every road ends in the same place.** The goals say what must stand everywhere, so all
   good players build the same world. Their works differ in 4 percent of places. The test asks for a third.

## What was built
| Part | What is in it |
|---|---|
| World | Ten seats, ten branches of works, five stored goods, power and freight room used in the round they are made, water, soil, one stock of carbon room. 160 rounds |
| People | Children, adults, old. Six groups in each seat (town, country, kept out of trades; women, men), paid and unpaid hours |
| Work | Kits with one purpose and one place, sites that give nothing until finished, crews who must be taught, wear, spare parts that fail slowly |
| Links | Track and sea, wire, air and water, people, promises. Each has a delay and a limit, and can be cut |
| Who pays | A reserve, then hours by hand, then a need unmet. Trust falls if nobody asked |
| Rule | Councils need free hours. What they do not cover makes an office grow. Comfortable seats may guard their own. Bands feed on landlessness, hunger and broken trust |
| Opening | Spare homes and idle plant are shared out in year one. The drain stops in round one, at 52 percent of the core's own hours (brief 03) |
| Moving plant | Named crews take works down, they travel, and are put up again. Asked, the town may refuse, and its crew goes along. Ordered, trust falls and the crew stays |
| Every day | Councils run the works, send goods in common, refuse kits they cannot use or put up, and choose what to teach. All players have the same councils |

Whole numbers, one seeded generator, all blows thrown before the game so that every player meets the same ones. A check in
`tests/toy-world/` plays each game twice, and balances people, works, goods and hours every round.

**The search.** A schedule sets 1,609 numbers: for each five years the share of kits for every seat and branch, four kinds
of hours in every seat, stores, teachers, plant to move, coal to shut. It was tuned on 12 worlds, 20,003 games and 1,956
schedules, from 60 starts. The careful player has 15 numbers and got 2,009 games. Judging used 40 other worlds. More search
can only help the schedule, so it cannot rescue test 1.

## The eleven tests, base world
| | Test | Verdict | The number behind it |
|---|---|---|---|
| 1 | No recipe | **Fail** | Schedule 3.57 h, player 3.61 h (middle game). On average 3.78 and 3.63. A player who also tries ten choices in the head each spring, ten years ahead: 3.49. Best gap that holds both ways 0.10 h, asked 0.50 |
| 2 | Several roads | **Fail** | No leaning wins half its games; the best win 10 percent. Seven of nine reach four hours in the middle game, but the two furthest apart differ in 4 percent of their works. "All for machines" and "all for today" never win, as wished |
| 3 | The limit moves | **Fail** | In 7 won games the world's limit moved 0.6 times. It is nearly always machine shops. Inside one seat, 1.1 times |
| 4 | Every link matters | **Fail** | Cutting it changes the year's best choice in: track 62 percent, people 42, wire 36, promises 23, **air and water 5** (asked 10) |
| 5 | A blow is felt far away | **Fail** | Travels, but stores do not halve it. Chip line lost in the Pacific Arc: felt in 5.5 other seats, 1.0 with the track cut. Line down in China: 7.9 seats. A drought in North America: none |
| 6 | Every group ends better | **Fail** | True in 68 percent of games. The losers are in North America and Europe, which start with the shortest days. Longer than at the opening at 16 percent of the five-year checks |
| 7 | Helping right, never free | **Fail** | It is free here: the core's needs take 0.23 h *less* while it helps. It is hardly needed either: 0.01 h at the end. Seats that keep 90 percent of kits at home end 0.65 h worse on average and never win. Giving everything in the first ten years lost 5 of 7 wins |
| 8 | Hands off loses | **Pass** | Councils alone win nothing. Longest day 15 h if the game were not broken off |
| 9 | No dull year | **Fail** | In 25 percent of years the best and second-best choice differ by less than half a minute of the day |
| 10 | A way back | **Fail** | No wins after ten bad years. After hands off the later player still reaches 4.50 h, after "all for today" 5.76, after "all for machines" the game is lost |
| 11 | No win over tired people | **Pass** | Nine wins, none with a group above eight hours or a council short of hours. Nearly by definition: winning asks for four hours and working councils |

"Middle game" is the median. It is shown because a few collapsed games can move an average by an hour.

**A warning about the wins.** The careful player wins only 18 percent. How often anybody wins is set by the pace, and I set
the pace. Tests 2, 3, 10 and 11 lean on it, so trust their verdicts less than those of 1, 4, 7 and 9.

## The three cures, one at a time
Each cure had its own search of about 20,000 games for the schedule and 2,000 for the player.

| World | Schedule, h | Player, h | Best gap that holds both ways, h | Player wins | What it did |
|---|---|---|---|---|---|
| Base | 3.57 | 3.61 | 0.10 | 18% | |
| Sharper dependence: each kind of kit made in two or three seats only, twice the spare parts | 3.61 | 3.65 | 0.02 | 25% | Nothing for test 1. The limit moves more (2.5 times) |
| Scarcity: parts down 40 percent, freight room down 30 | 4.07 | 4.41 | -0.23 | 0% | Worse. Lives are longer, and the recipe is *better* than the player |
| Blows: a third harder, four long disasters, openings twice as varied | 4.57 | 4.08 | 0.30 | 0% | The only one that helps. More than half of what was asked |
| All three | 6.87 | 7.40 | none | 0% | Too hard for anybody |

Hours are of the middle game. **Why scarcity does not help:** a shortage that is the same in every world is a fact, and a
recipe can be written around a fact. Only what differs from world to world must be looked at.

## The two endings
| | All goals held together for ten years | Each goal on its own clock |
|---|---|---|
| Games won by the careful player | 3% (one game) | 18% (seven games) |
| Year of the win | 39 | 38.7 |
| Rounds of a won game with no decision of weight | 24 of 156 | 38 of 155 |
| The same, in the last ten years | 4 of 40 | 6 of 40 |

- **Own clocks make the game winnable, not shorter.** The three hard goals (needs free, four hours, even seats) all
  begin to hold in years 28 and 29, because the same works meet them. So the picture of free food proving itself from year 12 did not appear.
- **In 29 percent of those wins a goal already proved no longer holds in year forty.** The theory must say if that matters.
- **The quiet last decade did not appear in either.** That may be due to the late win. One game is too few to judge the first ending.

I read "own clock" as: every goal holds for ten years, except the last, which needs five. A lapse of up to three rounds
stops a clock and does not reset it. Without that, one flood undid ten years.

## What flips the verdicts
Each invented figure was moved a third up and down, both sides adapted briefly, and the tests ran again in 10 worlds.

- **Test 1: nothing, after a second look.** In the quick sweep 15 of 154 settings flipped it to a pass: adults, opening works, rail,
  steel works and machine shops, power used, output of steel, chips and kits, wear, and two figures for governing.
  Some flipped both up and down, which was a sign of too short a search. With 5,000 games each, all 15 fail again. The largest
  gap was 0.43 h (more kits from each shop), then 0.40 and 0.35 (fewer or more machine shops at the start).
- **Test 6** passes in 12, for example with hours by hand, births or unpaid share a third lower, or with savings or harvests a third higher.
- **Test 5** passes in 17 settings with no pattern. Treat it as undecided.
- **Test 4** passes in 10, among them more frequent blows, less rail or steel at the start, and more power used.
- **Tests 3 and 11** change often, only because 10 worlds hold one or two wins, or none. That is noise.
- **Tests 2, 7, 8, 9 and 10** never flip.

**One pair of settings breaks the world:** hours by hand a third higher ends in defeat, a third lower in a day of 1.35 h. So
hours by hand and hours saved are the first two figures to source.

## What it means, in plain words
- **The plan is a good plan, and that is the problem.** The first five-year programme that works, works everywhere. Friends in
  their second campaign would find it.
- **Governing is a tax here, not a decision.** The theory feared this. Leave the hours short, and every game is lost. Give a fixed
  portion every round, and nothing more is ever asked: the goal "run by turns" holds for 145 of 160 rounds.
- **The owner's central decision, moving plant, does almost nothing here.** About 19 works move in a game, against 5,200
  new kits. Without it the final day is the same. New kits are too plentiful, and only surplus cloth works were on offer.
- **Teachers matter on the way, and forty years wash it out.** Without them the longest day is 0.6 to 0.7 h longer in years 15 and
  20, and about the same at the end. Favour for the worst-off gives 0.35 h in year five and 0.2 in year 15. A score taken only at the end cannot see
  who waited. Moved plant makes no steady difference in any year.
- **Stores: one round is needed, more is not.** With none beyond the round's use, the day is 1.2 h longer. Four rounds are no better than one.
- **The planet never bit.** The careful player ends with 37 percent of the carbon room unused.

## What I would change in the theory
1. **Let the goals leave open where things stand.** Say what people must have, not what each seat must build. Let regions end
   differently: compact cities or many towns, great works or small ones, food grown near or carried. Until then test 2 cannot pass.
2. **Put the difference between worlds first, before scarcity.** Vary the openings, which seat is behind, and which disasters come. Make them last for years.
3. **Score the road and not only the end.** Count the hours people waited over forty years, by group. Then teachers and favour for the worst-off weigh something.
4. **Make moved plant the main source of machines in the first ten years.** Few new kits, much idle plant, every branch and not only one.
5. **Give governing a question instead of a level.** What does this council decide this year, and against whom? A fixed portion must not settle it.
6. **Make helping cost the helper something it can feel,** or drop "never free".
7. **Take the core's dip seriously.** Where the opening day is short because others carried it, "every group ends better by
   hours" is hard to keep. Either measure it against the day without the drain, or agree the dip in the open.
8. **Do not count on test 1 being saved by more loops.** Two critics said so, and this supports them.

Points 1 to 6 are reasoning from these results. None has been tried in the model.

## What went wrong on the way
- **My first search made the theory look right.** Simple schedules lost by 2.7 hours. Then I averaged the careful player's own
  orders and read them out blind, and they tied with it. All later searches start there.
- **"Sharper dependence" passed for a while, through a bug.** In a hungry seat grain took all the freight room, so cement never
  came, and a few games collapsed. With the bug mended the pass was gone.
- **I set the pace by hand** until a careful player sometimes won, before any verdict was final. I also changed the need that counts as met from 90
  to 85 percent, and the gap between seats from 0.8 to 1.0 hours. Building, teaching and wear were made easier for everyone.

## Not checked
- **The careful player is my own rules.** A cleverer one may exist. Thinking ahead each spring brought 0.10 h, not 0.50.
- **Real people.** The model cannot say if a choice is interesting, only if it matters to the end.
- Votes, talks between players, lines and theses, withdrawal from the plan, freeing goods one at a time, technique, and
  seasons are not in it. The drain was run only at 52 percent, not at the high case of 85.
- Figures were moved one at a time, never two together. The cures' own figures were not moved.
- Caste, nation and passport are one group, "kept out". That is too coarse to say anything about any of them.

## How to run it
`node tools/toy-world/main.ts tests base` prints the table (`sharp`, `scarce`, `blows` for the cures). `search`, `endings`, `ahead`, `flips` and
`again` do the rest. All figures are in `tools/toy-world/figures.ts`. The best plans found are in `found.json`, so tests need no new search.
