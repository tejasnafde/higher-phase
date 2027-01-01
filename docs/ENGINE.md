# The campaign engine: design

**Status: a design for review, 2027-01-02. No engine code exists.** It turns `CAMPAIGN.md` into one model that can be built and timed.
It overtakes that file's "build nothing before the third round of the toy world" (owner: "core engine performance and accuracy and logic first";
"everything needs to interact so we need to have the systems designed in sync").

**How to read a figure.** *Brief n* means `docs/research/n-*.md`, where the source stands. *Measured* means run for this file with the scripts in
`tools/engine-measure/`, on an Apple M1 with 8 GB and other work running. *Invented* means nobody knows, and a test must settle it. Most rules
of politics, habit and trust are invented. A figure without a mark inside a formula is invented too.

## The design in ten lines
1. One world of 315 regions, 160 rounds of a quarter year, from 2030 to the end of 2069. One state, no second model for any screen or scenario.
2. Twenty systems share 72 tables of whole numbers in one block of 4.5 MB. Each table has one writer. Everybody else sends it amounts.
3. Everything that can run out is counted: grain, people, hours, carbon, plant, trains, homes. A ledger closes every round or the engine stops.
4. A round opens (arrivals, weather, councils choose), stands open for the players, and closes in a fixed order of 20 steps.
5. What is made in a round can be used in the next. The only exceptions are current, short journeys, and the harvest eaten where it grew.
6. Councils choose by what one more of each thing is worth to people's hours, here and along the way, and then settle their wishes together.
7. Councils keep daily life going. Moving plant, sharing between seats, the big share and ending powers need a seat. Hands off must lose.
8. Trust, habits, old powers and machines act through the same hours, goods and reports as steel does. None is a bonus beside the model.
9. TypeScript on flat arrays first. A whole round is estimated at 60 to 90 ms of work on the M1, spread over many turns.
10. All twenty systems run in the first version, each in a plain form, and are deepened afterwards one pair at a time.

## 1. The systems
| | System | What it holds and decides | Main briefs |
|---|---|---|---|
| W | **Works** | What stands, in what repair, how fast it ran and what held it back | 03, 04, 14 |
| B | **Building, moving** | Every site, and every works taken down, carried and put up again | 15, 17, 18 |
| L | **Land** | Crops, herds, forest, who holds the land, what farmers will sow | 03, 09, 21 |
| D | **Ground** | Soil, wells, rivers, green cover, mountain ice | 03, 21 |
| K | **Sky** | Carbon, methane, haze, sea level, heat, hours too hot to work | 21, 21b |
| E | **Power** | Noon and evening current, dams, stores, wires | 13 |
| T | **Transport** | Track, train sets, ports, loads on the way | 15 |
| S | **Stores** | The only owner of goods. Reserves, held goods, the ledger | 11 |
| P | **People** | Everybody by age, sex and standing; homes, trades, moving | 16, 20, 21 |
| H | **Hours** | Every hour, paid and unpaid, and where freed hours go | 17, 19c |
| N | **Needs** | What reached whom, and who paid when something was short | 11, 17 |
| C | **Councils** | What a region does by itself, what it reports, how its office behaves | 02, 24, 25 |
| U | **Trust** | Each group's trust in the council's word, with causes | `JOB-10-TRUST.md` |
| O | **Habits** | Six customs, and the questions now being argued | 20 |
| R | **Reaction** | Armed and hidden counter-revolution in every region, doors, cases | 25 |
| M | **Machines** | Drafts, robots, what is known of how good they are | 19, 19b, 19c |
| V | **Events** | Nature's dice, people's stories, long blows, receipts | 22, 22b, 22c |
| G | **Pledges** | Promises between seats, with a pin and an end | 18, 24 |
| Q | **Congress** | Orders, emergency powers, the big share, votes, seats | 02 |
| Z | **Goals** | The seven goals, defeat, and the account of waiting | 17, 18 |

**Places.** 315 regions (`src/render/planet/regions.json`, counted: 670 land borders, 190 regions on the sea, 24 with no land neighbour).
The land alone falls into 31 separate pieces, so 24 sea zones are needed as places that hold nothing. That makes 339 places and about 900 stretches.

**Groups.** Eight in each region: town or country, free or kept out, women or men. "Kept out" is those the old order kept from work, land, papers
or school: it is a present condition, and a person leaves it by getting those things. Former owners are not stored by birth.

**Goods kept in stores (16):** grain and pulses, animal food, fertiliser, returned nutrients, coal, oil and gas, ore, steel, copper, cement, plain chips, fine chips,
spare parts, cloth and household goods, medicine, timber. Current is made and used within the round and never stands in a store.

**Kinds of works (32):** farm machinery, grain stores, kitchens, water and sewers, clinics, schools and creches, cloth and household, coal stations, oil and gas
stations, sun and wind, firm clean stations, power stores, ore mines, coal pits, oil and gas wells, steel, cement, copper, fertiliser, machine building, parts and repair,
plain chips, fine chips, medicine, rail shops, ports, computing halls, robot works, air works, pumps and drains, dykes and dams, forestry. Each has a second way of working:
small, slower and with more hands, or large. A line is one unit of plant, and its size is fixed by kind in the data.

## 2. The state
**Rules of the block.** One `Int32Array`. Each table is a stretch of it. A region's row lies together, so a region can be worked, copied and compared alone. World totals that can pass two
thousand million take two words. Row tables (projects, loads, pledges, causes) have a fixed number of rows and a free list in number order. When one is full, the act
is refused with that reason; nothing is overwritten except the oldest settled receipts and causes, whose sums stay in the totals. A 64-word header holds the round, turn, seed, rules version and the cursors of work spread over turns.

**Exact arithmetic.** A product stays under 2^53 when one factor is under 2^31 and the other under 2^21. Every rule is written that way, divides with `Math.floor`, and carries the remainder in a
`...Rest` table. The engine checks the range before it stores and stops with the table's name, because an `Int32Array` would wrap without a word.

Every cell is a signed 32-bit whole number. The list is printed by `tools/engine-measure/layout.ts`, which also checks the matrix below.

