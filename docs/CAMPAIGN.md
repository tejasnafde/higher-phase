# The global campaign: how everything interacts

**Version two, 2026-12-29. A proposal for the owner to correct.** The lead wrote version one. Neon, Fable and Opus each wrote
a theory of their own before opening it, and then attacked it (`docs/panel/`). This version keeps what survived. The last section
says who proposed what, what was dropped and why. Astra attacks this version next. What the owner has ruled is marked
(owner). DESIGN.md describes each system. This file is about what runs between them. Where the two differ, this one is not yet decided.

**Tested and not yet sound (2026-12-30).** The toy world (`docs/research/17-toy-world.md`) ran this version: a plan written before the
game does as well as a careful player, and moving existing plant, the owner's central decision, changes almost nothing. Two of
the eleven tests below pass. The likely cause is that the goals say what must stand everywhere, so all good players build the
same world. Changes are being tried in the model. Version three follows from what they show and from Astra's review. Build
nothing on the rules below that these results touch.

## Ruled by the owner on 2026-12-30, for version three
- **The ending** is Astra's: no countdown. Each goal is proved by one full year of people really living that way, without the
  old orders. All must be true together at the finish. A breach reopens only that goal. The table may keep playing afterwards.
- **Worlds may differ.** Dense cities with sparse villages is as good an answer as many small towns, as long as the whole globe is
  a good place for people to live and anyone may migrate who wants to. That is a condition of winning, not a side goal.
- **Climate is a system, and so is its reversal.** Warming, its harms and the slow work of bringing it back touch every other
  system. Today it is only counted (carbon room, water, soil), and in the toy world it never mattered. That is a fault.
- **Culture is a system:** education, re-education and cultural revolution, tied to every other system. Today pieces of it sit
  inside trust, learning and governing.
- **Events, in the manner of the Paradox games,** for chance and surprise. DESIGN.md, "Merged from v0", had dropped them. They
  come back: what may happen, and how likely it is, depends on the state of the world, and an answer has consequences later.
- **Automation and AI** need a theory of their own before they get rules.
- **There is a history** of how the revolution won, and the opening of 2030 follows from it.

## The theory in one sentence
**The world's working day is divided again, until nobody's day is spent to keep another's short.**

Capital divided that day: town from country, head from hand, core from periphery, and man from woman inside each of them. The higher
phase begins "after the enslaving subordination of the individual to the division of labor, and therewith also the antithesis between
mental and physical labor, has vanished" (Marx, *Critique of the Gotha Programme*, Part I).

There is one principle and one limit. The limit is the planet. It is nobody's hours, and no hours can buy it.

## The freed hour
A kitchen opens, a tap runs, a machine is mastered, and somebody's hours come free. They can go to four places:

| Where it goes | What it does | If it is starved |
|---|---|---|
| **Rest** | It is the aim. Life is better now | People carry the plan on tired backs and stop believing in it |
| **Building** | Works, homes, land and forest brought back. More hours come free later | Nothing gets easier |
| **Learning** | Crews who can run what was built, and teach others | New works stand half idle. A few experts hold everything |
| **Governing** | Councils, recall, inspection by turns, rival plans from below | Nothing happens for years. Then an office decides in people's place |

This is the owner's trade-off, people now against more people later, in a unit that is not money.

**The fourth line is why the three goals are one.** A special class ruled for as long as working people "were so much occupied with their
necessary labour that they had no time left for looking after the common affairs of society" (Engels, *Anti-Duhring*, Part II, ch. IV).
Lenin wants the opposite: "all may become 'bureaucrats' for a time", so that "nobody may be able to become a 'bureaucrat'"
(*The State and Revolution*, ch. 6). Stalin wants the day cut so that people have "the necessary free time to receive an all-round
education" (*Economic Problems of Socialism in the U.S.S.R.*, on Yaroshenko). Someone who works eleven hours cannot study, sit on a council or
recall anyone. So the short day, equality, and a state that fades are one process.

**The game shows it:** for each named group, how many hours came free this plan period, and where they went. A group with none for governing
cannot recall anybody, and the screen says so.

## What the world is made of
Hours flow. Five things are kept, place by place:

