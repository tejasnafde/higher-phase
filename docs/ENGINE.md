# The campaign engine: design

**Status: third version, 2027-01-02, after two attacks in `research/28-engine-review.md`, corrected where building step 0 in `src/engine` showed a fault (section 13).** It turns `CAMPAIGN.md` into one model that can be built and timed.
It overtakes that file's "build nothing before the third round of the toy world" (owner: "core engine performance and accuracy and logic first";
"everything needs to interact so we need to have the systems designed in sync"). Section 12 says what was done with each finding.

**How to read a figure.** *Brief n* means `docs/research/n-*.md`, where the source stands. *Measured* means run with the scripts in
`tools/engine-measure/`, on an Apple M1 with 8 GB and other work running. *Invented* means nobody knows, and a test must settle it. Most rules
of politics, habit and trust are invented. A figure without a mark inside a formula is invented too. Tables and messages stand one by one in `ENGINE-TABLES.md`, printed from `layout.ts`.

## The design in ten lines
1. One world of 315 regions, 160 rounds of a quarter year, from 2030 to the end of 2069. One state, no second model for any screen or scenario.
2. Twenty systems share 82 tables of whole numbers in one block of 13 MB. Each table has one writer. Everybody else sends it a message.
3. **Ask, grant, run, post.** All claims on scarce things are heard together. Only a complete, granted claim runs. Everything is booked once.
4. A round has one closing turn and one opening turn, each worked whole. Between them lies the open play. Nothing is ever half done in a save.
5. What is made in a round can be used in the next. Current is made inside the claim that uses it. A trip is paid for whole before it leaves.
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

**Kinds of works (35):** farm machinery, grain stores, kitchens, water and sewers, clinics, schools and creches, cloth and household, coal stations, oil and gas
stations, sun and wind, firm clean stations, power stores, ore mines, coal pits, oil and gas wells, steel, cement, copper, fertiliser, machine building, parts and repair,
plain chips, fine chips, medicine, rail shops, ports, computing halls, robot works, air works, pumps and drains, dykes and dams, forestry, technical workshops, builders, offices with shops and all other work that is needed, and four kinds that only profit needed: advertising and rival selling, speculation and insurance for profit, property dealing, private guards (section 9.1). Workshops, builders and offices came with the ground (section 8): who teaches a trade, who builds, and where most people of a city work must stand somewhere, or nobody travels to them. Each has a second way of working:
small, slower and with more hands, or large. A line is one unit of plant, and its size is fixed by kind in the data.

## 2. The state
**One block.** One `Int32Array` of 82 tables, 3,265,470 whole numbers, 13.06 MB (`src/engine/layout.ts` counts them and refuses a field that is too narrow for the most that can really stand in it, and only a field marked "signed" may fall below nought: carbon in the air and the net of a year), one copy of it from the last bot point, and about 20 MB of working room that is never saved. Brief 12 allows 200 MB.

| System | Tables |
|---|---|
| the frame | `head` |
| Stores | `stock`, `ledger` |
| Works | `ran` |
| Building, moving | `lot`, `kit`, `project`, `rig`, and of the ground `quarter`, `standing`, `localLine`, `plot` |
| Land | `area`, `field` |
| Ground | `ground`, `wood` |
| Sky | `sky`, `hot`, `emitted` |
| Power | `power`, `line`, `wire` |
| Transport | `track`, `want`, `load`, `committed`, `aside` |
| People | `age`, `home`, `living`, `crew`, `study`, `away`, `move`, `peopleRest` |
| Hours | `use`, `commute`, `riders`, `base`, `freed` |
| Needs | `unserved`, `paid` |
| Councils | `choice`, `council`, `turn`, `books` |
| Trust | `trust`, `loss`, `meeting`, `judged`, `told` |
| Habits | `habit`, `question` |
| Reaction | `band`, `follower`, `door`, `strike`, `case` |
| Machines | `machine`, `robot`, `learnt` |
| Events | `hit`, `blow`, `card`, `receipt`, `mark`, `person` |
| Pledges | `pledge`, `word` |
| Congress | `rule`, `mandate`, `seat`, `ballot` |
| Goals | `proof`, `place`, `past`, `streak`, `goal`, `waited`, `start`, `year` |

Ages stand by single year, because five-year bands would smear the children born in 2030 over about nine years, and brief 20 needs to know when they enter the councils (about 2048).

**Exact units.** One rule for each flow, so that nothing needs a remainder unless it truly divides.

| Flow | Unit | How it stays whole |
|---|---|---|
| Goods | kg in two words, everywhere: yards, books, sites, pledges, held goods. Chips in pieces | A recipe takes whole kg for one unit of work, and a grant is a whole number of units. So 101 MWh from coal take 58,580 kg and give 111,100 kg of carbon dioxide, with nothing to round |
| Current | MWh for noon, MWh for evening | A wire's MW is turned into MWh by the hours of the period at the opening |
| Work, study | Minutes, in two words by group | A works' unit takes whole minutes. 16 hours x days x adults is exact. "Asked" is a mark on minutes already counted, never a second count |
| Services | Persons served for the round | Whole persons. No share is stored |
| Plant | Lines, in lots | A line moves, breaks or is scrapped whole |
| A group that is split: a year older, moved, dead, lent | Persons | The part that goes is shared among its trades, and "no trade", by largest remainder. So one lone fitter takes his trade with him, and no trade has more people than its age band |
| Births, deaths, sickness | Persons | The only true fractions: `persons x rate / 10,000,000` a quarter, with one remainder for each group and each cause |
| Slow stocks (soil, wells, cover) | Millionths of the whole | One remainder for each stock |
| Carbon | kg in two words | Added in kg from the recipes. Heat is computed from tonnes once a round and is not a stock |
| Trains | Paths, trips, and tonnes of load | Each good has a fixed weight. A thousand fine chips are 2 kg (invented), not "a thousand" |

**Arithmetic.** A product stays under 2^53 when one factor is under 2^31 and the other under 2^21. Factors are applied one at a time: `scale(x, f) = floor(x x f / 1000)`, and each factor is checked to lie in its range first. Three factors are three steps, never one product. Every sum is checked before it is stored, and the engine stops with the table's name, because an `Int32Array` would wrap without a word. Every two-word field has a most below 2^53, which a double holds exactly. The few comparisons that need more (section 9.1, a trade's longest day) use `BigInt`.

**Full.** A yard has room for its goods, and a load that finds no room waits in a siding as "on the way". When a list of rows is full, an *act* is refused with that reason. **A fact is never refused:** hunger, loss, blame, meetings, standing plant, doors and what a band does next each have a fixed place for each region, so they cannot run out of rows. Cases have 4,096 rows, and a region opens at most one a round and closes it within twelve.
**Lots.** A region has four places for each kind and way. A fifth lot joins the two that are nearest in repair, and takes the worse repair of them.

**Derived, and never stored:** how long a store lasts, the gap between groups, a region's tightest limit in words, the worth of one more of each thing, odds, every forecast.
**Fixed data outside the block:** names, graph, recipes, river order, text, the event deck, and the world's hidden draw (how good machines truly are, which long blows come). Every peer has the draw, and previews and bots may not call it. That is honesty by rule and not secrecy: a cheat who reads memory can see it.

## 3. Who acts on whom
Left acts on top. **r**: the other reads its tables. **s**: it sends the other a message. **b**: both. **.**: nothing.

```
   W B L D K E T S P H N C U O R M V G Q Z
W  # b . s s s s s . s s r . . . s . . . .
B  r # s r r b b b b b r r b r r r r b . .
L  . r # b b s . s . s . r . r r . r . . .
D  . . r # b r . . . . . . . . . r r . . s
K  . . r r # r . r r r . r . r . r r . r s
E  . . . s s # r s . s r r . . . r . . . .
T  . b . . s s # s . b . r . . r . . b . .
S  . . . . . . . # . . . . . . . . . . . .
P  r r . . . r r . # b r r r r r r r r r s
H  r . . . . . . . b # s b r r . r r . r s
N  . . . s s s . s b s # r b . r . r . r s
C  r b r r . r b r r b r # b b b r b b r s
U  . r r . . . . r r r . r # r r r r r . .
O  r r r . . . . . r r r r b # r . r . r .
R  r b r . . r b s b b . r b r # . r r r s
M  r . r . . . . . . b . r r r . # r . . .
V  r b r b . r b s b b . b r s b s # b r .
G  . b . s . s b s s . . r b . r . r # r .
Q  r r r . r r r r r r r b b r b r r b # s
Z  . . . . . . . . . . . r . . . . r . r #
```
A system writes its own tables and no others. In tests it gets read-only views of the rest, so a breach is a crash and not a habit.

**218 of 380 one-way links exist, and 44 pairs have none.** Each empty pair was asked: is there a real effect that no third system carries?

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
| People on work: true reports waste less | Wants and surpluses are booked from `books`; a hidden surplus stands idle, a false one is found missing when the trip is reserved | Same round |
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
  prove -->|"what bands will do"| blows
  book -->|"loads with pins"| play
  play -->|"goods that arrived"| ask