| Table | Owner | Shape | Cells | What, unit, range |
|---|---|---|---|---|
| stock | S | region x good | 5,040 | tonnes (chips: thousands), 0 to 2e9 |
| held | S | region x good | 5,040 | of that, kept back and not reported; same unit |
| ledger | S | good x 6 counts x 2 words | 192 | opened, made, used, eaten, spoiled, lost; two words, base 1e9 |
| stockRest | S | region x good | 5,040 | remainders of spoiling, 0 to 9,999 |
| stand | W | region x kind | 10,080 | lines that stand, 0 to 1e6 |
| small | W | region x kind | 10,080 | of these, built the second way |
| idle | W | region x kind | 10,080 | lines shut and not scrapped |
| fit | W | region x kind | 10,080 | state of repair, 0 to 1,000 |
| ran | W | region x kind | 10,080 | share that ran last round, 0 to 1,000 |
| limit | W | region x kind | 10,080 | what held it: 0 nothing, hands, power, a good, room, no need, heat, held ground |
| workRest | W | region x kind | 10,080 | remainders of wear, 0 to 9,999 |
| project | B | 4,096 rows x 16 | 65,536 | region, kind, way, lines, source region or 0, stage, 4 goods in, hours done, due, pin, meeting, order, state |
| rig | B | region | 315 | practice at taking down and putting up, 0 to 1,000 |
| area | L | region x 12 uses | 3,780 | hectares; 5 food crops, pulses, fibre, herds, resting, forest, wet land, built |
| field | L | region x 10 | 3,150 | irrigated, dried rice, will to sow, herds, small, common, co-operative, landless, goods sent back, grain given |
| ground | D | region x 5 | 1,575 | soil, wells, river, cover, ice; millionths of whole, 0 to 1e6 |
| groundRest | D | region x 5 | 1,575 | remainders |
| sky | K | world | 32 | carbon in million tonnes, methane, haze, sea, veil; heat of the last 24 rounds; spare |
| hot | K | region x 2 | 630 | minutes a day too hot to work outside, inside; 0 to 480 |
| emitted | K | seat x 2 | 32 | million tonnes by place and by final use |
| power | E | region x 7 | 2,205 | noon and evening made, got, short (MWh); lake behind the dams |
| wire | E | stretch x 3 | 3,072 | MW it can carry, noon and evening flow |
| track | T | stretch x 6 | 6,144 | trains a round, state of repair, closed until, used, loops, queue |
| rolling | T | region x 5 | 1,575 | train sets, fit to run, away, port berths, berths used |
| coming | T | 2 rounds x region x good | 10,080 | tonnes on the way |
| consignment | T | 4,096 rows x 14 | 57,344 | what, how much, from, to, leaves, arrives, where now, pledge, project, pin, rank, state |
| age | P | region x 8 groups x 90 years | 226,800 | persons, each counted |
| home | P | region x town, country x 4 | 2,520 | persons housed: sound, poor, in danger; and empty places |
| crew | P | region x kind x 4 | 40,320 | trained persons: women and men, free and kept out |
| study | P | region x kind | 10,080 | thousand hours learnt toward the next crews |
| away | P | 1,024 rows x 9 | 9,216 | teachers, riggers, relief: from, to, kind, persons, group, back in round, doing what |
| move | P | region x 8 | 2,520 | persons this year: chosen, agreed, forced, held; came, left; newcomers; sick |
| peopleRest | P | region x group x 4 | 10,080 | remainders of births, deaths, sickness, moves |
| use | H | region x group x 12 uses | 30,240 | thousand hours last round: works, field, building, mending, home, care, journey, learning, governing, guard, asked extra, rest |
| day | H | region x group x 3 | 7,560 | minutes a day per adult: now, at the opening, at the last Congress |
| freed | H | region x group x 4 | 10,080 | hours freed this plan period: to rest, building, learning, governing |
| met | N | region x group x 8 needs | 20,160 | share met last round, 0 to 1,000: food, home, water, light and heat, care, school and creche, goods, journey |
| paid | N | region x need x 3 | 7,560 | thousand hours or person-rounds: from store, by extra hours, unmet |
| choice | C | region x 24 choices x 3 | 22,680 | value, round of the last change, cause of the last change |
| rank | C | region x kind | 10,080 | what it would build next, 0 to 1e6 |
| council | C | region x 8 | 2,520 | hours it has, hours it needs, office, step of hardening 0 to 5, seven checks as bits, captured, who decides, quiet rounds |
| reported | C | region x goods and kinds | 15,120 | stock and lines as the books say |
| report | C | region x 4 | 1,260 | round it is of, by hand or drafted, last checked by hand, gap filled in |
| trust | U | region x group | 2,520 | in the council's word, 0 to 1,000 |
| cause | U | 8,192 rows x 10 | 81,920 | region, group, kind, round, amount, act, good, seat, mended in, before |
| meeting | U | 1,024 rows x 8 | 8,192 | region, about, said round, due, day before, way, state |
| told | U | region x 2 | 630 | times told to, times came unasked, this year |
| habit | O | region x 6 x 5 | 9,450 | step 0 to 3, since, what is said, years children lived so, slid back until |
| question | O | region x 2 x 10 | 6,300 | habit, for, against, means, example, argument, teacher, due, by order, state |
| band | R | region x 8 | 2,520 | core persons, arms, stores in rounds, state of the ground, since, guards of ours out, standing force, signs shown |
| follower | R | region x 10 causes | 3,150 | persons: 5 inherited kinds of cause, 5 of our own making |
| door | R | 512 rows x 9 | 4,608 | region, kind of works, good, reason, amount, seen or reported or not known, since, state |
| case | R | 512 rows x 12 | 6,144 | accused and wronged: who, act, need, gain, ruling, truth, told by, held since, repaired |
| machine | M | region x 8 | 2,520 | use of drafts in four jobs, skill by hand, halls lit for what, trials, fault |
| robot | M | region x kind | 10,080 | robots at work |
| learnt | M | world | 64 | what trials have shown of how good machines are, by kind of job |
| hit | V | region x 8 kinds x 2 | 5,040 | size of the blow 0 to 1,000, rounds left |
| blow | V | 4 x 8 | 32 | the long blows: kind, place, from, until, stage, stance, depth |
| card | V | 64 rows x 10 | 640 | open matters: which, where, who, need, met, due, answer |
| receipt | V | 16,384 rows x 12 | 196,608 | roll, odds, base, place, round, three factors with their acts, called by, answer |
| mark | V | 4,096 rows x 5 | 20,480 | what an answer left behind, and until when |
| person | V | 512 rows x 12 | 6,144 | people known by name: born, home, trade, side, office, alive |
| pledge | G | 4,096 rows x 16 | 65,536 | giver, receiver, what, how much, due, fallback, signatures as bits, came, state, need |
| word | G | seat x seat x 2 | 512 | pledges kept, broken |
| rule | Q | world | 64 | share for machines, carbon share by seat, what is free, what may be traded, age of each rule |
| mandate | Q | 512 rows x 8 | 4,096 | emergency powers: which, where, since, until, asked by, body that takes over, task, ended |
| seat | Q | seat x 12 | 192 | who plays it, line, votes, voted out until, ready, matters open |
| ballot | Q | 32 rows x 16 | 512 | drafts before the Congress: terms, by whom, votes as bits |
| goal | Z | 7 x 4 | 28 | true now, since, last broken, where |
| waited | Z | region x group x 2 words | 5,040 | hours above four, summed from round one |
| start | Z | region x group x 8 | 20,160 | each measure of life at the opening |
| year | Z | 40 x 32 | 1,280 | the yearly account |

**72 tables, 1,136,175 whole numbers, 4.54 MB.** Brief 12's budget is 200 MB, so size is no concern: copying the block took 0.2 ms and hashing it 2.7 ms (measured).
A third of it is ages and receipts. Ages stand by single year because five-year bands would smear the children born in 2030 over about nine years, and brief 20 needs to know when they
enter the councils (about 2048).

**Stored because it has a history:** everything above. **Derived, and never stored:** how many rounds a store lasts, the share of a region's yield left, the gap between groups, a region's tightest limit in words, distances,
the value of one more of each thing, free slots, odds of an event, each goal's distance, every forecast. Values are worked out again each round from the frozen picture; a cached copy may exist outside the block and is not hashed.

**Fixed data outside the block:** names, graph, kinds of works with their inputs and hands, river order, text, the event deck, and the world's hidden draw (how good machines truly are, which long blows come). The hidden draw follows from the seed.
Every peer has it, and previews and bots may not call it. That is honesty by rule and not secrecy: a cheat who reads memory can see it.

## 3. Who acts on whom
Across: what the system at the left does to the system at the top. **r**: the other reads its tables. **s**: it sends the other an amount. **b**: both. **.**: nothing. The reads and sends stand one by one in `layout.ts`.