| Kept | Grows by | Lost by | What it does |
|---|---|---|---|
| **Works:** plant, homes, track, wires | Finished projects | Wear, every round | Cuts the hours a need takes |
| **Skill:** trained crews, by trade | Teaching, which takes the best crews off their work | Age, idleness, leaving | Lets works run at full rate |
| **Reserves:** grain, parts, fuel, spare room | Good rounds | Shocks, haste | Decides whether a shock hurts anyone |
| **Ground:** soil, water, forest, room left for carbon | Slow repair | Use past its limit, silently at first | Sets what works can yield |
| **Trust** | Promises kept, burdens shared, results seen | Broken promises, burdens nobody was asked about | How true reports are, and how many come when called |

**Three walls keep money from coming back** under another name:
1. **A machine has a purpose, fixed when it is begun.** A rolling mill is not a printing press. The Congress divides the works' time, not a
   heap of kits that anybody would accept for anything.
2. **An hour needs a path.** An hour in Mumbai helps the Malwa only if a train, a home or a trained hand joins them. No seat has a purse of hours.
3. **A promise cannot be passed on and cannot grow.** It names who gives, who receives, what and when. Help is help, never a loan.

Small farmers and co-operatives still swap crops for manufactures (DESIGN.md, system 6). What else may be traded is for the Congress (owner).

**Every region also has an inheritance.** It is recorded at the opening, and repairing it drives the campaign:
- *What it was bent to serve.* Former core regions run on labour, food and metal from elsewhere. Former export regions grow or dig one thing for
  others and buy the rest.
- *Who holds the land:* small farmers, co-operatives, or everyone.
- *Who carries the unpaid work,* and who is kept out of which trades: by sex, caste, nation and passport. Every measure is kept by group, so no
  average can hide them.
- *Its people's ages.* Forty years is two generations. Old regions lose crews and need care. Young ones have hands and need teachers. Those born after
  2030 grow up without the old habits.

## Three loops
```mermaid
flowchart LR
  hours["Freed hours"] -->|"building"| works["Works"]
  hours -->|"learning"| skill["Skill"]
  hours -->|"governing"| councils["Councils"]
  hours -->|"rest"| life["A better day"]
  works -->|"less toil, once finished"| hours
  skill -->|"works run at full rate"| works
  councils -->|"true reports, less waste"| hours
  works -->|"more to decide"| councils
  works -->|"carbon, water, soil used"| ground["Ground"]
  ground -->|"harvest, rivers, weather"| works
  life -->|"trust"| councils
```

1. **Work.** Works and skill free hours, and hours make works and skill. This is the motor. Four things slow it: a project gives nothing until it is
   finished, a new plant runs badly until its crews master it, everything wears out, and a crew that teaches is not working.
2. **Ground.** Use past the limit gives plenty now and takes it back later, elsewhere, as drought, flood and heat. Repair is slow and never undone by one vote.
3. **Rule.** Free hours fill the councils. Councils bring true reports, true reports waste less, and that frees hours. *Run backwards:* tired
   people leave the council, an office decides, hides its mistakes and asks for longer weeks.

**Success makes the third loop dangerous too.** The more works and promises there are, the more there is to decide. What the councils do
not cover, an office covers, and it likes to stay. A comfortable region may also start to guard its machines, specialists and short week against poorer ones.
So a team that does well still has politics to do.

**Armed bands live in the third loop.** They feed on causes left open: land, jobs, a promise broken. Closing the cause starves them. Force
holds a district at once, costs hours, and leaves a body standing apart from the people that must later be dissolved.

**Town and country can fall out inside the first loop.** Farmers who hold their own land send grain and expect pumps, cloth and tools. If those do not come,
they sow less next year. Paper co-operatives do not help. Vietnam's party found many "established only for form's sake" (*Sixth National Congress
Documents*). Machines, mutual benefit and example do.

