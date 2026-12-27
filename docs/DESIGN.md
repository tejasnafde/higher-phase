# Higher Phase: game design (v1)

Working title, from Marx's "higher phase of communist society" in the
Critique of the Gotha Programme.

v1 folds in the four research briefs (`docs/research/01` to `04`) and the
co-designer's review (`05`). Where the lead and the review disagree, the
decision and its reason are in "Decisions" at the end. The texts listed in
`docs/research/MISSING-FROM-CORPUS.md` had not reached the corpus when this
was written (2026-12-27), so the briefs' "from memory" and "Not found" marks
still stand. All numbers are tuning proposals unless a brief sources them.

## The premise
The world revolution has won. Capital is expropriated everywhere. Nobody is
coming to conquer you, and there is nobody left to blame.

What the Congress of the Peoples inherits is the problem: a heating planet, a
production system built for profit and not for use, a world split into a
former imperial core and a drained periphery, and a state apparatus that must
be strong enough to finish the job and must then make itself unnecessary.

Three things keep that from being a clean slate:
- **Expropriating capital does not settle property.** Smallholders remain,
  and with them exchange ratios between town and country (brief 01,
  correction 2; brief 03, correction 4).
- **The danger is produced now, not only inherited.** Wages by labour, rank,
  premiums and scarce posts generate new privilege during play. This is the
  argument of Yao Wen-yuan (On the Social Basis of the Lin Piao Anti-Party
  Clique) and Chang Chun-chiao (On Exercising All-Round Dictatorship Over the
  Bourgeoisie), as read in brief 02.
- **The clock is the climate, not encirclement.** Soviet tempo was driven by
  poverty and siege. Here accumulation is drawn mainly from converting the
  former core, and the deadline is physical (brief 01, correction 8).

Every player is a principled Marxist-Leninist. There is no traitor role and no
capitalist player. The antagonist is the inheritance, the privileges the
transition itself creates, and the errors honest communists make under
pressure.

## Two goals the design is judged by
1. **A problem you cannot pose under capitalism.** A railway company could
   solve a routing puzzle. The Congress must use a common surplus to abolish
   the compulsory work that sustains its own privileged districts, and then
   give up the power to order that work back.
2. **Fun first.** If a system teaches but drags, it is cut or redesigned. The
   test of a build is the first hour: by minute five each player has made a
   decision that changes what another player can do.

## Who the players are
Each player leads a **delegation** to the Congress: a group of planning
regions on the real Earth. 2 to 5 friends is the target, 10 delegations is the
cap, and bots fill empty seats. Brief 03 proposes ten seats (North America,
Europe, Northern Eurasia, China and Mongolia, South Asia, the Pacific Arc,
West Asia and North Africa, West and Central Africa, Eastern and Southern
Africa, Latin America and the Caribbean). Those profiles are design judgement
and need sourcing before they ship. The balance rule stands: every seat has
one thing the others need, one contradiction no transfer can solve, and one
early success.

**Asymmetry lives in the delegation, not in the line.** A seat differs from
its neighbours in material facts: its stocks, its people's hours, its soil and
what the old world took from it or brought to it.

## Lines and theses
A **line** is a public argument about how to get to communism ("productive
forces first", "politics in command", "repair the metabolic rift first",
"equalize the world first", "cybernetic planning"). It is chosen in the lobby
and it can change. Three layers change at three speeds:

1. **Practice changes every plan year.** Targets, rotas, routes and the
   accumulation split are free to revise at annual revision.
2. **Theses change at Congress.** A thesis is a registered forecast attached
   to an adopted order: a measured change, a place, a deadline and an outcome
   it promises not to harm. It is frozen before the first dispatch it affects.
   A delegation may publish a correction in any year. The original verdict
   stays on record, and the record also shows which order the correction
   saved.
3. **The line changes at Congress, as a public act** entered in the minutes.
   Open forecasts made under the old line still fall due and are still judged.

A line carries no numeric bonus and no built-in penalty. It gives its
delegation a starting set of theses, a suggested proposal for each agenda
item, a preferred comparison view, and the tie-break its bot uses. Every
warning and every instrument is available to every seat.

## Semi-cooperative: win together, be vindicated together
- **Everyone wins or everyone loses.**
- **Socialist emulation, not competition.** Practice is the criterion of
  truth, and practice needs a control case: a world trend cannot say whose
  thesis worked (brief 02, correction 8). A forecast is tested at a point, a
  pilot site against the nearest comparable site, and is confirmed, refuted
  or void. A minority forecast of failure stays on record and can be
  confirmed.