```
   W B L D K E T S P H N C U O R M V G Q Z
W  # b . b b b b b r b r r . r . b r . . . 
B  s # s . . s b s b b . r r . r . r b . . 
L  . . # b b s . s . s r r . r r . r . . . 
D  . . r # r r . . r . . r . . . r r . . r 
K  r . r r # r . r r r . r . r . r b . r r 
E  s . . s s # . s . . b r . . . r . . . . 
T  . b . . s s # s . s s r . . r . . b . . 
S  r r b . s r r # . . r r . r r r . r . r 
P  r r r . . r b . # b r r r r r r r r r r 
H  s b s . . . s . b # s b r r b r r . r r 
N  . . . s s s . s b s # r b r r . r . r r 
C  r b r r . r b r r b r # b b r r b b r r 
U  r r r . . . r r r r . r # r r r r r . . 
O  r r r . . . r r r r r r b # r . r . b r 
R  b r r . . r b s b r . r b r # . r r r r 
M  r . r . . . . . . b . b r r . # r . . . 
V  b r r b . r b s b b . b r s b s # b r . 
G  . b . s . s b . s . . r b . r . r # r . 
Q  r r r . r r r r r r r b b r b r r b # r 
Z  . . . . . . . . . . . r . . . . r . r # 
```
**The rule.** A system writes its own tables and no others. To change another's, it adds an amount to a box addressed to that owner, with a cause. The owner empties the box at its own step, in a fixed order, and may take less than was asked: Stores never goes
below nothing and shares a shortage by rank. In tests each system gets read-only views of foreign tables, so a breach is a crash and not a habit.

**242 of 380 one-way links exist. 38 pairs have no link in either direction.** Each empty pair was asked: is there a real effect that no third system carries?

| Pairs with nothing between them | Right? |
|---|---|
| Works, Building, Land, Power, Transport, Trust, Machines, Pledges with **Goals** (WZ BZ LZ EZ TZ UZ MZ GZ) | Yes. Goals ask how people live, never what stands |
| **Land** with Works, Transport, Pledges (LW LT GW GL) | Yes. Crops, kits and promised goods pass through Stores, Transport and Building |
| **Ground** with Building, Transport, Stores, Hours, Trust, Habits, Reaction, Congress (BD DT DS DH DU DO DR DQ) | Mostly. Low rivers stop barges through an event; a dry well costs hours through Needs and a grievance through Trust. **Weak spot: building does not seal soil except by taking land** |
| **Sky** with Building, Trust, Reaction, Pledges (BK KU KR GK) | Yes. Heat is felt through hours, harvests, homes and storms. Nobody trusts a council less because of a number in the air |
| **Power** with Hours, Trust, Habits (EH EU EO) | Yes. A dark kitchen costs hours through Needs, and the cause reaches Trust from there |
| **Needs** with Building, Machines, Pledges (BN MN GN) | Yes. A pledge feeds nobody until its load arrives. A robot helps through hours |
| **Machines** with Building, Transport, Reaction (BM MT MR) | **Open.** A machine that watches people would join Machines to Reaction. It is left out as a tool: it may come as a proposal before the Congress, and a Yes would be one of our own wrongs |
| **Stores** with People and Hours (PS HS) | Yes. People eat through Needs; dockers' hours are counted by Transport |
| **Pledges** with Hours, Habits, Machines (GH GO GM) | **Nearly.** Plant offered before it is asked for is the habit of sharing. Habits reads it from Trust ("came unasked"), so a pledge needs no link of its own |

**The matrix of `CAMPAIGN.md`, cell by cell.** "Next" means the effect is felt from the next round.

| Row acts on column | Carried by | When |
|---|---|---|
| Work on work: machines make machines | W makes kits, S holds them, B puts them up | Next, then the building time |
| Work on ground and heat: steel, coal and cement warm; moved plant spends little | W sends burning to K; B takes steel and cement for a new works and only repair goods for a moved one | Same round; heat next |
| Work on people: a short day fills the council | W and N lower H; H sends hours to C | Hours the same round, the better decision next |
| Work on habits: a kitchen makes a new custom possible | O reads `stand` and `ran`: the means | Next |
| Work on machines: power, chips, copper | Halls and robot works are kinds of works with those inputs | Same round |
| Ground on work: hot hours lost, best crop moves | `hot` lowers hands in W, B and L; L reads `ground` and heat by crop | Same round; crops at the next sowing |
| Ground on itself: dry forest burns | V reads `ground` and `hot`, sends burnt cover to D, D sends carbon to K | Same round |
| Ground on people: water comes first at the meeting; a flood invites orders | C weighs water first; the card of a flood offers an order; U charges for it | Next |
| Ground on habits: festivals shift; drought asks who goes first | O reads `hot`; V opens the question of sharing | Next |
| Ground on machines: halls drink in dry years | W takes cooling water from D in the council's order; a dry river stops halls first unless the council says otherwise | Same round |
| People on work: true reports waste less | Loads are booked on `reported`; the truth is met at the yard gate | Same round |
| People on ground: they know which well is dry | C's report of wells is true when made by hand; a drafted one fills the gap with last year | Next |
| People on people: a kept promise fills the next call | G and U: kept word raises trust, trust raises what comes unasked | Next |
| People on habits: an open quarrel, decided, moves a habit | O's questions read means, example, argument | 2 to 12 rounds |
| People on machines: someone must check and say no | M reads `trust` and `council`; checking costs hours in H | Next |
| Habits on work: unpaid work shared; plant offered first | H splits home hours by the habit; C may offer idle plant at the habit's third step | Same round |
| Habits on ground: what people eat and burn | L and N read `habit`: animal food, fuel for the home | Next |
| Habits on people: bad news comes early | C shortens the age of a bad report by the habit's step | Next |
| Habits on habits: each opens the next question | O opens the next question from a list of openings | Next |
| Habits on machines: is signing reading? | M multiplies hidden gaps by the step of the habit of checking | Next |
| Machines on work: office hours, later robots | M lowers hands in W, L, N through H | Next |
| Machines on ground: forecasts against power | Forecast gives V's blows one round more of warning; the hall's power is paid in E and K | Same round |
| Machines on people: more languages, or nobody there | M raises C's reach or lowers its cover, by who signs | Next |
| Machines on habits: skill by hand fades | M owns the skill; O reads robots and drafts as example or hindrance | Each round |
| Machines on machines: all share one fault | One throw for all regions using the same maker's drafts | Same round |
| Chance on work: a foundry breaks | V reads `fit`, sends damage to W | Same round |
| Chance on ground: storm, drought, rust | `hit` is read by D, L, E, T | Same round |
| Chance on people: a letter, a strike, a recall | V's cards, whose odds come from U and C | Card now, answer next round |
| Chance on habits: a film, a hoard, a movement | V sends an opening to O; a hoard sends a case to R | Next |
| Chance on machines: one error everywhere, one morning | V sends the fault to M; it shows at once only where someone checks by hand | Same round, found later |

## 4. The order of a round
At speed 1 a round is 600 turns of 200 ms. Only commands travel. All peers do the same work in the same turn.

**Opening, spread over the first turns**
1. **Arrivals.** Loads due are added to stores. First settling of Stores.
2. **Weather and blows.** Nature is thrown for every place and kind. Cards are dealt.
3. **Reports.** Each council writes its books: by hand, or drafted with gaps. This is the **frozen picture**. Nobody sees another's choice of this round.
4. **Councils choose** in the turns that follow, 16 regions a turn. They read only the frozen picture, so the order of regions cannot matter. Then one settling step (section 6).
5. **Carriage is booked** by rank. Every load gets its pin: the last turn it can leave and still be in time.