## What each branch gives and takes
| Branch | Takes | Gives | Ties itself to |
|---|---|---|---|
| **Food** | Water, pumps' power, fertiliser, wagons, harvest hands | Meals, fibre | Soil and rivers; the weather; cities that eat and must send nutrients back |
| **Power** | Steel, copper, concrete, chips, line crews | Everything's motion, in the very hour it is made | Weather and season; towns that live from coal; the evening in every home |
| **Rail, ports, ships** | Steel, power, engines, crews, control chips | Room to move a load | Every branch at once; the tightest stretch; peace along the line |
| **Machine building** | Steel, power, chips, the most skilled hands | Kits for every branch, each made for one purpose | Those who hold the drawings; what is not given to life now |
| **Chips** | Clean water, steady power, rare gases, long-taught skill | Small parts for pumps, grid, trains and clinics | A few places in the world; the same water as rice |
| **Homes and cities** | Cement, steel, pipes, builders, repair for ever | Hours, safety, health; a place for work to come to | Where work is; the grid at night |
| **Care, health, schools** | Staff, homes to staff them from, power, medicine | Hours, lives, skill. The slowest gift and the largest | Who is free to teach and to learn |
| **Defence** | Crews, wagons, stores | Held districts | Every cause left open by the rest |

**Chips are small and everywhere; grain is heavy and somewhere.** A shortage of chips is felt a year
later in every branch. A shortage of wagons is felt this round on one line. The two kinds of trouble need
different foresight, and that is why players who like different branches need each other.

## The tightest limit moves, and each seat has its own
Homes are shared out, so pipes are short. Pipes are made, so power is short. Power is built, so people who know how are short. The limit moves because
you solved the last one.

There are no ages and no world timetable. In the same year Europe may be short of hands and West Africa short of wires, and that is why they need each other.
The globe shows every seat's tightest limit now. More of what is already plentiful helps little, so every group must turn to a friend who likes a
different industry.

**Machines for machines, or machines that free hands?** Stalin wants "a relatively higher rate" for means of production (*Economic Problems*, on
Yaroshenko). Mao says a genuine desire for heavy industry will "attach importance to agriculture and light industry" (*On the Ten Major
Relationships*, I). Both roads must be able to win. Neither may win alone every time.

## How an act travels
There are five ways for one place to touch another. Players see them as three kinds: **things** can be counted, **nature** comes as odds, and
**people** cannot be forecast, only learned.

| Link | Carries | Arrives | Breaks when |
|---|---|---|---|
| **Track, road, sea** | Goods, machines | This round or next | A stretch is full, washed out or held |
| **Wire** | Power | The same hour | The evening peak; a line down |
| **Air and water** | Drought, flood, heat, silt, drawn wells | Seasons to decades | Never. It cannot be closed |
| **People** | Teachers, crews, families who move, the sick | A round to several years | No homes to come to; no welcome |
| **Promises** | Pledges, votes, examples others copy, broken words | At once, and it lasts | One side does not deliver |

**Who pays for a shortage?** A shortfall never vanishes. It is paid in this order:
1. from a reserve;
2. if there is none, in somebody's extra hours;
3. if nobody gives them, by a need that goes unmet.

**So a blow travels twice.** First through goods, link by link. Then through people: whoever paid without being asked also loses trust, and the next call finds
fewer hands. If a reserve pays, the second journey never starts. Marx puts "reserve or insurance funds to provide against accidents,
dislocations caused by natural calamities" before anything is consumed (*Gotha*, Part I). Keeping one is a real choice, because the same steel could have built a kitchen.

A far consequence is not random. Afterwards anyone can follow it back, link by link, to the act that began it.

### Three acts followed around the world
Illustrations of the links, not forecasts.

**"Every second home, third home and summer house goes to those without one."** *(owner)*
Families move in the first season, and slopes empty before the rains. The homes that stand near work are full at once;
some stand far from work, or have no water on the upper floors. So pipes and fitters are short, and the fitters come off the
pump sheds, and a harvest elsewhere is watered late. Holiday coasts have homes and no trades. Now the plan has a choice it
never had: build near the old jobs, or **bring work to where the homes, water and sun are**. That needs wires and track, so it asks
for steel. In ten years the city is lighter, the coast makes things, and the journey is short at both ends.

