# The global campaign: how everything interacts

**Status: a proposal by the lead, 2026-12-29, for the owner to correct.** The owner asked
for this before any new scenario: one theory of how all the systems act on each other in the
world campaign. What he has already ruled is marked (owner). DESIGN.md describes each system.
This file is about what runs between them. Where the two differ, this one is not yet decided.

## The theory in short
1. **There is one economy, not ten games.** Grain, power, rail, homes and chips are places in
   one chain. Each eats what others make, and all of them eat people's hours.
2. **Every choice is paid in the same four things:** hours, things already built, the planet,
   and trust. None can be turned into another at a fixed rate, so there is no money by
   another name.
3. **Every round splits what we have between lives now and means for later.** That is the
   owner's trade-off, at the size of the world.
4. **The tightest limit moves, and it moves because you solved the last one.** Homes are
   shared out, so pipes are short. Pipes are made, so power is short. Power is built, so people
   who know how are short. This gives the campaign its shape, without a script.
5. **Nothing stays where it happens.** An act runs along trains, wires, rivers, teachers and
   promises, and arrives somewhere else later. Players see the near part in the forecast. The far
   part they learn.
6. **You win when the plan needs less and less command,** because lives got better and people
   run it themselves.

## The four things
| | What it is | How it grows | How it is lost |
|---|---|---|---|
| **Hours** | Every group's day, paid and unpaid, women and men | Kitchens, child care, taps, homes near work, machines, health | Illness, long journeys, queues, repair left undone |
| **Things built, and the skill to run them** | Plant, lines, homes, stores, and the people who know how | Steel, power, builders, and those who can teach | Wear. A skill nobody practises or passes on |
| **The planet** | Soil, groundwater, forest, carbon, metals still in the ground | Slowly, by restoration work | Quickly and quietly, then all at once, often in another place |
| **Trust** | Whether a promise is believed and a report is true | Promises kept, lives improved, people who decide | Orders that helped nobody, broken promises, privilege |

Three of them are the inheritance: worn out, unevenly shared and running down. Trust begins low nearly
everywhere, and in the poorest places for the best reasons.

## The one chain
```mermaid
flowchart LR
  planet["Planet: soil, water, climate, metals"] -->|"harvest, sun, rivers, ore"| base["Food, power, materials"]
  base -->|"steel, power, cement, chips"| works["Machine building"]
  works -->|"machines, trains, grid parts"| base
  works -->|"pumps, ovens, lifts, clinics' equipment"| life["Homes, kitchens, care, schools"]
  base -->|"meals, light, water"| life
  life -->|"hours given back, health, skill"| people["People and their day"]
  people -->|"work, teaching, proposals"| base
  people -->|"work, skill"| works
  people -->|"who decides, true reports"| plan["Councils and Congress"]
  plan -->|"what goes where, now or later"| base
  plan -->|"what goes where, now or later"| works
  base -->|"carbon, tired soil, drawn water"| planet
```

Rail, ports and wires are the arrows. When an arrow is full, both ends stop.

**The heart is one loop: machine building feeds itself.** Steel, power and skill make the machines that
make more steel, power and skill. Marx divides production into means of production and articles of consumption
(*Capital* vol. 2, part 3). Whatever goes into the first is not a kitchen this year. Starve it, and nothing gets
easier. Feed it alone, and people carry the plan on tired backs and stop believing in it.

## What each branch gives and takes
| Branch | Takes | Gives | Ties itself to |
|---|---|---|---|
| **Food** | Water, pumps' power, fertiliser, wagons, harvest hands | Meals, fibre | Soil and rivers; the weather; cities that eat and must send nutrients back |
| **Power** | Steel, copper, concrete, chips, line crews | Everything's motion, in the very hour it is made | Weather and season; towns that live from coal; the evening in every home |
| **Rail, ports, ships** | Steel, power, engines, crews, control chips | Room to move a load | Every branch at once; the tightest stretch; peace along the line |
| **Machine building** | Steel, power, chips, the most skilled hands | Kits for any branch | Those who hold the drawings; what is not given to life now |
| **Chips** | Clean water, steady power, rare gases, long-taught skill | Small parts for pumps, grid, trains and clinics | A few places in the world; the same water as rice |
| **Homes and cities** | Cement, steel, pipes, builders, repair for ever | Hours, safety, health; a place for work to come to | Where work is; the grid at night |
| **Care, health, schools** | Staff, homes to staff them from, power, medicine | Hours, lives, skill. The slowest gift and the largest | Who is free to teach and to learn |
| **Defence** | Crews, wagons, stores | Held districts | Every cause left open by the rest |

**Chips are small and everywhere; grain is heavy and somewhere.** A shortage of chips is felt a year
later in every branch. A shortage of wagons is felt this round on one line. The two kinds of trouble need
different foresight, and that is why players who like different branches need each other.

## Six loops that make the game
Each can run up or down. The player's skill is to see which way each is turning.

1. **The freeing loop.** Kitchens, taps, homes near work and machines give hours back. Free hours become study,
   turns in administration and workers' proposals. Those give better work with fewer hours. *Downward:* overwork, illness,
   nobody learns, everything depends on a few experts.
