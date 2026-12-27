# 04. The science of planning, and comparable games

Read on 2026-12-27. **How to trust this:** I read targeted passages, not whole
books, from every linked source unless a line says otherwise. "(search)" means
I saw only a search summary. "(from memory)" means I did not check it.
Numbers marked "tuning" are proposals, not findings.

## 1. Planning as a playable system

### The core idea: two economies
The sim always runs the **real economy**: all 40 goods, every process, every
stock. The player sees the **plan**: a model of that economy, with fewer goods,
older data and claims made by people with reasons to shade them. Planning
technology closes the gap. It never adds a flat output bonus.

### What the player sets
1. **Final uses**, in kind: homes, meals, clinic hours, restored hectares.
   Gross targets ("more steel") are allowed, and are the early habit to outgrow.
2. **Floors**: needs that must be met before anything else is balanced.
3. **Limits**: labour hours (from the working day), land, water, carbon.
4. **The accumulation split**, including the share of new machines that goes to
   making more machines.
5. **Reserves**: how much slack to hold in each stock.

### What the solver computes
1. **Trace.** Push final uses back through the process graph to gross outputs,
   by repeated rounds (the Jacobi method in Cockshott and Cottrell, ch. 6).
2. **Test** gross outputs against labour, capacity, land, water and emissions.
3. **Balance.** If the plan does not close, protect the floors, then share the
   shortfall with a version of their harmony algorithm: move resources from
   goods above their target to goods below it until satisfaction evens out.
4. **Value.** Re-run with one more unit of each limit and report the change:
   "1,000 more electricians is worth 4,100 homes." This is Kantorovich's
   valuation, shown in kind and not in money.

### Showing infeasibility and shortage
Never print "infeasible". Show a **shortage card** with four parts:
- **The chain:** homes short, because cement is short, because kiln heat is
  short, because the grid is full. Light that path on the flow map.
- **The first binding limit**, and its valuation.
- **Who goes without** under the current balance, by region and by use.
- **Remedies the player must choose:** cut a use, switch process, draw
  reserves, ask another delegation, lengthen the day, or build and wait.

The solver proposes; it does not pick the politics. On the map, shortage is
physical: idle cranes, waiting trains, queues.

### Size
- **40 goods, about 60 processes** (tuning): most goods have one or two ways to
  be made, and no process has more than five inputs. Choice of
  technique is the interesting part.
- **Show 12 at once.** The rest fold into their 8 sectors until one binds.
- Labour and land are limits. Carbon, nutrient runoff and waste are extra rows
  in the table, so abatement is a process like any other (Leontief, below).

### First goods list
| Sector | Goods |
|---|---|
| Energy | electricity, coal, oil and gas, heat, hydrogen |
| Extraction | iron ore, copper, battery minerals, stone and lime, phosphate |
| Basic industry | steel, cement, chemicals, fertilizer, plastics and fibres |
| Machine building | machine tools, electrical equipment, electronics, vehicles and rolling stock, farm machinery |
| Land | grain, vegetables and pulses, animal products, fibre crops, timber |
| Water and cycles | irrigation water, clean water, recovered nutrients, salvage, restored land |
| Consumption | prepared food, clothing, household goods, homes, medicines |
| Services | freight, passenger transport, health care, education and childcare, culture and communications |

### Process graph (sketch)
```mermaid
flowchart LR
  ore[Iron ore] --> steel[Steel]
  salvage[Salvage] --> steel
  elec[Electricity] --> steel
  steel --> tools[Machine tools]
  tools --> tools
  tools --> eq[Electrical equipment]
  copper[Copper] --> eq
  eq --> elec
  tools --> farm[Farm machinery]
  farm --> grain[Grain]
  fert[Fertilizer] --> grain
  phos[Phosphate] --> fert
  nutr[Recovered nutrients] --> grain
  grain --> food[Prepared food]
  food --> nutr
  steel --> homes[Homes]
  cement[Cement] --> homes
  timber[Timber] --> homes
```
Three loops teach the game: machine tools make machine tools (accumulation);
electrical equipment makes the electricity that makes it (energy transition);
food returns nutrients to grain or loses them to the sea (the rift).

### The planning technology tree
| Stage | Goods in the plan | Tracing rounds | What changes |
|---|---|---|---|
| Hand balances | 12 | 1 | Gross targets, yearly data, a wide error band |
| Input-output office | 24 | 3 | Plan from final uses; the chain view opens |
| Computing centres | 40 | to convergence | Valuations; compare three draft plans |
| National network | 40 | to convergence | Fresh data, alerts that escalate |
| Participatory planning | 40 | continuous | Workplaces post capacity, techniques and counter-plans |