**"The five old coal stations shut two years early."**
The air clears in the coal towns at once, and strain on clinics falls. The evenings are short of power, so the smelter waits, so there is
less metal for lines, so the villages upriver wait for light they were promised. That promise is read back in Congress. If
the crews had been taught beforehand they build the store that ends it. If not, they leave, and the skill goes with them. *Who paid?* The villages did, and nobody
asked them. Trust falls there, and that council is the next to report a harvest smaller than it was.

**"The dry year in Taiwan."**
Rice and chips want the same water. The council feeds people first. A year on, pump controls are missing in Punjab, signals on the
line in Tanzania, monitors in clinics in Lima. The seat that had asked for a second place where chips are made, and was
voted down, is shown to have been right. *What would have stopped it?* A store of controllers, or a repair shop that keeps old
ones running. The seat in Lima could have chosen either, years before.

## The world at the opening
Ten seats from brief 03 (or about sixteen). Each has something the others need, a contradiction no transfer can solve, and an early
success. This is where the branches sit.

| Seat | The others need its | It needs | Its own contradiction |
|---|---|---|---|
| North America | Grain, machines, research | Trust, public transport, labour it no longer imports | Use less while giving land back |
| Europe | Machine tools, lithography, rail | Power, hands | Its good life was partly paid for by others |
| Northern Eurasia | Metals, energy, planning experience | Homes and towns not built on oil and gas | It knows planning best, bad habits included |
| China and Mongolia | The largest works, solar, rail builders, chips from Taiwan | Clean power, rest | Workshop of the world: lead or level? |
| South Asia | Hands, science, peasant organisation | Water, homes, kitchens | Women's hours and Dalit skill locked away |
| Pacific Arc | Chips, ships, rice | Safe coasts, land for food | Core and periphery in one seat |
| West Asia and North Africa | Energy skill, sun, ports | Water, food | It must be the first to leave what it lives on |
| West and Central Africa | Metals, forest that must stand, youth | Grid, rail between neighbours and not only to ports | The world wants both its ore and its forest |
| Eastern and Southern Africa | Metals, sun, wind, southern industry | Light in villages, repair shops | An industrial enclave that can lift or drain |
| Latin America and Caribbean | Food, copper, lithium, doctors | Rail, machines | Its harvest eats its forest |

## The first year gives and takes at once
**What can be shared out without building anything:** idle homes, second and summer homes, food that was destroyed to hold a price, drawings that were secret, idle
plant, and the hours of people who worked at advertising, speculation and arms.

**What breaks in the same months:** the drain stops. The former core loses labour it never counted, between 52 and 85 percent of its own hours (brief 10; the
setup says which figure was chosen). Regions that lived from one export lose their buyer and their fuel, spare parts and fertiliser with it. And a finance clerk does not become a
line fitter in a season.

So nobody has an easy opening and nobody has an empty one. The core's first gift is teachers. Its own output falls that year, and everyone can see it.

## Former owners (owner, 2026-12-29)
"Every group ends better than it began" speaks of working people, the poor and those kept from work. It does not speak of the
bourgeoisie as a class.
- Their plants, land, spare homes, private stores and command over others go, in the first year. That is a loss, it is meant, and
  no counter on the screen treats it as harm.
- As people they get what everyone gets: a home, food, care, schooling, work, and the short day when it comes. The class ends. The
  persons are not hunted.
- Some work honestly with skills the plan needs. Some shelter goods. Some are the core of a band (system 9). Which it is
  depends on them and on whether the first year is run well.
- A small landlord, a widow who lets one room and a hotel chain are not one class. The home a person lives in is theirs to live in.
  The rest goes on the common list.

## Where people live and where they work
Capital piled work where it paid and made people travel or crowd. A plan can choose both ends (owner).
- **First, share out what stands.** Lenin quotes Engels: there is "already a sufficient quantity of houses in the big cities to
  remedy immediately all real 'housing shortage', provided they are used judiciously", through "the expropriation of the
  present owners" (*The State and Revolution*, ch. 4). In Mumbai the count of empty homes in 2011 was near four for every ten slum
  households (brief 16), so there it is a first step and not the whole way. Second homes in use were not in that count.
- **Then move work, not only homes.** Siting a works is a lasting decision about hours: short journeys, a town that can live, less
  load on one railway. Its price is wires, track and teachers. *The Communist Manifesto*, ch. 2, measure 9, asks
  for the "gradual abolition of all the distinction between town and country by a more equable distribution of the populace over the country".
