# Higher Phase: game design (v0, before research)

Working title, from Marx's "higher phase of communist society" in the
Critique of the Gotha Programme. This draft fixes the pillars. The research
briefs in `docs/research/` will correct and deepen it before any game code.

## The premise
The world revolution has won. Capital is expropriated everywhere. Nobody is
coming to conquer you, and there is nobody left to blame.

What the Congress of the Peoples inherits is the problem: a heating planet, a
production system built for profit and not for use, a world split into a
former imperial core and a drained periphery, habits of commodity exchange,
and a state apparatus that must be strong enough to finish the job and must
then make itself unnecessary.

Every player is a principled Marxist-Leninist. There is no traitor role and no
capitalist player. The antagonist is the inheritance, and the errors that
honest communists make under pressure.

## Two goals the design is judged by
1. **A problem you cannot pose under capitalism.** Plan a planet in kind, for
   use, with labour time and the biosphere as the real limits, and no price
   signal, no profit motive and no enemy to do your thinking for you.
2. **Fun first.** If a system teaches but drags, it is cut or redesigned.

## Who the players are
Each player leads a **delegation** to the Congress: a group of planning
regions on the real Earth (for example the Gangetic plain, the Sahel, the
Rhine-Ruhr belt, the Pearl River delta). 2 to 5 friends is the target, 10
delegations is the cap, and bots fill empty seats.

Each delegation also holds a **line**: a set of theses about how to get to
communism (for example "productive forces first", "politics in command",
"repair the metabolic rift first", "equalize the world first", "cybernetic
planning"). A line is a playstyle with real bonuses and real blind spots.

## Semi-cooperative: win together, be vindicated alone
- **Everyone wins or everyone loses.** The world reaches the Higher Phase, or
  it falls to one of the failure states below.
- **Socialist emulation, not competition.** Among the winners, the delegation
  whose theses were best confirmed by practice is honoured. Practice is the
  criterion of truth: a thesis scores only when the world's measured results
  bear it out. Nobody scores by hoarding or by making a neighbour fail.
- This gives friends something to argue about every Congress without turning
  the game into a zero-sum race.

## The loop, at three scales
| Scale | Feels like | What you do |
|---|---|---|
| Region (minutes) | Cities: Skylines, Workers and Resources, Factorio | Place complexes, housing, farms, grids, rail and ports. Nothing is bought. Every building needs real materials and real labour delivered to the site. |
| Delegation (a plan year) | Factorio, HOI4 production | Set output targets, balance inputs against outputs, assign labour hours, route inter-regional freight, run campaigns. |
| Congress (every plan period) | Civ 6 world congress, Diplomacy | Propose, amend and vote the world plan: accumulation rate, transfers from core to periphery, the carbon budget, which goods become free, the length of the working day. |

Time runs continuously with shared speed controls. Every five game years the
clock stops for a Congress session.

## Core systems (each traces to the literature in THEORY.md)
1. **Planning in kind.** The economy is a graph of goods and processes
   (an input-output table you can see). You set targets; the planner computes
   the material balances and shows where the plan does not close. Planning
   capacity is itself built: from hand balances (few goods tracked, growing
   error) to computer networks to real-time planning with mass feedback.
2. **Labour time is the currency of reality.** A region's total labour hours
   are split across sectors. The length of the working day is a Congress
   decision. Free time is the measure of wealth: it drives science, culture
   and the all-round development of people, and it is the main victory track.
3. **Accumulation against consumption.** Department I (means of production)
   against Department II (means of consumption), fought out again every
   Congress. Too slow and you never escape scarcity. Too fast and you break
   the worker-peasant alliance and the people's trust.
4. **From work to need.** Goods move one at a time from distribution by labour
   contribution to free distribution. Free a good before there is abundance
   and consciousness to support it and you get shortage and hoarding.
5. **Mass line and bureaucracy.** Information about the real economy is only
   as good as mass participation. Rule by decree is fast, and it grows the
   apparatus, dulls the feedback and breeds a privileged stratum. Material
   incentives buy output now and cost consciousness later.
6. **Contradictions, not random events.** Events arise from tensions the
   simulation tracks: town and country, mental and manual labour, core and
   periphery, centre and region, accumulation and consumption. A contradiction
   among the people handled as if it were with an enemy becomes one.
7. **The planet.** Carbon, soil, water and biodiversity are stocks with
   thresholds. The metabolic rift is on the map: nutrients leave the fields
   and end up in the sea unless you close the loop. The former core must
   contract its throughput while the periphery develops.
8. **Uneven development.** Regions start where history left them. Transfers
   of machines, cadres and food from the former core are owed, are voted in
   Congress, and are felt by the people who give them up.
9. **Fronts.** The wargame layer is mobilisation, not conquest: the grid
   front, the reforestation front, flood and famine relief, a pandemic.
   Brigades, supply lines and timetables on the map. An optional scenario adds
   armed restorationist holdouts for players who want real fronts.
10. **The state withers, or it does not.** Cadres are a resource and the
    apparatus is a liability. The last victory condition is that the
    administration of things has replaced the government of persons.

## How it ends
**Win (all must hold for a sustained period):** basic needs are free
everywhere, the working day is at or under four hours, the planet is back
inside its boundaries, the core-periphery gap is closed, and the coercive
apparatus has withered below a threshold.

**Lose:** ecological collapse; restoration (a new owning stratum captures the
apparatus); famine or a collapse of trust in a major region; or the Congress
splits.

## Solo and bots
Solo is one delegation among bot delegations, each bot holding a line with a
distinct voice in Congress. A second solo mode puts you in charge of every
region for players who want the pure planner. Bots run inside the
deterministic sim, so they work offline and in multiplayer the same way.

## Look, sound and feel
- **A living planet diorama.** One continuous zoom from the whole globe at
  night (grids lighting up continent by continent) down to a single district
  with trains, cranes and fields moving.
- **Art direction:** Soviet modernism and constructivist print, not kitsch.
  Mosaic, concrete, enamel red, deep blue-black, warm sodium light. Strong
  typography and diagonal layouts for the interface. Plans, tables and flow
  maps are drawn to be beautiful, because they are the game.
- **Sound:** a score that grows with the world (work songs and choirs
  rebuilt as modern orchestral and electronic music), generated in code.
- **Controller first-class:** radial menus, a snapping cursor, shoulder
  buttons to change scale. Wired and Bluetooth pads on macOS and Windows.

## Open questions for research and the owner
- How many goods and processes can a player hold in their head? First guess:
  about 40 goods, in 8 sectors.
- How much of Congress is live negotiation between friends, and how much is
  structured voting on cards?
- Does the armed holdout scenario belong in the first release?
- Session length: one sitting of 3 hours, or a saved campaign over evenings?