**The open part.** Players and bots act. A command is worked in the turn it arrives, in order of seat and then of sending. It books, offers, asks, votes or orders. It moves no goods by itself. Only the loads it touches are booked again.

**Closing, always in this order**

| Step | System | What happens | May use from this round |
|---|---|---|---|
| 1 | V, Q | Blows take effect; orders and powers in force are read | |
| 2 | H | Hands available: adults, less sick, guard, study, heat, journeys | Steps 1 |
| 3 | E | Current solved for noon and evening; fuel from stores | Hands |
| 4 | W | Works run from goods on hand at the opening | Hands, current |
| 5 | L | Field work; harvest in its season | Hands, current for pumps |
| 6 | S | **Second settling:** inputs out, goods in. New goods are marked: food may be eaten at home this round, nothing new may be loaded or go into another works | 4, 5 |
| 7 | T | Loads leave. A load whose way is 30 days or less arrives now, the others in one or two rounds | 6 |
| 8 | S | **Third settling** | 7 |
| 9 | N | Needs are served. Who pays: the reserve, then hours, then the need | Near loads, harvest |
| 10 | S | **Fourth settling:** eaten, spoiled, sent back to the soil | 9 |
| 11 | B | Sites take goods and hands; finished ones open next round | |
| 12 | H | The hours account closes. Freed hours are placed once | 2 to 11 |
| 13 | D, K | Water, soil, cover; burning added; heat of the **next** round | 4 to 10 |
| 14 | P | Births, deaths, training, moves. In the fourth round everyone grows a year older | 9, 13 |
| 15 | R | Old powers gain, lose, act. Cases move on | 9, 12 |
| 16 | G | Promises kept or broken; what was not delivered goes back to the queue | 7, 11 |
| 17 | U | Trust gains and losses, from causes only | 9 to 16 |
| 18 | O, M | Questions decided; skill, drafts, trials | 17 |
| 19 | C, Q | Offices gain or lose their checks; powers end on their date | 12, 17 |
| 20 | Z | Goals, waiting, ledger check, hash | all |

**Same round:** current, heat already in the air, damage, hours, short journeys, the harvest to the table. **Next round:** everything made, built, learnt, believed or reported. **Two or more:** long loads, buildings, trades, questions, ice, sea.
A chain therefore needs one round for each link, and a player can count it.

**Collisions.** When two claims want the same slot, hand or tonne: rank (food and medicine, water and light, mending, promised loads, the rest), then the earlier date, then the larger unmet need per head, then a throw keyed by both claims. Never the region's number: a low
number must not be a privilege.

### Loops, and what holds each
| Loop | Drives | What keeps it from running away | What keeps it from dying |
|---|---|---|---|
| Saved hours build what saves hours | Growth | Plant helps only up to the need; every line wears; the best sites go first | The council keeps a floor for mending before new building |
| Shortage of parts, worn plant, fewer parts | Collapse | Mending parts works ranks above all other use of parts | Other seats can send parts; the small way needs few |
| Coal short, trains stop, coal short | Collapse | Pits, stations and their trains are supplied first | Wires and sun have no fuel train |
| Tired people skip meetings, the office decides, orders tire people | Collapse of self-rule | A full meeting needs few hours each; care at meetings frees women's hours | Recall needs only hours and a tenth of voters |
| Low trust, held goods, shortage, lower trust | Hoarding | At most a fifth is held, and none from trust 250 up | Food that comes back is counted as a kept word |
| High trust, more help, shorter day, higher trust | Too easy | At most two unasked shifts; at most +80 trust a round | Decays by nothing: a loss needs a cause |
| Hunger feeds bands, bands rob stores | War | A band eats from its stores and ends without them; followers leave for food and land | |
| Force makes wrongs, wrongs make followers | War | Cases can be reopened and repaired | The core stays when its followers go: a won district is not empty |
| Heat, cooling, coal, heat | Warming | Cooling is bounded by homes and wires; it runs on evening power with a price | |
| Dry soil, more pumping, lower wells | Ruin | Pumping cost grows with depth; a well gives no more than it holds | Cover and rest give back 2 to 6 thousandths a year |
| Fire, carbon, heat, fire | Warming | Only standing cover can burn; burnt land needs 20 years | Regrowth |
| Drafts hide gaps, trust falls, bad news is hidden | Blindness | One round in four is done by hand | Yard checks show the truth within eight rounds |
| Skill by hand fades, so machines do more | Dependence | Skill has a floor of 200 in 1,000 | Teaching lifts it |
| People move to good places, which get crowded | Emptying | Arrivals are bounded by sound homes ready there | Chosen moves fall as the gap closes |
| All councils build the same scarce thing | Waste, then want | The settling step: wishes are weighed against what is already under way | Inertia: no site is dropped once begun |
| Grain taken without goods back, farmers sow less | Famine | Will to sow stays between half and full | Goods sent back restore it within two seasons |
| A custom spreads, neighbours copy | Too easy | Each step needs its own means; at most two questions open | Children who grew up with it keep it |

## 5. The rule of each system
Written as whole-number formulas. `/` rounds down and carries the rest. `min` and `max` have their usual sense. Every constant is a row in one data file, with its source or the word "invented".

**W. Works.** `wanted = lines x run`, where `run` is the council's choice. For each input, `share = on hand x 1000 / wanted by this rank`. `ran = min(hands, current, room, each share)`, in thousandths. `made = lines x ran x output / 1000`.
Goods already promised or marked as new cannot be used. The smallest term is stored as `limit`.
Wear: a line loses 1 / (life in rounds) of its repair when it runs, a quarter of that when it stands, and regains it for parts and fitters' hours. Below 300 it stops. The small way takes 1.3 to 2 times the hands and half the steel (invented).
A new chip line gives 30% of good chips and learns over 16 rounds, or 8 with teachers (brief 14). Coal station: 0.58 t of coal and 1.1 t of carbon dioxide per MWh (brief 13). *Player sees:* "Runs at 62. Missing: 14 fitters. They live in Ludhiana."

**B. Building and moving.** A site takes goods, hands and time in stages, so a stopped site keeps what it has. Goods per home: 165 kg cement and 54 kg steel a square metre (brief 16). A moved works has four stages: take down, carry, put up, teach. What arrives is
`lines x (750 + rig / 5) / 1000`: a practised crew loses 5 in 100, a new one 25 (invented). The rest is scrap, counted as steel. **It needs four answers:** the town that gives, the crews who go, the town that receives, and the neighbour who was passed over. Each has a meeting, and a no is a no unless the Congress orders it, at
the price in Trust. *Sees:* both towns' days before and after, and the trainloads.

**L. Land.** `harvest = hectares x base yield x soil x water x fertiliser x heat x will x loss`, each factor in thousandths, one multiplication at a time. Fertiliser: 650 without, 1,000 with the full measure (invented; brief 03 has the crop data to replace it). Heat: for each degree above 2030, maize -7.4%, wheat -6.0,
rice -3.2, soy -3.1 (brief 21). `will` moves by a quarter of the gap between goods sent back and grain given, between 500 and 1,000. Land goes to the landless by a decision of the region, in one round for the right to it and four for the surveying. *Sees:* this year's field against last year's, with the largest cause first.

