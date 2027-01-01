# The campaign engine: design

**Status: second version, 2027-01-02, after the attack in `research/28-engine-review.md`. A design. No engine code exists.** It turns `CAMPAIGN.md` into one model that can be built and timed.
It overtakes that file's "build nothing before the third round of the toy world" (owner: "core engine performance and accuracy and logic first";
"everything needs to interact so we need to have the systems designed in sync"). Section 12 says what was done with each of the review's 13 findings.

**How to read a figure.** *Brief n* means `docs/research/n-*.md`, where the source stands. *Measured* means run with the scripts in
`tools/engine-measure/`, on an Apple M1 with 8 GB and other work running. *Invented* means nobody knows, and a test must settle it. Most rules
of politics, habit and trust are invented. A figure without a mark inside a formula is invented too. Tables and messages stand one by one in `ENGINE-TABLES.md`, printed from `layout.ts`.

## The design in ten lines
1. One world of 315 regions, 160 rounds of a quarter year, from 2030 to the end of 2069. One state, no second model for any screen or scenario.
2. Twenty systems share 74 tables of whole numbers in one block of 6.1 MB. Each table has one writer. Everybody else sends it a message.
3. **Ask, grant, run, post.** All claims on scarce things are heard together. Only a complete, granted claim runs. Everything is booked once.
4. A round has one closing turn and one opening turn, each worked whole. Between them lies the open play. Nothing is ever half done in a save.
5. What is made in a round can be used in the next. Current is the only exception, and services such as meals, which are used as they are given.
6. A win and a loss are read from a few tables of exact counts and from nothing else.
7. Councils choose by what one more of each thing is worth to people's hours, and a wish counts only as far as it can be paid for and delivered.
8. Councils keep daily life going. Moving plant, sharing between seats, the big share and ending powers need a seat. Hands off must lose.
9. Trust, habits, old powers and machines act through the same hours, goods and reports as steel does. None is a bonus beside the model.
10. TypeScript on flat arrays first. All twenty systems run from step 1, beside a small world of 16 regions that must show that a player's choice matters.

## 1. The systems
| | System | What it holds and decides | Main briefs |
|---|---|---|---|
| W | **Works** | How each works ran and what held it back | 03, 04, 14 |
| B | **Building, moving** | All plant, by lots: standing, shut, in pieces, on the way; every site | 15, 17, 18 |
| L | **Land** | Crops, herds, forest, who holds the land, what farmers will sow | 03, 09, 21 |
| D | **Ground** | Soil, wells, rivers, green cover, mountain ice | 03, 21 |
| K | **Sky** | Carbon, methane, haze, sea level, heat, hours too hot to work | 21, 21b |
| E | **Power** | Noon and evening current, dams, batteries, wires | 13 |
| T | **Transport** | Track, train sets, ports, loads on the way | 15 |
| S | **Stores** | The only owner of goods. Reserves, held goods, the ledger | 11 |
| P | **People** | Everybody by age, sex and standing; homes, trades, moving | 16, 20, 21 |
| H | **Hours** | Every minute, paid and unpaid, and where freed hours go | 17, 19c |
| N | **Needs** | What reached whom, and who paid when something was short | 11, 17 |
| C | **Councils** | What a region does by itself, what it reports, how its office behaves | 02, 24, 25 |
| U | **Trust** | Each group's trust in the council's word, with causes | `JOB-10-TRUST.md` |
| O | **Habits** | Six customs, and the questions now being argued | 20 |
| R | **Reaction** | Armed and hidden counter-revolution in every region, doors, cases | 25 |
| M | **Machines** | Drafts, robots, what is known of how good they are | 19, 19b, 19c |
| V | **Events** | Nature's dice, people's stories, long blows, receipts | 22, 22b, 22c |
| G | **Pledges** | Promises between seats, with a pin and an end | 18, 24 |
| Q | **Congress** | Orders, emergency powers, the big share, votes, seats | 02 |
| Z | **Goals** | The evidence for the seven goals and for defeat; the account of waiting | 17, 18 |

**Places.** 315 regions (`src/render/planet/regions.json`, counted: 670 land borders, 190 regions on the sea, 24 with no land neighbour).
The land alone falls into 31 separate pieces, so 24 sea zones are needed as places that hold nothing. That makes 339 places and about 900 stretches.

**Groups.** Eight in each region: town or country, free or kept out, women or men. "Kept out" is those the old order kept from work, land, papers
or school: it is a present condition, and a person leaves it by getting those things. Former owners are not stored by birth.

**Goods kept in stores (16):** grain and pulses, animal food, fertiliser, returned nutrients, coal, oil and gas, ore, steel, copper, cement, plain chips, fine chips,
spare parts, cloth and household goods, medicine, timber. Current is made and used within the round. Kits are not goods: a kit is plant that has a purpose (section 5, B).

**Kinds of works (32):** farm machinery, grain stores, kitchens, water and sewers, clinics, schools and creches, cloth and household, coal stations, oil and gas
stations, sun and wind, firm clean stations, power stores, ore mines, coal pits, oil and gas wells, steel, cement, copper, fertiliser, machine building, parts and repair,
plain chips, fine chips, medicine, rail shops, ports, computing halls, robot works, air works, pumps and drains, dykes and dams, forestry. Each has a second way of working:
small, slower and with more hands, or large. A line is one unit of plant, and its size is fixed by kind in the data.

## 2. The state
**One block.** One `Int32Array` of 74 tables, 1,524,131 whole numbers, 6.10 MB (`layout.ts` counts and checks them), and 16 MB of working room that is never saved. Brief 12 allows 200 MB.

| System | Tables |
|---|---|
| the frame | `head`, `late` |
| Stores | `stock`, `held`, `promised`, `ledger` |
| Works | `ran`, `limit` |
| Building, moving | `lot`, `project`, `rig` |
| Land | `area`, `field` |
| Ground | `ground`, `groundRest`, `wood` |
| Sky | `sky`, `hot`, `emitted` |
| Power | `power`, `wire` |
| Transport | `track`, `consignment` |
| People | `age`, `home`, `crew`, `study`, `away`, `move`, `peopleRest` |
| Hours | `use`, `asked`, `base`, `freed` |
| Needs | `unserved`, `paid` |
| Councils | `choice`, `council`, `reported`, `report` |
| Trust | `trust`, `loss`, `meeting`, `judged`, `told` |
| Habits | `habit`, `question` |
| Reaction | `band`, `follower`, `door`, `case` |
| Machines | `machine`, `robot`, `learnt` |
| Events | `hit`, `blow`, `card`, `receipt`, `mark`, `person` |
| Pledges | `pledge`, `word` |
| Congress | `rule`, `mandate`, `seat`, `ballot` |
| Goals | `proof`, `place`, `past`, `streak`, `goal`, `waited`, `start`, `year` |

Ages stand by single year, because five-year bands would smear the children born in 2030 over about nine years, and brief 20 needs to know when they enter the councils (about 2048).

**Exact units.** One rule for each flow, so that nothing needs a remainder unless it truly divides.

| Flow | Unit | How it stays whole |
|---|---|---|
| Goods | kg in two words; chips in pieces | A recipe takes whole kg for one unit of work, and a grant is a whole number of units. So 101 MWh from coal take 58,580 kg and give 111,100 kg of carbon dioxide, with nothing to round |
| Current | MWh for noon, MWh for evening | A wire's MW is turned into MWh by the hours of the period when the track table is made |
| Work | Minutes, in two words by group | A works' unit takes whole minutes. 16 hours x days x adults is exact. "Asked" is a mark on minutes already counted, never a second count |
| Services | Persons served for the round | Whole persons. No share is stored |
| Plant | Lines, in lots | A line moves, breaks or is scrapped whole |
| Births, deaths, sickness | Persons | The only true fractions: `persons x rate / 10,000,000` a quarter, with one remainder for each group and each cause |
| Slow stocks (soil, wells, cover) | Millionths of the whole | One remainder for each stock |
| Carbon | kg in three words | Added in kg from the recipes. Heat is computed from tonnes once a round and is not a stock |
| Trains | Paths, trips, and tonnes of load | Each good has a fixed weight. A thousand fine chips are 2 kg (invented), not "a thousand" |

**Arithmetic.** A product stays under 2^53 when one factor is under 2^31 and the other under 2^21. Factors are applied one at a time: `scale(x, f) = floor(x x f / 1000)`, and each factor is checked to lie in its range first. Three factors are three steps, never one product. Every sum is checked before it is
stored, and the engine stops with the table's name, because an `Int32Array` would wrap without a word. Goods in sums reach 10^15 kg at most, which a double holds exactly. The few comparisons that need more (section 9.1, a trade's longest day) use `BigInt`.

**Full.** A yard has room for its goods, and a load that finds no room waits in a siding as "on the way". When a list of rows is full, an *act* is refused with that reason. **A fact is never refused:** hunger, loss and blame have a fixed place for each group and cause, so they cannot run out of rows.