- **Evening out is the aim, and it takes time (owner).** Moving work runs on real timelines, and some places cannot take some
  work: no water, no ore, no harbour, a coast that floods. Labour itself can become what is short. So the plan evens out
  development as far as it can, and the game shows what holds the rest back.
- **People may move, and nobody is moved.** Families go where there is a home, work, school and welcome. A plan that builds only one of
  the four gets an empty town.

This is also how uneven development evens out over decades, which it cannot do within one short scenario (owner).

## Forty years without a script
- **Carbon room and groundwater are counted from round one,** each with a visible end. Steel and cement spend that room too. The real question is how to spend
  the last coal on the works that end the need for coal.
- **Powers are retired field by field,** as each need ends, beginning in the first decade. No great letting go is saved for the end.
- **Goods are freed one at a time,** when there is really enough. Mao on doing it too early: "By not paying for food we ate ourselves into a crisis"
  (*Reading Notes on the Soviet Text*).
- **The ending is open.** DESIGN.md says a win must hold for two whole plan periods. Read as one block, that makes the last ten years a time of putting out
  fires, with no reason to improve anything (owner). Proposed instead: **each goal keeps its own clock.** Free food may prove itself from year 12 while the grid is
  still being built. Goals already met go on proving themselves while you work on the rest. The hardest goals come last, and they are acts, not upkeep:
  voting away the last power, freeing the last good. The last clock is one plan period and not two. A table that is ahead finishes early, and the ending tells how far past
  the goals it went. The clocks are not decided. **After the ending a table can keep going in the same world (owner),** as in Hearts of Iron 4 and
  Civilization 6. The account is already written, and nothing done later can take the win away.

**A quiet map is not a win.** Quiet can mean that people run things themselves, that nobody dares to speak, or that a rich region has turned its back. The
difference can be seen. In a healthy region rival plans are tabled, recalls are used, posts change hands, and the worst-off propose things. A region with none of
that shows a warning. What must fall is the number of orders, together with the gaps between groups and between regions.

## What one person decides
A seat has about thirty regions. Nobody can run thirty grain lines.
- **Councils run the everyday.** Each region sows, cooks, repairs and sends by itself, inside the common plan. How well depends on its free hours, skill and trust.
- **Once every five years the Congress sets the big share:** how much goes to making machines and how much to lives now. That is eight decisions in a campaign. It is
  not asked again each round, because one fixed answer would soon be found.
- **Each round has one real decision,** about a place. A crew has come free: does it rest, build, learn or govern? One part, two projects: which one waits? A
  neighbour asks for help: yes, no, or yes if. Quiet rounds run together.
- **The biggest of these decisions is moving what already exists (owner).** One region has more plant than it needs and another has none. Whose surplus goes? Whose
  crews take it down, carry it and put it up again, and what do they stop doing meanwhile? Then come the answers. The town that loses its works asks what it
  will live from. The crews ask how long they are away from home. The receiving region asks who will teach it and who holds the spare parts. A neighbour asks why
  it was not chosen. Nobody works the plant while it travels. Asked first and given something to go on to, the town sends its best crew along. Not asked, it
  sends the machines without the people who know them.
- **And you go in where it is stuck.** Anywhere on the globe you can zoom to the ground and build by hand, as on the grain line.

**Your work changes over time.** Early on you send orders. Later you answer proposals from below, and you can be recalled yourself.

What a player should remember a year later: one woman's day as a clock face, 2030 beside 2070. The dry year in Taiwan arriving in Punjab. The quiet region that turned out
to be captured, or the power the table voted away and never needed again.

## What a scenario is, then
**A window cut out of this world.** The same places, people, goods and rules; the rest of the world stands still at the window's edge
as fixed deliveries and requests. So:
- no scenario may have a rule that the campaign lacks;
- no branch is designed inside a scenario. It is designed here first;
- the four briefs of 2026-12-29 (13 to 16) are quarries of facts for this file. Which of them become scenarios is decided
  after the campaign's links stand.

## New rules this needs
Everything else is already in the simulation: goods, processes with hours, sites, stores, trains with slots, building, weather, a stock with a limit, orders,
pledges, votes.