**D. Ground.** Five stocks a region in millionths. Soil: loses by crop and tillage, gains by rest, pulses and returned nutrients. Wells: `+ rain - pumped`. River: solved from the spring to the sea in one fixed order of regions, so an upper region's taking lowers the lower one in the same round. Cover: planting, felling, fire. Ice: melts with heat and feeds the river less
after its peak; the loss counts only slowly (brief 21b). 100 million hectares of new forest take in about 1.3 Gt a year at full growth, and cool by only 0.02 degrees in thirty years (brief 21). *Sees:* a well with a mark for 2030.

**K. Sky.** Heat in millionths of a degree `= 1,500,000 + carbon x 45 / 100 + (methane - 500,000) + (400,000 - haze)`, with carbon in million tonnes of carbon dioxide since 2030. Methane moves 1/48 of the way a round toward what is given off, haze 1/20 (brief 21). So closing coal warms first and cools later. Sea: about 4 mm a year at the start.
Hot hours: by climate and season, +6% for each tenth of a degree; moving work to cool hours wins back about 30 in 100 (briefs 21, 21b). Carbon is a ledger like grain: dug, burnt, in the air, in wood, put back into rock. *Sees:* the heat, and beside it what is already on the way.

**E. Power.** Two goods, noon and evening, in MWh for the round. Sources run in this order: sun, wind and river, firm clean, then fuel. Surplus noon current fills stores: 85 of 100 comes back from a battery, 72 to 78 from a pumped lake (brief 13). Wires use the routine of Transport, with a limit and a loss. What is short is shed by the council's order, clinics
and water last. *Sees:* two curves and the one evening hour that is missing.

**T. Transport.** One routine carries all goods. For one good, all places with a surplus start together; the cheapest way with room left is found (Dijkstra's method); the nearest want is served with what its source, its want and the narrowest stretch allow; this repeats until no want can be reached. Goods go in order of rank.
- **What it guarantees:** when it ends, no want of this good is left that a store with a surplus could still reach over stretches with room left by goods of higher or equal rank. *Proof:* otherwise the next search would find that way and move something. It always ends, because each load empties a source, fills a want or closes a stretch, at most about 2,500 times for one good.
- **What it does not:** it is not the largest possible flow. Two loads can block each other where a cleverer split would pass. A test compares it with a true maximum on small graphs and reports the loss.
- No limit on searches may be set for food and medicine. My small world hit a limit of 24 often.

A stretch carries `trains x sets available x 2,600 t x 80 / 100` (brief 15). Single track takes about 22 to 40 trains a day. A train set is a thing in one place: it can be lent, it wears, and it must come back. *Sees:* the load, its train, its pin, and two lines: what fails if I send it, and what becomes impossible if I wait.

**S. Stores.** `new = old + arrived + made - used - sent - eaten - spoiled`. Nothing else may change `stock`. Dry grain hardly spoils in a sound store (brief 11). `held` belongs to the stock but is not reported: 20% at trust 0, falling in a line to none at 250. *Sees:* rounds of cover, and how old the report is.

**P. People.** Everybody is counted in one cell by age, sex, standing, town or country. Deaths: `persons x rate(age, sex) / 10,000`, more by hunger, heat and sickness. Births by mothers' age, falling with school and care. The table of rates must come from UN figures (not fetched; licence to check). Homes: everybody lives in one, in "sound", "poor" or
"in danger". **Moving has four kinds:** chosen, agreed (told four rounds before, a home ready), forced, held. Chosen moves `= gap in living between two places x people aged 18 to 40 / constant`, at most the sound homes ready. Trades: a crew needs hours of study and a teacher. Crews age and retire. *Sees:* families, and the names of a few.

**H. Hours.** `adults x 16 waking hours x days = works + field + building + mending + home + care + journey + learning + governing + guard + asked + rest`. It closes to the hour. Work never passes 12 hours a day: what is missing then stays undone. Home and care hours are split between women and men by the habit of sharing.
**The day** is all of them except learning, governing and rest. A freed hour goes once to rest, building, learning or governing, by the council's shares, and a question opens only when two uses want the same hour.
- *Is four hours possible?* Today about 243 minutes a person: 158 paid and on one's own land, 85 unpaid for cooking and cleaning (brief 19c). With 77 adults in 100 that is 5.3 hours an adult, **before child care**. Take away half of trade, finance, law and government (37), half the farm work (44), half of cooking and cleaning: about 161 minutes or 3.5 hours. That leaves half an hour for care of children and the old, and for more teachers. **Tight, and possible without thinking machines.**

*Sees:* one clock for women, one for men, and the hours since the last Congress.

**N. Needs.** Eight: food, home, water, light and heat, care, school and creche, household goods, journeys. `share met = reached / needed`, for each group. If a works that serves a need stops, people do it by hand: `extra hours = missing x hours by hand`. Who pays: the reserve if the right thing arrives before its last useful turn, then hours, then the need itself. Each payment
is a cause in Trust, doubled when nobody was asked. Kitchens, water and clinics serve those worst off first. Free of charge is a rule of the Congress for each need. *Sees:* who ate, who waited, who worked longer for it.

**C. Councils.** Section 6. **Offices harden** in five steps, each reversible, when checks are missing (brief 25): it keeps a power after its reason has ended; it hands out scarce things as favours; objectors lose their posts; the favoured trade among themselves; they get guards. Then it is captured. `load = tasks x hours each`. If the people's hours cover less than the load, the office decides the rest. Each of seven checks (recall, rotation, open books compared with the yard, inspection by workers of another district, a court no office appoints, arms held by
the district, an end date on every power) holds back one cause. A captured council reports well and delivers little. *Sees:* who decided, how many came, and the last time someone counted the yard.

**U. Trust.** As `JOB-10-TRUST.md`: 0 to 1,000, opening 300 to 400. Broken promise -60; taken by order -100; a longer week unexplained -40; went without -40; kept promise +10; something in use +40; lighter work at year's end +60; a meeting held +40. At most +80 and -150 a round. Mending gives half back. An order is judged by its result within four rounds. From 500 one shift comes unasked, from 750 two.
All invented. Every change is a row in `cause`. *Sees:* the three largest causes, with the name of the act.

**O. Habits.** Six, each at one of four steps: taken for granted, questioned, tried, custom. A question closes upward when it has the **means** (works that stand and run), an **example** nearby and an **argument** with hours to hold it. It takes 4 to 12 rounds (brief 20). Force changes only what is *said*; when the order ends, the habit falls a step lower. Custom is a year held with no order. It slides back when its means are gone for a year.
Children aged 6 to 16 take over what is done and not what is said. *Sees:* two people who disagree, and what each would need.

**R. Reaction.** In every region: a core, followers by cause, arms, and stores in rounds. Its form is local (brief 22b): landlords' men here, a fleet owners' ring or an old ministry there. `followers' change = new grievances that nobody answered - those whose cause was met`. Five causes are inherited and five are our own making. It lives on up to three doors. Each door is a works, a good and a reason, known or only reported.
A district is *won* after two rounds of food for all, a militia its council can recall, nothing taken by order, and no column from outside. Guarding takes 400 hands a round and a standing force 2,000 (brief 25, invented). Two signs are shown over two rounds before anyone is killed.
About one old file in four names the wrong person, and the truth is always found in the end. Cases are heard by a people's court that no office appoints: the accused is heard, the act is named, and the ruling is repair, work, or keeping apart with an end date. No act of torture, shaming or punishment of a family can be ordered: if it happens, it is a wrong that the seat must answer for. *Sees:* a map of what is known, and one case at a time.