2. **The building loop.** Machines make machines. *Downward:* wear outruns repair, and the plan eats itself.
3. **The levelling loop.** The former core sends machines and teachers, the former periphery begins to make its own, and
   so nobody depends. *Its price:* the core loses the hours it used to import, and must convert, consume less or
   work longer. *Downward:* aid that must be repaired by the giver, a new dependence with a red flag on it.
4. **The earth loop.** Coal, drained wells and tired soil give plenty now and take it back as drought, flood and heat, which
   strike harvest, grid and homes together. *Upward:* restoration, slow, felt last and never undone by one vote.
5. **The trust loop.** A kept promise brings a true report, so the plan closes, so the next promise is kept. An order that
   made lives better can win trust back quickly (owner). *Downward:* broken promise, hoarding, a plan built on false
   figures, more orders.
6. **The restoration loop.** Scarcity makes scarce posts, scarce posts make privilege, privilege makes people who gain
   from scarcity. Hidden in quiet years, it feeds on the downward side of every other loop. *What breaks it:* plenty, recall,
   turns in office, criticism from below.

**Loops 1 and 2 quarrel over the same hours. Loops 2 and 4 quarrel over the same coal. Loops 3 and 1 quarrel over
the core's working day. Loops 5 and 6 decide whether anyone tells you.** Those four quarrels are the campaign.

## How an act travels
There are only five ways for one place to touch another. Each has its own delay.

| Link | Carries | Arrives | Breaks when |
|---|---|---|---|
| **Track, road, sea** | Goods, machines | This round or next | A stretch is full, washed out or held |
| **Wire** | Power | The same hour | The evening peak; a line down |
| **Air and water** | Drought, flood, heat, silt, drawn wells | Seasons to decades | Never. It cannot be closed |
| **People** | Teachers, crews, families who move, the sick | A round to several years | No homes to come to; no welcome |
| **Promises** | Pledges, votes, examples others copy, broken words | At once, and it lasts | One side does not deliver |

The forecast looks eight rounds ahead along the first two links well, the third as odds, and the last two
badly. That is honest: a plan can count wagons and cannot count a mood. So a far consequence is not random.
Afterwards anyone can open the minutes and follow it back, link by link, to the act that began it.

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
the crews had been taught beforehand they build the store that ends it. If not, they leave, and the skill goes with them.

**"The dry year in Taiwan."**
Rice and chips want the same water. The council feeds people first. A year on, pump controls are missing in Punjab, signals on the
line in Tanzania, monitors in clinics in Lima. The seat that had asked for a second place where chips are made, and was
voted down, is shown to have been right.

## The world at the opening
Ten seats from brief 03 (or about sixteen). Each has something the others need, a contradiction no transfer can solve, and an early
success. This is where the branches sit.

| Seat | The others need its | It needs | Its own contradiction |
|---|---|---|---|
| North America | Grain, machines, research | Trust, public transport, labour it no longer imports | Use less while giving land back |
| Europe | Machine tools, lithography, rail | Power, hands | Its good life was partly paid for by others |
| Northern Eurasia | Metals, energy, planning experience | Homes and towns not built on oil and gas | It knows planning best, bad habits included |
| China and Mongolia | The largest works, solar, rail builders | Clean power, rest | Workshop of the world: lead or level? |
| South Asia | Hands, science, peasant organisation | Water, homes, kitchens | Women's hours and Dalit skill locked away |
| Pacific Arc | Chips, ships, rice | Safe coasts, land for food | Core and periphery in one seat |
| West Asia and North Africa | Energy skill, sun, ports | Water, food | It must be the first to leave what it lives on |
| West and Central Africa | Metals, forest that must stand, youth | Grid, rail between neighbours and not only to ports | The world wants both its ore and its forest |
| Eastern and Southern Africa | Metals, sun, wind, southern industry | Light in villages, repair shops | An industrial enclave that can lift or drain |
| Latin America and Caribbean | Food, copper, lithium, doctors | Rail, machines | Its harvest eats its forest |

**What everyone can take at once, without building anything:** idle homes, idle plant, food that was destroyed to
hold a price, drawings that were secret, and the hours of people who worked at advertising, speculation and arms. This is the
revolution's first wealth. It is large, it is spent once, and turning it into anything else takes teaching.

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
  load on one railway. Its price is wires, track and teachers. *The Communist Manifesto*, ch. 2, asks for a more equal
  spread of people over the country (from memory; the text is not in the corpus under a name I could find).
- **Evening out is the aim, and it takes time (owner).** Moving work runs on real timelines, and some places cannot take some
  work: no water, no ore, no harbour, a coast that floods. Labour itself can become what is short. So the plan evens out
  development as far as it can, and the game shows what holds the rest back.
- **People may move, and nobody is moved.** Families go where there is a home, work, school and welcome. A plan that builds only one of
  the four gets an empty town.

This is also how uneven development evens out over decades, which it cannot do within one short scenario (owner).

## The shape of forty years
One hundred and sixty rounds, eight sessions of the Congress. Nobody announces a new age. The tightest limit changes, and the
game with it.