- **The honour at the end goes to a replicated improvement:** the first method
  that another delegation reproduced and that still works under the final,
  shorter week. It names three parties together: the originator, the critic
  whose amendment survived, and the council that replicated it. There may be
  no award.
- Each delegation's full record (confirmed, refuted, corrected) is shown
  beside it. It is not summed into points.
- Emulation never scores target fulfilment. That rewards low targets and
  hidden capacity (brief 04, correction 5).

## The loop, at three scales
| Scale | Feels like | What you do |
|---|---|---|
| Region | Cities: Skylines, Workers and Resources, Factorio | Place and fit complexes, housing, farms, grids, rail and ports. Nothing is bought. Every building needs real materials and real crews delivered to the site. |
| Delegation (a plan year) | Factorio, HOI4 production | Post final needs and offers, assign crews and rotas, route freight, send machine kits, save draft plans. |
| Congress (every plan period) | Civ 6 world congress, Diplomacy | Settle the contested commitments between delegations: who delivers what, who gives up which hours, which emergency power is retired. |

**Time.** The simulation advances in dispatch rounds, four to a plan year,
the last reserved for fitting and reconciliation. Play flows continuously with
shared speed controls. The clock stops for annual revision (short) and for a
Congress session every plan period (five years in the campaign, two in the
first scenario).

## Two economies
The simulation always runs the **real economy**: every good, process and
stock. Workplaces and regions send **reports**, which lean towards what the
centre asked for (brief 01, correction 6). The player works on the **plan**: a
model built from reports, with fewer goods and older data. These are three
separate states. Planning technology narrows the gaps between them. It never
adds a flat output bonus (brief 04, section 1).

## Core systems
The whole game is designed here, as one plan. Nothing below is postponed as
design. The shared contracts are written for all nine systems, ten seats and
the globe from the first day, so a later scenario never forces a rewrite.
What is built and playtested first is a separate matter: see "Scenarios, the
campaign and the build order".