In a quick test on a random sparse 40-good table where inputs
take 55% of gross output, tracing no rounds misses 55% of required
output, one round 30%, two rounds 17%, three rounds 9% and six rounds 1.5%. The
error band can come from the algorithm, not a dice roll.

**Two forks, both political.** Ministries can build their own systems: quick and
popular with the apparatus, but they do not connect. A common network needs a
Congress vote that takes powers away from existing bodies. The last stage
needs mass participation, not just hardware.

## 2. Findings per source

**Stalin, Economic Problems (1952).** The law of value acts on consumer goods
but "cannot under our system function as the regulator of production"; in the
second phase labour is measured "directly and immediately" in hours
([ch. 3](https://www.marxists.org/reference/archive/stalin/works/1951/economic-problems/ch04.htm)).
Planning can "yield nothing" if its purpose is unclear
([basic economic laws section](https://www.marxists.org/reference/archive/stalin/works/1951/economic-problems/ch08.htm)).
*Mechanic:* the solver refuses to run without final uses.

**Mao, Reading Notes (1961-62).** "Balance is relative to imbalance", and "plans
constantly have to be revised precisely because new imbalances recur" (note 41).
He defends crash programmes as wavelike, and concedes that Great Leap local
steel was "low in quantity and quality" while still judging the campaign
worthwhile (note 45)
([text](https://www.marxists.org/reference/archive/mao/selected-works/volume-8/mswv8_64.htm)).
*Mechanic:* annual revision, and crash campaigns that report tonnage at once and
quality later.

**Kantorovich, Nobel lecture (1975).** Valuations are found together with the
optimal plan and show how goods and factors substitute in it. Data are
often wrong or missing, he says, and production is easier to model than demand ([lecture](https://www.nobelprize.org/prizes/economic-sciences/1975/kantorovich/lecture/)).
*Mechanic:* the "one more unit" button; demand is the least certain column.

**Leontief, Nobel lecture (1973).** A two-region world table, developed and less
developed, with pollution as a row and abatement as an industry
([PDF](https://www.nobelprize.org/uploads/2018/06/leontief-lecture.pdf)). Nearly this
game's data model already.

**Soviet practice.** Gosplan drew up about 2,000 balances for the 1981 annual
plan but some 400 for the 1981-85 plan. Kushnirsky calls the process "one-and-a-half
iterations": control figures down, drafts up, targets down. One corrected
balance forces a chain of others. He also argues input-output cannot replace
balances, because a balance checks two independent sources against each other
([Kushnirsky 1982](https://www.wilsoncenter.org/sites/default/files/media/documents/publication/op155_soviet_planning_evolution_kushnirsky_1982.pdf);
the paper is marked as a draft, not for citation without permission).
High ("taut") targets plus bonuses led managers to over-order and under-report
([Encyclopedia.com](https://www.encyclopedia.com/history/encyclopedias-almanacs-transcripts-and-maps/material-balances)).
*Mechanic:* **double entry.** Compare what suppliers say they sent with what
users say they got. The gap is where to send a work team.

**Cockshott and Cottrell, Towards a New Socialism (1993).** Input tables are
sparse, so iteration is cheap; the harmony algorithm balanced about 4,000
industries in roughly 300 seconds on a Sun workstation (ch. 6). Consumer goods
sell at market-clearing token prices, and the ratio of that price to labour
content says whether to make more (ch. 8)
([book](https://users.wfu.edu/cottrell/socialism_book/)). They accept that
ecological choices may not reduce to labour time
([paper](https://users.wfu.edu/cottrell/socialism_book/calculation_debate.pdf)).
*Mechanic:* **freeing a good switches off its demand gauge.** The plan
must then rely on uptake, stocks and assemblies, so "from work to need" has a
planning cost as well as a material one.

**Glushkov's OGAS.** Costed at 20 billion rubles over 15 years. The statistical
administration and Gosplan each remade it to suit themselves. Ministries then
built incompatible systems of their own. It worked only if introduced in full
([Gerovitch 2008](https://web.mit.edu/slava/homepage/articles/Gerovitch-InterNyet.pdf)).
*Mechanic:* the network fork above. Every stage must be useful alone.

**Beer's Cybersyn.** Telex network, anomaly software and operations room were
prototyped by January 1973; the simulator was not. Telex-linked command centres
helped the government through the October 1972 truck owners' strike
([Medina, Cabinet](https://cabinetmagazine.org/issues/46/medina.php)).
Unsolved problems escalated from firm to branch to sector to the whole; only
about twenty factories were modelled
([Wikipedia](https://en.wikipedia.org/wiki/Project_Cybersyn)). Cyberfolk's public
"algedonic" (pain and pleasure) meters got no further than a few prototypes
([Shalizi](https://bactra.org/notebooks/cybersyn.html)). Later scholarship
quoted by Gerovitch says it entrenched practices that disempowered workers.
*Mechanic:* alerts with a **timer**: the workplace gets first try, and only
unsolved problems climb.

**Feldman and Mahalanobis.** Putting more investment into capital goods slows
consumption now and raises it later; capital, once placed, cannot shift sector
([Wikipedia](https://en.wikipedia.org/wiki/Feldman%E2%80%93Mahalanobis_model) only;
originals not read). *Mechanic:* one slider, two projected curves, and the
crossing year marked.

**Guevara, On the Budgetary Finance System (1964).** He does not deny the need
for material incentives, but rejects them as the main lever: direct material
incentive and consciousness are "contradictory terms"
([Spanish text](https://www.marxists.org/espanol/guevara/64-finan.htm), my
translation). His system pooled enterprise finances in one account
([Yaffe](https://www.marxists.org/subject/economy/authors/yaffeh/che-critic.htm)).
*Mechanic:* per-sector choice. Autonomy gives quick output and local
hoarding; budgetary finance gives coherence, and depends on consciousness.

**Metabolic rift.** Large landed property causes an "irreparable break" in the
social interchange and squanders the soil
([Capital 3, ch. 47](https://www.marxists.org/archive/marx/works/1894-c3/ch47.htm));
capitalist production prevents the return of soil elements to the soil, yet
"imperiously calls for its restoration as a system"
([Capital 1, ch. 15](https://www.marxists.org/archive/marx/works/1867-c1/ch15.htm)).
*Mechanic:* restoration is a built system, not a rollback.

**Degrowth or eco-modernism.** Saito's reading of Marx as a degrowth communist
is contested by reviewers who share his ecology
([ISJ](https://isj.org.uk/?p=3378)). Foster rejects both Saito's version and
Huber and Phillips's Promethean one, and allows growth in poorer economies
([Links](https://links.org.au/node/6835)). I did not read Saito, or Huber and
Phillips, directly. *Mechanic:* two honest lines, tested by results region by region.

**Planetary boundaries.** Seven of nine were breached in 2025; only ozone and
aerosols were safe
([Stockholm Resilience Centre](https://www.stockholmresilience.org/news--events/general-news/2025-09-24-seven-of-nine-planetary-boundaries-now-breached)).
A 2026 edition reportedly still finds seven (search). *Mechanic:* start seven
gauges in the red.

## 3. Honest failure modes

| Criticism | In-game dynamic | The way out |
|---|---|---|
| **Kornai:** if someone always covers losses, demand for inputs runs away and shortage becomes general ([Kornai, Maskin, Roland](https://eml.berkeley.edu/~groland/pubs/understanding.pdf)) | Rescued projects lower the region's care with inputs. Shortage breeds hoarding, which breeds shortage | Reserves, public closure with jobs guaranteed, limits on project starts |
| **Investment hunger** (search) | Every site draws labour and steel; none finishes | A visible backlog; vote to freeze starts |
| **Ratchet** (from memory): beat a target and next year's rises | Workplaces hide capacity | Score final use and hours saved, never target fulfilment |
| **Nove:** some 12 million products, too many to plan democratically (as reported by [Mandel 1986](https://www.marxists.org/archive/mandel/1986/09/planning.html)) | Centralising detail overloads the plan office and ages its data | Congress sets the main proportions; councils settle the detail |
| **Mises:** planning in kind fails beyond simple production | Hand balances break as the economy grows complex | Computation; but data and ends remain human problems |
| **Hayek:** knowledge is local (from memory) | Dashboards look exact and are wrong | Participation, double entry, site visits |

**The serious socialist answer** has three parts. Calculation is tractable, as
Cockshott and Cottrell argue. Most intermediate goods are already made to order
and not steered by market signals, as Mandel argues, so articulated
self-management can divide the work. But neither answers bad information or bad
incentives. Those are questions of power: the fastest computer cannot repair a
plan that people have reason to lie to.

## 4. Comparable games

| Game | Steal | Avoid |
|---|---|---|
| Half-Earth Socialism | Planning the production mix against a real climate model ([Steam text](https://vaporlens.app/app/2071530/half_earth_socialism.md)) | "Winning is all about mashing down all the options"; changing the mix is free ([thread](https://steamcommunity.com/app/2071530/discussions/0/3428948355359271628)). Conversion must cost time and materials |
| Workers and Resources | Realistic mode: no buying, every material hauled to the site ([PC Gamer](https://www.pcgamer.com/the-pcs-most-hardcore-city-builder-just-got-even-harder)) | Poorly explained mechanics make errors costly ([thread](https://steamcommunity.com/app/784150/discussions/0/5792223132454312370/)) |
| Victoria 3 | Economic structure forms political interests ([PC Gamer](https://www.pcgamer.com/uk/victoria-3-communism-op/)) | One dominant system. If a line always wins, Congress has nothing to debate |
| Factorio | One visible bottleneck always leads to the next (from memory) | Growth with no question of what it is for (from memory) |
| Frostpunk 2 | Votes won with promises; broken ones hurt ([PC Gamer](https://www.pcgamer.com/games/city-builder/frostpunk-2-review)) | Constant crisis crowding out planning (my judgment) |
| Terra Nil | Restoration as the building game ([PC Gamer](https://www.pcgamer.com/uk/terra-nil-review/)) | "More solitaire than strategy" |
| Democracy 4 | The whole causal web on one screen (search) | Too easy to please enough groups (search) |
| Suzerain | Characters who argue from conviction (from memory) | Budget points with no visible size or result (search) |
| Civilization 6 | A regular world session | Random, trivial proposals; unclear results ([thread](https://forums.civfanatics.com/threads/world-congress-is-silly.643684)) |
| HOI4 | Lines gain efficiency and lose it on retooling (search) | Focus trees that railroad (search) |
| Cities: Skylines 2 | Goods that firms really need | At launch, firms earned without receiving those goods ([GamesRadar](https://www.gamesradar.com/cities-skylines-2s-economy-isnt-a-sham-but-it-is-bugged)). Players find out |

**What players miss that this game can deliver** (from forums and reviews, not a
survey): costs that bind, politics with weight, proposals they write themselves,
and a visible line from decision to result.

## 5. Acquisition list

Free to read is not a licence to copy. Check each before corpus intake.

| Source | Free full text? |
|---|---|
| Stalin, Economic Problems | Yes: [marxists.org](https://www.marxists.org/reference/archive/stalin/works/1951/economic-problems/index.htm) |
| Mao, Reading Notes and two texts on Stalin | Yes: [notes](https://www.marxists.org/reference/archive/mao/selected-works/volume-8/mswv8_64.htm), [1](https://www.marxists.org/reference/archive/mao/selected-works/volume-8/mswv8_65.htm), [2](https://www.marxists.org/reference/archive/mao/selected-works/volume-8/mswv8_66.htm). Translation rights unchecked |
| Cockshott and Cottrell | **Yes, best candidate.** English text may be redistributed with attribution: [PDF](https://users.wfu.edu/cottrell/socialism_book/new_socialism.pdf) |
| Their papers | Free to read: [calculation](https://users.wfu.edu/cottrell/socialism_book/calculation_debate.pdf), [Soviet planning](https://users.wfu.edu/cottrell/socialism_book/soviet_planning.pdf) |
| Guevara 1964 | Spanish: [marxists.org](https://www.marxists.org/espanol/guevara/64-finan.htm). English [Reader](https://www.marxists.org/archive/guevara/1967/che-reader/che-reader.pdf): Ocean Press copyright; lists the essay, but I did not find its body |
| Mandel 1986 | Yes: [marxists.org](https://www.marxists.org/archive/mandel/1986/09/planning.html) |
| Kantorovich and Leontief lectures | Free to read at nobelprize.org (links above) |
| Gerovitch; Kushnirsky; Kornai, Maskin and Roland | Free to read (links above); in copyright or restricted |
| Kantorovich, Best Use; Kornai, Economics of Shortage | None found |
| Nove, Feasible Socialism; Beer's books; Feldman; Mahalanobis | Not established |
| Medina 2006 | The [university link](http://www.informatics.indiana.edu/edenm/EdenMedinaJLASAugust2006.pdf) no longer returns the PDF |

## 6. Corrections

**DESIGN.md**
1. "No price signal" is too blunt. Say: prices never steer production between
   workplaces; consumer goods may carry a token price until they are freed.
2. System 1: planning capacity should change what the player can *see and
   compute*, with error produced by the algorithm and by reports.
3. System 4: add the lost demand signal as a cost of freeing a good.
4. Add annual plan revision.
5. Emulation must never score target fulfilment, or it rewards low targets.
6. System 2: labour time is not the only measure. Ecological limits are separate
   rows and must not be converted into hours.
7. Keep 40 goods in 8 sectors, but show 12.

**ARCHITECTURE.md**
1. Specify the solver: sparse lists, integer arithmetic, a **fixed** number of
   rounds and fixed tie-breaking. "Until converged" must mean a fixed cap.
2. Do not port Half-Earth's [planner](https://github.com/frnsys/half_earth/blob/main/engine/src/production/planner.rs):
   it ranks processes with floating-point powers.
3. Keep real economy, reported economy and plan as separate state.
4. Draft plans are local previews. Only the adopted plan travels as a command.
5. The Blood kernel should be "material balance and harmony", with linear
   programming as an offline check on solver quality.
6. Solver time across all regions is unmeasured. Benchmark it before fixing
   the number of regions.