**Derived, and never stored:** how long a store lasts, the gap between groups, a region's tightest limit in words, the worth of one more of each thing, odds, every forecast.
**Fixed data outside the block:** names, graph, recipes, river order, text, the event deck, and the world's hidden draw (how good machines truly are, which long blows come). Every peer has the draw, and previews and bots may not call it. That is honesty by rule and not secrecy: a cheat who reads memory can see it.

## 3. Who acts on whom
Left acts on top. **r**: the other reads its tables. **s**: it sends the other a message. **b**: both. **.**: nothing.

```
   W B L D K E T S P H N C U O R M V G Q Z
W  # s . s s s s s . s s r . . . s . . . .
B  r # s r r b b b b b r r r r r r r b . .
L  . . # b b s . s . s . r . r r . r . . .
D  . . r # b r . . . . . . . . . r r . . s
K  . . r r # r . r r r . r . r . r r . r s
E  . . . s s # . s . s r r . . . r . . . .
T  . b . . s s # s . s . r . . r . . b . .
S  . . . . . . . # . . . r . . r . . . . .
P  r r . . . r b . # b r r r r r r r r r s
H  . . . . . . . . b # . b r r . r r . r s
N  . . . s s s . s b s # r b . r . r . r s
C  r b r r . r b r r b r # b b b r b b r s
U  . r r . . . . s r b . r # r r r r r . .
O  r r r . . . . . r r r r b # r . r . b .
R  r b r . . r b s b b . r b r # . r r r s
M  r . r . . . . . . b . b r r . # r . . .
V  r b r b . r b s b b . b r s b s # b r .
G  . b . s . s b s s . . r b . r . r # r .
Q  r r r . r r r r r r r b b r b r r b # s
Z  . . . . . . . . . . . r . . . . r . r #
```
A system writes its own tables and no others. In tests it gets read-only views of the rest, so a breach is a crash and not a habit.

**216 of 380 one-way links exist, and 44 pairs have none.** Each empty pair was asked: is there a real effect that no third system carries?

| Pairs with nothing between them | Right? |
|---|---|
| Works, Building, Land, Power, Transport, Stores, Trust, Habits, Machines, Pledges with **Goals** | Yes. Goals ask how people live, never what stands. They get evidence, and it comes from those who count people, heat, arms and acts |
| **Land** with Works, Transport, People, Needs, Pledges | Yes. Crops pass through Stores. Who owns land reaches people as a cause in Reaction and Trust |
| **Ground** with Transport, Stores, People, Hours, Trust, Habits, Reaction, Congress | Mostly. Low rivers stop barges through an event; a dry well is a refused claim for water, and so an hour and a grievance. **Weak spot: building does not seal soil except by taking land** |
| **Sky** with Trust, Reaction; **Power** with Trust, Habits | Yes. They are felt through hours, harvests, homes and storms |
| **Transport** with Needs, Trust, Habits; **Stores** with People, Hours, Habits; **Needs** with Machines, Pledges | Yes. A load feeds nobody until it is in the store, and people eat through Needs |
| **Works** with Trust | Yes. It is the service that is missed or the promise that is kept |
| **Machines** with Transport, Stores, Needs, Reaction | The first three yes: a robot is fewer hands in a claim. **With Reaction it is open:** a machine that watches people is left out as a tool. It may come as a proposal before the Congress, and a Yes would be one of our own wrongs |
| **Pledges** with Works, Land, Sky, Hours, Needs, Habits, Machines | Yes. Plant offered before it is asked for is the habit of sharing, which Habits sees in Trust ("came unasked") |

**The matrix of `CAMPAIGN.md`, cell by cell.** "Next" means felt from the next round.

| Row acts on column | Carried by | When |
|---|---|---|
| Work on work: machines make machines | W finishes kits, B holds them as lots with a purpose and puts them up | Next, then the building time |
| Work on ground and heat: steel, coal, cement warm; moved plant spends little | W posts burning to K; a moved works asks only for parts | Same round; heat next |
| Work on people: a short day fills the council | Kitchens serve, so N asks for less work by hand; the hours are there when C asks | Same round; the better decision next |
| Work on habits: a kitchen makes a new custom possible | O reads `lot`: the means | Next |
| Work on machines: power, chips, copper | Halls and robot works are works with those recipes | Same round |
| Ground on work: hot hours lost, best crop moves | `hot` lowers the hours H can grant; L picks crops by soil, water, heat | Same round; the next sowing |
| Ground on itself: dry forest burns | V reads `wood`, `hot`; burnt hectares to D; D tells K the carbon | Blow, then next |
| Ground on people: water comes first at the meeting; a flood invites orders | C's tasks put water first; a flood's card offers an order, which U charges | Next |
| Ground on habits: festivals shift; drought asks who goes first | Drought: V opens the question "ours first". **Festivals are text only,** with no rule | Next |
| Ground on machines: halls drink in dry years | Halls claim cooling water in the last rank of making | Same round |
| People on work: true reports waste less | Wants and surpluses are booked from `reported`; a hidden surplus stands idle, a false one is found missing at loading | Same round |
| People on ground: they know which well is dry | Books on wells made by hand are true; drafted ones repeat last year's figure | Next |
| People on people: a kept promise fills the next call | U: shifts come unasked for the next live act | Next |
| People on habits: an open quarrel, decided, moves a habit | O: means, example, argument | 4 to 12 rounds |
| People on machines: someone must check and say no | M asks H for hours to check; unchecked drafts keep their gaps | Same round |
| Habits on work: unpaid work shared; plant offered first | H splits home work by the habit; C offers idle plant without being asked from the third step | Same round; next |
| Habits on ground: what people eat and burn | L and N read `habit`: animal food, fuel in the home | Next |
| Habits on people: bad news comes early | C's report of a loss waits two rounds, one, or none | Next |
| Habits on habits: each opens the next question | O opens the next from a fixed list | Next |
| Habits on machines: is signing reading? | The habit of office by turns sets what share of drafts is truly read | Next |
| Machines on work: office hours, later robots | Fewer minutes in the claims of W, L, N | Next |
| Machines on ground: forecasts against power | A blow is announced one opening earlier, so a load can still leave before its pin; the hall's current is paid | One round earlier |
| Machines on people: more languages, or nobody there | M lowers the minutes a task needs; a task nobody signed counts as settled by the office | Next |
| Machines on habits: skill by hand fades | O reads `robot` and `machine`: a trade nobody practises gives no example | Next |
| Machines on machines: all share one fault | One throw for each maker, not for each place | Blow |
| Chance on work, ground | V reads `lot` repair, `hot`, `ground`; losses to B, D, S, T, P | Blow |
| Chance on people: a letter, a strike, a recall | Cards, with odds from U and C | Card now, answer by the end of next round |
| Chance on habits: a film, a hoard, a movement | An opening to O; a hoard is a case in R | Next |
| Chance on machines: one error everywhere, one morning | The fault goes to M, and is found where someone checks by hand | Blow, found later |

## 4. The order of a round
**The one rule.** Nobody spends a scarce thing because it was there this morning. Everybody says what they would use, all are heard together, and whoever gets a complete claim does the work. What was refused did not happen and cost nothing.

```mermaid
flowchart LR
  subgraph close["Closing turn"]
    ask["Ask"] --> grant["Grant"] --> run["Run"] --> post["Post"] --> live["Live"] --> judge["Judge"] --> prove["Prove"]
  end
  subgraph open["Opening turn"]
    blows["Blows"] --> books["Books"] --> choose["Choose"] --> settle["Settle"] --> book["Book"]
  end
  play["Play, 600 ticks"]
  prove -->|"late post"| blows
  book -->|"loads with pins"| play
  play -->|"goods that arrived"| ask
```

### The closing turn
| Phase | What happens |
|---|---|
| **1. Ask** | Every system writes its claims. A claim has a place, a rank, a number of units, and what one unit takes: minutes of each group, noon and evening current, water, up to four goods. Claims include eating, fuel, cooling, traction, train crews, guards, care, study, checking, council tasks, mending and sites. Nothing changes |
| **2. Grant** | One routine hands out everything, rank by rank (below) |
| **3. Run** | Granted units run. Each makes one posting: taken, made, minutes, burnt, served |
| **4. Post** | Stores, Hours, Ground, Sky, Building and the rest book them. Every posting has one identity (system, row, round) and is booked once: one account down, one up |
| **5. Live** | Deaths from hunger and sickness, births, training. Homes: all who wish to move are matched once with empty homes. Soil, water, air. In the fourth round everyone grows a year older, and then the newborn enter age 0 |
| **6. Judge** | In this order: pledges, reaction and courts, habits, machines, offices, Congress, and **Trust last**, because all the others give it causes |
| **7. Prove** | Evidence, win or loss, the ledger, the hash |

**The grant, exactly.** On hand for a claim are: goods in the yard at the closing, less what is promised elsewhere and less the reserve; minutes each group can still work (12 hours a day at most, less heat, sickness and absence); water at the place; current.