**M. Machines.** Drafts in four jobs (dispatch, reports, teaching, clinics), each by hand, drafted and signed, or left to decide. `hours saved = office hours x use x quality`. `hidden gap = gaps x use x (1,000 - checking)`. Robots: `robots x hours x speed x fit for the job`, less fitters: 47 for 1,000 robots that fail every 500 hours, 5 at every 5,000 (brief 19c). How good they get depends on the world's draw **and** on what the table puts into them
(owner). Trials show it slowly over years 3 to 12. They could save 5 to 102 minutes a person by 2060 (brief 19c). No goal may need them. *Sees:* the draft, who signed, and the last time it was done by hand.

**V. Events.** `roll = mix(seed, kind, place, round)`, in millionths, against `odds = base x factor x factor x factor`. About 6,300 throws a round. An act changes odds and never the roll, so nobody can gain by reloading. An unmended dam fails once in 200 rounds of great flood, a mended one once in 2,000 (brief 22). An event names a need: who, what, how much, by when. An answer is an ordinary order, half met counts as half,
and nobody's answer is the council's. The story clock: nothing for five rounds, then +8 in 100 a round. *Sees:* the receipt.

**G. Pledges.** Giver, receiver, what, how much, by when, what happens otherwise. A promise books its path, hands and plant at once, so it can be false only through a blow or a later choice. At the end it is kept, partly kept or broken, by what arrived. A released promise goes back to the queue. *Sees:* its pin on the map.

**Q. Congress.** Every five years the share for machines against the things of today, the carbon share of each seat, and what is free. In between: orders and emergency powers, each with a task, an end date and the body that takes over. Marx sets aside, before anyone consumes, what replaces worn means of production, what expands it, and a "reserve or insurance funds to provide against accidents, dislocations caused by natural calamities" (*Critique of the Gotha Programme*, Part I). That something is set aside is not voted on; how much is. A movement
from below can vote a seat's delegate out. *Sees:* two drafts, and the day each gives to one named family.

**Z. Goals.** As `CAMPAIGN.md`. Each is a test over tables, with the worst place named. Won at the end of the first year in which all seven were true together. Lost: heat above 2.5 degrees; food for half the world below the floor for two years; restoration holding most founding seats and over half the people for two plan periods; fewer than half the seats taking part for one. *Sees:* the nearest breach and where it is.

## 6. The councils
**The task.** 315 councils run daily life every round, well enough that a player can look away and badly enough, by what they may *not* do, that the world is not saved without players. Today's method (copy the world, play it eight rounds for each act) took 199 s for one closing turn at 300 regions (brief 12).

**What a council decides:** how fast each works runs; who goes first when something is short; what to mend; one building at a time, for its own region; what reserve to keep; what to ask for and what surplus to release; where freed hours go; a meeting; one question; an answer to a card nobody else took.
**What it never decides:** moving a works between regions, a promise between seats, the big share, an emergency power or its end, land across a border, the first step of a custom no neighbour has.

**Four ways**

| | Way | Quality | Cost a round, 315 regions | Verdict |
|---|---|---|---|---|
| A | Remembered thresholds ("under two rounds of coal, build pits") | 1.2 to 1.9 hours behind a careful player in the toy world (briefs 17, 18). In the test below: twice the waiting, 7 in 10 choices undone | 0.4 to 0.8 ms | Kept as the rival in tests, and for the smallest choices |
| B | **What one more is worth**, worked back from people's hours through the works and along the stretches, then a settling step | Best for its price | 4.8 ms in whole numbers; 8 to 16 ms with the settling, in the rough test | **Chosen** |
| C | B, then the best three tried eight rounds ahead with the neighbours held still | No better than B in the test | +18 ms for all 315 | Not in the first version. Tried again at step 4, for choices that cannot be undone |
| D | The world played ahead for each act | Exact for one act, blind to the others' acts | Minutes | Dropped. One replay remains for the player's "what if" |

**How B works**
1. Start from what people lack: an hour above four is worth one hour; a missed meal, water or care is worth far more, by a fixed table that is open to all. It is the one place where the weights stand.
2. Eight passes backward. A thing is worth the best use it is missing for: `worth(input) = (worth(output) x made - hands - worth(other inputs)) / amount`, only where this input is the limit. Otherwise it is worth only its replacement.
3. Between passes it spreads along stretches, less carriage. So a pit in one region learns that a kitchen two seas away waits for its coal.
4. Each council ranks its choices by worth gained less worth spent.
5. **Settling.** All wishes are sorted by worth and accepted one by one. Plant already under way counts as if it stood. When enough of a kind is coming, the next council takes its second choice.
6. **A council keeps to its choice** unless another is worth twice as much, or a named cause is there: a blow, a promise, a refusal, a finished works, an order from the Congress. The cause is stored.

These worths are not prices. Nobody is paid by them, nothing is bought, and a works that "loses" is not shut. They are Kantorovich's objective valuations (brief 04): a plan's own sums for what is scarce. The screen shows them only as hours: "one more train of parts here saves 40 women an hour a day".

**What the small test showed** (`councils.ts`; real map, 6 invented goods, 7 kinds of works, 160 rounds, 3 worlds; floating point; it ranks the ways and says nothing about the world):

| Way | Hours above four, added up over 40 years | Went hungry, % | Choices undone within 4 rounds, % |
|---|---|---|---|
| Nobody builds | 25.0 to 25.8 | 18 to 21 | |
| A | 7.6 to 9.3 | 0.02 | 68 to 72 |
| B, keeps its choice unless another is 1.25 times better | 3.4 to 3.6 | 0.01 | 24 to 26 |
| B, 2 times better | 3.5 to 3.7 | 0.01 | 22 to 26 |
| B, 4 times better | 3.5 to 4.1 | 0.01 | 14 to 15 |
| C, 1.25 times better | 3.5 to 3.6 | 0.01 | 27 to 32 |
| **B without the settling step** | **107 to 113** | 0.2 | 0.5 |

- **The settling step is what makes councils work.** Without it all of them rush to the same scarce thing, and the world ends worse than if nobody had built.
- Most "undone" choices in B come from the settling itself, so the margin alone does not pass the test below. Step 6's rule of a named cause is not yet in the test.
- This economy is far too kind: councils alone reach three hours, which the real one must not allow. Way A has no settling either, so part of its gap is that.

**What B cannot see.** It knows today's scarcity and not next year's: a heat wave, the end of a coal field, a promise due. So every kind of works carries its building time, and worth is taken at the day it would open, using stores less use. Trust, habits and old powers enter as hours and as hands that do not come. That is thin, and deliberately so: these are the player's matters.

**Tests a council must pass**
1. No region is short of food while a surplus can reach it with room on the way. Checked after every round by an independent search.
2. No choice is undone within four rounds without a stored cause. Zero allowed.
3. Forty years alone: nobody starves through a council's choice in a world without blows, and the goals are not met. Both halves count.
4. Region numbers shuffled: the same choices for the same places.
5. All regions equal: all end equal, within rounding.
6. One works broken: only regions within reach of its goods choose differently in that round.
7. A seat that is played well does clearly better than one left to its councils, by at least an hour a day by 2050 (mark invented).
8. Against the long replay (D) on worlds of 16 regions: at most a tenth more waiting.
9. Lying books: a council given false reports decides wrongly in the way the report says, and recovers within eight rounds of a yard check.

**Seat bots** are another thing. They run on the host only, send commands like people, and use the same worths plus the matters councils may not touch. Each round they may try a fixed number of acts in a full copy (section 7), never for as long as time allows, because that would differ by machine.

