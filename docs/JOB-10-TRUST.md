# Job 10: trust in the plan, and the measures of life

The build contract for DESIGN.md, system 5 ("Trust in the plan") and "Life must be
measurably better", on top of Job 8's branch at `da3e4b1`. "Send on or keep", the "at the
start / now" page and the stricter rule on weeks were not committed there yet; what rests
on them is marked **after Job 8**. Every trust figure is **invented**, marked `// tuning`.

The idea: a council that says what a burden is for, shares it, and lets people see the
result needs fewer orders next year. Work without that "will turn out to be a mere
formality and will fail" (Mao, The United Front in Cultural Work, 1944). Among the people,
communists "must on no account resort to commandism or coercion" (Mao, On the Correct
Handling of Contradictions Among the People, section I).

## 1. The player's story
From the Plain's seat; the others meet the same at their own places.

| When | They see | They do |
|---|---|---|
| Round 1, placing the siding | **The one new thing:** "Call a meeting first", under "Who builds it" | Take it or leave it. It costs one paid shift and names the round by which the siding will be in use |
| Round 3 | News at the mandi: "The siding is in use, as was said." | Nothing. Cause and effect have met once |
| End of year 1 | A line in the annual revision: "Told to: 7 times. Came unasked: 0." | Read it |
| From year 2, only if promises failed or grain was levied | A roped-off pile in the yard, and a pin: "Grain is kept back at the mandi" | Open the yard: it names the cause and what mends it. Give up the power, pledge the grain back, keep the pledge |
| Year 3 | At a building site some of the gang carry their own flag: nobody put them on the rota | Shorten the week of the crew they relieve |
| Year 4 | "Told to: 1. Came unasked: 5." | Finish |
| The end | Each group's life at the start and now | See who still carries what |

A careful player may never see a pile. Hoarding here answers something the council did. It
is not the nature of planning (brief 10, correction 2).

## 2. The rules
**What it is.** A level from 0 to 1,000 for each workplace with crews at the opening
(eleven) and each of the four districts: trust in the council's word, not a mood. Each
cause names the group it fell on. A site without crews uses its district's level. The
number is never shown.

**Opening.** The mandi, the fields and the Plain 300; the docks, the workshops and the
Harbour 350; the rest 400. Low, because old habit yields only to "a long and stubborn
struggle" (Lenin, Greetings to the Hungarian Workers, 1919), but nobody hoards yet.

**What moves it,** at the close of a round, each cause once a round for each place:

| Cause | Read from | District | Workplace |
|---|---|---|---|
| A promise failed | A receipt still short one full round later; a pledge `missed` | -60 | -60 where the good is stored |
| Taken by order | A power `inForce`; an order still `compulsory` | -100; -20 | the same |
| A longer week, unexplained | A week half a shift above the year's opening, no meeting open | -40 | -40 on its rota |
| People went without | `GroupState.missed` | -40 | |
| A promise kept | All that was ordered came, and nobody there went without | +10 | +10 where it is stored |
| Something people use | A building or siding in use for a full round, once each | +40 | +40 |
| Lighter work | At the year's end, a week half a shift below the year's opening | +60 | +60 on its rota |
| A meeting's word kept | Below | +40 | +80 |

A level moves by at most +80 or -150 a round. Time alone teaches nothing. A well-led
workplace gains about 200 a year.