```

### The closing turn
| Phase | What happens |
|---|---|
| **1. Ask** | Every system writes its claims. A claim has a place, a rank, a number of units, and what one unit takes: minutes of each group, noon and evening current, water, up to four goods. Claims include eating, guards, care, study, checking, council tasks, mending and sites. Trains ask for nothing here: they have paid. Nothing changes |
| **2. Grant** | One routine hands out everything, rank by rank (below) |
| **3. Run** | Granted units run. Each makes one posting: taken, made, minutes, burnt, served |
| **4. Post** | Stores, Hours, Ground, Sky, Building and the rest book them. Every posting has one identity (system, row, round) and is booked once: one account down, one up |
| **5. Live** | Deaths from hunger and sickness, births, training. Homes: all who wish to move are matched once with empty homes. Soil, water, air. In the fourth round everyone grows a year older, and then the newborn enter age 0 |
| **6. Judge** | In this order: offices, Congress, pledges, reaction and courts, habits, machines, and **Trust last**, because all the others give it causes. A word may only go to somebody who comes later; `layout.ts` checks it |
| **7. Prove** | Evidence, win or loss, the ledger, the hash |

**The grant, exactly.** On hand for a claim are: goods in the yard, less what is promised elsewhere and less the reserve; minutes each group can still work (12 hours a day at most, less heat, sickness and absence, **less what this round's trips have taken**); water at the place; free current from sun, wind, river and batteries; the lines of each station.

**Current is made inside the claim that uses it.** A unit of a claim that needs current takes, in the same bundle, what making it takes: fuel, station minutes, cooling water, a part of a station's lines. Each region has up to eight supplies in a fixed order: free current first, then its stations, then lines from other regions (`line`, booked at the opening, where the far station's fuel, hands and water and the loss on the wire are part of the bundle). So nobody runs a station for a claim that is then refused, and a mill cannot spend drinking water through its power station: that water is claimed at the mill's rank.

| Rank | Who | Note |
|---|---|---|
| 0 | **Restart only:** the pits and pumps that a dark station needs, and mending that keeps a station, a pit or a parts works above its stopping point | May burn the station's restart fuel (ten days, in `power`), which nothing else may touch |
| 1 | Food, drinking water, medicine, kitchens, clinics, creches, guards against a live threat | May draw on the reserve |
| 2 | Work by hand for what rank 1 was **really** refused | Written after rank 1 is granted, and granted before rank 3. It comes out of the same minutes as the works, so a dead kitchen costs the steel mill its hands |
| 3 | What is promised: pledges, visiting crews; hours for open council tasks | |
| 4 | Fields, other mending | |
| 5 | Making | |
| 6 | Building, study, trials | |

A council may change the order of ranks 4 to 6, and the Congress that of 3 to 6. **Within a rank:** from one picture, each claim gets the same share of the scarcest thing its bundle uses, rounded down to whole units from the exact ratio and never from a rounded one. Then what is left goes claim by claim, whole units only, in the order of *need per head, rounds waited, and a throw keyed by the claim's own name*. A region whose claims were held back by their supply goes on to its next supply, and those claims are heard again. It ends when no region can go on. Nothing is held for an unfinished bundle, so nothing is ever given back. River water counts at its place and at every place downstream.

### A trip is paid for before it leaves
A trip is one train out and back on one stretch. It is reserved **whole** at the opening, when the first load is put on it, or by an act: paths for both legs, the set for all its days, crew minutes for both legs, traction for both legs as a bundle of the same supplies, and the goods. A load over several stretches needs a place in a trip on each. What cannot be reserved whole is not booked, and the want stays open.
- At its pin it leaves, and everything is **charged once**: goods out of the yard, fuel burnt, minutes worked (`committed` and `use`). The closing subtracts what is committed and asks for none of it again.
- If its way is shut before the pin, all is given back and no receipt is written. If its way is shut later, the load waits where it is, with its set. The set is missing for as long as it stands, in this round and in the next, once for each train and not for each load.
- **Lower ranks cannot take tonight's light.** At the opening each region first sets aside what ranks 0 to 2 took last round and a tenth more, rounded down. Trips with food, medicine and fuel for a restart may use that part. All other trips live from the rest.

### The opening turn
| Phase | What happens |
|---|---|
| **8. Blows** | Bands do what `strike` has said since the closing. Nature is thrown for every place. Losses are booked **in this phase**, as "lost", before anybody writes or plans. A flood that takes 3 of 10 leaves 7 in the books. Cards are dealt |
| **9. Books** | Each council writes its books, by hand or drafted. In this phase alone it may look into the yard and the well. From here planning reads only the books |
| **10. Choose** | Each council lists its wishes from the same books |
| **11. Settle** | All wishes are heard together (section 6). Accepted sites become rows |
| **12. Book** | Trips are reserved and loads put on them, from surplus to want. Each load gets a pin, the last tick at which it can leave and arrive by its date: the end of the month that needs it, the closing, or the day promised |

### Play
A turn is 200 ms, and a tick is one turn at speed 1. Play has 600 ticks. Commands are worked in the turn the host put them in. Loads leave at their pin and arrive at their date. **Whatever has arrived when the closing begins is simply in the yard,** and may feed a person or mend a mill. So a load needs no second message to Needs, and nothing can be counted twice.
- **Bread is eaten by the month.** At ticks 200 and 400 each region eats a month's food from its yard, at rank 1, and the closing serves the third month. Who got none is counted there and then, for that month. Bread that comes on day 89 feeds the third month and does not undo the first. Medicine is used the same way.
- **Help inside the month.** An act can send relief by air or lorry past a broken line. It costs ten times the fuel and hands for a tonne (invented), is paid like a trip, and arrives in days; its row in `load` has no stretches. It is dear on purpose, and it is how a flood can be met without a missed month.
- **Freed room goes to the standing queue first.** `want` keeps what each place still lacks and since when. When room comes free, the wants that can use it are served by rank, need and waiting, in the same turn and before any new act. A stretch that opens again is room that came free. At tick 300 all open wants are booked again.

**When an effect is felt.** *Same closing:* current, hours, services, damage already booked. *Next round:* everything made, harvested, built, learnt, believed or reported. *Later:* long loads, buildings, trades, questions, ice, sea. A chain needs one round for each link, and a player can count it.

### Every message has a class
The class fixes who makes it when, who uses it when, what a refusal means and how it is saved. All 98 stand in `ENGINE-TABLES.md`. A message without a class, and a class left undelivered at the end of its phase, fail the build.

| Class | Made | Used | If refused | Kept |
|---|---|---|---|---|
| **ask** | Ask | Grant | It does not run. The reason is stored. Asked again next round, never owed | Not kept: same turn |
| **post** | Run | Post | Cannot be: it was granted | Same turn |
| **word** | Post, Live, Judge | Later phase, same closing | Cannot be: it is a fact | Same turn |
| **blow** | Blows | Blows, before Books | Taken as far as the thing is there | Same turn. What a band will do is a row of `strike` |
| **plan** | Choose | Settle, Book | Back to the open wants with its reason | Accepted ones are rows |
| **act** | A command | The same turn | The seat is told why, and what would make it possible | The row, and the log |
| **tick** | A pin, a date, a month's end | The same turn | Was reserved whole. Shut before it leaves: all given back. Later: it waits | The load's row |

**Nothing is posted from one round to the next.** What a system must know later stands in a table of the one who knows it. Stores reads Trust when it keeps goods back. Councils read Machines when they write drafts. A raid is a row of `strike`, one for each region, so no list can overflow.

### Turns, saves and peers
1. **Every turn is: work, acts, hash.** Work is a closing, or an opening, or the next ticks of play. Then the acts of that turn. Then the hash, if one is due. The host puts each act in a numbered turn (`src/net/session.ts` does this today); when a packet arrived plays no part. A pin at tick 50 is passed by the work of the turn that reaches tick 50, so an act in that turn is too late, on every machine and in every replay.
2. **A closing turn carries no acts.** `head` says what the next turn is, so the host holds them for one turn, and they are worked after the opening. A bundle that breaks this is refused by every peer. So no act can slip between the proof and the hash.
3. **All acts of a turn stand in one order.** The key is: rank, need per head, a throw keyed by *seat name, the act's own number and the round*, and then the seat's name and the act's number. The lower throw goes first. It is one total order for the turn, whatever the acts have in common, so it cannot run in a circle, and the place in the lobby plays no part. Acts of one seat that depend on each other are sent as **one joint act**. It has one key, with the rank of its least urgent part, and it happens whole or not at all. Two *different* acts of one seat under one number are both refused, or the order of the packets would choose; the same act sent twice is done once.
4. **There is no half-finished opening.** Closing is one turn and opening is the next. A save may fall between them, and everything that crosses stands in the block.
5. **A load knows its way.** Its row keeps the stretches, up to 24, the leg it is on and the tick it leaves that leg. A washed-out stretch stops the loads that have it before them, and no others. A longer way is booked as two loads.
6. **The hash** is a hash of the tables' hashes. Closing, opening, save and load work all of them. At the checkpoints between (every 25 turns, as today) only the 27 tables that acts and ticks can write are worked again (`PLAY` in `layout.ts`), `head` and `stock` among them. *Checked* (`hash.test.ts`): after a change in every one of them the parts give the full hash. In tests every checkpoint is also worked in full.
7. **Bots act at fixed points:** ticks 150, 300, 450 and 600. After the opening and after the first three of these, when the acts of that turn are done, every peer keeps a copy of the block (0.3 ms). The host's second worker thinks from that copy, and its acts are due in the turn that reaches the next point. If they are late, the host waits there. The log holds what they did, so guests and replays never ask a bot. Whether the host thinks or tells, a bot's act counts only for its own seat, only if that seat was a bot's in the picture and still is, and it cannot say who plays a seat. `head` keeps a digest of the picture, so two peers whose bots would part later have different hashes now. **No turn passes more than one point:** "ready" and high speed run up to the next point and go on in the next turn. Ready counts only in play.
8. **A save is the copy from the last point, and the turns since.** Loading restores the copy, starts the bots' job from it, and plays the turns since. A new host has the same copy and does the same. So the bots' picture is rebuilt and not replaced. The save also holds what the bots did last, and a sum over all of it. Loading checks the sum, every cell against its bounds, the clock, the lists and the way of every load before it plays a turn, and touches the running game only when all is sound. `snapshot` returns this as one row of bytes, `restore` takes them, and `hash` gives today's number. A player's "what if" shows the turn it was made for, and is thrown away when an act has changed what it rests on. Neither may see hidden stocks, the hidden draw or a coming throw.
9. **Joining** sends those bytes packed, and not as base64 inside JSON, which would add a third.
10. **The contract.** `Sim` in `src/shared/sim.ts` names the grain line's types, and `src/net` reads `state.seats` from it. Step 0 makes it general without changing it: `SimOf<State, Command, Event, Act>`, with `Sim = SimOf<WorldState, Command, SimEvent, BotAct>`, and the same for the turn types in `src/shared/turns.ts`. The campaign's `state` is a thin reader over the block that offers `seats` with `control`, the clock and lookups by name. `step`, `snapshot`, `restore`, `hash` and `acted` keep their meaning. Each engine has its own protocol number, and a save names its engine.

## 5. The rule of each system
`/` rounds down. Every constant is a row in one data file, with its source or the word "invented".

**W. Works.** A claim is `min(lines x days x run, what is needed)` line-days, where `run` is the council's choice and lines are the running lots above repair 300. What is granted runs, and each line-day takes and gives the whole kg, minutes and MWh of its recipe. The thing that refused the rest is stored beside it in `ran`. No need means no claim, so nothing is ever divided by a demand of nothing. Wear is a loss of *full* repair: `1000 / life in rounds` for a round of full running, a quarter of that standing still, by days run. With a life of 80 a new line that nobody mends stops after 57 rounds. Coal station: 580 kg of coal and 1,100 kg of carbon dioxide for a MWh (brief 13). A chip line opens at 30% good chips and learns by its own rounds of running, 16 alone or 8 with a teacher (brief 14); `lot` keeps both. *Player sees:* "Runs at 62. Missing: 14 fitters. They live in Ludhiana."

**B. Building and moving.** Standing plant is kept in **lots**: same region, kind, way and repair, with lines running and lines shut. Plant in pieces, on the way or being put up is in its `project` row and in no lot. Kits that wait are counted by kind in `kit`. Machine building makes *kits for a named purpose*, or kits of a kind that wait for one; two mill kits are never two kitchen kits. A site keeps what was brought to it until it is used, salvaged or lost. Goods go in by kg: 165 kg of cement and 54 kg of steel for a square metre of home (brief 16).
**A line moves whole.** Nothing of it disappears on the way. It arrives with a worse repair, `loss = 250 - rig / 5` of 1,000, and so with a bill for parts and fitters before it runs. A practised crew loses 50, a new one 250 (invented). Scrap is counted once, when a line is given up: its weight in steel.
**A move needs four answers:** the town that gives, the crews who go, the town that receives, the neighbour who was passed over. Each answer is yes, no, or yes with a date or a thing in return, and is kept with the site. The lot is reserved when all four stand. A no is a no unless the Congress orders it, at the price in Trust. *Sees:* both towns' days before and after, and the trainloads.

**L. Land.** `harvest in kg = hectares x base yield`, then scaled one factor at a time: soil (millionths / 1000), water granted / water wanted, fertiliser, heat, will, share kept after pests and loss. Without fertiliser 650, with the full measure 1,000 (invented; brief 03 has crop data to replace it). For each degree above 2030: maize -7.4%, wheat -6.0, rice -3.2, soy -3.1 (brief 21). Work and water are claimed in each season's round, and a crop's factors are the worst of its seasons.
**Will to sow** compares one agreed bundle with what came: `aim = 500 + 500 x delivered / agreed`, and it moves a quarter of the way each year. So goods sent in full bring fields back from half to seven eighths in five years (computed: 500, 625, 719, 789, 842, 881). Land goes to the landless by a decision of the region: one round for the right, four for the surveying. *Sees:* this year's field against last year's, largest cause first.

**D. Ground.** Soil: loses by crop and tillage, gains by rest, pulses, returned nutrients. Wells: what can be pumped is granted from `store + rain` **before** the field is watered, so a well cannot be overdrawn, and each metre of depth costs more current. Rivers: one amount a basin, shared in the grant. Forest stands by age (burnt, young, grown, old), fire takes at most what stands, and young wood needs 20 years. Ice feeds the river less after its peak; the loss counts only slowly (brief 21b). 100 million hectares of new forest take in about 1.3 Gt a year at full growth, and cool by only 0.02 degrees in thirty years (brief 21). *Sees:* a well with a mark for 2030.

**K. Sky.** Heat in millionths of a degree `= 1,500,000 + carbon x 45 / 100 + (methane - 500,000) + (400,000 - haze)`, with carbon in million tonnes of carbon dioxide added since 2030. Methane moves 1/48 of the way a round toward what is given off, haze 1/20 (brief 21). So closing coal warms first and cools later. Two accounts stay apart: **fuel** (dug, stored, burnt) and **the air** (given off by a recipe, by land or by methane leaks; taken out by wood, soil, sea and machines). Coal in a yard is not yet in the air. Hot minutes: `base x (1,000 + 60 x tenths of a degree above 2030) / 1000`, at most 480; moving work to cool hours wins back 30 in 100 (briefs 21, 21b). *Sees:* the heat, and beside it what is already on the way.

**E. Power.** Noon and evening. Free current (sun, wind, river, and what batteries and lakes hold) is known at the opening. All other current is made inside a claim (section 4), firm clean stations before gas, gas before coal. Batteries and lakes each hold a stock with a limit: surplus noon current goes in, and 85 in 100 come back from a battery, 72 to 78 from a pumped lake (brief 13). At the opening Transport's routine books up to four lines a region from places with idle stations or free current, with a limit and a loss of 3 in 100 for each stretch (invented). A line is an offer: what no claim uses burns no fuel. What is short is shed by the ranks of the grant. Cooling in homes claims evening current for `people x hot minutes`, and what is refused is counted as heat suffered. *Sees:* two curves and the one evening hour that is missing.

**T. Transport. Two routines.** Medicine first, because it weighs nothing, then food: **what can still arrive in time comes first, then the most that arrives at all, then the fewest tonne-days.** Every other good, and the lines for current: the **cheaper way**. Each search serves all it can reach from the nearest stores, and searches repeat until nothing moves, without a limit.
- *How timely works.* The best coverage is found first, exactly. If all its loads are in time, no plan can have more in time, and it stands. Only else are stores and wants paired within the days left, sent by the shortest ways with room, and the rest covered as before; the better of the two plans is taken.
- *Checked* (`round.ts`). Best coverage: right in amount and days on 2,000 small worlds. The cheaper way fell short in 10 of them, by 0.09% in all. Timely: right in the reviewer's case, and in 586 of 598 crowded small worlds with a late load. In the other 12 one more load could have been in time. **That part is good and not exact.**
- **It looks at one good at a time.** Food and medicine together are not proven best, only food after medicine.

**Trips, and the smallest limit counts.** `trips = min(paths, floor(sets x days left / (2 x days + 1)), trips the crews can make)`. Single track spends two paths on a trip, one out and one back (22 to 40 trains a day, brief 15); double track has the count each way. A trip carries up to 2,080 t out **and** 2,080 t back, and is counted once. So ten single-track paths are five trips, and one set on a two-day stretch makes 18 in 90 days. Days a trip still runs after the closing are taken from the next round. Sets belong to a stretch, loads change engine at its end, and ships have berths for paths. The stretch's home region gives crew minutes and traction. Sets, fitters and crews can be sent to another stretch, and come next round.
**Booking by an act** uses room that is free after the standing queue had its turn. If there is none, it may push out loads of lower rank that have not left, and these go back to `want` with the reason and keep their place in the queue. Loads that have left are never changed. *Sees:* the load, its train, its pin, and two lines: what fails if I send it, and what becomes impossible if I wait.

**S. Stores.** `new = old + arrived + made + salvaged - used - sent - eaten - spoiled - lost`, each by postings with one identity. Goods have three marks: free, promised, held back. Dry grain hardly spoils in a sound store (brief 11). The reserve belongs to the region and opens for rank 1 alone. *Sees:* rounds of cover, and how old the report is.

**P. People.** Everybody has one home row. `age` counts residents; a visitor, teacher or guard is the same person marked `away` with a date to return, and works where he is. **A person has one main trade,** kept by group and four age bands (`crew`). When people cross into the next band, die, move or are lent, the trades go with them: those who go are shared among the trades, and "no trade", by largest remainder. So no trade ever has more people than its band, and a retiring fitter is not a young one.
**The year's turn:** everyone grows a year older, the oldest row keeps its survivors, then the newborn enter age 0. Moving: each person who wishes asks for one place. Wishes are counted **before** homes are, then matched once with places that are empty and sound. Who found none waits, and the wait is evidence (goal 4). Four kinds: chosen, agreed (told four rounds before, a home ready), forced, held. Rates of birth and death must come from UN figures (not fetched; licence to check). *Sees:* families, and the names of a few.

**H. Hours.** `adults x 16 hours x 60 x days = works + field + building + mending + home + care + journey + guard + learning + governing + rest`, to the minute. Granted minutes never pass 12 hours a day. Home and care are split between women and men by the habit of sharing. **The day** is all of them except learning, governing and rest. A freed minute goes once to rest, building, learning or governing. A question opens only when two uses want the same people.
- *Is four hours possible?* Today about 243 minutes a person: 158 paid and on one's own land, 85 unpaid for cooking and cleaning (brief 19c). With 77 adults in 100 (78 in the UN's figures, section 13) that is 5.3 hours an adult, **before child care**. Halve trade, finance, law and government (37), farm work (44) and cooking and cleaning (85): 160 minutes, or 208 for each adult. That leaves 32 for care of children and the old and for more teachers. **Tight, and possible without thinking machines.** A mean proves nothing about the longest day, so goal 1 looks at every group and trade.

*Sees:* one clock for women, one for men, and the hours since the last Congress.

**N. Needs.** Eight: food, home, water, light and heat, care, school and creche, household goods, journeys. Each counts **persons unserved**, by group. Who pays: the reserve if it is there in time, then hours, then the need. Work by hand can replace kitchens, water carrying and creches, never a surgeon or a medicine. Food and medicine are served and counted month by month (section 4). Being asked for payment is counted even where the law says free: low trust lets private payments pass (`JOB-10-TRUST.md`, section 3). *Sees:* who ate, who waited, who worked longer for it.

**C. Councils.** Section 6. **Offices harden** in five steps, each reversible, when checks are missing (brief 25): it keeps a power after its reason has ended; it hands out scarce things as favours; objectors lose their posts; the favoured trade among themselves; they get guards. Then it is captured, and its people can become a new armed core. `tasks = 2 + live sites + open pledges + orders in force + open cases + a tenth of the works`, each with named minutes, so **success makes more to decide**. People settle tasks in the order the matter was raised, with the minutes granted to governing. **Who takes a turn:** where rotation is in force, those who have had none this year go first; where it is not, the same people sit again. `turn` counts each person once a year, and the count moves with people who move. The office settles the rest, and each such task is kept. Each of seven checks (recall, rotation, open books compared with the yard, inspection by workers of another district, a court no office appoints, arms held by the district, an end date on every power) blocks one of the steps. *Sees:* who decided, how many came, and the last time someone counted the yard.

**U. Trust.** The contract is `JOB-10-TRUST.md`, by group. 0 to 1,000, opening 300 to 400. Lost: broken promise 60, a power in force 100, a compulsory order 20, a longer week unexplained 40, went without 40. Gained: kept promise 10, something in use 40, lighter work at the year's end 60, a meeting's word kept 40. At most +80 and -150 a round, and what is stored is what was really applied.
- **A meeting pays only for a change.** It must be about one live act, in the hands of the people there, and name something that is *missing when it is said*. It pays once, when that thing is there and the longest week did not grow. "Nobody will miss a meal" pays nothing where nobody does.
- **An unasked shift** needs trust of 500, a meeting about a live act, and that act still open. It comes from the group with the shortest week and never lifts it above its opening. Two shifts from 750.
- **An order is judged by its result** within four rounds on the same people: meals missed, longest day, carrying, child care. What those were before is stored with the order. Clearly better: the whole loss comes back at once with 10 on top, **outside** the limit of 80. As before: half. Worse: nothing.
- **Mending** gives back half of what a cause really took. Each group has one place for each of eight causes, so nothing overflows.
- **Keeping back:** under 250, up to a fifth of what is *above the district's own need*, at most one load of each good. It is worked out by Stores in the phase Blows, from Trust as it stands. It comes out at 250, when the broken promise is made good, or when the yard is counted by another district. That is the way back from the bottom.

All invented. *Sees:* the three largest causes, with the name of the act.

**O. Habits.** Six, each at one of four steps: taken for granted, questioned, tried, custom. A question closes upward with the **means** (works that stand and run), an **example** and an **argument** with hours to hold it, in 4 to 12 rounds (brief 20). The first example can be a **trial of its own:** a council gives one kitchen or one post to it for a year. Force changes only what is *said*; when the order ends, the habit falls a step lower. Custom is a year held with no order. It slides back when its means are gone for a year. Children aged 6 to 16 take over what is done and not what is said. *Sees:* two people who disagree, and what each would need.

**R. Reaction.** In every region: a core, arms, stores, and followers, each a person counted once under the main cause. Its form is local (brief 22b). Five causes are inherited and five are our own making. **A grievance is not a follower.** Open losses in Trust set how many can be recruited: `joined = min(people with an open cause / 50, what the band can feed)`, and people leave when their cause is met. A band eats its stores every round. At nothing it gives up ground that round, loses a quarter of its followers each round, and the core stays with its arms until they are handed in or found. Guarding takes 400 hands a round and a standing force 2,000 (brief 25, invented). Each armed act is a case with a place, a person, and a date. Two signs are shown over two rounds before anyone is killed. A district is *won* after two rounds of food for all, a militia its council can recall, nothing taken by order, and no column from outside. That is a state of the ground, and **not** the proof of peace. About one old file in four names the wrong person. Nobody is held without a hearing by the end of the next round, and the truth is out within eight rounds (owner). Cases are heard by an elected court that no office appoints: the accused is heard, the act is named, and the ruling is repair, work, or keeping apart with an end date. Torture, shaming or punishment of a family cannot be ordered: if it happens, it is a wrong that the seat must answer for. *Sees:* a map of what is known, and one case at a time.

**M. Machines.** Drafts in four jobs (dispatch, reports, teaching, clinics), each by hand, drafted and signed, or left to decide. A decision about a person always has a person who signs and another who hears the appeal. `minutes saved = scale(scale(office minutes, use), quality)`; `gaps hidden = scale(scale(gaps, use), 1,000 - checking)`. Skill by hand falls 10 a round where less than a quarter is done by hand and rises 20 with a teacher, down to 200; checking is never better than skill. Robots lower the minutes in a claim, at most to the share of that job a robot can do, less their fitters: 47 people for 1,000 robots that fail every 500 hours, 5 at every 5,000 (brief 19c). How good they get depends on the world's draw **and** on what the table puts into them (owner). They could save 5 to 102 minutes a person by 2060 (briefs 19c, 21b). No goal may need them. *Sees:* the draft, who signed, and the last time it was done by hand.

**V. Events.** `roll = mix(seed, kind, place's name, round)`, in millionths, against odds in millionths, scaled by three factors one after the other (1,000 leaves it as it was), at most 900,000. About 6,300 throws a round. A fault common to all drafts has one throw for each maker. An act changes odds and never the roll, so nobody gains by reloading. An unmended dam fails once in 200 rounds of great flood, a mended one once in 2,000 (brief 22). An event names a need: who, what, how much, by when. An answer is an ordinary act, and half met counts as half. The story clock: nothing for five rounds, then +8 in 100 a round. *Sees:* the receipt.

**G. Pledges.** Giver, receiver, what, how much, by when, what happens otherwise. Five amounts stay apart: promised, reserved, sent, arrived, released. Saying yes reserves path, goods, hands and plant in that same turn or is refused. So a promise can fail only through a blow, a false book or a later choice. Only what is promised and neither reserved nor sent goes back to the queue, so a load on the way is never asked for twice. If a yard count finds the goods were never there, the reservation ends at once, the receiver is told who counted and what was missing, and a new promise can be made. *Sees:* its pin on the map.

**Q. Congress.** Every five years the share for machines against the things of today, the carbon share of each seat, and what is free. In between: orders and emergency powers, each with a task, an end date and the body that takes over. Marx sets aside, before anyone consumes, what replaces worn means of production, what expands it, and a "reserve or insurance funds to provide against accidents, dislocations caused by natural calamities" (*Critique of the Gotha Programme*, Part I). That something is set aside is not voted on; how much is. A movement from below can vote a seat's delegate out. *Sees:* two drafts, and the day each gives to one named family.

**Z. Goals.** Section 9.1. *Sees:* the nearest breach and where it is.

### Loops, and the rule that holds each
Each brake is a formula above. The last column is its one-step test.

| Loop | The brake, as a rule | Test |
|---|---|---|
| Saved hours build what saves hours | A claim is at most the need; every running line wears | Ten lines at half speed give half; no demand gives no claim |
| No parts, worn plant, no parts | Rank 0 mends parts works, pits and stations up to 350 before anyone else gets a part | The last part goes to the parts line at 300, not to a kitchen |
| No coal, no trains, no coal | Ten days of restart fuel; a fuel train reserves its own traction before it leaves, from the sender's side if need be | A region at zero restarts within a round |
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
2. **Only what can be delivered counts.** For each good, the wants of all plant that runs or is under way, and of people and building, stand at their places. Plant that runs or is under way serves them first, then the wishes, by Transport's cheaper way over the room of a normal round. **All goods share that room,** in order of rank. A wish is accepted when its output reaches a want that is still open. So an island with no open route gets its own parts works, whatever stands beyond the sea.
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
| 6, S+, wants reckoned a tenth ahead | 3.10 to 3.26 | 4.06 to 4.09 | 0.020 to 0.028 | 0 |
| 16, A+ | 4.70 to 5.30 | 10.32 to 11.89 | 0.058 to 0.074 | 29 to 59 |
| 16, B | 4.09 to 4.33 | 6.18 to 6.28 | 0.029 to 0.034 | 15 to 44 |
| **16, S** | **3.96 to 4.16** | **5.25 to 5.47** | **0.033 to 0.043** | **0 to 21** |
| 16, S+, wants reckoned a tenth ahead | 3.68 to 3.93 | 4.76 to 5.12 | 0.064 to 0.076 | 1 to 7 |

- **Settling by what can be delivered helps the worst-off regions in all six pairs of worlds,** by 11 to 15 in 100 against B. The world's average is about the same. A little more food is missing than under B in all six (at most 0.01 of 100).
- **My first repair was wrong.** Holding a council to one kind of works for a year, so that it cannot change its mind, made things clearly worse than B (local 6.27 to 7.09 with 6 goods, 7.60 to 8.56 with 16). So only a site that has begun binds, and not the next choice.
- **S+ is a real rival.** It waits less than S, but leaves between one and a half and four and a half times as much food missing in the same world. Food comes first, so S stands for now. Step 1 tries S+ again with real reserves, which this test does not have.
- **Each good had the room to itself in this test,** so one bridge could justify two sites. The rule above is stricter, and step 1 tests it for S and S+. Not tested either: ties by need and waiting, the rule for a second choice under real refusals, and false books. Councils alone still reach three hours here, which the real world must not allow.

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
**The estimates: the trial, measured on the M1** with `round.ts`: node 24, real graph, invented amounts, 31 runs after ten to warm up, other work running (load 3 to 30). These are the rules of this file and not the first version's.

| Loop | First | Median | Worst, ms |
|---|---|---|---|
| **Carriage as chosen:** medicine and food timely, 14 goods the cheaper way (311 searches, 4,884 loads) | 19 to 27 | 18.7 to 21.2 | 22.7 |
| All 16 goods the cheaper way | 12 to 20 | 12.2 to 16.0 | 17.7 |
| All 16 goods best | 70 to 77 | 70 to 74 | 85 |
| One good timely when some loads must be late (12 days left) | 16 | 12.0 to 12.6 | 13.2 |
| One good best; one good the cheaper way | 3.9; 0.7 | 3.8; 0.65 | 3.9; 0.7 |
| One hub with 314 stores: best; the cheaper way | | 0.06; 6.3 | 0.12; 6.4 |
| **Grant:** 34,650 claims on 40 things a region, rivers joined, **current made inside the claim** from six supplies | 49 | 27.2 | 45.1 |
| The same, each bundle written out four times and not once | 72.9 | 61.0 | 71.4 |
| Hash of every table (9.2 MB); of the 23 tables that acts and ticks can write | 3.1 to 5.2; 0.9 | 2.9 to 3.1; 0.8 | 3.3; 0.8 |
| Copy of the block | 1.0 | 0.3 | 0.3 |

*Against the second version.* **The grant became dearer,** from 10 to 17 ms to 27.2: most of its claims want current, and each of those now carries the fuel, hands, water and lines that make it, and may have to go to a second or a third supply. That is the price of blocker 2. Carriage and hash were timed in a quieter hour than last time (21 to 24 and 8.1 ms then), so read no speed-up into them. On this trial the chosen rule and the cheaper way moved the same amount; the small worlds show where they part. From the first version and still valid: works 0.7, six passes of worth 4.8, a year older 5.5, each at that version's size.

**Step 0, measured on the M1** with `ENGINE_BENCH=1` and the same world as the trial (315 regions, 900 stretches, 34,650 claims), on `src/engine` itself. Each run is 31 calls after ten to warm up. Two sets of three runs, since other work on the machine moved the times more than the code did; the load at the start was 13 to 21 in the first set and 10 to 14 in the second, which was the slower one all the same. Medians are the range over three runs, the worst is the worst call of all three.

| Loop | Estimate above | First set: median; worst, ms | Second set: median; worst, ms |
|---|---|---|---|
| Grant, 34,650 claims | 27.2; 45.1 | 21.2 to 21.8; 38.5 | 38.3 to 61.6; 92.3 |
| Carriage as chosen | 18.7 to 21.2; 22.7 | 18.1 to 18.9; 19.7 | 27.4 to 47.5; 200 |
| All 16 goods the cheaper way | 12.2 to 16.0; 17.7 | 11.7 to 12.8; 13.4 | 18.6 to 27.2; 51.1 |
| All 16 goods best | 70 to 74; 85 | 65.7 to 68.8; 77.8 | 106 to 130; 272 |
| One good, 12 days left | 12.0 to 12.6; 13.2 | 11.4 to 12.6; 13.4 | 15.5 to 18.4; 24.5 |
| Hash of every table (now 9.8 MB) | 2.9 to 3.1; 3.3 | slower code, see below | 6.4 to 7.0; 10.5 |
| Hash of the 27 tables play can write | 0.8; 0.8 | slower code, see below | 2.4 to 2.5; 4.2 |
| Copy of the block | 0.3; 0.3 | 0.27 to 0.29; 0.33 | 0.39 to 0.47; 2.1 |

- **The same answers as the trial:** the same tonnes carried in every row, and the same fingerprint of who was granted what (2820129931). The trial, run in turn with the first set, took 23.2 to 25.5 for the grant.
- **The first call is the slow one:** carriage as chosen 51 to 196 ms, the grant 57 to 109. The loading screen should play its two rounds, as said below.
- **The hash costs about twice the estimate.** One more shift for each number, so that two changes of a top bit cannot cancel, and a larger block.

| Made faster | Before, median ms | After | Same answer |
|---|---|---|---|
| Hash of every table: four steps written out, and begun from a signed number | 13.0 to 16.0 | 6.4 to 7.0 | 1264898431 |
| Hash of the tables play can write | 4.6 to 5.7 | 2.4 to 2.5 | 1264898431 |
| One good with late loads: no search goes farther than the days left | 28.3 to 33.9 | 11.4 to 18.4 | 9,503,041 t, 32 searches |

**After the repairs of the review,** old and new code in turn, three runs each, on a quiet machine (load 2), the same world. Median range; worst call, ms.

| Loop | Before | After |
|---|---|---|
| **Grant** | 21.1 to 21.4; 37.3 | **24.5 to 25.0; 29.9** |
| Grant, first call | 56 to 59 | 66 to 78 |
| Carriage as chosen | 17.7 to 17.9; 18.5 | 17.8 to 17.9; 30.5 |
| All 16 goods the cheaper way | 11.6 to 11.8; 12.6 | 11.6 to 11.8; 12.0 |
| All 16 goods best | 63.5 to 65.6; 74.3 | 63.6 to 65.9; 67.8 |
| One good, 12 days left | 11.3 to 11.6; 12.3 | 11.5 to 11.8; 15.5 |
| Hash of every table; of what play can write | 4.7; 1.7 | 4.7 to 4.9; 1.7 |
| Copy of the block | 0.25 to 0.39; 0.6 | 0.25 to 0.33; 0.35 |

- **Exact shares cost the grant 3 to 4 ms, about a sixth.** The answer is another one, as it must be: 53,126,308 units and not 53,128,218, fingerprint 2083184495 and not 2820129931. Carriage gives the same as before.
- **Not in this table:** the digest of the bots' picture is one more hash after the opening and at three points, about 10 ms a round by these figures. Trips, stops, the queue and loading were not timed at full size.

**Budget** (brief 12: plain turn under 4 ms, close under 100, bots of a round under 7,500, a join under 10 s). The Windows column is the M1 doubled, which is a guess. **Nobody has run this on a GTX 1650 class laptop.**

| Work | M1, ms | Windows, ms | Measured? |
|---|---|---|---|
| Closing turn: writing claims 4, grant 27, run and post 4, live 2 (8 in a fourth round), judge 4, prove 1, full hash 3 to 8 | 45 to 50 (51 to 56) | 90 to 100 (102 to 112) | Grant and hash; the rest is a guess from the count of cells |
| Opening turn: blows 1, books 1, worth and wishes 7, settling 15, carriage and trips 24, lines 1, hash 3 to 8 | 52 to 57 | 104 to 114 | Carriage, worth, hash; settling taken as one run of the cheaper way |
| Second booking at tick 300 | up to 24 | up to 48 | As carriage |
| 22 checkpoints between, four copies | 46 to 57 (the trial said 19 to 33) | 92 to 114 | Yes, step 0 |
| Food and medicine of a month, twice: a grant of one rank | up to 5 each | up to 10 | No |
| An act that books one load | 0.1 to 0.9 | 0.2 to 1.8 | One search to one whole good |
| **One whole round** | **about 190** | **about 380** | |
| Host's bots, 32 trial rounds without hash | 2,600 | 5,200 | No |
| Joining, 1,500 turns to catch up after the bytes have come | 400 | 800 | No. The block is 9.9 MB before packing, and the turns since the last bot point are at most a few hundred |
| Forty years with no one playing | 18 s | 36 s | No |

**On the guessed Windows machine the opening turn misses 100 ms, and the closing is at the edge and misses it in a fourth round.** Both work in the worker, so they cost no drawing time, and a turn is 200 ms long. Still that is over the budget. Two cures stand ready and neither changes a rule: plain loops (they halved the grant), and Settle and Book as two turns without acts, since accepted sites are rows by then and nothing else crosses. The first round is the slowest (up to three times in the trial), so the loading screen plays two rounds in a scratch world.

**Worked again only where it changed:** hashes of tables between checkpoints, and carriage after an act. All else is worked whole, because brief 12's trouble came from clever reuse that had to be proved.

**Language: TypeScript on flat arrays first.**
- The large gain is the layout: 25 to 31 times on one loop, against 1.3 to 2.3 times more for a compiled core on the same layout (brief 12). In the first version's trial native C was 2.7 times faster at carriage, 3.6 at works, 1.6 at worths, with equal answers. In WASM it will be somewhat less. The new carriage and grant were not ported.
- A round takes about a hundredth of its 30 seconds at the fastest speed. Halving that changes nothing a player can feel, while two languages would slow every change of a rule. And the rules will change for months.
- The same code runs in Electron, browser, worker and tests. WASM needs `'wasm-unsafe-eval'` in the content policy (brief 12).
- Kernels are plain functions over typed arrays and whole numbers, so a later port is cheap.

**When we change our mind.** If, after step 4 and the two cures, the Windows laptop needs over 100 ms for the median close or opening, over 4 ms for a median turn or over 7.5 s for the host's bots, then carriage, grant and worths move to a compiled core, and the TypeScript stays as the oracle. Rust first: it is proven, and 64-bit whole numbers are native to it.

**Blood, honestly.** It is at 0.0.26, runs on one thread in WASM, checks overflow, and took 0.87 to 1.16 of Rust's time in brief 12. It should not carry the game yet. It can have **the carriage routine as a parity test**: one graph in, one list of loads out, the same hash, in a job of its own. Findings go upstream. If it gives equal answers on 10,000 random graphs and no more than 1.2 times Rust's time through two releases, it becomes a candidate.

**Determinism.** No `Math.random`, `Date`, DOM or timers. No fraction in the state; `/` only inside `Math.floor` under the rules of section 2. Fixed order of systems, tables and rows. No `Map` or `Set` walked in a rule. No sort without a last tie-break, and that is a keyed throw and then the name. No count that depends on time passed. A lint rule and the two-machine test hold these.

## 8. The four places come first, on this engine
**Ruled by the owner, 2027-01-02.** "Grain for Mumbai" is remade here, with open land, real outlines, real numbers of people, travel to work and growth. **No more work goes into `src/sim`**, not even repairs. It stays as it is until the remake replaces it. The design of the ground is `docs/research/29-open-ground.md`; where it and this section differ, this section holds.

**A scenario is a window cut out of the same world:** the regions kept, the rules in force, the edge (fixed deliveries and requests by round, where the cut stretches end), and a clock. It may choose numbers. It may not bring a rule of its own. The first window is Faridabad, Punjab, Mumbai and Rewari, four years, sixteen rounds.

**What the ground adds to every region, in the window and in the campaign:** up to 20 quarters and 32 local lines, the journeys between them, and changed cells where somebody is looking. Building on a field takes its hectares out of the harvest. A new service is staffed by its council at rank 1. Technical workshops are apart from schools for children, and teachers leave the floor to teach. Extra shifts need consent or cost trust. Borders are fixed shapes; a region may vote to change its delegation.

**Travel to work (owner, 2027-01-02).** It counts inside the day. Nobody takes a job over 90 minutes away, one way. That is where the world starts and not where it may end: ninety minutes each way beside a four-hour day is no freedom. So the journey is shown from the first round, as the mean and as the persons above the mark, and it is part of winning (9.1, "Good places everywhere"). The mark of 30 minutes one way is proposed by the lead and is one number in the data file.

**Three corrections to brief 29.**
1. *Buses.* 2,000 riders an hour on a line every ten minutes is over 300 in each bus. Capacity is buses an hour x places in a bus, both in the data file.
2. *Size.* A works of 1,200 or a kitchen of 4,000 meals changes nothing that can be seen among 2.3 million people. What a player places stands for a whole complex or a programme for one quarter, sized so that one act visibly moves that quarter's number.
3. *Sources.* ESA WorldCover (CC BY 4.0) was read again and is allowed. The India districts of geoBoundaries are ODbL, and DataMeet states two different licences: neither comes in without the owner's yes. Copernicus GLO-30 has a licence of its own, so heights stay with ETOPO, which is here already.

**An aim that was missed: a third fewer people with a long way to work in four years.** The best script we have brings down the persons who travel over 30 minutes by 22 in 100 (seeds 9 to 16, section 13; 24 in 100 on seeds 9 to 24 since the lines were mended), and that stands (integrator, 2027-01-02). Cement and the hours of builders are the limit: homes beside the work go up no faster, and a wider line gives room and no speed. No number was bent to reach the aim. What could honestly carry it further is a faster way, a metro and through trains, which is being designed apart from this.

## 9. Proof
### 9.1 Winning and losing
**Only the tables of Goals decide.** Every system hands over its evidence as a word when the thing happens, and Goals reads nothing else. So two worlds with the same evidence have the same verdict. What is left to argue is whether the evidence says what the goal says, and that is this table.

**How a year counts.** Each of the four quarters of one calendar year must pass all seven goals. A quarter is judged on the people and groups as they stood in it, before anyone moves or is born at its end, so nobody disappears by changing group. An empty group passes. Counts are whole persons, minutes and acts. Nothing is rounded before it is compared. The win comes at the end of the first year with 28 passes. A breach marks only its own goal, its quarter and the worst place. Losing is judged before winning.

| Goal | A quarter passes when | Kept in | Passes | Fails by one |
|---|---|---|---|---|
| **The short day** | For every trade in a group: paid minutes and way of each of its crew **who really worked** + the group's unpaid minutes for each adult <= 240 a day. For every group: its unpaid minutes alone <= 240. No mean over all adults counts here (owner, 2027-01-02) | `proof` | The longest trade at 240 minutes | One minute over |
| **Needs are free** | Persons unserved of the six needs = 0, for food in each of its three months. Persons asked to pay = 0. The rule says free for all six | `proof`, `place` | 90 rations come on day 1 | The same 90 come on day 89: the first two months were missed |
| **The planet is healing** | At the year's end: net carbon of the year < 0 kg; heat < heat 20 rounds ago; in every region soil, wells and cover >= five years ago; of those that opened damaged, 3 x risen >= 2 x damaged; no veil in any quarter | `streak`, `past` | Soil 600,000, five years ago 600,000. 300 damaged, 200 risen. Net -1 kg | Soil 599,999; or 199 risen; or net 0 kg |
| **Good places everywhere** | Longest less shortest day among groups <= 60 minutes an adult. Nobody in a home in danger. At most 1 person in 100 of a region in a poor home. Nobody waiting over a year to move, forced or held. **Nobody travels over 30 minutes one way to work, and nobody who wants work can reach none** (owner, 2027-01-02) | `proof`, `place` | Ten wish to go, three homes: three go, seven wait three rounds, homes come | The seventh still waits in the fifth round |
| **The old powers are gone** | Compelled acts at any tick = 0. An act compels when it binds people whose council did not say yes, **whatever it is called**. At the year's end: powers still open = 0, used or not, and powers ended wrongly this year = 0. Ended rightly means that its task was done or that people do it themselves | `place` | A dormant power ends on the last tick of December, its task done | It is still open at that closing; or it ended then with its task undone |
| **Peace** | Arms in the hands of any band = 0. Persons in a standing force = 0. Ground held or contested = 0 | `place` | 400 militia of the district, recallable, no band armed | One rifle still with a core; or one person in a force apart |
| **People govern** | For every group with adults: **different people** who took a turn with a vote in the year >= 1 in 10. At least one of its proposals decided, yes or no. Recall open at every tick. Tasks an office settled for them = 0 | `proof`, `place` | 1,000 adults, 25 a quarter, 100 different people; one proposal refused with a reason | 99 different people; or the same 25 four times; or 100 who sat and watched |

**Who wants work (owner, 2027-01-02, `docs/WORK.md`).** Nobody can win while people who want work can reach none, so a day that is short because people have no work is no win. Ways there: new works, better transport, places for children, training, or sharing the work out. At each closing everybody of 15 and over stands in one cell of the table `looking`, by group of the region (`looking.ts`, read as `place(...).looking` and `state.looking(region)`):

| Group | Reason | Who | Where the number comes from |
|---|---|---|---|
| **Working** | | Has a trade and a post he gets to. Also who stays away for want of trust: his post is there | The tables |
| **Blocked** | No way there | Has a trade, and no post with a free place within 90 minutes | The journeys, spread over the trades by number |
| | No place for a child | Has no trade, and a child of 3 to 14 without a place in a creche or school needs somebody at home | One grown person for 3 such children (invented) |
| | No training | Has no trade, and posts stand empty for want of one who knows it | Posts less crew, by trade |
| | No post | Who was put out of work that ended, until he has another, and all others: a trade whose works were stopped, closed or never ran, builders without a site, and who has no trade and is free | What is left |
| **Not looking** | Old | 65 and over, without a trade | `age` |
| | Studying | 576 of 1,000 from 15 to 17, 284 of 1,000 from 18 to 23 | UDISE+ and AISHE 2021-22, **from memory, to check** |
| | Ill | Who is sick at the closing | The sickness of the round |
| | With a small child by choice | One for two children under 3 | Invented |

- **No act sets "not looking".** It follows from ages, the sick and the young children. Who is sent away from his post goes to "no post", and a test holds that this never helps the goal.
- **One reason each:** the first in the order of the table. A creche moves people out of "no place for a child"; the blocked fall only by as many as then find a post, and the rest stand under "no post", where the next thing to build can be read.
- **Care falls on women and men as the housework does** (`use`). The hours are counted there and only there; this table counts persons.
- **A trade is laid down** at 65, at death, and when work that only profit needed is ended. Moving, or closing other works, does not end it. Who lays it down stands under "no post" the same round, so nobody leaves the count by a new name.
- **Fewer come where trust is low or the day is long.** That rule stood already: a longer day costs trust, and under 250 of trust fewer come. Nothing was added, or it would count twice.
- **Works that wait** for steel or current do not block their people: they have a post. Nor do they shorten anybody's day, because the day is counted over those who really worked.
- **Waiting for the season** is a group of its own, neither at work nor blocked. The fields call for so many of their hands as the work of the season fills on 25 days. In the Malwa 652,000 of them wait from January to March, and none from April to June. It counts against no goal, and the player sees it. Whether the country should have work for them in winter is a question for the game, not for this table.
- **The setting "1 in 1,000 may be missed"** never excuses people who want work and reach none (integrator, 2027-01-02).
- **Not counted yet:** ways without steps, and people made ill by their last post. Both are reasons in `docs/WORK.md` and the engine has no evidence for either.

**Sharing the work out (owner, 2027-01-02).** `run` with `short` and a number of hours from 7 to 2 gives the works of a kind in a place a shorter shift. They run as long as before, so each line needs more people: `posts = hands in plain shifts x (480 - 10) / (60 x hours - 10)`, rounded up. Ten minutes of every shift go to handing over (invented).
- New posts are filled like all others: by and by where nothing has to be learnt, and by training where it does. Only people who are looking, and who can get there, fill them. Until they come the works make less.
- It needs the same consent as a longer shift, or an order at the usual price, which is paid for as long as the order stands.
- Fields and sites are left out, because they call their hands by the day.
- It costs more training, more handing over, and more riders. Six hours in the offices of Mumbai bring in over 200,000 people within six rounds.

**What offices are for, and which are not (integrator, 2027-01-02).** Eight in ten posts stood under "offices, shops and all other work", and nothing hung on them. Now they are two things.
- **Needed:** sharing out goods, records, settling disputes, care of stock, running the councils, and the services no other kind names. The need is as much of it for each person as the place had on the first day. `council` holds how much was done. A tenth can be left undone (invented). Below that **kitchens and clinics can hand out only so much in the next round as was shared out and written down in this one**, and say so: "goods that come late: office work is left undone".
- **Needed by profit alone:** advertising and rival selling 100, speculation and insurance for profit 45, property dealing 28, private guards 30, of a thousand of these posts. Together 203. Brief 19 section 3 gives trade, finance, law and government 37 of 60.6 minutes of such work, and lets a third of it go in five years, "abolition first". That the whole third is this work, and how it falls on the four, is invented. Small quarters have whole lines only, so villages have none.
- **Ending it** is an act, trade by trade: `end`, with so many lines in every round. Each trade that is being ended is one more matter for the council. Its people lay the trade down and have the first call on every place that opens: another post in reach, a place at a teacher's side, or a post that a shorter shift of the needed work opens. Until then they are blocked, and `offices.putOut` counts them. Teachers are spent as in all training.
- **Too fast costs trust:** 20 in every round in which more than 1 in 100 people still wait for such a place (invented). Half comes back when it is over, as with other causes.
- **Its rooms** stay empty in their quarter, but for those of guards, who stand at other people's doors. Six lines of them make one estate of homes or one workshop, for a quarter of the goods and the work of a new one and on no new ground (all invented; the floor of an estate is brief 29's).
- **Councils by themselves end nothing.** It is left to a seat.
- Paperwork that machines can take follows later, by the rules for machines.