| Rank | Who | Note |
|---|---|---|
| 0 | Stations, their cooling and their fuel trains; mending that keeps a station, a pit or a parts works above its stopping point | Stations ask for what the other ranks together want. Each keeps ten days of fuel that nothing else may claim, so a dark region can start again |
| 1 | Food, drinking water, medicine, kitchens, clinics, creches, guards against a live threat | May draw on the reserve |
| 2 | Work by hand for what rank 1 could not serve | Asked after rank 1 is known. It comes out of the same minutes as the works, so a dead kitchen costs the steel mill its hands |
| 3 | What is promised: pledges, loads, visiting crews; hours for open council tasks | |
| 4 | Fields, other mending | |
| 5 | Making | |
| 6 | Building, study, trials | |

A council may change the order of ranks 4 to 6, and the Congress that of 3 to 6. Within a rank, from one picture, each claim gets the same share of the scarcest thing it uses; then what is left goes claim by claim in the order of *need per head, years waited, and a throw keyed by the claim's own name*. After the last rank it goes round once more, because a claim stopped for
want of hands has let go of its coal. Then it ends. River water counts at its place and at every place downstream, so a town at the spring and a town at the mouth get the same share. *Checked* (`round.ts`): 58 t of coal wanted by a station and a mill make 100 MWh and no steel; two river towns that want 80 each of 100 get 50 and 50.

Current is made only as far as it was granted, after the wires have carried surplus by Transport's routine. Fuel for the rest is not burnt and stays in the yard.

### The opening turn
| Phase | What happens |
|---|---|
| **8. Blows** | The late post is opened: raids, killings, track cut, goods kept back or given out, drafts. Then nature is thrown for every place. Losses are booked **now**, as "lost", before anybody plans with the goods. Cards are dealt |
| **9. Books** | Each council writes its books, by hand or drafted. From here planning reads only the books |
| **10. Choose** | Each council lists its wishes from the same books |
| **11. Settle** | All wishes are heard together (section 6). Accepted sites become rows |
| **12. Book** | Carriage is booked from surplus to want. Each load gets a pin, the last tick at which it can leave and arrive before the closing, or before its date |

### Play
A turn is 200 ms, and a tick is one turn at speed 1. Play has 600 ticks. Commands are worked in the turn the host put them in. Loads leave at their pin and arrive at their date. **Whatever has arrived when the closing begins is simply in the yard,** and may feed a person or mend a mill. So a load needs no second message to Needs, and nothing can be counted twice. At tick 300 the
carriage of what is still wanted is booked a second time, with the room that has come free.

**When an effect is felt.** *Same closing:* current, hours, services, damage already booked. *Next round:* everything made, harvested, built, learnt, believed or reported. *Later:* long loads, buildings, trades, questions, ice, sea. A chain needs one round for each link, and a player can count it.

### Every message has a class
The class fixes who makes it when, who uses it when, what a refusal means and how it is saved. All 98 stand in `ENGINE-TABLES.md`. A message without a class, and a class left undelivered at the end of its phase, fail the build.

| Class | Made | Used | If refused | Kept |
|---|---|---|---|---|
| **ask** | Ask | Grant | It does not run. The reason is stored. Asked again next round, never owed | Not kept: same turn |
| **post** | Run | Post | Cannot be: it was granted | Same turn |
| **word** | Post, Live, Judge | Later phase, same closing | Cannot be: it is a fact | Same turn |
| **late** | Any closing phase | Blows, next turn | Taken as far as the thing is there. The rest lapses, and the row says so | A row of `late` |
| **plan** | Choose | Settle, Book | Back to the open wants with its reason | Accepted ones are rows |
| **act** | A command | The same turn | The seat is told why, and what would make it possible | The row, and the log |
| **tick** | A pin or a date | The same turn | Was reserved. If the way is shut, the load waits or turns back | The load's row |

So the cases that used to arrive after their owner had closed are settled. Deaths by a band, raids and damage are *late*. Trust that changes because an argument was won is a *word* before Trust is worked. Hours saved by a machine are fewer minutes in next round's claim. A delivery judged at the closing was a *tick*.

### Turns, saves and peers
1. **Time is the host's.** The host puts each command in a numbered turn (`src/net/session.ts` does this today). When a packet arrived plays no part. A pin at tick 50 is passed when turn work reaches tick 50, before that turn's commands. A command in that turn is too late, on every machine and in every replay.
2. **Claims in one turn are heard together.** All commands of a turn are read first. Those that want the same slot, goods or plant are ordered by rank, need per head, and a throw keyed by *seat name, the command's own number and the round*. The seat's place in the lobby is never used. Those that touch nothing in common are worked in sending order. One keyed number for each claim also means that
  the order cannot run in a circle.
3. **There is no half-finished opening.** Closing is one turn and opening is the next, each worked whole in the worker. `head` says which comes next. A save may fall between them and holds everything, since the only thing that crosses is the `late` table. Commands that arrive in these two turns are worked at their end. There is no cursor, no pending list and no slice.
4. **Ready and fast.** "Ready" counts only in play. When all are ready, the remaining ticks are worked in order in one turn, so every pin and arrival still happens, and the closing is the next turn. At speed 4 a turn is four ticks. At speed 0 no tick passes, and commands still work.
5. **The hash** is a hash of the tables' hashes. Each closing and opening turn, each save and each load works all of them. At the checkpoints between (every 25 turns, as today) only tables that an act or a tick can write are worked again. The answer is the same number, in the same turn, so today's contract holds. In tests every checkpoint is also worked in full.
6. **A second worker never decides when.** Its job carries the turn, the count of accepted commands, and the turn in which its answer is due. The host's bots act at ticks 100, 250, 400 and 550, each from the picture of the point before. If the answer is late, the host waits there. The log holds what they did, so guests and replays never ask a bot. After a change of host the new one starts its bots from the present picture
  for the next of these points. A player's "what if" shows the turn it was made for, and is thrown away when a command has changed what it rests on. Neither may see hidden stocks, the hidden draw or a coming throw.
7. **A save** is the head, the block, its hash, the opening and the log. Joining sends the block as bytes, packed, and not as base64 inside JSON: 6.1 MB would become 8.1.
8. **The contract.** `Sim` in `src/shared/sim.ts` names the grain line's types, and `src/net` reads `state.seats` from it. Step 0 makes it general without changing it: `SimOf<State, Command, Event, Act>`, with `Sim = SimOf<WorldState, Command, SimEvent, BotAct>`. The campaign's `state` is a thin reader over the block that offers `seats` with `control`, the clock and lookups by name. `step`, `snapshot`, `restore`, `hash`
  and `acted` keep their meaning. Each engine has its own protocol number, and a save names its engine.

## 5. The rule of each system
`/` rounds down. Every constant is a row in one data file, with its source or the word "invented".

**W. Works.** A claim is `min(lines x days x run, what is needed)` line-days, where `run` is the council's choice and lines are the running lots above repair 300. What is granted runs, and each line-day takes and gives the whole kg, minutes and MWh of its recipe. The thing that refused the rest is stored as `limit`. No need means no claim, so nothing is ever divided by a demand of nothing.
Wear is a loss of *full* repair: `1000 / life in rounds` for a round of full running, a quarter of that standing still, by days run. With a life of 80 a new line that nobody mends stops after 57 rounds. Coal station: 580 kg of coal and 1,100 kg of carbon dioxide for a MWh (brief 13). A chip line opens at 30% good chips and learns by its own rounds of running, 16 alone or 8 with a teacher (brief 14); `lot` keeps both. *Player sees:* "Runs at 62. Missing: 14 fitters. They live in Ludhiana."

**B. Building and moving.** Plant is kept in **lots**: same place, kind, way, state and repair. States do not overlap: kit, running, shut, in pieces, on the way, being put up. Machine building makes *kits for a named purpose*, or kits of a kind that wait for one; two mill kits are never two kitchen kits. A site keeps what was brought to it until it is used, salvaged or lost. Goods go in by kg: 165 kg of cement and 54 kg of steel for a square metre of home (brief 16).
**A line moves whole.** Nothing of it disappears on the way. It arrives with a worse repair, `loss = 250 - rig / 5` of 1,000, and so with a bill for parts and fitters before it runs. A practised crew loses 50, a new one 250 (invented). Scrap is counted once, when a line is given up: its weight in steel.
**A move needs four answers:** the town that gives, the crews who go, the town that receives, the neighbour who was passed over. Each answer is yes, no, or yes with a date or a thing in return, and is kept with the site. The lot is reserved when all four stand. A no is a no unless the Congress orders it, at the price in Trust. *Sees:* both towns' days before and after, and the trainloads.

**L. Land.** `harvest in kg = hectares x base yield`, then scaled one factor at a time: soil (millionths / 1000), water granted / water wanted, fertiliser, heat, will, share kept after pests and loss. Without fertiliser 650, with the full measure 1,000 (invented; brief 03 has crop data to replace it). For each degree above 2030: maize -7.4%, wheat -6.0, rice -3.2, soy -3.1 (brief 21). Work and water are claimed in each season's round, and a crop's factors are the worst of its seasons.
**Will to sow** compares one agreed bundle with what came: `aim = 500 + 500 x delivered / agreed`, and it moves a quarter of the way each year. So goods sent in full bring fields back from half to seven eighths in five years (computed: 500, 625, 719, 789, 842, 881). Land goes to the landless by a decision of the region: one round for the right, four for the surveying. *Sees:* this year's field against last year's, largest cause first.