| Rule | In one line | From |
|---|---|---|
| **A council that runs its region** | Today's bots, about 300 of them at once. **The largest risk in this file** | Version one; Opus on the risk |
| Where freed hours go | Rest, building, learning, governing, by group | Fable, Opus |
| Who pays | Reserve, then hours, then need, and trust if unasked | Opus, Fable |
| Land and its exchange | Who holds it, what came back for the grain, what is sown next | Neon |
| Ageing | Crews retire, children grow up | Fable, Opus |
| Wire | A path that carries power in the round it is made, up to a limit, less a loss | Brief 13 |
| Living somewhere | A group has a home place, which sets its safety, water and journey; it may move | Brief 16 |
| Skill that moves and fades | A visiting crew can teach; an unused skill is lost | Brief 14 |
| A train is somewhere | Engines and wagons are counted, lent, worn and mended | Brief 15 |
| Trust and its causes | Already designed | Job 10 |
| Slow stocks across borders | One region draws, another runs dry | DESIGN.md, system 6 |

## How we prove it before we build it
First **a toy world:** ten seats, about a dozen goods, forty years in seconds, thousands of games, no picture. Opus wrote a first set of rules in whole numbers
(`docs/panel/opus-review.md`, section 6) and ran a rough part of it with invented figures. **Version one failed in it:** one fixed schedule, machines first and
then a switch, was nearly as good as knowing the future. Opus's own theory failed the same way. So the first test below comes first, and if it fails
more loops will not help. Places must then depend on each other more sharply.

1. **No recipe.** The best fixed schedule loses to a player who reacts, by at least half an hour of the working day.
2. **Several roads.** At least three win, and they differ in where a third of the works stand. "All for machines" and "all for today" fail.
3. **The limit moves** at least three times in a won game, stays put for two years at a time, and in a different order from game to game.
4. **Every link matters.** Cutting one changes the best choice in at least a tenth of the rounds.
5. **A blow is felt far away,** in at least three places, can be traced back, and a choice made in time halves it.
6. **Every working group ends better,** by group and sex, checked every five years, with any dip agreed beforehand.
7. **Helping is often right and never free.** Helping at the wrong time loses some games.
8. **Hands off loses.** Bots alone usually fail (owner).
9. **No dull year.** The best and the second-best choice are never nearly equal for a whole year.
10. **A way back.** A table far behind in year ten still wins between 15 and 35 games in a hundred.
11. **No win over tired people.** No game is won while any group lacks the hours to govern.

The numbers in these tests are first guesses.

## Where this may be wrong
- **Governing may feel like a tax.** If players feed it without a thought, it is not a decision. Opus is least sure of this too.
- **The toy world may fail test 1 again.**
- **Councils that play better than you** make you a spectator. They must need you exactly at the links between regions.
- **Three of the four critics are close relatives.** The lead, Opus and Fable come from one maker, so their agreement counts for less than it looks.

## Does planning work? What the record shows
The game takes the record of planning from those who did it, and not only from its critics (owner).
- **The Soviet Union planned under siege.** Stalin in 1931: "We are fifty or a hundred years behind the advanced countries. We must make good this
  distance in ten years. Either we do it, or we shall go under" (*The Tasks of Business Executives*). The war came ten years later. Much of the haste, and
  of the harm done by haste, has that cause.
- **Mao's China** built industry from very little and criticised its own plans in public texts, which is why this file quotes him so often.
- **Chile under Allende** began to link its nationalised plants in one system. A coup ended it in 1973, so it shows a beginning and not a result.
- **China today** makes five-year plans and has built rail, grids and solar works on a scale nobody else has. It does this with public banks and
  public firms, and also with wide markets and private capital, and it is under pressure too, on chips above all. So it shows that a long plan can move a
  whole country. It does not by itself show a plan without money. The same planning with chips and without the threat would do better still (owner):
  nothing is withheld, nothing has to be built twice for safety, and drawings are open. (From general knowledge. The corpus holds no text by Xi Jinping.)