| When, roughly | What is tightest | What it feels like | What can go wrong for good |
|---|---|---|---|
| Years 1 to 5 | Order in what we already have; trust | Sharing out: homes, food, idle plant. Trains to the hungry. Bands. Everything is urgent and much is easy | Promising all at once. Orders that become a habit |
| 5 to 15 | Power, steel, wagons | Building. The hardest years: the first wealth is spent and the new plant does not run yet | Eating the seed: soil, wells, crews |
| 15 to 25 | People who know how | Teaching. The south builds its own machines. The core works at its own upkeep | A caste of experts; dependence by another name |
| 25 to 35 | The planet's stocks | Restoring. Growth in hours, no longer in tonnes | A threshold crossed long ago shows now |
| 35 to 40 | Habit, and who decides | Letting go: goods freed, posts by turns, the last order unused | Holding on to power because it works |

**Pace.** A campaign of 6 to 12 hours, less 80 to 120 minutes of Congress, leaves about 1 and three quarters to 3 and three quarters minutes a
round (computed). So a player can make two or three real decisions a round, and no more.

## How one person can hold a tenth of the world
A seat has about thirty regions. Nobody can run thirty grain lines.
- **Councils run the everyday.** Each region sows, cooks, repairs and sends by itself, inside the common plan. They are the bots we
  have, at the size of a region. How well depends on hours, skill and trust there.
- **The player decides what no council can decide alone:** where the next machines go, what is linked to what, which promise is
  made to whom, what is now and what is later.
- **And goes in where it is stuck.** Anywhere on the globe you can zoom to the ground and build by hand, as on the grain line. You will
  have time for one or two such places at once. Which ones is the first decision of every round.
- **As councils grow able, they ask you less.** The map becomes quieter. That silence is the score.

## What a scenario is, then
**A window cut out of this world.** The same places, people, goods and rules; the rest of the world stands still at the window's edge
as fixed deliveries and requests. So:
- no scenario may have a rule that the campaign lacks;
- no branch is designed inside a scenario. It is designed here first;
- the four briefs of 2026-12-29 (13 to 16) are quarries of facts for this file. Which of them become scenarios is decided
  after the campaign's links stand.

## New rules this needs
Everything else is already in the simulation: goods, processes with hours, sites, stores, trains with slots, building, weather, a
stock with a limit, orders, pledges, votes.

| Rule | In one line | From |
|---|---|---|
| Wire | A path that carries power in the round it is made, up to a limit, less a loss | Brief 13 |
| Living somewhere | A group has a home place, which sets its safety, water and journey; it may move | Brief 16 |
| Skill that moves and fades | A visiting crew can teach; an unused skill is lost | Brief 14 |
| A train is somewhere | Engines and wagons are counted, lent, worn and mended | Brief 15 |
| Trust and its causes | Already designed | Job 10 |
| Slow stocks across borders | One region draws, another region runs dry | DESIGN.md, system 6 |
| A council that runs its region | Today's bots, made to work inside a seat | This file |

## How we prove it before we build it
A paper theory can be wrong everywhere at once. So first **a toy world**: ten seats, about a dozen goods, the four things, the six loops and
the five links, as a small program with no picture. It plays forty years in seconds, thousands of times, with many ways of playing. The theory stands
if:
1. at least three clearly different roads win, and none wins from every seat in every weather;
2. "all for machines" and "all for today" both fail, for reasons one can read;
3. the tightest limit changes at least three times in a won game;
4. cutting any one of the five links, or any one loop, changes who wins;
5. a blow in one place is felt in at least three others, later, and can be traced back;
6. every working group ends better than it began in a won game, and that is hard but possible;
7. helping another seat is often right even for one's own people, and never free.

If one fails, the theory is changed here before it costs a line of the real game. The size and the pace then come from the toy world as well.

## Where this may be wrong
- **Too much at once.** Six loops may be more than friends can follow at a table. Then loops are shown one at a time, not cut.
- **Councils that play better than you.** Then the player is a spectator. Then they must need you exactly at the links between regions.
- **The years 5 to 15 may be a slog.** They need visible first fruits.
- **The figures behind several links are thin.** The toy world shows which ones matter; only those are worth sourcing.

## Who proposed what (owner, 2026-12-29)
Every idea the panel puts forward is listed here, kept or dropped, with the model or person it came from, the text it rests on, and the reason. The
lead's own ideas are listed the same way and can be dropped the same way. Filled in when the panel reports.

| Idea | From | Rests on | Kept or dropped, and why |
|---|---|---|---|
| One theory of the whole before any scenario | Owner | | Kept |
| Homes shared out first, work moved to people, development evened out as far as geography and labour allow | Owner | Engels, quoted in *The State and Revolution*, ch. 4 | Kept |
| An order that made lives better wins trust back easily | Owner | | Kept |
| The tightest limit moves because you solved the last one | Lead (Opus) | | Liked by the owner; open to the panel |
| A scenario is a window cut out of the same world | Lead (Opus) | | Agreed by the owner |
| Five links, and every surprise can be traced back | Lead (Opus) | | Liked by the owner; open to the panel |