**D. Ground.** Soil: loses by crop and tillage, gains by rest, pulses, returned nutrients. Wells: what can be pumped is granted from `store + rain` **before** the field is watered, so a well cannot be overdrawn, and each metre of depth costs more current. Rivers: one amount a basin, shared in the grant. Forest stands by age (burnt, young, grown, old), fire takes at most what stands, and young wood needs 20 years. Ice feeds the river less after its
peak; the loss counts only slowly (brief 21b). 100 million hectares of new forest take in about 1.3 Gt a year at full growth, and cool by only 0.02 degrees in thirty years (brief 21). *Sees:* a well with a mark for 2030.

**K. Sky.** Heat in millionths of a degree `= 1,500,000 + carbon x 45 / 100 + (methane - 500,000) + (400,000 - haze)`, with carbon in million tonnes of carbon dioxide added since 2030. Methane moves 1/48 of the way a round toward what is given off, haze 1/20 (brief 21). So closing coal warms first and cools later. Two accounts stay apart: **fuel** (dug, stored, burnt) and **the air** (given off by a recipe, by land or by methane leaks; taken out by wood, soil, sea and machines).
Coal in a yard is not yet in the air. Hot minutes: `base x (1,000 + 60 x tenths of a degree above 2030) / 1000`, at most 480; moving work to cool hours wins back 30 in 100 (briefs 21, 21b). *Sees:* the heat, and beside it what is already on the way.

**E. Power.** Two goods, noon and evening. Sources in this order: sun, wind and river, firm clean, then fuel. Batteries and lakes each hold a stock with a limit: surplus noon current goes in, and 85 in 100 come back from a battery, 72 to 78 from a pumped lake (brief 13). Wires use Transport's routine with a limit and a loss of 3 in 100 for each stretch (invented), paid by the sender. What is short is shed by the ranks of the grant.
Cooling in homes claims evening current for `people x hot minutes`, and what is refused is counted as heat suffered. *Sees:* two curves and the one evening hour that is missing.

**T. Transport. Two routines.** Medicine first, because it weighs nothing, then food: **true best coverage**, the most that can arrive at all, and of all ways to do that the fewest tonne-days. A later load may turn an earlier one round. Every other good, and current: the **cheaper way**. Each search serves all it can reach from the nearest stores and repeats until nothing moves, without a limit on searches.
- *Checked against an independent answer* on 2,000 small worlds with single and double track (`round.ts`): best coverage was right in amount and in days every time. The cheaper way fell short in 14, by 0.12% in all.
- **It looks at one good at a time.** Food and medicine together are not proven best, only food after medicine.
- A load whose way is longer than the time left arrives next round and is shown as late. On the real map the longest way in the trial was 30 days of 90 (invented day lengths), so this should be rare.

**Three limits, and the smallest counts.** `room = min(train paths, trips the sets can make, trips the crews can make) x 2,080 t`, and ships have berths for paths. A set works one stretch to and fro: `trips = sets x 90 / (2 x days + 1)`, which already pays for its empty way home. Loads change engine at the end of a stretch. Single track has one number for both directions (22 to 40 trains a day, brief 15), double track has two. Sets, fitters and
crews can be sent from one stretch to another, and come next round.
**Rebooking.** An act books on the room that is free. If there is none, it may push out loads of lower rank that have not left, and these go back to the open wants with the reason. Room that comes free is used by the next act or by the second booking at tick 300. Loads that have left are never changed. *Sees:* the load, its train, its pin, and two lines: what fails if I send it, and what becomes impossible if I wait.

**S. Stores.** `new = old + arrived + made + salvaged - used - sent - eaten - spoiled - lost`, each by postings with one identity. Goods have three marks: free, promised, held back. Dry grain hardly spoils in a sound store (brief 11). The reserve belongs to the region and opens for rank 1 alone. *Sees:* rounds of cover, and how old the report is.

**P. People.** Everybody has one home row. `age` counts residents; a visitor, teacher or guard is the same person marked `away` with a date to return, and works where he is. **A person has one main trade,** kept by sex and four age bands, so the sum over trades can never pass the adults of that band, and a retiring fitter is not a young one. Each year a fifteenth of a band moves up.
**The year's turn:** everyone grows a year older, the oldest row keeps its survivors, then the newborn enter age 0. Moving: each person who wishes asks for one place. Wishes are counted **before** homes are, then matched once with places that are empty and sound. Who found none waits, and the wait is evidence (goal 4). Four kinds: chosen, agreed (told four rounds before, a home ready), forced, held. Rates of birth and death must come from UN figures (not fetched; licence to check). *Sees:* families, and the names of a few.

**H. Hours.** `adults x 16 hours x 60 x days = works + field + building + mending + home + care + journey + guard + learning + governing + rest`, to the minute. Granted minutes never pass 12 hours a day. Home and care are split between women and men by the habit of sharing. **The day** is all of them except learning, governing and rest. A freed minute goes once to rest, building, learning or governing. A question opens only when two uses want the same people.
- *Is four hours possible?* Today about 243 minutes a person: 158 paid and on one's own land, 85 unpaid for cooking and cleaning (brief 19c). With 77 adults in 100 that is 5.3 hours an adult, **before child care**. Halve trade, finance, law and government (37), farm work (44) and cooking and cleaning (85): 160 minutes, or 208 for each adult. That leaves 32 for care of children and the old and for more teachers. **Tight, and possible without thinking machines.** A mean proves nothing about the longest day, so goal 1 looks at every group and trade.

*Sees:* one clock for women, one for men, and the hours since the last Congress.

**N. Needs.** Eight: food, home, water, light and heat, care, school and creche, household goods, journeys. Each counts **persons unserved**, by group. Who pays: the reserve if it is there in time, then hours, then the need. Work by hand can replace kitchens, water carrying and creches, never a surgeon or a medicine. Food is looked at month by month: what a region had in the yard plus what had arrived by then, against what three months need, and the worst month counts.
Being asked for payment is counted even where the law says free: low trust lets private payments pass (`JOB-10-TRUST.md`, section 3). *Sees:* who ate, who waited, who worked longer for it.

**C. Councils.** Section 6. **Offices harden** in five steps, each reversible, when checks are missing (brief 25): it keeps a power after its reason has ended; it hands out scarce things as favours; objectors lose their posts; the favoured trade among themselves; they get guards. Then it is captured, and its people can become a new armed core.
`tasks = 2 + live sites + open pledges + orders in force + open cases + a tenth of the works`, each with named minutes, so **success makes more to decide**. People settle tasks in the order the matter was raised, with the minutes granted to governing. The office settles the rest, and each such task is kept. Each of seven checks (recall, rotation, open books compared with the yard, inspection by workers of another district, a court no office appoints, arms held by the district, an end date on every power) blocks one of the steps. *Sees:* who decided, how many came, and the last time someone counted the yard.

**U. Trust.** The contract is `JOB-10-TRUST.md`, by group. 0 to 1,000, opening 300 to 400. Lost: broken promise 60, a power in force 100, a compulsory order 20, a longer week unexplained 40, went without 40. Gained: kept promise 10, something in use 40, lighter work at the year's end 60, a meeting's word kept 40. At most +80 and -150 a round, and what is stored is what was really applied.
- **A meeting pays only for a change.** It must be about one live act, in the hands of the people there, and name something that is *missing when it is said*. It pays once, when that thing is there and the longest week did not grow. "Nobody will miss a meal" pays nothing where nobody does.
- **An unasked shift** needs trust of 500, a meeting about a live act, and that act still open. It comes from the group with the shortest week and never lifts it above its opening. Two shifts from 750.
- **An order is judged by its result** within four rounds on the same people: meals missed, longest day, carrying, child care. What those were before is stored with the order. Clearly better: the whole loss comes back at once with 10 on top, **outside** the limit of 80. As before: half. Worse: nothing.
- **Mending** gives back half of what a cause really took. Each group has one place for each of eight causes, so nothing overflows.
- **Keeping back:** under 250, up to a fifth of what is *above the district's own need*, at most one load of each good. It comes out at 250, when the broken promise is made good, or when the yard is counted by another district. That is the way back from the bottom.

All invented. *Sees:* the three largest causes, with the name of the act.

**O. Habits.** Six, each at one of four steps: taken for granted, questioned, tried, custom. A question closes upward with the **means** (works that stand and run), an **example** and an **argument** with hours to hold it, in 4 to 12 rounds (brief 20). The first example can be a **trial of its own:** a council gives one kitchen or one post to it for a year. Force changes only what is *said*; when the order ends, the habit falls a step lower. Custom is a year held with no order. It slides back when its means are gone for a year.
Children aged 6 to 16 take over what is done and not what is said. *Sees:* two people who disagree, and what each would need.