**What this means here. The siege is mostly over on the ground, and not yet in people's heads (owner).** No hostile power is left to arm against, though
bands still hold districts. The habits of siege remain: secrecy, stores hidden just in case, offices built to command, old fear between
nations, and the reflex that every delay is sabotage. They are part of why trust begins low. They fade as promises are kept and as a generation grows up without
the threat. A plan can fail because of them. That is a cause players can find and work on, and not a proof that planning fails.

## Where the texts disagree, and the game keeps it
| Question | One side | The other |
|---|---|---|
| Machines first? | Stalin, *Economic Problems*, on Yaroshenko: a higher rate for means of production | Mao, *Ten Major Relationships*, I; *Reading Notes*: farms and light industry feed heavy industry |
| Is balance the rule? | Stalin: proportion is a law to be mastered | Mao, *Reading Notes*: keeping proportion "is at the same time the regular appearance of imbalances" |
| Where does a new ruling group come from? | Engels: no time to govern. Trotsky, *The Revolution Betrayed*, ch. 5: long queues need a policeman | Yao Wen-yuan and Chang Chun-chiao: wages by labour, rank and command create it even in plenty (brief 02) |
| Is an hour of work only a cost? | The four-hour day | Marx, *Gotha*, Part I: labour becomes "life's prime want" |

## Who proposed what
Every idea, kept or shot, with whoever it came from. "Lead" is the author of version one, also an Opus model. The quotations named here were looked up in the corpus by the lead,
except where the row says otherwise.

### Kept
| Idea | From | Rests on | Why |
|---|---|---|---|
| One theory of the whole before any scenario | Owner | | Ruled |
| Spare homes to the unhoused in year one; work moved to people; development evened out as far as geography and labour allow | Owner | Engels, in *The State and Revolution*, ch. 4; *Manifesto*, ch. 2 | Ruled |
| Only working groups must end better, the bourgeoisie as a class does not | Owner | | Ruled |
| People now against more people later | Owner | | Ruled. The freed hour gives it a unit |
| An order that made lives better wins trust back easily | Owner | | Ruled |
| Judge planning by those who did it, and count the siege they did it under | Owner | Stalin, *Tasks of Business Executives*; the rest from general knowledge | Nove and Kornai are used for facts only |
| The working day is divided again | Fable | *Gotha*, Part I | One cause from which the loops follow |
| Free hours are what self-rule is made of | Fable and Opus, separately | Engels, *Anti-Duhring*, Part II, ch. IV and Part III, ch. II; Lenin, *State and Revolution*, ch. 6 | It is the missing cause in version one. The strongest find of the panel |
| Show where every freed hour goes, by group | Fable | same | Liked by the owner. Trade-off, warning and proof in one picture |
| Rest, building and governing compete for the hour | Opus | same | Joined with Fable's list. Learning is kept as a fourth |
| Success also breeds an office, because there is more to decide | Opus | Engels, Part III, ch. II | Otherwise good play switches politics off |
| Comfortable regions may guard their own | Neon | *Gotha*, Part I, on the "bourgeois limitation" of pay by labour; Yugoslavia, from Nove (a critic of planning, used for facts; not checked) | Danger in plenty as well as in want |
| A region's inheritance drives the campaign | Neon, as the "Articulation Ledger" | Amin, brief 03 | Agreed by the owner. Imperialism must drive the model, not decorate it. The name is dropped |
| The first year takes as well as gives | Neon; Fable saw the core's half | Briefs 03 and 10; Cuba after 1990 (not checked) | Version one gave the core a feast |
| Farmers sow less if goods do not come | Neon | CP of Vietnam, *Sixth Congress*; Mao, *Co-operative Transformation* | It was in DESIGN.md and missing here |
| Sex, caste and nation counted inside every number | Neon and Fable | Lenin, *A Great Beginning* | Averages hide the worst off |
| Bands inside the loops | Neon, Fable and Opus | DESIGN.md, system 9 | A core system had one table row |
| Goods freed one at a time | Neon, for this file | Mao, *Reading Notes* | Already in DESIGN.md |
| Three walls against money | Fable | Stalin and Mao on what may be a commodity | Version one only claimed there was none |
| A blow travels twice, through goods and then people | Fable | *Gotha*, Part I | Joins goods to politics |
| Who pays: reserve, hours, need, and trust if unasked | Opus | *Gotha*, Part I | The same idea as a rule that can be computed |
| Reserves as a choice | Opus and Fable | *Gotha*, Part I | The answer to the dry year in Taiwan |
| Unfinished work and slow mastery as brakes | Opus | Stalin, *Results of the First Five-Year Plan*; "scattering", reported by Nove | The commonest planner's error, and visible on a map |
| Two generations | Fable and Opus | | Liked by the owner. Neither named a text. It is arithmetic |
| Each seat has its own tightest limit | Fable | | Replaces the world timetable |
| Carbon counted from round one; first teachers leave the rich regions in year one | Fable; Opus on carbon | DESIGN.md; Mao, *Ten Major Relationships*, I | Agreed by the owner. A late warning helps nobody |
| Powers retired from the first decade | Opus | DESIGN.md, winning conditions | Version one could not be won in time |
| Moving existing plant: whose surplus, whose labour, and how each side answers | Owner | | The central kind of decision in a round |
| The siege lives on in habits after it ends on the ground | Owner | DESIGN.md, system 5 | Corrects the lead, who had declared it over |
| Keep playing after the ending | Owner | | Ruled |
| Each goal keeps its own clock | Lead, after the owner's objection | | Proposed, not decided |
| The big share is set eight times, the round is about places | Opus | Its toy model, with invented figures | Otherwise one recipe wins |
| Harder tests, and "no recipe" first | Opus; test 11 from Fable | | The old ones could be passed by cheating |
| The tightest limit moves because you solved the last one | Lead; Fable and Neon separately | Mao, *Reading Notes* | Liked by the owner |
| Five links, and every surprise can be traced back | Lead; shown as three kinds, from Fable | | Liked by the owner |
| Three acts followed around the world | Lead | | All three critics called it a strength |
| Councils run the everyday | Lead | | All three kept it. Opus names it the largest risk |
| A scenario is a window cut out of the same world | Lead | | Agreed by the owner |
| A toy world before the real one | Lead | | All three kept it |