## 7. Speed
**Measured on the M1,** node 24, real graph, invented amounts, 31 runs after warming up; load average about 13. "First" is the first run in a cold process. C is the same code built with `clang -O2`, run natively, with the same answers to the last digit.

| Loop | First, ms | Median | Worst | C, median |
|---|---|---|---|---|
| Carriage, 16 goods, half of all places short of each (280 searches, 4,773 loads) | 86 | 25.4 | 34.2 | 9.6 |
| Works, 315 x 32 with sharing of short goods | 12.5 | 0.68 | 0.92 | 0.19 |
| Needs and hours, in a very plain form | 11.2 | 0.29 | 0.39 | |
| Everybody a year older (226,800 cells) | 17.4 | 5.5 | 6.8 | |
| Worth of one more, six passes | 37.8 | 4.8 | 5.2 | 3.1 |
| All 315 councils look ahead, 4 courses x 8 rounds | 47.3 | 17.7 | 29.9 | |
| 6,300 throws | 0.65 | 0.03 | 0.04 | |
| Copy the state | 1.4 | 0.2 | 0.25 | |
| Hash the state | 6.7 | 2.7 | 12.4 | |

**Budget.** From brief 12: plain turn under 4 ms, close under 100 ms, bots of a round under 7.5 s, a join under 10 s, state under 200 MB. The Windows column is the M1 doubled. That is a guess: brief 12's laptop was about 1.6 times slower. **Nobody has run this on a GTX 1650 class laptop.**

| Work | M1, estimate | Windows, estimate | Where it is spent |
|---|---|---|---|
| Plain turn | under 0.1 ms | under 0.2 | Every turn |
| Hash, every 25 turns | 0.2 copy + 0.1 a turn | 0.4 + 0.2 | Copied once, hashed in 24 pieces |
| Worths and councils | 15 to 20 ms | 30 to 40 | 20 opening turns, under 2 ms each |
| Booking all carriage | 25 ms | 50 | One good a turn, under 4 ms each |
| Booking again after a command | 0.1 ms a search | 0.2 | In its turn |
| Close: current 2, works 1, land and ground 2, carriage leaving 1, needs and hours 5, people 1, politics 4, goals, ledger 1 | 17 ms (23 in a fourth round) | 34 (46) | One turn |
| **One whole round** | **60 to 70 ms** (up to 90 cold spots included) | **120 to 180** | |
| A player's "what if", 1 round ahead | 50 ms | 100 | Second worker, never in the way of a turn |
| Host's bots: 32 trial rounds in all | 1.6 to 2.2 s | 3.2 to 4.5 s | Second worker, over the round |
| Joining: load 4.5 MB, replay up to 1,500 turns | under 1 s | under 2 s | |
| Forty years with no one playing | 10 to 15 s | 20 to 30 s | The world-alone test |

Only the lines in the first table are measured. The rest of the close is a guess from the count of cells. **The first round is the slowest** (up to 15 times), so the loading screen plays two rounds in a scratch world before the game starts.

**What is worked out again only where it changed:** carriage of the goods a command touches; the player's "what if", from the round's stored worths; map colours. **What is worked out whole every round:** everything else. A full pass costs milliseconds, and brief 12's trouble came from clever reuse
that had to be proved. Reuse is added only when a measurement asks for it.

**Language: TypeScript on flat arrays first.**
- The large gain is the layout: 25 to 31 times on one loop, against 1.3 to 2.3 times more for a compiled core on the same layout (brief 12). Here native C is 2.7 times faster at carriage, 3.6 at works, 1.6 at worths. In WASM it will be somewhat less.
- A round takes about 0.2% of its 30 to 120 seconds. Halving it changes nothing a player can feel, while two languages would slow every change of a rule. And the rules will change for months.
- The same code runs in Electron, in the browser, in the worker and in the tests, and the content policy needs no exception. WASM needs `'wasm-unsafe-eval'` (brief 12).
- **So that a compiled core stays cheap:** kernels are plain functions over typed arrays and whole numbers, with no objects, closures or strings. `kernel.c` was ported from `kernel.ts` line by line and gave equal sums at once.

**When we change our mind.** If, after step 4, the Windows laptop needs over 60 ms for the median close, over 4 ms for a median turn or over 5 s for the host's bots, then carriage and worths move to a compiled core, and the TypeScript stays as the oracle. Rust first: it is proven, and 64-bit whole numbers are native to it.

**Blood, honestly.** It is at 0.0.26, runs on one thread in WASM, checks overflow, and took 0.87 to 1.16 of Rust's time in brief 12. It should not carry the game yet. It can have something useful: **the carriage routine as a parity test** (one graph in, one list of loads out, the same hash), run beside ours in a job of its own. It is 40 lines with a heap, integer division and deep indexing, all of which a young compiler needs exercised. Findings go upstream.
If it gives equal answers on 10,000 random graphs and no more than 1.2 times Rust's time through two releases, it becomes a candidate for the shipped core.

**Determinism.** No `Math.random`, `Date`, DOM or timers. No floating-point value in the state; `/` only inside `Math.floor` under the 2^53 rule. Fixed order of systems, tables and rows. No `Map` or `Set` walked in a rule. No sort without a last tie-break. No count that depends on time passed. A lint rule and the two-machine test hold these.

## 8. Today's game and this engine
**A scenario is a window cut out of the same world.** In the new engine it has four parts: the regions kept, the systems' rules in force, the edge (fixed deliveries and requests, by round, where the cut stretches end), and a clock. It may choose numbers. It may not bring a rule of its own.

**Can the grain line run on it later? Yes, but not by copying it over, and not soon.** Three things differ:
- **Scale.** The grain line has single sites, single trains and short dispatch rounds. The campaign has quarters, lines of plant and 315 regions. The engine must take the length of a round and the size of a line from data. Every rate is therefore stored per day and multiplied by the days of a round.
- **Ground.** It builds on plots that players see. The campaign has no plots. Plots stay a layer of the scenario that hands finished works to Building.
- **Tuning.** Its tested openings depend on today's rules to the digit. Moved over, it becomes a slightly different game and must be tuned and played again.

**Until then:**
1. `src/sim` stays as it is, with its tests, saves and protocol. This work changes no file there.
2. The campaign lives in a new folder, `src/engine`, with one owner. It imports only from `src/shared`.
3. Both answer the same contract (`Sim` in `src/shared/sim.ts`: step, snapshot, restore, hash), so net, worker and input serve both. The campaign's commands and views are new types beside the old ones.
4. The campaign gets its own protocol number, and a save names its engine.
5. The grain line moves only when it passes, on the new engine: its own scripted games with the same winner and the same tight places, and one evening played by the owner. If it never does, two engines are kept, and this is said openly. That is a cost of a few thousand lines, and not a danger to either.

## 9. Proof
**What must balance, to the unit, every round, in every build and not only in tests**

| Counted | The sum |
|---|---|
| Each good | Opening + made + dug + grown = in stores + on the way + in sites + used + eaten + spoiled + lost |
| People | Last round + born - died = all cells; moves add up to nothing; everybody has exactly one home row |
| Hours | For each group, the twelve uses add up to the hours there are |
| Carbon | Dug and burnt + cleared = in the air + taken up by sea and land + in wood + put back |
| Plant | Opened + built = standing + shut + on the way + worn out + scrapped + destroyed |
| Trains, crews | Each in one place, or away with a round to return |
| Trust | Level now = opening + all causes, including those already cleared from the list |