**Can everybody reach four hours? Not today (worked out 2027-01-02, and again the same day with the right ages and offices that matter).** For a person with work, 240 = paid minutes + way + a grown person's share of the work at home. At best, with a place in a kitchen, a creche and at a tap for everybody:

| Minutes a day | Plain shift | Three hours | Two hours |
|---|---|---|---|
| Paid, over the whole week | 411 | 154 | 102 |
| Way: 24 one way, six days of seven | 41 | 41 | 41 |
| At home, shared equally between women and men | 64 | 64 | 64 |
| **Together** | **516** | **259** | **207** |
| The same for a woman while men do a ninth of it, as at the opening | 565 | 308 | 256 |

So only a shift of two hours fits, and only after the work at home is shared. The shortest shift that fills every post, if everybody who works or would work has one:

| | Faridabad | Mumbai |
|---|---|---|
| People who work or would | 1,400,000 | 11,050,000 |
| Posts in plain shifts | 702,000 | 6,980,000 |
| Shortest shift, and the day it makes | 4.1 hours, 316 minutes | 5.1 hours, 368 minutes |
| With needless work ended | 3.7 hours, 292 minutes | 4.3 hours, 328 minutes |

Two hours would need the work itself to fall by about 53 in 100 in Faridabad and 63 in Mumbai. Needless work is 11 and 16 in 100 of it. Better tools save a fifth and drafts at most 8 in 100 of office work. **So the short day cannot be honestly won in these four places in four years, and the goal is not softened for it.** It belongs to the forty years of the campaign (integrator, 2027-01-02).
- **The cheat is closed.** Offices on two hours with most posts empty once lost nothing anybody noticed. Now three in four of the people of Mumbai who had a clinic lose it in the next round: 15.6 million are without care in place of 7.2 (seed 9, second round, by order).
- **What is still missing:** means to shorten the housework that is left: cleaning, and care for children under 3.