### Shot
| Idea | From | Shot by | Why |
|---|---|---|---|
| "That silence is the score" | Lead | Fable and Neon | A captured region is quiet too. Opus liked the line; overruled |
| Five ages of the campaign | Lead | All three | A script, on one clock, with the planet and the poorer regions last |
| Years 1 to 5: "much is easy" | Lead | Neon and Fable | True only for the core, and not for long there |
| "The heart is machine building" | Lead | Fable | A heading that settled Stalin against Mao |
| Six loops and four quarrels | Lead | All three | Too many to hold. Three loops remain |
| Now or later as a choice in every round | Lead | Opus | It is one decision, made once |
| Plant and skill as one thing | Lead | Opus | The limit moves from one to the other |
| Trust as the only political quantity | Lead | Opus and Fable | Full by year four, and then nothing is left to do |
| The last ten years as one long proof | Opus, taken up by the lead | Owner | Upkeep and fires, with no reason to improve anything |
| Two or three real decisions a round | Lead | Opus | There is time for one |
| A rough world order for the limits | Fable | Fable | The same fault as the ages. It withdrew it |
| "Coercion is borrowed hours" | Fable | Fable and the lead | Makes force sound like a loan worth taking |
| "One fund, the hours of the living" | Fable | Fable and the lead | Leans toward turning the planet into hours |
| Three dated eras | Neon | Lead | The same script again, after shooting mine |
| Four choices a round | Neon | Lead | There is no time for them |
| Property and command as one stock | Neon | Lead | Not a quantity. Land is recorded, office is counted |
| Lenin's "greatest national sacrifices" as proof of what the core owes | Neon | Lead | He wrote it about overthrowing international capital, which has happened here. The core's duty rests on the drain |
| Hoarding as the nature of planning or of councils | Kornai and Nove, cited by Neon | Lead | DESIGN.md: these have causes that politics can remove |
| Levelling as nothing but a place where the first loop is fed | Opus | Lead | It hides the drain. Its own review calls that "a serious gap" |
| Lenin on Kolchak, on when an order persuades | Opus | Lead | I could not find the passage as cited |