**R. Reaction.** In every region: a core, arms, stores, and followers, each a person counted once under the main cause. Its form is local (brief 22b). Five causes are inherited and five are our own making. **A grievance is not a follower.** Open losses in Trust set how many can be recruited: `joined = min(people with an open cause / 50, what the band can feed)`, and people leave when their cause is met. A band eats its stores every round. At nothing it gives up ground that round, loses a quarter of its followers each round, and the core stays with its arms until they are handed in or found.
Guarding takes 400 hands a round and a standing force 2,000 (brief 25, invented). Each armed act is a case with a place, a person, and a date. Two signs are shown over two rounds before anyone is killed. A district is *won* after two rounds of food for all, a militia its council can recall, nothing taken by order, and no column from outside. That is a state of the ground, and **not** the proof of peace.
About one old file in four names the wrong person. Nobody is held without a hearing by the end of the next round, and the truth is out within eight rounds (owner). Cases are heard by an elected court that no office appoints: the accused is heard, the act is named, and the ruling is repair, work, or keeping apart with an end date. Torture, shaming or punishment of a family cannot be ordered: if it happens, it is a wrong that the seat must answer for. *Sees:* a map of what is known, and one case at a time.

**M. Machines.** Drafts in four jobs (dispatch, reports, teaching, clinics), each by hand, drafted and signed, or left to decide. A decision about a person always has a person who signs and another who hears the appeal. `minutes saved = scale(scale(office minutes, use), quality)`; `gaps hidden = scale(scale(gaps, use), 1,000 - checking)`. Skill by hand falls 10 a round where less than a quarter is done by hand and rises 20 with a teacher, down to 200; checking is never better than skill.
Robots lower the minutes in a claim, at most to the share of that job a robot can do, less their fitters: 47 people for 1,000 robots that fail every 500 hours, 5 at every 5,000 (brief 19c). How good they get depends on the world's draw **and** on what the table puts into them (owner). They could save 5 to 102 minutes a person by 2060 (briefs 19c, 21b). No goal may need them. *Sees:* the draft, who signed, and the last time it was done by hand.

**V. Events.** `roll = mix(seed, kind, place's name, round)`, in millionths, against odds in millionths, scaled by three factors one after the other (1,000 leaves it as it was), at most 900,000. About 6,300 throws a round. A fault common to all drafts has one throw for each maker. An act changes odds and never the roll, so nobody gains by reloading. An unmended dam fails once in 200 rounds of great flood, a mended one once in 2,000 (brief 22). An event names a need: who, what, how much, by when. An answer is an ordinary act, and half met counts as half.
The story clock: nothing for five rounds, then +8 in 100 a round. *Sees:* the receipt.

**G. Pledges.** Giver, receiver, what, how much, by when, what happens otherwise. Five amounts stay apart: promised, reserved, sent, arrived, released. Saying yes reserves path, goods, hands and plant in that same turn or is refused. So a promise can fail only through a blow, a false book or a later choice. Only what is promised and neither reserved nor sent goes back to the queue, so a load on the way is never asked for twice. If a yard count finds the goods were never there, the reservation
ends at once, the receiver is told who counted and what was missing, and a new promise can be made. *Sees:* its pin on the map.

**Q. Congress.** Every five years the share for machines against the things of today, the carbon share of each seat, and what is free. In between: orders and emergency powers, each with a task, an end date and the body that takes over. Marx sets aside, before anyone consumes, what replaces worn means of production, what expands it, and a "reserve or insurance funds to provide against accidents, dislocations caused by natural calamities" (*Critique of the Gotha Programme*, Part I). That something is set aside is not voted on; how much is. A movement
from below can vote a seat's delegate out. *Sees:* two drafts, and the day each gives to one named family.

**Z. Goals.** Section 9.1. *Sees:* the nearest breach and where it is.

### Loops, and the rule that holds each
Each brake is a formula above. The last column is its one-step test.

| Loop | The brake, as a rule | Test |
|---|---|---|
| Saved hours build what saves hours | A claim is at most the need; every running line wears | Ten lines at half speed give half; no demand gives no claim |
| No parts, worn plant, no parts | Rank 0 mends parts works, pits and stations up to 350 before anyone else gets a part | The last part goes to the parts line at 300, not to a kitchen |
| No coal, no trains, no coal | Ten days of fuel kept at each station; fuel trains are rank 0, or burn oil from the sender | A region at zero restarts within a round |
| Tired people skip meetings, the office decides, orders tire people | Care is given at meetings (rank 1); recall needs a tenth of voters and no hours of the office | Ten tasks of two hours and twelve hours: six settled, four named as the office's |
| Success makes more to decide | Tasks grow with sites and pledges; a region takes no new site when its own people settled under half of last round's tasks | Twice the sites, same hours: the office's share grows, then sites stop |
| Low trust, goods kept back, shortage | At most a fifth of the surplus, never of the own need; released by a count or a made-good promise | Stock 100, need 90, trust 0: 2 kept back, not 20 |
| Trust brings shifts, shifts bring trust | Shifts belong to one live act and to the shortest week | Ten meetings about nothing: 0 |
| Hunger feeds bands | A band eats its stores; at zero it scatters at a quarter a round | One round of stores, no door: gone from the ground in two |
| Force makes wrongs, wrongs make followers | Every armed act is a case; repair closes the cause | 2,000 under arms and no act: no new follower |
| Heat, cooling, coal, heat | Cooling claims evening current up to what is served; hot minutes end at 480 | 300 minutes and one degree: 480 |
| Dry wells, deeper pumps | Water is granted from what is there | Store 5, rain 1, wanted 9: six |
| Fire, carbon, heat, fire | A fire takes grown and old wood only, at most what stands | Burnt twice: nothing the second time |
| Drafts hide gaps, a false load is booked, the promise fails, more is hidden | One books in four is made by hand; the count cancels the booking and names the error | A load that does not exist is struck out within eight rounds |
| Skill by hand fades | Floor of 200; lower skill, worse checking | No hand work for 80 rounds: 200 |
| Everyone moves to the good place | One wish a person, matched once with sound empty homes | 100 people, two equal places with 30 homes: 60 go, 40 wait |
| All councils build the same scarce thing | Settling (section 6) | An island still gets its parts works |
| No goods back, less sown | Will stays between 500 and 1,000 and follows the bundle | As computed under L |
| A custom needs an example | A trial of its own counts | The first region in the world can start |

## 6. The councils
**The task.** 315 councils run daily life every round, well enough that a player can look away and, by what they may *not* do, not well enough that the world is saved without players. Today's method (copy the world, play it eight rounds for each act) took 199 s for one closing turn at 300 regions (brief 12).

**What a council decides:** how fast each works runs; the order of ranks 4 to 6; what to mend; sites for its own region; what reserve to keep; what to ask for and what surplus to release; where freed hours go; a meeting; one question or a trial of its own; an answer to a card nobody else took.
**What it never decides:** moving a works or a crew between regions, a promise between seats, the big share, an emergency power or its end, land across a border.