The 60 minutes, the 1 in 100 and the 1 in 10 are invented. Nobody has to invent a recall to prove that one is possible. Counts that run through the year (turns, proposals) are judged in its fourth quarter.

**"Everyone" means everyone, and that is hard.** With 315 regions some place is flooded every year. People count as served when the reserve, a neighbour, relief or work by hand reached them within the month, so the goal asks for good reserves and not for good weather. **Exact zero stays as the mark.** It gets harder with size: if one region-quarter in 200 had somebody left without help, independently of the others, 16 regions would have a clean year 73 times in 100 and 315 regions once in 550 (the review's sum, not a forecast). So step 1 measures it at 315 regions, with paired blows and a plan that has every reserve. If no such plan passes, the mark comes back to the owner, and is not softened in silence.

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
| Each good | Opening in yards, sidings, sites and on the way + made + salvaged + come in over the edge = the same places now + used + eaten + spoiled + lost + gone out over the edge. Only a window has an edge |
| People | Last round + born - died = all rows of `age` (added up over all places, because people move between them); each of those away has a home row; homes, trades by age band, followers and people who had a turn never pass the people they are drawn from |
| Minutes | For each group, the eleven uses add up to what there is |
| Work | For each place: who has a post and gets there + who reaches none = everybody with a trade, without fields and sites; posts filled + posts left empty for want of a way = posts for which there is a hand (owner, 2027-01-02) |
| Grown people | For each group of a region: working + waiting for the season + blocked by each reason + not looking by each reason = all of 15 and over in `age`, and no part is under nought |
| Fuel | Dug + opening = burnt + in yards + on the way + lost |
| The air | Opening + given off - taken out = now, by recipe, land, sea, wood and machines. Traded steel carries its carbon as a mark for the account by final use, not as a second emission |
| Plant | Opened + built = lots in all states + scrapped + destroyed |
| Train sets, crews | Each on one stretch or in one place, or away with a round to return |
| Trust | Now = opening + gains applied - losses applied |
| **Recipes** | Each posting equals its grant times its recipe. A balance of goods alone cannot show this |
| **Trips** | Reserved = charged + given back + still waiting for their pin. Nothing charged twice, no receipt without a charge |
| **Messages** | Every message made was used or refused in its turn |

A failed sum stops the game with the good, the round and the phase. It never corrects itself.

### 9.3 The checks
1. **The same bytes.** 160 rounds with a scripted seat: equal hashes on macOS ARM and Windows x64, in node, Electron and the browser.
2. **Cut and go on.** Save at any turn, also between closing and opening and with a claim in dispute; restore; the same hashes. The same with another peer as host.
3. **The full sum is the oracle:** the hash by parts against the whole hash at every checkpoint, carriage after an act.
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

### 9.4 Seeing what the engine does, on every machine
From step 1 on, and not added afterwards.
- **Where the time goes:** each of the twenty systems, and grant, carriage, hash and copy, are timed by name through `src/shared/probe.ts`. The engine only says "begin" and "end"; the clock is outside, so no time can enter the state.
- **Around it:** frames, graphics card time where the card offers it, memory, loading, worker messages, and each peer's delay. Kept in a ring of fixed size: mean, 95th in 100, worst.
- **When something breaks:** the last rounds of timings, the seed, the turns since the last save, and the hash by table, so that a split between two peers names the table that differs and the game can be played again here.
- **Where it can be seen:** a panel on one key, and the report file the desktop game already makes, now in the browser too. **Nothing is sent anywhere by itself.** Sending is the owner's decision.
- **Its own cost** is measured with it on and off.

## 10. Building it
All twenty systems are there from step 1 (owner). Every step runs, is timed on both laptops, and ends with the checks of section 9 that exist by then.

**The first thing the builder writes: these pairs and traces, as tests that fail.** Each has one right answer. Nothing else of step 0 is written before them.

*Pairs* (two evidence tables that differ in one thing; the first passes, the second does not). The eleven rows of 9.1. Among them the three the second look asked for: the power that ends on December's last tick or is open at that closing (P1), 100 voters or the same 25 four times (P3), rations on day 1 or day 89 (P4). And two more:
- **P2.** A power ends because people do the task themselves. Against it: it ends on the same tick with its task undone.
- **P5.** All were fed in each month, the second by dear relief. Against it: the relief came after that month's end.

*Traces* (a few rows by hand, no system needed).
| | What is done | What must come out |
|---|---|---|
| T1 | One MWh. A steel train wants it for its trip at tick 50, a clinic at the closing. The clinic took one last round | The trip is not booked. Clinic 1, no receipt, the want stands open |
| T2 | Two MWh. The same; the train goes | One charged at tick 50. The closing has one left and asks nothing for the train. One receipt |
| T3 | T2, but the way is shut at tick 40; then at tick 60 | At 40: all given back, no receipt. At 60: the load waits on its leg, the MWh stays spent |
| T4 | A fuel train whose own coal would give its traction | It cannot be booked on that coal; it runs on the restart fuel or the sender's oil |
| T5 | One water: a station's cooling for a mill, or drinking | Drinking 1, mill 0, nothing burnt |
| T6 | One worker: generator, kitchen, or a meal by hand. Then two workers | One meal by hand. Then generator and kitchen, and no meal by hand |
| T7 | 10 in the yard, a flood takes 3, saved between closing and opening | The books read 7, once, on both paths |
| T8 | Two equal loads for two pledges, one by North, one by South. Saved after the closing. North washes out | The load on North waits, on both paths; the same with the two ways exchanged |
| T9 | Seat A wants set X (rank 1). Seat B wants Y (rank 5) and sends first. Seat C wants both (rank 3) | A gets X. C is refused whole. B gets Y. The same for every order of sending and every place in the lobby |
| T10 | A mandate is accepted while the closing is worked | It is worked after the opening, on all peers, and the hash of that turn holds it. A closing turn with an act in it is refused |
| T11 | An offer at tick 150, a save at 180, a bot's answer due at 300. Also a change of host at 180 | The same acts at 300 as without the save |
| T12 | Speed 4 over tick 150; and "ready" at tick 10 | No turn passes two points; the bots act four times, as at speed 1 |
| T13 | 220,000 homes of 60 square metres at 165 kg of cement | 2,178,000,000 kg stands in `project`, in the books and in the ledger |
| T14 | A region's only adult is a fitter and crosses an age band; then he dies | The trade goes with him both times. No band has more fitters than people |
| T15 | The last slot is freed at tick 301. A want of equal rank has waited a round. A partner asks at 302 | The standing want has it |
| T16 | Four days left. A to X 1 day, A to Y 4, B to X 4, B to Y 5 | A to Y and B to X: both in time |
| T17 | Ten single-track paths; one set on a two-day stretch | Five trips; 18 trips, out and back counted once |
| T18 | One cell changed in each table that acts and ticks can write | The hash by parts is the whole hash |

All pairs and all traces pass in `tests/engine` since step 0.

| Step | What | Done when |
|---|---|---|
| 0 | **The frame,** with a few rows set by hand and none of the twenty systems. The files are listed at the end of this section | All pairs and traces above pass. Two peers in one process work T9, save between closing and opening, and go on under a new host with equal hashes |
| 1 | **The whole world in plain form, twice: 315 regions and 16.** All 20 systems, one real path through each. Invented opening. **The small world is where the game is tested** (below) | Ledgers close for 160 rounds at both sizes; council tests 1 to 9 as marked; the four tests below; **the small world's gate is passed** |
| 2 | **The opening of 2030.** People scaled to the year, land, plant, power and carbon spread from seat and country figures, each row with its source or "guess". The comparison of step 1 again at full size | The first-year bands of section 9.3 hold |
| 3 | **The owner plays.** One seat, all systems on, from 2030, in the browser: the globe, one sheet for a region, one card at a time, send and wait, promise, order, a meeting, the Congress | He has played ten years, and every number can be asked "why?" |
| 4 | **Deeper, in pairs that lean on each other.** Power with transport; land with ground and sky; hours with needs and habits; trust with councils and reaction; machines with reports; events last | After each pair: bench, bands, switch-off test for its links |
| 5 | **The table.** Ten seats, bots for every chair, joining, saves, unseen worlds for council tests 7 and 9, forty years to the finish | Ten instances, forty years, no split |
| 6 | **Speed, if the numbers of section 7 ask for it.** Also the Blood parity job | Before and after, same hash |
| 7 | (Moved into step 1 by the owner, 2027-01-02) | Section 8 |

**Order inside step 1 (owner, 2027-01-02).** The four places are the first thing that is played, before the whole globe. All 20 systems are there in plain form, and the code serves 315 regions from the start. The window of section 8 is built and tuned first, then the small world and its gate, then 315 regions at length. The owner plays the window as soon as it stands.

**The small world of step 1.** Sixteen regions, four seats, the same rules and code. No globe, a plain page.

1. **The pump dispute.** A donor has one idle pump and one departure. Its neighbour has one fitter, and the harvest is near. In the East the pump saves 100 hours now. In the West it saves 160 if the neighbour lets the fitter go before the harvest, and 40 if not. Shown: the neighbour's no and its reason, the counter-offer with its date, what becomes impossible at the pin, and the hours by group afterwards. *Must hold:* the yes turns the best choice from East to West; a change of one hour does not; the no is a real no, and no council can make this transfer by itself.
2. **Ways S and S+** for the councils, with real reserves. **The comparison.** The same worlds played by five kinds: a fixed calendar of partners, seats that are silent and careful, councils alone, bots, and seats that answer each other. Beside them an exhaustive search on worlds of four regions.
3. **The gate.** The marks of `CAMPAIGN.md` stay where they are: the best plan's people wait a quarter longer than a careful player's (test 1), and seats that answer wait a tenth less than silent ones and less than the calendar (test 2). Also tests 3, 5, 8, 11 and 13 of that file, a year that passes all seven goals, and standing aside for five years is clearly worse.
4. **If the gate fails, nothing is stacked on it.** Test 2 has failed twice already. Then the rules of a dispute are changed, in the small world, before the globe is built. If it goes on failing, the owner hears it as it is: the campaign works alone or for friends who like the same map, and we have not shown that it needs a table.

5. **A harder gate.** An *automatic exchange* joins the comparison: every seat truthfully sends what it knows, in the same form, with the same acts and time, and answers by a fixed rule. It must do worse than players who bargain, by the same tenth. And there must be a dispute that comes back, where both sides have another good choice, and where **changing what the yes costs the giver changes what is agreed.** If the machine of polite answers does as well, we have built a form to fill in and not a game.

**Four more tests of step 1,** and no more design until they have spoken.
1. *Exact zero.* At 315 regions, ten years, a plan provided with every reserve, 100 worlds with the same blows for both plans: how often does any year pass all seven goals, and which one fails?
2. *Shared room.* S and S+ with one bridge of one slot: it may justify a steel site or a parts site, never both.
3. *The hash by parts* against the whole one, at every checkpoint of 160 rounds.
4. *Trips against timetables.* Does a stretch's pool of sets promise trips that no timetable could run?

**Who builds.** Steps 0 and 1 are for one pair of hands. From step 4 each pair can have its own owner, since tables have one writer.

### The files of step 0, in order
A new folder `src/engine`, which imports only from `src/shared` and from itself, and its tests in `tests/engine`. Each file is done when its command passes: `corepack pnpm exec vitest run tests/engine/NAME.test.ts --maxWorkers=2`, with the NAME in the third column. All of them, and the three gates of `AGENTS.md`, pass at the end.

| | File | NAME | Proves |
|---|---|---|---|
| 0 | `src/shared/sim.ts`, `src/shared/turns.ts`: `SimOf` and the same for turns. Types only | none: `corepack pnpm typecheck`, and today's tests stay green | Today's game is untouched |
| 1 | `goals.ts`: the verdict from evidence rows | `goals` | The eleven pairs of 9.1, and P2, P5 |
| 2 | `layout.ts`, moved from `tools/engine-measure` with its checks | `layout` | Every most fits its width; words go forward; `ENGINE-TABLES.md` is what it prints |
| 3 | `whole.ts`: two-word numbers, `scale`, sums that stop, the split by largest remainder | `whole` | T13, T14 |
| 4 | `block.ts`: the one array, its columns, copy, a full list | `block` | No write outside a row; an act is refused, a fact never |
| 5 | `throws.ts`: throws and orders by key | `throws` | The same key gives the same throw; the lobby plays no part |
| 6 | `hash.ts` | `hash` | T18 |
| 7 | `post.ts`: classes, boxes, postings, the ledger | `post` | A message left over, used twice or sent to one who has judged stops the run |
| 8 | `grant.ts` | `grant`, `review` | T5, T6, the river, and the reviewer's independent answer on 5,000 small worlds |
| 9 | `carriage.ts`: best, timely, the cheaper way, trips | `carriage` | T16, T17, and the independent answer on 2,000 small worlds |
| 10 | `trip.ts`: reserve, charge, give back, route, standing queue | `trip` | T1 to T4, T15 |
| 11 | `acts.ts`: one order for a turn, joint acts | `acts` | T9 in all orders |
| 12 | `round.ts`: the twelve phases, pins, months, with trial rows | `round` | T7, T8, and the ledger over 160 rounds |
| 13 | `turn.ts`: work, acts, hash; ready, speeds, bot points | `turn` | T10, T12 |
| 14 | `save.ts`: the copy and the turns since | `save` | T11; a cut at every turn of two rounds |
| 15 | `index.ts`: the engine as a `SimOf`, with its thin `state` reader | `peers` | Two peers through `playTurn`, the "done when" of step 0 |
| 16 | `tests/engine/bench.test.ts`, skipped unless `ENGINE_BENCH=1` | `bench` | Prints grant, carriage, hash and copy at full size: median and worst |

Left for later on purpose: wiring into `src/net` and `src/main.ts`, which have other owners; a Windows run of the bench, which needs that machine.

## 11. What is uncertain
**The largest risks**
1. **That a choice matters.** Nothing here shows that ten people are needed. The small world asks that first.
2. **Nobody has shown that the game can be won.** The seven goals with exact zeros are honest, and may be out of reach for any plan.
3. **The opening is nearly empty of data.** Per region we have people (mostly of 2019, adding up to 7.68 thousand million, 63 of them guesses), area, terrain, sea, river and neighbours. Plant, land use, ages, homes, trades and stores do not exist. Candidates: FAOSTAT, UN population figures, Ember, Global Energy Monitor. None was fetched and no licence was checked.
4. **Twenty systems of mostly invented rules at once** may be noise. The ledger proves that nothing vanishes. It does not prove that a rule is true.

**Also uncertain.** Quarters are coarse: only food and medicine are counted by the month. Current in two hours of the day hides calm weeks. Averages over a group and a trade still hide one worker's day. Best coverage is proven for one good at a time, and its timely form is good and not exact. A part of last round's current is kept free for the closing, so a region whose need jumps can still be short, and one whose need falls leaves some trains standing (the tenth is invented).

**Left out, and why.** *Money, prices, wages:* no road leads there; vouchers for work stay possible as a rule of the Congress. *Single persons by the million:* groups carry the sums, and up to 512 named people the stories. *Weather by the day:* one heat for the world and a pattern for each region. *Armies on a map:* districts have states and no fronts. *More than 16 goods:* each costs a search and a place in the player's head.
*A machine that watches people, as a tool. Festivals as a rule. More kinds of sex, and every people and faith, as groups:* they live in named people, cases and councils. This last is a loss, and readers from those places should judge it. *Plainer forms chosen over fuller ones:* sets that belong to a stretch, trades in four age bands, one river share for a whole basin, a repair bill for a moved works.

**Asked of the owner, not yet answered.** These are assumptions until he speaks.
1. Life holds steady when a player looks away, and nothing large begins.
2. A town may refuse. Only the whole Congress can order it, at a high price.
3. South Asia is played first: heat, rivers, kitchens, landlords and crowded trains all meet there.

*Also assumed:* the way to work counts inside the four hours. *Ruled:* a game lasts 6 to 12 hours over several days. So 160 rounds have two to four and a half minutes each, with pauses, and normal speed fits.

## 12. What became of the review's findings
**First look, 13 findings: all accepted,** three of them in part. 1 one grant for all, classes of message (4). 2 evidence and pairs (9.1). 3 smaller units in place of remainders (2). 4 lots, and a line moves whole (5 B). 5 best coverage for food and medicine (5 T). 6 no sliced opening (4). 7 `JOB-10-TRUST.md` rules (5 U). 8 one trade, one home, one cause for each person (5 P, R). 9 wishes settled by means and distance (6). 10 timed with the chosen rule (7). 11 brakes as formulas (5). 12 units (2). 13 the small world first (10).
*Refused in part then:* sets with timetables of their own (5); worth spread along the whole way, which waits less and leaves more food missing (9, a rival in step 1); restarting the search at the first want (10), which no rule needs.

**Second look, five blockers: all accepted.**
| | Blocker | Repair | In |
|---|---|---|---|
| 1 | A train arrives before it may run | A trip is reserved whole at the opening, charged once at its pin, and never asked for again | 4 |
| 2 | Stations come before the need | Current is made inside the claim that uses it, at its rank. Only restart stands apart. Hand work after the real rank 1 | 4 |
| 3 | Messages and saves that cannot work | No post between rounds. Words only go forward. Blows before Books. Loads keep their way. One key for all acts of a turn. Work, acts, hash. A save is the last bot point and the turns since | 4 |
| 4 | Widths and rows | Every field has a physical most, and `layout.ts` refuses one that does not fit. Fixed places for facts. Trades go with the people | 2, 5 P |
| 5 | Evidence | Open powers and wrong endings; different people, each once a year | 9.1 |

*Also taken in:* timely before near, both legs of a trip, the standing queue, food by the month. *Refused:* nothing. *Not exact:* timely coverage in crowded worlds (5 T). *Left to step 1 as tests:* exact zero at 315 regions, shared bridges, the hash by parts, the harder gate.

## 13. What step 0 found wrong, and what was done
Building showed these. Each was repaired in the smallest way that keeps the rule as it is written.

| Found | Done |
|---|---|
| **Net carbon could not fall below nought.** The most of a field was given and no least, so a year that wins (-1 kg) could not be stored | Three fields are marked "signed". All others stop the engine below nought |
| **What ranks 0 to 2 took last round stood nowhere,** though the opening needs it after a save (section 4, trips) | A table `aside`, written by the closing and read by the opening |
| **`committed` had no place for the lines of a station or for room on a wire,** so a trip and a claim could spend the same line | It holds all 22 things that pass with the round, reserved and charged |
| **What a place still offers stood nowhere,** so the second booking and the standing queue could not know it without looking into the yard | `want` also keeps what is still offered, and why a want waits |
| **A load pushed out of its train could not go back to its old place in the queue** | `load` keeps since when it was wanted, how much of it was wanted and how much was on offer |
| **Which supply would pay for a trip was not kept,** so it could not be given back exactly | `track` counts its waiting trips by supply: eight at home, the restart fuel, eight at the other end |
| **Losing needs the number of founding seats, the opening people and whether an offer to return stands.** None of them was evidence | Fields of `streak` |
| **"Opened damaged" had no meaning a program could test** | A mark in `past`, set by the opening data. For now: soil, wells and cover of a region each for itself, marked once in the data of 2030 when it stands below the local level needed to sustain use without further loss, and fixed from then on. So later damage does not change who counts, and a place that is dry by nature need not grow wetter. *Open: for the owner to confirm* |
| `use`, `trust`, `loss` and `emitted` can be written in play and were not in the list of tables hashed again | The list has 27 tables |
| **The order of a grant needs the rounds a claim has waited,** and no table kept them | A field of `ran` |
| `seat` had the switch "takes part" eight times, once for each council | Once. A seat takes part or it does not |
| **A claim held back by water that is spoken for downstream was recorded as lacking current** | What refused a claim is looked for along the whole river |
| **A load sent at tick 600 would have crossed the closing without being paid for** | Nothing leaves at tick 600: the act is refused with its reason. So the bots' fourth point serves for answers and offers, and not for sending |
| `/` only inside `Math.floor`: rounding up was written with `Math.ceil` | Rewritten. `tests/engine/rules.test.ts` holds the rules that can be read off the source |

**Where the text left a choice, and what was chosen.** None of these was forced by a trace. Each can be changed in one place.

| Left open | Chosen |
|---|---|
| A claim that wants noon *and* evening current, when its region stands at one supply for each | The rule as written. It can refuse a unit that a pair of supplies already passed could still have run: 19 claims in 2,000 small worlds, none that want only one of the two. The test holds the 19 |
| "Hunger" in the verdict | The largest of the three monthly world totals. So people who went hungry in different months are not added up as if they had missed the same meal. *Open: for the owner to confirm* |
| "Damaged" and "risen" in healing | A row is one region with its soil, wells or cover. Risen means above its opening. Healing cannot pass before year 5 ends |
| "Longest less shortest day" | Over all groups of the world |
| Where a load of several stretches is charged | All of it at its one pin |
| A later load on a train that has left | Trips of a stretch are counted by the tonnes of the round, so it may ride on room that is gone in truth. This is step 1's test "trips against timetables" |
| A load over more than 24 stretches | Refused, not split in two |
| A load whose way is shut | It waits where it is and goes on when the way opens |

**In the tables and not yet worked:** relief by air and lorry (P5 is tested as evidence only), medicine by month, goods set aside at the moment a pledge is accepted, the end of a power and its evidence, what a screen may see, the packing of the block for a joining peer, the quarters of proof as bits. The shape of an act that comes over the wire is checked for its numbers and names, and not yet for its form: that is for the join with `src/net`.

### What the review of step 0 found, and what was done
An independent reviewer broke step 0 in 25 places and added 3 notes (`docs/research/30-engine-step-0-review.md`). All 28 were right and all are repaired; each has its example in `tests/engine/review.test.ts`, and `repair.test.ts` looks at the same rules from another side. The old slow twin of the grant was written by the same hand as the grant and shared its fault, so it is gone.

| Found | Done |
|---|---|
| **Equal shares were cut to thousandths,** so two claims for three of two units got 2 and 0. Large halves shrank, and a cost of nought still competed | Whole units from the exact ratio. What costs nothing is not asked for. The independent answer differed on 499 of 5,000 small worlds and now on none |
| **A trip whose noon and evening current meet in one river spent the water twice** | A fare is added up by region and thing, with the whole river, when the world is built |
| **A refused load could leave goods promised** when a cell overflowed on the way | Room is checked before writing, and an attempt that throws is undone too |
| **Food was called timely by the closing** and not by the month that needs it | Each want has its own date, in ticks, with the roundings of a real journey |
| **A load to oneself kept a promise to another** | A pledge names both its places. It is made to the seat where it arrives, and only that way keeps it |
| Bots: orders after the seat was lost, for other seats, or about who plays | Refused on every peer by the same rule (section 4, Turns, 7) |
| A fraction as a good, and pledge -1 | Checked before they give a rank |
| **A damaged save became the game,** a missing list asked the bots again, and the log held the caller's own arrays | Section 4, Turns, 8. The log keeps copies |
| Work by hand was put in order before anybody knew how much was lacking | Put in order after rank 1 |
| What ranks 0 to 2 took could not be raised by a tenth when it was very large | The tenth is added, not multiplied |
| **A works could fill a yard over its limit** and stop the game | Room in the yard is a thing of the grant where a yard could overflow. "The yard is full" is a reason |
| A set that stood with its load was free again at the next opening | `track` counts the days lost to this round and owed to the next |
| A way that opened inside a round did not wake the queue | It does, at its tick |
| Room for chips was counted in kilograms | Counted in the unit of the good |
| Which load gives way hung on a row number | The one booked last. `load` keeps its number in the order of booking |
| Equal blocks could hide different bot pictures | The digest in `head` |
| **Proof:** a missing count passed, a missing year passed, year five was compared with nothing, and an old pass outlived new evidence | What is missing counts against the goal, and cannot end a row of hungry closings. Year five is compared with the opening. Only earlier quarters of this year are remembered |
| Notes: trips over a million, sums over 2^53, the bots' last acts after loading | Wider fields, exact sums, and kept in the save |

**Still so, and known.** A yearly reading of nought and a reading nobody made look alike in a fixed column; a system that writes evidence must say which it is. When a stop takes sets away, loads already booked on that stretch for later in the round keep their place: whether a timetable could run them belongs to step 1's test "trips against timetables". The sum in a save finds damage and not deceit. The version number of the rules was 2 after this review.

### What the first part of step 1 found, and what was done
The window of section 8 runs for its sixteen rounds with all twenty systems. Building it showed these.

| Found | Done |
|---|---|
| **Sites shared scarce goods equally at rank 6,** so all stood near their end together and none was finished | Before the last rank the sites of a place take its goods one after another, the oldest first. The younger one says what it lacks |
| **Trust for an opening was paid whole for any opening,** so a council alone reached 930 by opening small things | Won by the share of the place that the new thing reaches, each user telling four others (invented) |
| **"How fast a works runs" was a message and a choice at once** | The message is gone. The run of a works is a row of `choice`, and Works reads it |
| **A post to somebody who is only worked in Judge was called late** (robots to Machines) | A post is late when its receiver comes no more in this closing |
| Places need quarters, lines, plots and journeys of their own | The tables `quarter`, `standing`, `localLine`, `plot`, `commute`, `riders`, `living` |
| Births and deaths stood nowhere, so the sum of people could not be checked from outside | Two fields of `move`, for this round |
| **The eleven uses could pass the hours there are without a word,** because rest was cut at nought | The engine stops with the place, the group and the round |
| A window is cut out of a world, and goods cross its edge | Two accounts of the ledger: come in, gone out |

**Plainer than the text above, for now.**
| The text says | What runs |
|---|---|
| Kits for a named purpose; a line moves whole between regions | Machines for a site travel as kg of "parts and machines". `kit` is not used and no line moves between regions |
| Councils choose by what one more is worth (section 6, way S) | Each ranks five kinds (kitchens, water, clinics, schools, homes) by the hours they save for an hour of building; between places the greater need per head goes first. They build at most one live site for 400,000 people and four lines at once, keep back a quarter of the goods, and hear first wishes before second ones. They lay no ways, buy no tools, and train nobody ahead. Way S and its tests come with the small world |
| Extra shifts from trust 500 | The same, and from 400 where a meeting about these works is open. By order at any level, for its cost in trust |
| Better tools for any works | Only for works that make goods |
| A trade goes with a person who crosses 65 | It is laid down there |
| Two systems never write one table | Stores books goods for sites (`project`) and for the restart fuel and batteries (`power`); Transport gives back what a shut way had promised (`stock`). `window.test.ts` names these three and allows no other |
| The sum of trust (9.2) | Not checked from outside yet: what was won in a round is not kept |

People whose homes are missing count as living in endangered ones. The mark "opened damaged" is 650,000 millionths for now (invented).
The version number of the rules is 8, so older saves no longer load.

**Settings (owner, 2027-01-02, `docs/GAME-SETTINGS.md`).** They stand in rows 1 to 11 of `rule`, filled from the `settings` of the world's data by `settings.ts`, which is the one place that reads them: mark and limit of the way to work, the day, the gap, who may be missed, stores, damage, trust, blows, climate, reaction. Goals take the marks out of `rule` too, which is the one table outside their own that can change a verdict. "One in a thousand may be missed" excuses who lacks something, waits, or travels too long. It never excuses compulsion, arms, or a turn that nobody gave. `stores` changes yards and reserves and not the machines that stand. Length is not there yet, because nothing in the rules ends a game by its length.

**Real ground (2027-01-02).** The cells are handed in with the data of the world (`ground.ts`, `fromSheet`). Without them the land is invented and the save belongs to another world. Woodland and marsh are not built on, nor a field or open land that rises 15 in 100. A building goes on open land within 3 km of its quarter, else between the houses, else further out. Building between the houses costs nobody anything yet. Mumbai has 16 quarters of its own, so a place can now have 20.
In the Malwa a quarter is a town with its villages. Fields are worked from home and have no journey. Inside a country quarter the way to other work is 25 minutes, a mean: so nobody inside one is counted over the mark, and the count for the Malwa is too low.

**The headless runner** (`runner.ts`) plays a list of commands or a script, hands seats to bots from a round on, skips and counts what the rules refuse, and gives the hashes and the figures of each round. Where a bot takes the seat of one of several players, the others' commands keep their turns, and may fall at another tick than they did.

### Before the sixteen regions: what a player must feel, and what was changed for it
| Found | Done |
|---|---|
| Ordering everybody about cost nothing once trust was gone | Under 250 of trust fewer come when called, 300 of 1,000 missing at nought (invented), and who stays away spends those hours on his own needs. Clinics, schools and kitchens then fill like any other post. Cement, steel and machines are kept back like grain, and the books leave them out |
| New homes went only to who lived badly in the same quarter, so homes beside work shortened no journey | Of 1,000 places in new homes 800 go by the public list: danger first, then the longest ways (brief 29 section 5; the number invented). Who moved for his work takes the nearest post |
| Who looks for work over the whole district took no account of the way | He weighs posts against it: at 15 minutes a post counts half (invented, set so that Mumbai opens near brief 16) |
| Fields were never short of hands | The work of a field counts on 25 days of a round. Planting paddy takes the hands of the Malwa and the 250,000 migrants that are its share by area of brief 09, P5. A longer day and better tools help in the fields too |
| Food could not fail | A dry season one year in five, a line that stands still one round in five, floods that wash lines out (odds from memory or invented, marked in `data.ts`) |
| Machines were plenty | Plant opens at 600 of 1,000, and fewer machines come over the edge |
| An estate took two cells and a line of kitchens twenty-five | One and nine. Mumbai had no room otherwise |
| People walked over water (design 31, fault A) | A walk follows dry, connected cells: no water, no marsh, nothing outside the border (`walk.ts`). Where the straight line is dry it is the way. Between the quarters that stand in Mumbai this changes little: Dharavi to Bandra 59 to 63 minutes, and no pair across Thane Creek was within 90 minutes on foot before. It counts for what is built: a site on the far bank no longer belongs to the quarter opposite, and the rings of a screen go round |
| One neighbour ran a whole works (design 31, fault B) | Output follows who can fill the posts. Each trade's hands are laid over its posts, those who live in reach fill them, and what stays empty makes nothing. `beyond` of a quarter now counts these empty posts |

Played by scripts on seeds 9 to 24, which the scripts were not tuned on. Means at the end of round 16, before faults A and B were mended and after.

| Plan | Day, minutes | Persons over 30 min | In 100 | No clinic, in 100 | Poor homes, in 100 | Machine lines at work | Trust | No work in reach | Seeds with hunger |
|---|---|---|---|---|---|---|---|---|---|
| The first round | 351, now 329 | 1,513,000 | 22.5 | | | | | | |
| Kitchens first | 302, now 285 | 1,433,000, now 1,434,000 | 20.3, now 20.4 | 20, now 24 | 35 | 67, now 65 | 479, now 467 | 1,010,000 | 0 of 16 |
| Near each other | 312, now 308 | 1,179,000, now 1,161,000 | 15.6, now 15.3 | 21, now 24 | 26 | 57, now 55 | 475, now 469 | 294,000 | 0 of 16 |
| Machines first | 310, now 295 | 1,549,000 | 21.8, now 21.9 | 21, now 26 | 44 | 94, now 90 | 474, now 468 | 1,013,000 | 0 of 16 |
| Councils alone | 314, now 296 | 1,535,000 | 22.2 | 21, now 26 | 43 | 57, now 54 | 424, now 422 | 929,000 | 3 of 16 |
| Works far out | 355, now 321 | 2,017,000, now 2,004,000 | 26.6, now 26.5 | 21, now 24 | 44 | 57 | 432, now 435 | 1,600,000 | 0 of 16 |
| Ordered about | 357, now 341 | 1,480,000, now 1,483,000 | 21.6, now 21.7 | 32, now 36 | 41 | 52, now 49 | 1, now 2 | 942,000 | 8 of 16 |

**The day fell for a bad reason.** Who has no work in reach works no paid minutes, and this day is a mean over all adults, so a place where a million people cannot get to work shows a shorter one. "Near each other" looks 12 minutes worse than councils alone in this table only because it brings people to work. No plan is ranked by that mean any more: see the next table, and the win rule in 9.1.
**Trains as they are in Mumbai (integrator, 2027-01-02).** With faults A and B mended, 835,000 workers of Mumbai had no work in reach at the first closing. Full trains looked like the cause, and were not: with real train loads alone the number was 865,000. The cause was that each quarter passed by rail charged the walk and the wait of 11 minutes again, so nobody from Thane reached the south within 90 minutes. Now who is on a train stays on it and waits once. Changing from one railway to another costs nothing yet, which is too kind.
- **Loads.** A train of twelve cars is rated for 2,400, and more than 6,000 ride in it at the peak, up to 16 standing on a square metre (MRVC, Corporate Plan, July 2025, section 1, read 2027-01-02). So a line has its rated places and a hard limit of 2.5 times as many. Buses have 1.5 times (invented). The other three places keep their short branch trains of 1,500 (invented) and get the same limit.
- **Trains an hour are derived by one rule for every railway; no source gives them.** The Western has two corridors with a train every three minutes at best (the same plan, sections 6 and 7.1), so 40 an hour each way, and runs 1,410 services a day both ways on 2026-02-01 (Ministry of Railways, statement of 2026-02-11, PRID 2226395, read 2027-01-02). Every other railway gets 40 x its services / 1,410. **If their peaks are flatter than the Western's, this gives them too many.**

| Railway | Services a day | Trains an hour, each way | Source of the services |
|---|---|---|---|
| Western | 1,410 | 40 | The statement |
| Central, main line | 894 | 25 | What is left of the 1,820 of Central Railway |
| Harbour | 614 | 17: 12 towards Panvel, 5 towards Goregaon | The statement. 172 to Goregaon from an undated page on the line (Wikipedia), the rest to the east |
| Thane to Vashi and Panvel | 262 | 7 | Press report of 2018 (localpress.co.in), which gives 614 for the Harbour line as well |
| Nerul and Belapur to Uran | 50 | 1 | Press reports of December 2025 (ThePrint and others) |

- **Length of a railway.** 1.1 times the straight line between two quarters, for lines that stand and lines that are built. Fourteen stretches in Mumbai add up to 111 km of track against 101 km: distances from CSMT and Churchgate by station (Wikipedia, Central line; timetables on IndiaRailInfo for the Western), 17 km from Thane to Vashi (the plan, section 6), 27 km for the line to Uran (Wikipedia, which counts both its branches). Streets keep 1.3. A new railway therefore costs 15 in 100 less than before.
- **Changing.** Who goes from one railway to another walks and waits again, 11 minutes as at the start. Railways that share a stretch are bits in `localLine`; between Colaba and Dadar three of them do. Their trains are still counted together there, so a full Central train can be dodged on the Western without a loss. That is too kind. Rail that a player builds is one railway of its own.
- **Too kind to Uran as well:** everybody waits 11 minutes, also for a train that comes once an hour.
- **Crushed** are the riders beyond the rated places. All who ride a full line share its crush by their number, and who uses several counts with the worst. `state.lines` gives places, limit, riders and crushed; quarters and residents give who of their people ride so. It costs 10 minutes each way to get over it, which lengthens the day, and 20 of trust while it is new and more than a tenth of those who work ride so, under the same cause as a long way (all invented). It is answered by more trains on a line, a line elsewhere, or work and homes nearer to each other. Shifts at other hours are not there yet.

**What is left of the opening,** with the lines mended a second time. At the first closing 446,000 in Mumbai have no way to a post, 1,226,000 of 5.78 million ride crushed, and 1,717,000 travel over 30 minutes. Of the people in the 80 biggest flows 38 in 100 take over 20 minutes and 4 over an hour; brief 16 (C1, table 7) has 39 and 5. Nothing was set to come near that, apart from `mixed` and `half`, which were set before.
- **Who has no way:** 181,000 in Thane, 143,000 in Govandi and Chembur, 112,000 in Navi Mumbai, 10,000 in Uran. With fewer trains on the Central and Harbour lines more people are left behind than before (375,000). Mira-Bhayandar reaches work now.
- **Where posts stay empty:** 330,000 in Colaba and Fort, 71,000 in Girgaon and Dongri.
- **The 503,000 posts of Colaba and Fort are invented.** I looked for posts by ward and found none to read; the Sixth Economic Census and the transport study of the region should have them. I would replace the offices of all sixteen quarters by such a count, and not move only these. Until then they stand as they were.

**Ages, and why the blocked grow (2027-01-02).** The table of ages was invented "near India 2030, from memory" and was wrong: 32 children under 15 in 100 people, and 68 adults. The UN has 22 and 78 (World Population Prospects 2024, medium variant, India 2030, by five years of age; read through populationpyramid.net). It stands in `PEOPLE.ages` now, and births follow it: the children of 0 to 4, over five years, for each woman of 15 to 49. That is 56 for a thousand a year, where 68 stood. The opening also had a whole year of babies too many, and nobody was ill in the first round. Both are mended.
- **The first round now** (seed 9, all four places): 27,260,000 people, 21,454,000 adults. 8,050,000 work, 128,000 wait for the season, **8,203,000 are blocked** (7,414,000 no post, 591,000 no way, 198,000 no place for a child), and 5,073,000 are not looking. Before the mend the blocked were 6,293,000. They rose because there are 3 million more adults, and the posts are the same.
- **Why they grow under councils alone,** first round to thirteenth, the same season: 664,000 more adults, 223,000 fewer ill, 270,000 more who are over 65. Posts grew by 139,000. So the blocked grew by 530,000. **It is young people coming of age faster than posts open,** and not creches or trust. Children without a place hold back fewer, 198,000 and then 71,000. A plan has to open about 180,000 posts a year in these places only to stand still.
- **Women at home.** That every woman without a trade would work if she could, unless she is old, ill, studying or with a small child by choice, is **invented**. 6,064,000 of the blocked are such women. If half of them would, the blocked of the first round are 5.2 million and not 8.2. The nearest source asks another question: of women who kept house, about 31 in 100 said yes to work brought to their home (NSS 68th round, 2011-12), and nobody offered them a creche.
- **The posts are probably too few.** With us 38 of 100 adults work. In India 58 of 100 over 15 do (Periodic Labour Force Survey 2023-24), 49 in towns and 62 in the country, which counts family work on the farm and at the stall. Our lines of offices, shops and works are invented by quarter. Nothing was changed for it; it is the integrator's to decide.
- **Known:** everybody grows a year older at once, in the first quarter of a year, so the children under 3 step up through the year and fall at its turn.

**The plans, with the right ages and offices that matter** (commit dbf9518, seeds 9 to 24, means at the end of round 16, all four places). No plan is ranked by one figure alone.

| Plan | Day of who works, minutes | Blocked | No way there | No post | At work | Ride crushed | Over 30 min | No clinic, poor homes, in 100 | Trust | Seeds with hunger |
|---|---|---|---|---|---|---|---|---|---|---|
| The first round (seed 9) | 579 | 8,203,000 | 591,000 | 7,414,000 | 8,050,000 | 1,252,000 | 1,899,000, 26.7 in 100 | | | |
| Kitchens first | 550 | 8,511,000 | 753,000 | 7,704,000 | 7,614,000 | 909,000 | 1,599,000, 21.9 in 100 | 22, 34 | 455 | 0 of 16 |
| The same, offices on six hours | 535 | 8,242,000 | 774,000 | 7,416,000 | 7,841,000 | 921,000 | 1,629,000, 21.7 in 100 | 24, 34 | 453 | 0 of 16 |
| The same, and needless work ended as posts open | 534 | 8,377,000 | 751,000 | 7,576,000 | 7,704,000 | 912,000 | 1,601,000, 21.7 in 100 | 24, 34 | 455 | 0 of 16 |
| Near each other | 554 | 8,088,000 | 163,000 | 7,884,000 | 8,034,000 | 39,000 | 1,418,000, 18.4 in 100 | 22, 25 | 458 | 0 of 16 |
| The same, offices on six hours | 540 | 7,826,000 | 180,000 | 7,608,000 | 8,268,000 | 39,000 | 1,459,000, 18.4 in 100 | 24, 26 | 461 | 0 of 16 |
| The same, and needless work ended as posts open | 539 | 7,966,000 | 163,000 | 7,766,000 | 8,122,000 | 39,000 | 1,436,000, 18.4 in 100 | 23, 25 | 464 | 0 of 16 |
| Machines first | 556 | 8,150,000 | 586,000 | 7,514,000 | 7,966,000 | 1,291,000 | 1,949,000, 25.9 in 100 | 23, 42 | 456 | 0 of 16 |
| Councils alone | 563 | 8,458,000 | 562,000 | 7,843,000 | 7,652,000 | 1,204,000 | 1,886,000, 25.8 in 100 | 23, 42 | 418 | 3 of 16 |
| Works far out | 582 | 7,673,000 | 1,057,000 | 6,571,000 | 8,458,000 | 1,415,000 | 2,674,000, 32.9 in 100 | 21, 42 | 421 | 0 of 16 |
| Ordered about | 556 | 8,342,000 | 489,000 | 7,602,000 | 7,626,000 | 1,285,000 | 1,924,000, 26.4 in 100 | 33, 40 | 0 | 6 of 16 |

- **Six hours in the offices now cost something:** 1 to 2 more in 100 people are without a clinic while the new posts fill. They still take 14 minutes off the day and about 265,000 people out of the blocked.
- **Ending needless work does not help in this script.** Against six hours alone the day is 1 minute shorter and 140,000 more are blocked, because every post that ends is a post less while millions look for one. The script does not use the rooms that come free. It would pay where people are short and not posts.
- **"Ordered about" has a short day and the worst of all the rest:** nobody trusts the council, a third have no clinic, and 6 of 16 games go hungry. The day alone ranks nothing.

**The plans before the ages were mended and offices mattered** (commit 103d860, seeds 9 to 24, means at the end of round 16, all four places). Two figures are read together: the day of who has work (his work and way, and a grown person's share of the work at home), and who would work and is blocked. No plan is ranked by one of them alone.

| Plan | Day of who works, minutes | Blocked | No way there | No place for a child | No post | At work | Ride crushed | Over 30 min | No clinic, poor homes, in 100 | Trust | Seeds with hunger |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The first round | 611 | 6,293,000 | | | | | 1,255,000 | 1,900,000, 26.7 in 100 | | | |
| Kitchens first | 571 | 6,898,000 | 757,000 | 736,000 | 5,404,000 | 7,629,000 | 872,000 | 1,594,000, 21.8 in 100 | 23, 36 | 458 | 0 of 16 |
| Kitchens first, offices on six hours | 555 | 6,669,000 | 793,000 | 724,000 | 5,152,000 | 7,866,000 | 874,000 | 1,615,000, 21.4 in 100 | 23, 35 | 455 | 0 of 16 |
| Near each other | 578 | 6,510,000 | 175,000 | 693,000 | 5,642,000 | 8,021,000 | 41,000 | 1,437,000, 18.7 in 100 | 23, 27 | 464 | 0 of 16 |
| Near each other, offices on six hours | 562 | 6,164,000 | 206,000 | 692,000 | 5,265,000 | 8,364,000 | 46,000 | 1,478,000, 18.4 in 100 | 23, 27 | 467 | 0 of 16 |
| Machines first | 579 | 6,557,000 | 588,000 | 755,000 | 5,214,000 | 7,966,000 | 1,279,000 | 1,934,000, 25.8 in 100 | 24, 44 | 456 | 0 of 16 |
| Councils alone | 587 | 6,880,000 | 571,000 | 745,000 | 5,564,000 | 7,629,000 | 1,186,000 | 1,870,000, 25.7 in 100 | 25, 43 | 409 | 3 of 16 |
| Works far out | 608 | 6,100,000 | 1,063,000 | 800,000 | 4,235,000 | 8,439,000 | 1,400,000 | 2,688,000, 33.1 in 100 | 23, 44 | 424 | 0 of 16 |
| Ordered about | 600 | 6,791,000 | 492,000 | 1,004,000 | 5,276,000 | 7,579,000 | 1,278,000 | 1,911,000, 26.2 in 100 | 34, 41 | 1 | 8 of 16 |

About 761,000 farm hands wait for the season in every plan, because round 16 is the first quarter of a year. Fewer than 1,000 people in any plan but "ordered about" are blocked for want of training.
- **No plan lowers the number of blocked people much.** 6.3 million would work and are kept from it in the first round, and 6.1 to 6.9 million at the end. Why it grows is told above. Works far out has the fewest, 6,100,000, with the longest ways and the longest day, because it builds 160 lines of offices at a time; near each other with offices on six hours has 6,164,000 and short ways. So nothing the scripts play comes near the goal.
- **Kitchens first has the shortest day and not the fewest blocked:** 16 minutes under councils alone (11.6 to 19.7 by seed), and as many blocked. Near each other is 9 under (5.7 to 9.5), with 370,000 fewer blocked and hardly anybody crushed.
- **Six hours in the offices** take another 16 and 17 minutes off the day (8.6 to 19.3, and 16.2 to 17.6) and bring 230,000 and 350,000 people out of the blocked. Part of it was the cheat that 9.1 has closed since: posts in offices that stayed empty hurt nobody.
- **The ways.** Near each other brings the persons over 30 minutes down by 24 in 100 against the first round, and their share by 30 in 100.
- **Before this count** the same table showed only people with a trade and no post in reach, 522,000 in the first round. That number was too small by twelve times.

**Not reached.** The aim was a third fewer persons over the mark in four years. The best script brings them down by 24 in 100, and their share by 30 in 100, because more people have work at the end. Cement and builders are the limit. Machines first ends 8 minutes better than councils alone: what it has is plant for the years after the window, which the window does not count.
**How good the best plan is, by the mean over all adults that the test still reads.** When faults A and B were mended, kitchens first ended 11.2 minutes better than councils alone in the mean of seeds 9 to 24, between 9.9 and 12.8 (12.2, 10.8 and 14.2 before faults A and B were mended), with a script tuned on seeds 1 to 8. `window.test.ts` judges it on those sixteen: better on every one, and in the mean by at least a quarter of what councils win by themselves, which is about 8 minutes. That bar was set when the result was known. An earlier one of 12 minutes on seeds 1 to 3 was met by tuning on the same three, and proved little.
**Known.** Nobody went without in the first five rounds of any game of the table. In the first year a player sees the store of Mumbai shrink, and no hunger. Better tools ordered in the first round come too late for the paddy of the second year. The Malwa has millions of tonnes over, so its lost rice makes nobody hungry. A way of keeping a store at Rewari was chosen out of ten on seeds 1 to 8; on seeds 9 to 24 it left no game hungry, where 3 of 16 were without it (measured with the near plan before the work of the paddy was raised). After that, kitchens first with the store had none hungry on the same seeds, and councils alone 3.

**Who goes where (`state.travel(region)`, 2027-01-02).** The table `commute` counts journeys at the place of work, so a map painted from it shows Bandra darkest, where half of those who come to work travel over the mark. Of those who live there 16 in 100 do; the long ways begin in Kurla, Govandi and Bhandup. `travel` plays the same sum again from the tables and hands out the homes: for each quarter its people, those who travel, the mean and who is over the mark, and the flows from home to work with their minutes, lines and main mode, the 80 biggest and a count of the rest. Nothing is kept, so neither the tables nor the hash changed. It shows how people live and work now, and `commute` how they did at the last closing.