A failed sum stops the game with the good, the round and the step. It never corrects itself.

**The checks**
1. **The same bytes.** 160 rounds with a scripted seat: hash of every round equal on macOS ARM and Windows x64, in node, Electron and the browser.
2. **Cut and go on.** Snapshot at a random turn, restore, go on: the same hashes.
3. **The full replay is the oracle.** Everything that is worked out by parts (carriage after a command, "what if") is compared with the whole sum, on every turn of a test game.
4. **A plain second version.** Carriage, hours and worths have a slow, obvious twin written by someone else from this file. Random worlds, equal answers.
5. **Order.** Regions shuffled, seats shuffled, systems run on copies: nothing changes but the numbers of rows.
6. **The ends of the range.** All stores empty, all full, one person in a region, every stretch shut.
7. **Each link cut.** Every `r` and `s` of the matrix is switched off alone for 40 years. If nobody's best choice changes in a tenth of the rounds (test 4 of `CAMPAIGN.md`), the link is cut or becomes a picture.
8. **The bench.** Fixed worlds (opening, year 20 at peace, year 20 in a bad drought), three runs, median and worst, both laptops, in a table in the commit. No speed-up is accepted without before, after and the same hash.

**Does the world run by itself?** Forty years, councils only, 20 seeds. These are bands for a check, and not aims for tuning.

| Measure | Should lie in | Source |
|---|---|---|
| People in 2030 and in 2070 | 8.4 to 8.7 thousand million; then 9 to 10.8 | UN population figures, from memory: **to check** |
| Carbon given out, first year | 31 to 43 Gt | Brief 21: 43.3 today; the written history has 31 in 2029 |
| Heat in 2070 | 1.9 to 2.4 with councils alone; 1.66 to 1.73 on the best roads | Brief 21: late 2.00, as today 2.37, good 1.73, fast 1.66 |
| Current made, first year | 28,000 to 36,000 TWh | Brief 19c: 31,779 in 2025 |
| Work, first year, paid and own land | 140 to 175 minutes a person a day | Brief 19c: 158 |
| Cooking and cleaning | 80 to 100 minutes | Brief 19c: 94 |
| The day in 2070 with nobody playing | 4.5 to 6 hours | Invented: it must not reach four |
| Grain reserve | 12 to 25% of a year's eating | Brief 11: 17 to 18 |
| Food below the floor | Under 5% of person-rounds without a long blow | Invented |
| Any stock, trust or habit | Not all at the bottom or all at the top after year 10 | Plain sense |
| Stories for a seat | 15 to 23 | Brief 22: about 19 |
| Regions won back from the old powers in ten years | A third to two thirds | Invented |

## 10. Building it
Every step runs, is timed on both laptops and ends with the checks of section 9 that exist by then. All twenty systems are there from step 1.

| Step | What | Done when |
|---|---|---|
| 0 | **The frame.** The block made from the layout file, boxes, ledger, hash, throws, header, bench, a page that prints one region | An empty world runs 160 rounds with equal hashes on both machines |
| 1 | **The whole world in plain form.** All 20 systems, one rule each: one crop a region, needs by share, one habit that moves, one band rule, one machine rule. Invented opening. Councils by way B with settling | 160 rounds close every ledger, and every `r` and `s` of section 3 exists in code |
| 2 | **The opening of 2030.** People scaled to the year, land, plant, power and carbon spread from seat and country figures, each row with its source or "guess". Councils pass their tests 1 to 6 | The first-year bands of section 9 hold |
| 3 | **The owner plays.** One seat, all systems on, from 2030, in the browser: the globe, one sheet for a region, one card at a time, send and wait, promise, order, a meeting, the Congress. The other seats are run by their councils and a simple bot | He has played ten years, and every number can be asked "why?" |
| 4 | **Deeper, in pairs that lean on each other.** Power with transport; land with ground and sky; hours with needs and habits; trust with councils and reaction; machines with reports; events last, since they use all. Way C is tried again here | After each pair: bench, bands, and the switch-off test for its links |
| 5 | **The table.** Ten seats, bots for every chair, joining, saves, pledges between people. Tests 2 and 3 of `CAMPAIGN.md` run on this engine and no longer on the toy | Ten instances, forty years, no split |
| 6 | **Speed, if the numbers of section 7 ask for it.** Also the Blood parity job | Before and after, same hash |
| 7 | **The window.** The grain line tried on this engine | Section 8, point 5 |

**The first thing to play is step 3.** It is rough, and its length is the real one: forty years, stopped whenever one likes. Nothing is "the small version" that must be thrown away.

**Who builds.** Steps 0 and 1 are for one pair of hands, because the boxes and the order are one idea. From step 4 each pair can have its own owner, since tables have one writer.

## 11. What is uncertain
**The three largest risks**
1. **Councils in the full world.** Way B was tried on 6 goods with invented figures, and it fell apart without its settling step. With 16 goods, two kinds of current, trust and seasons it may herd, or be so good that the player only watches.
2. **The opening is nearly empty of data.** Per region we have people (mostly of 2019, adding up to 7.68 thousand million, 63 of them guesses), area, terrain, sea, river and neighbours. Plant, land use, ages, homes, trades and stores do not exist. Spreading national figures will give plausible and wrong places. Candidates: FAOSTAT, UN population figures, Ember, Global Energy Monitor. None was fetched and no licence was checked.
3. **Twenty systems of mostly invented rules at once** may be noise. The ledger proves that nothing vanishes. It does not prove that a rule is true or that anyone cares. The switch-off test is the only defence, and it may cut a third of what stands here.

**Also uncertain**
- **Is it a game for ten?** Test 2 of `CAMPAIGN.md` failed twice. This engine gives seats more to settle (rivers, wires, slots, crews, seats voted out), and nothing here shows that it is enough.
- **Quarters are coarse.** A hungry month inside a fed quarter is invisible. Food keeps a "worst month" by season in the formula; nothing else does.
- **Current in two hours of the day** hides week-long calms. A firm-power floor stands in for them.
- **Carriage is greedy.** See section 5.
- **C against TypeScript was measured natively,** and Rust and Blood not at all here: neither is installed.

**Left out, and why**
- *Money, prices, wages:* no road leads there. Vouchers for work stay possible as a rule of the Congress.
- *Single persons by the million:* the groups carry the sums, and up to 512 named people carry the stories.
- *Weather by the day, a climate grid:* one heat for the world and a pattern for each region.
- *Armies on a map:* districts have states (held, contested, cleared, won) and no fronts.
- *More than 16 goods in store:* brief 04 allows 40, but each one costs a search and a place in the player's head.
- *Three or more kinds of sex and every people and faith as cells:* they live in named people, cases and councils. This is a loss, and readers from those places should judge it.
- *A machine that watches people, as a tool.*

**Questions for the owner**
1. If you look away from your own part of the world for five years, should life there stay as it was, or slowly get worse? *I assumed: daily life holds, and nothing large begins.*
2. When people distrust you, may a town simply say no, or does it always do what you order and make you pay later? *I assumed: a town can say no, and only the whole Congress can order it, at a high price.*
3. Does the way to work count inside the four hours? *I assumed yes. It makes near homes and good trains matter as much as machines.*
4. How long should a year feel? At normal speed forty years take about five and a half hours, at the fastest about an hour and twenty minutes, without pauses. Is that one long evening, or a game for several?
5. Which place do you want to sit in first? *I would take South Asia: heat, rivers, kitchens, landlords and crowded trains all meet there.*