**What was compared**
| | Way | Verdict |
|---|---|---|
| A | Remembered thresholds ("under two rounds of coal, build pits") | 1.2 to 1.9 hours behind a careful player in the toy world (briefs 17, 18). Kept as the rival |
| A+ | A with the first settling step (the review's fair rival) | Most of B's gain over A came from settling, as the review showed |
| B | What one more is worth, with the first settling step (world total, by region number on ties) | Better than A+ for the worst-off regions. Its settling was wrong |
| **S** | **B's worths, settled by what can be paid for and delivered** | **Chosen** |
| S+ | S, with worth spread along the whole way and shared between inputs missing together | Waits less, and more food is missing. Tried again in step 1 |
| C | The best three tried eight rounds ahead | No better than B. Tried again at step 4, for choices that cannot be undone |
| D | The world played ahead for each act | Exact for one act, blind to the others, minutes. One replay remains for the player's "what if" |

**How a council chooses**
1. Start from what people lack. An hour above four is worth one hour; a missed meal, water or care is worth far more, by one open table of weights.
2. Eight passes backward through the recipes and along the stretches. A thing is worth the best use it is missing for: `worth(input) = (worth(output) x made - hands - worth(other inputs)) / amount`, and only where this input is the limit. Otherwise it is worth its replacement. Each pass keeps half of the last one, so two missing inputs do not swing.
3. Each council ranks its choices by worth gained less worth spent, reckoned for the round in which the site would open.

**How wishes are settled**
1. **Only what can begin counts.** A wish is cut to the materials free in the yard or booked to arrive, the hands, and the ground.
2. **Only what can be delivered counts.** For each good, the wants of all plant that runs or is under way, and of people and building, stand at their places. Plant that runs or is under way serves them first, then the wishes, by Transport's cheaper way over the room of a normal round. A wish is accepted when its output reaches a want that is still open. So an island with no open route gets its own parts works, whatever stands beyond the sea.
3. Who is refused puts forward the second choice, by its own worth, up to four times. Then it waits, with "displaced by" as the reason.
4. **Ties** go to the place with the greater need per head, then the longer wait in the queue (`council` keeps the turn), then a keyed throw. Never the region's number.
5. **A site once begun is finished,** unless a blow, a count or an answer stops it, and then it keeps its materials. Nothing binds the *next* site to be of the same kind.

These worths are not prices. Nobody is paid by them, nothing is bought, and a works that "loses" is not shut. They are Kantorovich's objective valuations (brief 04): a plan's own sums for what is scarce. The screen shows them only as hours: "one more train of parts here saves 40 women an hour a day".

**What the test showed.** `councils.ts`, built on the reviewer's version: real map, 160 rounds, worlds 1 to 3, 6 or 16 invented goods, floating point. It ranks the ways and says nothing about the world. *Global* is the hours a day above four of the world's average, added up over the years. *Local* does the same for each region first, so a good region cannot hide a bad one.

| Goods and way | Global | Local | Food missing, % | Regions above four hours at the end |
|---|---|---|---|---|
| 6, A+ | 3.93 to 4.42 | 9.25 to 11.08 | 0.017 to 0.025 | 33 to 45 |
| 6, B | 3.52 to 3.72 | 5.12 to 5.44 | 0.004 to 0.008 | 20 to 27 |
| **6, S** | **3.54 to 3.69** | **4.54 to 4.71** | **0.005 to 0.009** | **0** |
| 6, S, and the choice held for a year | 4.68 to 5.86 | 6.27 to 7.09 | 0.007 to 0.016 | 6 to 18 |
| 6, S+, wants reckoned a tenth ahead | 3.10 to 3.26 | 4.06 to 4.09 | 0.020 to 0.028 | 0 |
| 16, A+ | 4.70 to 5.30 | 10.32 to 11.89 | 0.058 to 0.074 | 29 to 59 |
| 16, B | 4.09 to 4.33 | 6.18 to 6.28 | 0.029 to 0.034 | 15 to 44 |
| **16, S** | **3.96 to 4.16** | **5.25 to 5.47** | **0.033 to 0.043** | **0 to 21** |
| 16, S, and the choice held for a year | 5.54 to 6.62 | 7.60 to 8.56 | 0.038 to 0.057 | 9 to 21 |
| 16, S+, wants reckoned a tenth ahead | 3.68 to 3.93 | 4.76 to 5.12 | 0.064 to 0.076 | 1 to 7 |

- **Settling by what can be delivered helps the worst-off regions in all six pairs of worlds,** by 11 to 15 in 100 against B. The world's average is about the same. A little more food is missing than under B in all six (at most 0.01 of 100).
- **My first repair was wrong.** Holding a council to one kind of works for a year, so that it cannot change its mind, made things clearly worse than B. So only a site that has begun binds, and not the next choice.
- **S+ is a real rival.** It waits less than S, but leaves between one and a half and four and a half times as much food missing in the same world. Food comes first, so S stands for now. Step 1 tries S+ again with real reserves, which this test does not have.
- Not tested: ties by need and waiting, the rule for a second choice under real refusals, and false books. Councils alone still reach three hours here, which the real world must not allow.

**What it cannot see.** It knows today's scarcity and the wants of what is under way, and not what comes later: a heat wave, the end of a coal field. Trust, habits and old powers enter as hours that do not come and goods that are not in the books. That is thin, and deliberately so: these are the player's matters.

**Tests a council must pass**
| | Test | Step |
|---|---|---|
| 1 | No region is short of food or medicine while an independent search finds a fuller answer | 1 |
| 2 | No site is dropped and no order of ranks turned back within four rounds without a stored cause | 1 |
| 3 | Forty years alone: no deaths from a council's own choice in a world without blows, and the goals are not met | 1, then 2 at full size |
| 4 | Regions renumbered: the same choices for the same names | 1 |
| 5 | Equal regions and one line too few: the missing line goes round, and after 16 rounds nobody waited twice as long as another | 1 |
| 6 | One works broken: a region that no route joins to it chooses as before | 1 |
| 7 | A seat played well does better than one left to its councils by an hour a day at year 20 (mark invented) | 1 on 16 regions, 5 at full size |
| 8 | Against an exhaustive answer on worlds of 4 regions, and the long replay on 16: at most a tenth more waiting | 1 |
| 9 | False books: wrong in the way the books are wrong, and right again within eight rounds of a count by another district | 1, and with worlds not seen before at 5 |

**Seat bots** are another thing. They run on the host only, send commands like people, and use the same worths and the same books plus the matters councils may not touch. Each may try a fixed number of acts in a copy, never for as long as time allows.

## 7. Speed
**Measured on the M1** with `round.ts`: node 24, real graph, invented amounts, 31 runs after ten to warm up, other work running (load 3 to 30). These are the rules of this file and not the first version's.

| Loop | First | Median | Worst, ms |
|---|---|---|---|
| **Carriage as chosen:** medicine and food best, 14 goods the cheaper way (310 searches, 4,811 loads) | 28 | 21.0 to 24.3 | 43 |
| All 16 goods the cheaper way | 16 | 13.7 to 15.8 | 21 |
| All 16 goods best | 85 | 73 to 88 | 106 |
| One good best; one good the cheaper way | 4.6; 0.9 | 4.1 to 4.5; 0.8 to 0.9 | 5.0; 1.5 |
| One hub with 314 stores: best; the cheaper way | | 0.06; 6.5 to 7.8 | 0.10; 11.0 |
| Current for noon and evening, best (not chosen) | 8.2 | 7.0 to 8.5 | 14.8 |
| **Grant:** 34,650 claims on 27 things a region, rivers joined, two goes | 52 | 10.1 to 17.0 | 22.5 |
| The same, first written with a function for every claim | 47 | 32.1 | 44.2 |
| Hash of every table (6.1 MB); of the tables open play can write | 4.3; 1.7 | 8.1; 1.4 | 8.2; 1.5 |

*Before and after.* Carriage in the first version did 280 searches with a limit and two-way room on every stretch, and took 25.4 ms (`kernel.ts`) on a busy machine or 10.3 in the review's quieter run. The chosen rule is a different job on a graph where seven land stretches in ten are single track, so this is the new price and not a speed-up. On this trial both rules moved the same amount; the
small worlds show where they part. The grant's two forms gave the same sum of granted units. They were timed minutes apart while other work ran, so read the gain as about two times.
From the first version and still valid: works 0.7, six passes of worth 4.8, a year older 5.5, copying the block 0.2 ms (that one at 4.5 MB).

**Budget** (brief 12: plain turn under 4 ms, close under 100, bots of a round under 7,500, a join under 10 s). The Windows column is the M1 doubled, which is a guess. **Nobody has run this on a GTX 1650 class laptop.**

| Work | M1, ms | Windows, ms | Measured? |
|---|---|---|---|
| Closing turn: writing claims 4, grant 17, run and post 4, live 2 (8 in a fourth round), judge 4, prove 1, full hash 8 | 40 (46) | 80 (92) | Grant and hash; the rest is a guess from the count of cells |
| Opening turn: blows 1, books 1, worth and wishes 7, settling 15, carriage 24, wires 1, hash 8 | 57 | 114 | Carriage, worth, hash; settling taken as one run of the cheaper way |
| Second booking at tick 300 | up to 24 | up to 48 | As carriage |
| 22 checkpoints between | 31 | 62 | Yes |
| An act that books one load | 0.1 to 0.9 | 0.2 to 1.8 | One search to one whole good |
| **One whole round** | **about 150** | **about 300** | |
| Host's bots, 32 trial rounds without hash | 2,600 | 5,200 | No |
| Joining, 1,500 turns to catch up after the block has come | 400 | 800 | No. The block itself is 6.1 MB before packing |
| Forty years with no one playing | 16 s | 32 s | No |

**The opening turn misses 100 ms on the guessed Windows machine.** It works in the worker, so it costs no drawing time, and a turn is 200 ms long. Still it is over the budget. Two cures stand ready and neither changes a rule: the grant shows what plain loops give (half), and Settle and Book can be two turns, since accepted sites are rows by then and nothing else crosses. The first round is the slowest (up to three times in the trial), so
the loading screen plays two rounds in a scratch world.

**Worked again only where it changed:** hashes of tables between checkpoints, and carriage after an act. All else is worked whole, because brief 12's trouble came from clever reuse that had to be proved.

**Language: TypeScript on flat arrays first.**
- The large gain is the layout: 25 to 31 times on one loop, against 1.3 to 2.3 times more for a compiled core on the same layout (brief 12). In the first version's trial native C was 2.7 times faster at carriage, 3.6 at works, 1.6 at worths, with equal answers. In WASM it will be somewhat less. The new carriage and grant were not ported.
- A round takes about a hundredth of its 30 seconds at the fastest speed. Halving that changes nothing a player can feel, while two languages would slow every change of a rule. And the rules will change for months.
- The same code runs in Electron, browser, worker and tests. WASM needs `'wasm-unsafe-eval'` in the content policy (brief 12).
- Kernels are plain functions over typed arrays and whole numbers, so a later port is cheap.

**When we change our mind.** If, after step 4 and the two cures, the Windows laptop needs over 100 ms for the median close or opening, over 4 ms for a median turn or over 7.5 s for the host's bots, then carriage, grant and worths move to a compiled core, and the TypeScript stays as the oracle. Rust first: it is proven, and 64-bit whole numbers are native to it.

**Blood, honestly.** It is at 0.0.26, runs on one thread in WASM, checks overflow, and took 0.87 to 1.16 of Rust's time in brief 12. It should not carry the game yet. It can have **the carriage routine as a parity test**: one graph in, one list of loads out, the same hash, in a job of its own. Findings go upstream. If it gives equal answers on 10,000 random graphs and no more than 1.2 times Rust's time through two releases, it becomes a candidate.

**Determinism.** No `Math.random`, `Date`, DOM or timers. No fraction in the state; `/` only inside `Math.floor` under the rules of section 2. Fixed order of systems, tables and rows. No `Map` or `Set` walked in a rule. No sort without a last tie-break, and that is a keyed throw and then the name. No count that depends on time passed. A lint rule and the two-machine test hold these.

## 8. Today's game and this engine
**A scenario is a window cut out of the same world:** the regions kept, the rules in force, the edge (fixed deliveries and requests by round, where the cut stretches end), and a clock. It may choose numbers. It may not bring a rule of its own.

**Can the grain line run on it later? Yes, but not by copying it over, and not soon.**
- **Scale.** The grain line has single sites, single trains and short rounds. Here are quarters, lines and regions. Recipes are per line-day, so they serve both. Rates of birth, death and wear are tables for one length of round, and a window with another length brings its own table: a yearly rate cut into days would round to nothing.
- **Ground.** It builds on plots that players see. Plots stay a layer of the scenario that hands finished works to Building.
- **Tuning.** Its tested openings depend on today's rules to the digit. Moved over, it becomes a slightly different game and must be tuned and played again.

**Until then**
1. `src/sim` stays as it is, with its tests, saves and protocol. This work changes no file there.
2. The campaign lives in a new folder, `src/engine`, with one owner. It imports only from `src/shared`.
3. Both answer one contract through the adapter of section 4, so net, worker and input serve both.
4. The grain line moves only when it passes, on the new engine, its own scripted games with the same winner and the same tight places, and one evening played by the owner. If it never does, two engines are kept, and this is said openly.

## 9. Proof
### 9.1 Winning and losing
**Only the tables of Goals decide.** Every system hands over its evidence as a word when the thing happens, and Goals reads nothing else. So two worlds with the same evidence have the same verdict. What is left to argue is whether the evidence says what the goal says, and that is this table.

**How a year counts.** Each of the four quarters of one calendar year must pass all seven goals. A quarter is judged on the people and groups as they stood in it, before anyone moves or is born at its end, so nobody disappears by changing group. An empty group passes. Counts are whole persons, minutes and acts. Nothing is rounded before it is compared. The win comes at the end of the first year with 28 passes.
A breach marks only its own goal, its quarter and the worst place. Losing is judged before winning.

| Goal | A quarter passes when | Kept in | Passes | Fails by one |
|---|---|---|---|---|
| **The short day** | For every group: minutes of the day <= 240 x adult-days. For every trade in a group: paid minutes for each of its crew + the group's unpaid minutes for each adult <= 240 a day | `proof` | 1,000 adults, 90 days, 21,600,000 minutes | 21,600,001 |
| **Needs are free** | Persons unserved of the six needs = 0, with food by its worst month. Persons asked to pay = 0. The rule says free for all six | `proof`, `place` | All 8,000,000 served, 0 charged | One person charged at a clinic that is free by law |
| **The planet is healing** | At the year's end: net carbon of the year < 0 kg; heat < heat 20 rounds ago; in every region soil, wells and cover >= five years ago; of those that opened damaged, 3 x risen >= 2 x damaged; no veil in any quarter | `streak`, `past` | Soil 600,000, five years ago 600,000. 300 damaged, 200 risen. Net -1 kg | Soil 599,999; or 199 risen; or net 0 kg |
| **Good places everywhere** | Longest less shortest day among groups <= 60 minutes an adult. Nobody in a home in danger. At most 1 person in 100 of a region in a poor home. Nobody waiting over a year to move, forced or held | `proof`, `place` | Ten wish to go, three homes: three go, seven wait three rounds, homes come | The seventh still waits in the fifth round |
| **The old powers are gone** | Compelled acts at any tick = 0. An act compels when it binds people whose council did not say yes, **whatever it is called**. Every ended power ended because its task was done or people do it themselves | `place` | The last power ended on the last tick of December | It ended on the first tick of January |
| **Peace** | Arms in the hands of any band = 0. Persons in a standing force = 0. Ground held or contested = 0 | `place` | 400 militia of the district, recallable, no band armed | One rifle still with a core; or one person in a force apart |
| **People govern** | For every group with adults: those who took a turn **with a vote** in the year >= 1 in 10. At least one of its proposals decided, yes or no. Recall open at every tick. Tasks an office settled for them = 0 | `proof`, `place` | 1,000 adults, 100 turns, one proposal refused with a reason | 99 turns; or 100 who sat and watched |

The 60 minutes, the 1 in 100 and the 1 in 10 are invented. Nobody has to invent a recall to prove that one is possible. Counts that run through the year (turns, proposals) are judged in its fourth quarter.

**"Everyone" means everyone, and that is hard.** With 315 regions some place is flooded every year. People count as served when the reserve, a neighbour or work by hand reached them within the month, so the goal asks for good reserves and not for good weather. Whether any world can pass is **not proven**. If step 1 shows that none can, the mark comes back to the owner, and is not softened in silence.

| Way to lose | True when | Not yet |
|---|---|---|
| **Heat** | Above 2,500,000 millionths of a degree at a closing | Exactly 2,500,000 |
| **Hunger** | 2 x persons unserved with food >= persons living, in eight closings in a row | Seven in a row, then one fed quarter: the count starts again |
| **Restoration** | More than half of the founding seats captured, and regions that held more than half of the *opening* people, for 40 closings in a row | Exactly half the seats |
| **No common plan** | Fewer than half of the founding seats take part, for 20 closings in a row, though an offer to return stands | Exactly half take part |

*The pieces can meet.* On the fast road of brief 21 heat falls from 1.691 to 1.663 between 2065 and 2070 with net removal, as the review computed. No account of hours, goods and ground for such a year exists yet. Step 1 must find one on 16 regions.

### 9.2 What must balance
To the unit, every round, in every build and not only in tests. Opening and closing counts use the same places.

| Counted | The sum |
|---|---|
| Each good | Opening in yards, sidings, sites and on the way + made + salvaged = the same places now + used + eaten + spoiled + lost |
| People | Last round + born - died = all rows of `age`; each of those away has a home row; homes, trades and followers never pass the people they are drawn from |
| Minutes | For each group, the eleven uses add up to what there is |
| Fuel | Dug + opening = burnt + in yards + on the way + lost |
| The air | Opening + given off - taken out = now, by recipe, land, sea, wood and machines. Traded steel carries its carbon as a mark for the account by final use, not as a second emission |
| Plant | Opened + built = lots in all states + scrapped + destroyed |
| Train sets, crews | Each on one stretch or in one place, or away with a round to return |
| Trust | Now = opening + gains applied - losses applied |
| **Recipes** | Each posting equals its grant times its recipe. A balance of goods alone cannot show this |
| **Post** | Every message made was used, refused or is in `late`. None has lost its date |

A failed sum stops the game with the good, the round and the phase. It never corrects itself.

### 9.3 The checks
1. **The same bytes.** 160 rounds with a scripted seat: equal hashes on macOS ARM and Windows x64, in node, Electron and the browser.
2. **Cut and go on.** Save at any turn, also between closing and opening and with a claim in dispute; restore; the same hashes. The same with another peer as host.
3. **The full sum is the oracle:** hashes by table, carriage after an act.
4. **A plain second version.** Carriage, grant and worths have a slow, obvious twin written by someone else from this file. Random worlds, equal answers.
5. **Order.** Regions, seats and rows shuffled: the same things happen to the same names.
6. **The ends of the range.** All stores empty, all full, one person in a region, no adult, every stretch shut.
7. **Every goal and every way to lose,** by its two worlds from 9.1. And each table outside Goals changed alone: the verdict stays.
8. **The bench.** Fixed worlds, three runs, median and worst, both laptops, in a table in the commit. No speed-up without before, after and the same hash.
9. **Each link switched off** for 40 years. An *everyday* link that changes nobody's best choice in a tenth of the rounds is cut or becomes a picture (test 4 of `CAMPAIGN.md`). **Rare links are judged another way:** the Congress, the last court, a veto, a recall, a long blow, the last spare. They are tested on the disputes where they can matter: does the best choice change there, or is a harm prevented? One such case in ten is enough.

**Does the world run by itself?** Forty years, councils only, 20 seeds. Bands for a check, and not aims for tuning.

| Measure | Should lie in | Source |
|---|---|---|
| People in 2030 and in 2070 | 8.4 to 8.7 thousand million; then 9 to 10.8 | UN figures, from memory: **to check** |
| Carbon given out, first year | 31 to 43 Gt | Brief 21: 43.3 today; the written history has 31 in 2029 |
| Heat in 2070 | 1.9 to 2.4 with councils alone; 1.66 to 1.73 on the best roads | Brief 21 |
| Current made, first year | 28,000 to 36,000 TWh | Brief 19c: 31,779 in 2025 |
| Work, first year, paid and own land | 140 to 175 minutes a person a day | Brief 19c: 158 |
| Cooking and cleaning, unpaid | 75 to 95 minutes | Brief 19c: 85 |
| The day in 2070 with nobody playing | 4.5 to 6 hours | Invented: it must not reach four |
| Grain reserve | 12 to 25% of a year's eating | Brief 11: 17 to 18 |
| Food below the floor | Under 5% of person-rounds without a long blow | Invented |
| Any stock, trust or habit | Not all at the bottom or all at the top after year 10 | Plain sense |
| Stories for a seat | 15 to 23 | Brief 22: about 19 |
| Regions won back in ten years | A third to two thirds | Invented |

## 10. Building it
All twenty systems are there from step 1 (owner). Every step runs, is timed on both laptops, and ends with the checks of section 9 that exist by then.

| Step | What | Done when |
|---|---|---|
| 0 | **The frame.** Block from the layout file, the seven classes of message, the grant, ledger, hash by table, throws, bench, the `SimOf` adapter. Before it is written: the 11 pairs of worlds of 9.1, and the trace of one pin | Two peers work one disputed turn, save between closing and opening, and go on under a new host with equal hashes |
| 1 | **The whole world in plain form, twice: 315 regions and 16.** All 20 systems, one real path through each. Invented opening. **The small world is where the game is tested** (below) | Ledgers close for 160 rounds at both sizes; council tests 1 to 9 as marked; **the small world's gate is passed** |
| 2 | **The opening of 2030.** People scaled to the year, land, plant, power and carbon spread from seat and country figures, each row with its source or "guess". The comparison of step 1 again at full size | The first-year bands of section 9.3 hold |
| 3 | **The owner plays.** One seat, all systems on, from 2030, in the browser: the globe, one sheet for a region, one card at a time, send and wait, promise, order, a meeting, the Congress | He has played ten years, and every number can be asked "why?" |
| 4 | **Deeper, in pairs that lean on each other.** Power with transport; land with ground and sky; hours with needs and habits; trust with councils and reaction; machines with reports; events last | After each pair: bench, bands, switch-off test for its links |
| 5 | **The table.** Ten seats, bots for every chair, joining, saves, unseen worlds for council tests 7 and 9, forty years to the finish | Ten instances, forty years, no split |
| 6 | **Speed, if the numbers of section 7 ask for it.** Also the Blood parity job | Before and after, same hash |
| 7 | **The window.** The grain line tried on this engine | Section 8 |

**The small world of step 1.** Sixteen regions, four seats, the same rules and code. No globe, a plain page.

1. **The pump dispute.** A donor has one idle pump and one departure. Its neighbour has one fitter, and the harvest is near. In the East the pump saves 100 hours now. In the West it saves 160 if the neighbour lets the fitter go before the harvest, and 40 if not. Shown: the neighbour's no and its reason, the counter-offer with its date, what becomes impossible at the pin, and the hours by group afterwards.
   *Must hold:* the yes turns the best choice from East to West; a change of one hour does not; the no is a real no, and no council can make this transfer by itself.
2. **Ways S and S+** for the councils, with real reserves. **The comparison.** The same worlds played by five kinds: a fixed calendar of partners, seats that are silent and careful, councils alone, bots, and seats that answer each other. Beside them an exhaustive search on worlds of four regions.
3. **The gate.** The marks of `CAMPAIGN.md` stay where they are: the best plan's people wait a quarter longer than a careful player's (test 1), and seats that answer wait a tenth less than silent ones and less than the calendar (test 2). Also tests 3, 5, 8, 11 and 13 of that file, a year that passes all seven goals, and standing aside for five years is clearly worse.
4. **If the gate fails, nothing is stacked on it.** Test 2 has failed twice already. Then the rules of a dispute are changed, in the small world, before the globe is built. If it goes on failing, the owner hears it as it is: the campaign works alone or for friends who like the same map, and we have not shown that it needs a table.

**Who builds.** Steps 0 and 1 are for one pair of hands. From step 4 each pair can have its own owner, since tables have one writer.

## 11. What is uncertain
**The largest risks**
1. **That a choice matters.** Nothing here shows that ten people are needed. The small world asks that first.
2. **Nobody has shown that the game can be won.** The seven goals with exact zeros are honest, and may be out of reach for any plan.
3. **The opening is nearly empty of data.** Per region we have people (mostly of 2019, adding up to 7.68 thousand million, 63 of them guesses), area, terrain, sea, river and neighbours. Plant, land use, ages, homes, trades and stores do not exist. Candidates: FAOSTAT, UN population figures, Ember, Global Energy Monitor. None was fetched and no licence was checked.
4. **Twenty systems of mostly invented rules at once** may be noise. The ledger proves that nothing vanishes. It does not prove that a rule is true.

**Also uncertain.** Quarters are coarse: only food looks inside one. Current in two hours of the day hides calm weeks. Averages over a group and a trade still hide one worker's day. Best coverage is proven for one good at a time.

**Left out, and why**
- *Money, prices, wages:* no road leads there. Vouchers for work stay possible as a rule of the Congress.
- *Single persons by the million:* groups carry the sums, and up to 512 named people carry the stories.
- *Weather by the day, a climate grid:* one heat for the world and a pattern for each region.
- *Armies on a map:* districts have states and no fronts.
- *More than 16 goods in store:* brief 04 allows 40, but each costs a search and a place in the player's head.
- *Three or more kinds of sex and every people and faith as groups:* they live in named people, cases and councils. This is a loss, and readers from those places should judge it.
- *A machine that watches people, as a tool. Festivals as a rule.*
- *Plainer forms chosen over fuller ones:* train sets that belong to a stretch and not to a timetable; trades in four age bands; one river share for a whole basin; a repair bill for a moved works and no list of lost pieces.

**Asked of the owner, not yet answered.** These are assumptions until he speaks.
1. Life holds steady when a player looks away, and nothing large begins.
2. A town may refuse. Only the whole Congress can order it, at a high price.
3. South Asia is played first: heat, rivers, kitchens, landlords and crowded trains all meet there.

*Also assumed:* the way to work counts inside the four hours. *Ruled:* a game lasts 6 to 12 hours over several days. So 160 rounds have two to four and a half minutes each, with pauses, and normal speed fits.

## 12. What became of the review's findings
| | Finding (brief 28) | Decision | Repaired in |
|---|---|---|---|
| 1 | Production finishes before its inputs are refused | **Accepted.** One grant for all claims; loads no longer leave or arrive inside the closing; seven classes of message | 4, 9.2 |
| 2 | Goals cannot tell a win from a loss | **Accepted.** Evidence tables, exact counts, two worlds for each verdict | 9.1 |
| 3 | The state cannot hold some legal rounds | **Accepted, with another repair.** Smaller units (kg, minutes, persons) in place of a remainder for every flow. A rate by the day is given up | 2, 8 |
| 4 | The moved works loses its identity | **Accepted, with another repair.** Lots, and a line moves whole with a repair bill; no list of pieces | 5 B |
| 5 | The nearest train can leave a district hungry | **Accepted.** Best coverage for medicine and food. **Refused in part:** sets with their own timetables and deadlines inside the search. A set belongs to a stretch, and lateness is shown, because most ways are shorter than a round | 5 T |
| 6 | Cursors, seat order, late answers | **Accepted, with a plainer repair.** No sliced opening at all, so there is no cursor to save | 4 |
| 7 | Trust for nothing, and no way to repay an order | **Accepted.** `JOB-10-TRUST.md` rules. A fixed place for each cause in place of a list | 5 U |
| 8 | The same person counted twice | **Accepted.** One main trade by age band, one home row, one cause for a follower, one wish to move | 5 P, R |
| 9 | Settling ignores distance and means | **Accepted, and tested.** **Refused in part:** spreading worth along the whole way and sharing it between missing inputs. Built and tried: less waiting, more food missing (section 6). It is a rival in step 1 and not the rule yet | 6, 10 |
| 10 | The timing measured another rule | **Accepted.** Measured again with the chosen rule and the hash. **Refused in part:** restarting the search at the first want (85 ms in the review). No rule here needs that order | 7 |
| 11 | Loops without a brake | **Accepted.** Each brake is a formula with a one-step test | 5 |
| 12 | Units that change on the way | **Accepted** | 2, 5 |
| 13 | The world is proved before the choice | **Accepted.** The small world and its gate are in step 1. Rare links have their own test. Festivals are text | 9.3, 10 |