1. **Planning in kind.** The player sets final uses (homes, meals, clinic
   hours, restored hectares), floors that are served first, limits and
   reserves. The planner traces them back through the process graph and shows
   where the plan does not close. It never prints "infeasible". It shows a
   shortage card: the chain, the first binding limit and what one more unit
   of it is worth in kind (Kantorovich's valuation, brief 04), who goes
   without, and the remedies. The planner proposes and the player chooses.
   Double entry compares what suppliers say they sent with what users say
   they received; the gap is where to send a work team. A good is added to
   the game only when it changes a choice of technique or of ally. The
   40-good list in brief 04 is a ceiling, and 12 on screen is the limit.
   The planner's own technique is a choice under system 8.
2. **Hours.** Labour is a rota by group, not an average. Every group's week
   adds assigned work and unpaid household and care work, counted by sex
   (brief 03, correction 1). The length of the working day is a Congress
   decision and can be raised again at a price (brief 01, correction 7).
   Canteens, creches and laundries give hours back and need staff. Free time
   is the measure of wealth and the main victory track. Ecological limits
   are separate rows and are never converted into hours (brief 04,
   correction 6).
3. **Where the surplus goes.** The social product is cut in a visible order:
   replacement, expansion, reserves, common services, then personal shares by
   labour (brief 01, mechanic M5). Investment is concrete: a machine kit goes
   to one site and not to another, and the foregone kitchen is on the map.
   The source of accumulation matters: from the socialised sector, from the
   former core's conversion, or drawn out of the countryside, where taking
   reserves or seed cuts the next harvest (brief 01, mechanic M1).
   In the campaign the Congress also sets the share that goes to means of
   production, shown as two projected curves, never as a bare percentage.
4. **From work to need.** Services and goods are freed one at a time,
   starting with a meal service. Freeing a good switches off its demand
   signal, so the plan must then count attendance, unmet requests and
   leftovers (brief 04, correction 3, as amended by review 05). Free a good
   before there is abundance to support it and the queue is on the map.
5. **Who decides, and who reports.** Each complex has two settings: command
   (director or board) and recall (elected or appointed) (brief 01, mechanic
   M4). Workplaces answer the plan with counteroffers, and a report is worth
   having only if it lets someone change the plan. Autonomy handed to
   managers without workers' control grows a vested interest that raises the
   price of reversing it (brief 02, tension T1). Premiums fill scarce posts
   fast, fade, and become expectations. Offices exist for a named problem and
   should close when it is solved (brief 01, mechanic M6).
   The restoration model of brief 02, section 3 runs on these settings, with
   managers and officials tracked apart from professionals.
6. **The debt and the planet.** The first act is to stop the drain, not to
   send aid: cancel the inherited claim, so a machine transfer cannot buy its
   renewal (brief 03, correction 3; review 05). The former core must then
   replace the labour it used to import, by conversion, by less consumption
   or by a longer day. That collides with the shorter day, and that collision
   is the central tension of the game (brief 03, correction 2). Carbon is
   counted by final use, so nobody looks clean by importing (brief 03,
   correction 6). Soil, water and seed are stocks that fail late and across
   borders. Restoration is a built system, not a rollback (brief 04, on
   Capital vol. 1, ch. 15).
   Watersheds, nutrient return, land tenure by district, the national
   question and the right to leave all belong to this system.
7. **Emergency powers that must be retired.** Requisition, compulsory
   delivery, labour conscription and rule by decree all work at once and all
   have a delayed cost: sowing shrinks, reports go quiet, the next voluntary
   call is soured (brief 01, mechanics M2 and M7). The state withers as these
   powers expire while services and councils persist. Two things are tracked
   apart: popular authority, which should grow, and coercive reach, which
   must shrink (brief 02, correction 7).
8. **Technique, and who it serves.** There is no technology tree that only
   goes up. Whether to pursue technical progress now, where, and in whose
   hands is itself the decision, and it is on the table at every Congress.
   - Every technique has a card with the same rows: output per hour, the kits
     and energy it needs, the skill to run it and who holds that skill, who
     must repair it, what it takes from soil, water and carbon, and how far it
     separates those who plan the work from those who do it.
   - The standing choice is concentration against spread. Advanced kits in a
     few complexes raise output fastest, widen the gap between regions and
     leave the rest dependent for spares and specialists. Intermediate
     technique spread widely is slower, builds skill where people live and
     narrows the gap. Both are defensible and the Congress can do both.
   - A third answer is always offered: hold technique where it is and
     redistribute hours, kits and consumption instead. For the former core
     this is often the honest route to a shorter day inside planetary limits.
   - Innovation comes from two places: institutes, and workers changing their
     own process. The second needs workers in management and technicians on
     the shop floor, so it depends on system 5.
   - Planning technique is one of these cards. Hand balances track few goods
     with growing error. Computing narrows the gap between actual, reported
     and planned, and can do so for a central office alone or for every
     council that wants to contest the plan. Which one is a vote.
   Sources to confirm in the reading pass: Marx, Capital vol. 1, ch. 15, on
   machinery as a means of lengthening the day under capital; Mao, A Critique
   of Soviet Economics; the Anshan Constitution. Until then this system rests
   on the lead's memory of them, not on the corpus.
9. **Defending the revolution.** Armed restorationist holdouts are in the
   campaign from the first plan year. This is the game's wargame layer and it
   is drawn on the same map.
   - Holdouts are remnants of the old order: officers, owners, their paid
     men. They hold ground, cut rail and power, raid stores and run a black
     market. They never receive a player. Their strength is not a timer: they
     recruit where needs go unmet, where a levy soured the countryside and
     where a restored coalition (system 5) shelters them.
   - Two instruments answer them. A workers' militia takes hours from the
     rota, is slow to move and stays under the councils. A standing force is
     faster and stronger, raises coercive reach, and is one of the powers
     system 7 says must be retired.
   - A campaign is fought with crews, stores, freight slots and paths, so
     every column sent is a harvest or a kitchen not served. Supply lines,
     fronts and timetables are on the map.
   - Victory in the field is not enough. A district cleared by requisition
     recruits for the next band. It is won when its people are fed and its
     council sits again.
   - The final victory condition already requires it: no armed body stands
     apart from the people.
   Relief fronts (flood, famine, pandemic) use the same pieces and rules.
   Sources to confirm in the reading pass: Lenin, State and Revolution, ch. 3
   and 5; Marx, The Civil War in France, part III. The research briefs did
   not cover armed struggle, so this system needs its own brief.

**Merged from v0.**
- *Contradictions* is no longer an event system. A contradiction appears as a
  contested order between people who are both right, and it is settled or
  mishandled in Congress. Both errors exist: a dispute among the people
  treated as hostile, and a hostile act treated as a dispute (Mao, On the
  Correct Handling of Contradictions Among the People, as extracted in
  brief 02).
- *Fronts* is now system 9. It has no pieces of its own: relief and armed
  defence draw on the same crews, stores and paths as everything else. A
  subbotnik can be called but not ordered (brief 01, mechanic M7).

## Congress
A session takes 10 to 15 minutes and never becomes a list of cards.

1. **Readback.** Last session's promises are read against receipts.
2. **One disputed order and one appeal.** The agenda is the unresolved order
   that threatens a need soonest, plus one appeal from the floor, oldest
   first. Mao's Ten Major Relationships (sections I to X) is the index
   scenario writers use to make sure the disputes cover the real tensions. It
   is not shown as ten agenda slots.
3. **Drafts.** The affected council tables its repair. Any seat may sponsor
   one alternative. Both are compared with "carry on as now" on the same four
   rows: needs missed, longest week, reserves and carbon. The comparison
   highlights who loses a shift.
4. **Amendments.** An amendment changes one order and its compensation
   together. A promise names giver, recipient, quantity, due round and
   fallback, and the slot is reserved when it is adopted. Every new burden
   needs the signature of the council that carries it. Only the creditor can
   release a pledge.
5. **Vote.** One vote per delegation, absolute majority to replace the
   standing orders. If nothing passes, standing commitments run and new
   starts are suspended. No compulsory delivery revives by default.

Friends talk freely on voice. Every binding act is a command with a
controller input. Bots judge the same drafts in a fixed order (unmet basic
needs, broken signed obligations, their line's priority) and say which
difference decided them. The simulation never reads a wall clock: a session
advances on ready commands.

## Crises and endings

**Win (all hold for two whole plan periods):** basic needs are free
everywhere; combined work, paid and unpaid, is at or under four hours per
adult per day in every tracked group; the planet's stocks are inside their
published limits; access to basic services is equal within and across
regions; and no compulsory allocation powers remain. The opening population
is the denominator throughout, and a region that has left still counts.
Nobody wins by dropping a region or by letting people die.

**Crises are played through.** The delegation that suffers one keeps playing,
and the dead, the lost herds, the damaged soil and the Congress minutes stay.
Trust is not capped for good: it returns through delivered restitution.
- **Famine.** Missed meals, stores and next arrivals are shown before
  mortality. Two rounds below a published floor open relief: the affected
  player routes aid and protects sowing. Supply, procurement and access are
  modelled apart. Famine tuning must rest on more than one source: the
  corpus's main Great Leap text denies mass starvation (brief 03, tension T4).
- **Regional breakdown.** The damaged intake closes. The player negotiates
  limits upstream and builds a substitute. Some land stays lost.
- **Withdrawal.** A region may lawfully leave the plan and return (brief 03,
  correction 5). It keeps local planning, voluntary compacts and a speaking
  seat.
- **Regional restoration.** When one coalition disposes of the surplus, can
  dismiss labour and controls succession, it directs that seat's votes. Its
  player leads the councils in opposition and wins the vote back by breaking
  any one of the three. The player is never given a capitalist objective.

**The game ends in defeat only when:**
- a published, irreversible planetary threshold is crossed;
- restored control holds a majority of founding seats and the provisioning
  of over half the opening population for two whole plan periods; or
- fewer than half the founding seats take part in the common plan for a
  whole plan period despite an offer to reconvene.

## The first playable: The Last Compulsory Delivery
From review 05, adopted as the first scenario and the vertical slice.

Four one-region delegations share a rail corridor: the Plain, the Harbour,
the Works and the Junction. The revolution has ended the Harbour's right to
draw ten loads of grain a year. The schedule still calls for ten. The Plain
can spare eight; two more would come out of seed. One machine kit is ready
each year: it can repair the Plain's drying shed or equip the Harbour's common
kitchen, and either closes the balance. Who works there, who gets the saved
hours and what happens to the other project are the game.

- **Rows on screen:** grain, meals, machine kits, freight slots, passenger
  seats, trained crew shifts. Seed and household labour stay visible.
- **Length:** four plan years, one Congress, about an hour.
- **Win:** years three and four feed every group, protect seed, stay inside
  the freight budget, and cut the longest combined week by one shift without
  lengthening anyone's, with deliveries voluntary and no emergency orders.
- **Done when:** strangers can explain a missed delivery, each seat changes a
  partner's decision, and both the dryer route and the kitchen route can win.

It is not a tutorial to be thrown away. It is the first chapter of the
campaign, and it is drawn as a district of the planet diorama.

## Scenarios, the campaign and the build order
The game has two permanent modes.

- **Scenarios, 30 to 90 minutes.** One sitting, a few seats, one sharp
  question. The corridor is the first. Others planned: the debt in hours
  (former core and periphery), a district held by holdouts, a watershed
  shared by three seats, a complex choosing its technique.
- **The campaign, 6 to 12 hours over several days.** The globe, up to ten
  seats, all nine systems. It needs saving and resuming, rejoining a
  session, and a bot holding an absent player's seat under that player's
  standing orders.

The design is whole. The build is staged only so that each stage can be
played and tested before more is added:

1. **The corridor.** Delegation sheet, timetable, one Congress, bots, four
   seats over the network, save and resume.
2. **More scenarios.** Each adds systems to the same simulation: several
   regions per seat, the working day as a vote, technique cards, a holdout
   district.
3. **The campaign.** The globe, ten seats, every system together.

## Solo and bots
Solo is one delegation among bot delegations, each holding a line with a
distinct voice in Congress. Bots run inside the deterministic simulation, so
they work offline and in multiplayer the same way. A second solo mode, one
planner for every region, arrives with the campaign.

## Look, sound and feel
- **A living planet diorama.** One continuous zoom from the whole globe at
  night down to a single district with trains, cranes and fields moving. The
  corridor is the first district built to that standard.
- **Art direction:** Soviet modernism and constructivist print, not kitsch.
  Mosaic, concrete, enamel red, deep blue-black, warm sodium light. Strong
  typography and diagonal layouts. Plans, timetables and flow maps are drawn
  to be beautiful, because they are the game.
- **Shortage is physical:** idle cranes, waiting trains, an empty place on
  the quay.
- **Sound:** a score that grows with the world, generated in code.
- **Controller first-class:** radial menus, a snapping cursor, shoulder
  buttons to change scale.

## Decisions
Where the lead followed the co-designer's review (05) and where not.

| Question | Decision | Why |
|---|---|---|
| First playable | The corridor, four seats, six rows (05) | A first hour that works beats a planet with ten dashboards. |
| The planet | Kept as the campaign, designed now and built last (against 05's silence on it) | It is the owner's brief and the first goal needs the whole Earth. |
| Scope of the design | The whole game is planned at once; only the build is staged (owner) | Contracts written for one corridor would be rewritten for the globe. |
| Game lengths | Scenarios of 30 to 90 minutes and a campaign of 6 to 12 hours over several days (owner) | Both are wanted as permanent modes. |
| Technique | A core system with a standing choice, not a tree (owner) | Whether technical progress is the right road to equal development is a political question. |
| Line bonuses and blind spots | Cut (05) | Delegations already differ materially. A numeric bonus invites switching for the bonus. |
| Banked vindication points | Cut in favour of a public record and the replicated-improvement honour (05) | Points reward safe forecasts; partial refunds reward withdrawing the moment bad news arrives. |
| Changing a line | Allowed at Congress as a public act (lead) | 05 allows it at any time; a fixed moment makes it visible to the table. |
| Permanent trust ceiling after a crisis | Cut (05) | It makes the seat most in need of allies worst at getting them. |
| Restoration ending | Needs seats and over half the opening population (05) | Seats alone let a few small delegations decide the fate of billions. |
| Withdrawal ending | A whole plan period below half, after an offer to reconvene (05) | Instant defeat on quorum hands any walkout a veto. |
| Congress agenda | One disputed order and one appeal (05), with the Ten Major Relationships as the writers' index (brief 02) | Three agenda slots on one kitchen and nobody moves the train. |
| Token prices for consumer goods | Later, as optional evidence of demand (05, brief 04) | Not needed until many goods are distributed by labour share. |
| Fronts and armed holdouts | A core system, in the campaign from the start, using the shared crews and stores (owner, against 05) | The old order does not leave quietly, and the withering of the state means nothing if nothing had to be defended. |
| Ten systems | Nine, with contradictions moved into Congress and uneven development merged with the planet | 05 would defer most of them; the owner asked for one whole plan. |

## Open questions
- Systems 8 and 9 have no research brief yet. Each needs one from the
  corpus before its numbers are set.
- Do the ten delegation profiles survive sourcing?
- How long does the planner take across all regions? Unmeasured (brief 04).
  It must be benchmarked before the number of regions is fixed.
- When the missing texts arrive (first: Gotha, State and Revolution, Stalin's
  Economic Problems, Mao's critique, Cockshott and Cottrell), which sections
  above change?