**A meeting** is the only new act. It is held in paid time and says what for and by when:
a project in use, or nobody in a named district going without. When it falls due:
- *Seen and shared* (the district's longest week did not grow): the full gain.
- *Seen, not shared:* +20 at the workplace only.
- *Not seen,* or the project was given up: a promise failed.
- While it is open, a longer week is no cause and a levy costs half.

One can be open at a place, so talk cannot be piled up.

**Mending** returns half of a loss: the late load arrives or the pledge is made good; the
power is given up and a pledge of the same good is kept; the week goes back; four rounds
pass without a missed meal. The rest is won by new work.

**An order is judged by what it did (owner, 2026-12-29).** This goes before the rows above
wherever they differ. An order costs trust at once, because nobody has seen its result yet.
The game then compares the lives of the very people who were ordered, before it and up to
four rounds after: meals missed, longest week, carrying by hand, child care, using only
measures of section 3 that the state keeps.
- *Clearly better, and nothing worse:* the whole loss comes back at once, with the gain of
  a kept word on top. A council that led well and was right is trusted sooner, not later.
- *As before:* half comes back, by the mending above.
- *Worse:* the loss stays, and only the mending above and new work win it back.
A meeting beforehand makes the first loss smaller; a good result repays it either way. Others gaining
is not enough for the full return: the panel then says who gained and who carried it.

**What it changes:**

| Level | The panel says | Effect |
|---|---|---|
| Under 250 | "People here keep things back." | The site holds back grain, steelwork or masonry above what its district needs that round: 20% at level 0, falling to none at 250, at most one load of each. Its report leaves them out |
| 250 to 499 | "People here wait to see." | None |
| 500 to 749 | "People here lend a hand." | After a meeting about a project, one shift a week comes unasked until it falls due |
| 750 and over | "People here take it on themselves." | Two shifts |

Held goods are not lost. They come out at 250, and at once while a levy runs, which is why
a levy tempts. The less certain delivery is, the more users "have to hoard" (Kornai, The
Socialist System, 11.4). Voluntary shifts are work: they come from the district's shortest
week, count in it, and never lift it above the opening average. Lenin saw in the first
subbotniks "a victory over our own conservatism, indiscipline, petty-bourgeois egoism"
(A Great Beginning, 1919).

**Orders are counted by year.** *Told to:* each round of a compulsory order or a power, and
each week lengthened by half a shift. *Came unasked:* each round with volunteers.

**For the campaign:** study circles, recall, cadres on the floor, forgiven overruns, raised
targets. Every site here already opens under an elected, recallable council. Re-education
is therefore thin here: only the meeting in paid time, repeated and kept.

## 3. The measures of life
For each group, the start beside now. A row that did not move says "as before".

| Measure | First scenario | From |
|---|---|---|
| Working week; free time | Yes, on one row in shifts and hours, since they are one fact | `weekPerCrew`, `freeTime` |
| Food | Yes: meals missed in year one and this year | `missed`, kept by year (new) |
| Strain at work | Yes: shifts a week of carrying by hand | A new mark `heavy` on `loadByHand`, `unloadByHand`, `stackHarvest`; runs worked, shared out by the rota |
| Care of children | Yes: shifts of care done together | An open creche whose plot serves the group |
| Water | Yes: this year's fall against 0.49 m under the old order | The groundwater stock |
| Land | Only as a cost: field and common land built on, and whose | `works`, plot holders |
| Learning | Only as "crews who learned a trade" | `skills` |
| Schooling, clinics | **Campaign.** The state has no pupils, teachers or illness, so a building would be a tick on a list | |
| Soil, air | **Campaign.** Brief 09 found no soil measure | |

Lenin counts nurseries among the "simple, everyday means" which "can really emancipate
women" (A Great Beginning). The end page says: "Clinics, schools, soil and air are not
measured here." In the campaign clinics are free from the first day. Low trust lets private
payments pass there; the cure is a waiting list on the wall, trained staff, better
conditions, and places given out by the ward council (brief 10, M7).

## 4. Contracts

```mermaid
flowchart TD
  subgraph shared["src/shared: trust.ts, life.ts NEW; state, commands, events, scenario, opening EDIT"]
    band["bandOf(level: Fixed): TrustBand"]
    life["lifeOf(s: Scenario, w: WorldState): LifeRow[]"]
  end
  subgraph trust["src/sim/trust.ts NEW; planning.ts, bots.ts EDIT"]
    meet["callMeeting(c: Ctx, seat: SeatId, a: MeetingAct): RefusalReason | null"]
    settle["settleTrust(c: Ctx, rw: RoundWork): void"]
    hold["holdBack(c: Ctx): void"]
  end
  subgraph close["src/sim/close.ts EDIT"]
    round["closeRound(c: Ctx, rw: RoundWork): void"]
  end
  subgraph ui["src/ui: trust.ts, life.ts NEW; things.ts, panels.ts, menus.ts EDIT"]
    line["trustLines(env: Game, place: Place): VNode[]"]
    page["lifeTable(env: Game): VNode"]
  end
  subgraph render["src/render/yards.ts NEW"]
    piles["yards(state: WorldState): Pile[]"]
  end
  state[("WorldState.trust, WorldState.life")]
  line -->|"1 · MeetingAct"| meet
  meet -->|"2 · MeetingState"| state
  round -->|"3 · rw: RoundWork"| settle
  settle -->|"4 · levels, causes, year counts"| state
  state -->|"5 · levels"| hold
  hold -->|"6 · held goods"| state
  state -->|"7a · level: Fixed"| band
  state -->|"7b · WorldState"| life
  state -->|"7c · held goods"| piles
  band -->|"8a · TrustBand"| line
  life -->|"8b · LifeRow[]"| page
```

```ts
type Place = { kind: 'site'; site: SiteId } | { kind: 'region'; region: RegionId };
type TrustBand = 'keepsBack' | 'waits' | 'lendsAHand' | 'takesItOn';
type MeetingAbout = { kind: 'project'; project: ProjectId } | { kind: 'need'; region: RegionId };
type MeetingAct = { type: 'callMeeting'; place: Place; about: MeetingAbout; dueRound: number };
interface TrustCause { kind: TrustCauseKind; round: number; amount: Fixed; seat: SeatId | null;
  group: GroupId | null; good: GoodId | null; mended: number | null }
interface TrustState { // regions by id, then sites by id
  places: { place: Place; level: Fixed; causes: TrustCause[] }[];
  held: { site: SiteId; good: GoodId; amount: Fixed }[];
  meetings: { id: number; place: Place; about: MeetingAbout; seat: SeatId; calledRound: number;
    dueRound: number; longestWeek: Fixed; outcome: 'open' | 'shared' | 'notShared' | 'failed' }[];
  nextMeeting: number; yearWeeks: BySex<Fixed>[]; orders: { told: number; unasked: number }[] }
interface LifeState { missed: Fixed[][]; heavy: BySex<Fixed>[]; water: Fixed[] }
```

- **Commands.** `callMeeting` is a `PlanningAct`. `placeBuilding` and `placeLineWork` gain an
  optional `meeting: { dueRound }`, since a project has no number until it is placed. Refused:
  `notYourSeat`; `limitReached` if one is open there; `badAmount` unless due in 1 to 8
  rounds; `notPossible` if nobody can attend. The shift is an `away` row, as for `sendWorkTeam`.
- **Volunteers** are rota lines with `project` and a new `unasked: true`. `setRota` keeps
  them, and they end with the meeting.
- **Events:** `trustChanged`, `meetingCalled`, `meetingJudged`, `heldBack` (below zero when
  released), `cameUnasked`.
- **Held goods leave `actual.stock`** for `trust.held`, so ledger, planner and reports need
  no new rule. The yard shows them, because a person could go and look (`state.ts`).
- **At the close:** `settleTrust` after pledges and before the verdict; `holdBack` after
  `finishWorks` and before `report`. A replay freezes levels, so a preview may count on up
  to a fifth of a surplus that will be held. The panel says so where goods are held.
- **Determinism.** `mulDiv` and arrays only; losses, then gains, then limits. No random draw,
  so a seed has the same weather with and without trust and games can be compared in pairs.
- **Saves.** Without `Scenario.trust` nothing exists, and the abstract corridor keeps its
  hashes. The scenario's version and `PROTOCOL_VERSION` rise by one above Job 8's (4 today).
- **Left alone:** `SeatState.trust` counts promises between delegations. `GroupState.goodwill`
  falls under a levy but no rule reads it: the lead decides.
- **Bots** call a meeting for a project they start, due at its `readyRound`. They never levy.
  `botHolding` calls nothing.
- **Cost, as targets and unmeasured:** under 1 ms a round, no added replay, under 8 KB of
  state, hashing at most 10% slower, four draw calls, piles rebuilt only at a close. A
  place keeps its open causes and the last four closed.

## 5. Screens
No new top-bar entry and no new window. {when} is the round as the game names it.

| Where | Words |
|---|---|
| **Site panel**, under "In store" | "People here wait to see." "The steel promised for {when} did not come. It mends when it comes." |
| The same, goods held | "The books say 2.6 loads. The yard holds 2.9." |
| **Project panel**, under "Who builds it" | "Call a meeting first"; hint "One shift of paid time. Say when they will see it in use." Then "Said at the meeting: in use by {when}." |
| The same, if the longest week grows | "The longest week here has grown. They will say the burden was not shared." |
| The same, volunteers | "1 shift a week comes unasked: households with land, men." |
| **Emergency power panel** | "Every workplace here will trust you less, and keep more back." |
| **Group panel** | The rows of section 3, "At the start" and "Now" |
| **On the map** | A roped pile in the yard, by amount; a gang with its own flag. Selecting one opens the site |
| **Pin,** when a site starts to hold back | "Grain is kept back at the mandi" |
| **Overlay "Trust",** in the present list | Each plot by its band, with hatching as well as colour |
| **News** | "The siding is in use, as was said." "The siding was to be in use by now. It is not." |
| **End page** (after Job 8) | Section 3 for every group, and the two order counts by year |

## 6. Measuring the balance
Scripts in `tests/sim/people.ts`; tune on seeds 1 to 30, check on 31 to 60. First run Job
8's sweep with the effects switched off: nothing may move.

| Player, with three bots | What it does | Wins of 30 |
|---|---|---|
| Persuading, each seat | Today's careful script, a meeting for each project, burdens shared | 23 or more |
| Coercive Plain | Orders that leave the ordered people no better off. The same buildings; levies in years one and two, longest weeks lengthened, no meetings; gives the power up before year three | 5 or fewer |
| Repairing Plain | Coercive in year one, then mends every cause | 12 or more |
| Leading Plain | Orders in year one that make the ordered people's own lives better, then persuades | 20 or more |
| Quiet Plain | Careful, no meetings | 16 or more: a meeting is no toll |
| Talking Plain | Meetings, and nothing finished | Never reaches level 500 |
| Idle seats; four bots | As Job 8 | Job 8's limits |

On the same seeds, too:
- The coercive Plain misses more meals than the persuading one in years three and four, in
  25 of 30.
- **The cause can be seen:** in 9 of 10 of its losses, goods were held back on the map before
  the first meal missed after year two.
- The persuading Plain is told to do at most half as much in year four as in year one.

If coercion still wins, change the share held or the size of a loss. Add no hidden penalty.

## 7. Cutting it into jobs
Start when Job 8 is merged into `build`. **First the lead lands the types** in one commit:
all of `src/shared` with its two pure files and opening levels, the rows in
`src/net/check-command.ts`, and stubs. Then three jobs run side by side and share no file:

1. **10a, simulation:** `src/sim`, `tests/sim`; then section 6.
2. **10b, interface:** `src/ui`, `tests/ui`; it works on edited copies of `openingState`.
3. **10c, map:** `src/render`, `tests/render`; piles, flags, overlay; the same way.

Merge in that order, then tune. **Can wait:** the overlay, then meetings about a need, then
the flag. **Cannot wait:** causes and their mending, the piles, the end page.

**Accepted when** the corridor's hashes are unchanged; the grain line's worked example keeps
its quantities; the hash holds across `snapshot` and `restore` with a meeting open and goods
held; each cause, mending and refusal has a test; stock and held goods add up.

## 8. Risks, and three questions
- **Coercion may still win.** Nothing here has been run.
- **Bots change weeks often,** which may read as unexplained. Count it before tuning.
- **Weather can break a promise.** One round of grace covers a late train, not a bank washed out.
- **Job 8 already misses two targets** (careful Harbour 22, four bots 4). Trust must not hide that.
- **One level for a district** can blur owners and labourers; so every cause names its group.
- **No text we read** shows a whole economy where hoarding ended this way (brief 10, "Not
  found"). The game's notes must say so.

For the owner:
1. May a team win if it fed everyone and cut the weeks, but by ordering people about?
   *Answered:* yes. If the orders made the lives of those ordered better, trust comes back
   easily; if they did not, it is hard. The end page says how it was done.
2. In this first hour, must every group's life end better, or may some rows say "as before"?
   *Proposed:* they may, if nobody ends worse. In the campaign everyone must gain.
3. May a meeting turn down a council it does not trust? *Proposed:* no. People come, name
   what must be mended first, and promise nothing.

## Found on 2026-12-30: goodwill is written and never read
Emergency powers lower `goodwill` (`src/sim/enact.ts`) and it grows back at the close of a round, but no rule reads it. So
"the next voluntary call is soured" (DESIGN.md, system 7) is not true in the game yet. This job gives it that effect, or replaces it.
