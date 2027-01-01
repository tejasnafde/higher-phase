# The first game

What changes for the player, in ten lines:

1. The first screen shows one place, one problem people there have, and one thing to press. About 40 words, not 110.
2. The eight figures, six tabs, speeds, forecast and shortage bar are gone at the start. Each arrives once, when the story needs it.
3. The top of the screen is the line itself: four places in a row, yours marked "You", a flag under a place that asks for something.
4. Meera Joshi leads the whole first year. One sentence, one marked control, one visible change. She never blocks.
5. The aim and how far it is stand in one line at the bottom from the first minute. Every round ends with three pictures at most: what you did, what will come of it, what is going wrong and what to do.
6. A decision is a picture of two places and the people in them, not a table. The table is behind "Details".
7. Hours a week, months and "machines" are said first. Shift, round and kit come after the thing has been seen.
8. Minutes and Kits stop being tabs. Plan, Trains, Weeks and Congress appear when first needed.
9. "Show me how" is gone. It pointed Faridabad at a figure in the corner and then said nothing more.
10. One setting, "Show everything", gives an experienced player today's full screen at once.

Pictures: `docs/first-game/a-first-ten-seconds.jpg`, `b-kit-choice.jpg`, `c-end-of-round.jpg`, each with its HTML beside it.
Scenario: Grain for Mumbai. Names in this file are the game's own (`src/shared/scenarios/grain-line.ts`).

## 1. What is wrong today (measured 2027-01-02, merged game, 1920 by 1080)

Words on screen, counted from the running game, in the order Faridabad, Mumbai, Rewari, Punjab:

| Screen | Words today | Limit in year one |
|---|---|---|
| Map at the opening | 111, 119, 110, 110 | 50 |
| Plan | 320, 371, 300, 399 | 60 at first look |
| Trains | 233, 238, 230, 234 | 60 at first look |
| Weeks | 312, 320, 311, 309 | 60 at first look |
| Kits | 458, 464, 463, 463 | 110 (a choice picture) |
| Congress | 204, 209, 203, 203 | 60 at first look |
| Minutes | 148, 145, 147, 133 | 100 (the round report) |

What the guide does today:

- Faridabad: "Show me how" has one step, "Offer steel to a building site", and marks the "3 of 4 ready" figure in the top right corner. Nothing follows. Steel cannot be offered from there.
- Faridabad's "Needs attention" lists only other places' troubles (Sangrur's loading, Mumbai's workers).
- Mumbai is pointed at the Care entry of the build bar, Rewari at Rail with the camera on empty fields, Punjab at a pin reading "Ten loads are scheduled. Eight can leave."
- The secretary's card does not show at the opening: it waits for the task card to go.
- The two acts that decide Faridabad's year are never named: where the kit goes, and that the fitter needs the one seat to Mumbai.

## 2. The first ten seconds

The screen has five things: the line across the top, the map, Meera's card lower left, one goal plate lower right, and between "Menu" and the goal the aim in one line with its progress: "Our aim. Mumbai fed: 2 of 3 trains. Longest week: 84 hours, aim 78." Those two numbers are the two win conditions a player can move in year one. The other five join the line when one of them first fails.

| Delegation | The place | The problem, in her words | The one action |
|---|---|---|---|
| Faridabad | Factory yard, pin "This year's machines, not promised yet" | "Our job: send our machines where they free most hours. Mumbai's women ask first." | See the kitchen |
| Punjab | Grain yard at Sangrur, pin on the third wagon, empty | "Women carry every sack by hand, so one train in three leaves empty." | Lay a track to the yard |
| Mumbai | The lanes by Old mill land, pin on a lane | "Women here work 84 hours a week, most of it unpaid, at home." | Build a creche here |
| Rewari | The single track at its narrowest, two trains facing | "Two trains, one track: one of them waits here every day." | Build a passing place |

Hidden at the start, and when each arrives:

| Hidden | Arrives | With the reason |
|---|---|---|
| Speeds | When the clock first runs (step 3) | "Nothing waits on us. Run the clock faster." |
| The I to IV strip and the word "round" | Round II | Three months have just passed once |
| Draft and "Send 1 change" | Never in year one: one press lays and sends | Shown as "Sent" on the goal plate |
| The eight figures | One at a time, as a flag under the place it is about | A figure appears when it first changes because of you |
| Shortage bar | First round report that has a "Still short" picture | It is that picture, kept |
| Build bar | Only the entry the step uses, then it stays | Mumbai gets Care first, Rewari and Punjab get Rail |
| Forecast | Rewari round III, others year 2 | The first damaged stretch |
| Tabs | See part 5 | |
| "Needs attention" list | Year 2 | Before that, flags under places on the line |

Disagreement with the brief's starting view: I would not keep even a reduced row of figures. A flag under the place ("asks for machines", "third train empty") says the same thing where it happens, and costs three words.

"Show everything" in the Menu turns all of this off. It is on by default once a player has finished one year in any game.

## 3. The guided first year

Rules for every step: one marked control on the real map, one line of 15 words at most, something changes on the map or the line at once. If the player does something else, Meera waits, and her card shrinks to her sign; the step comes back when its condition is still open. Nothing is locked. Steps are conditions on the state, not a sequence, so a step already true is skipped.

The steps name a marked place, the kit, the trains and the people. None depends on a plot, a grid or a number of crews, so they hold when building ground and district borders change. Faridabad builds nothing in year one, and its build bar stays away: its year is where the machines go, whose steel goes first, and which train carries it.

The steps are written as if the traps being closed on another branch are closed: a new building is staffed by itself, the fitter gets his seat, a full train says so before one sends.

Months are said before rounds: April to June (I), July to September (II), October to December (III), January to March (IV).

How each step was checked: **P** played in the running game, **H** run headless against the rules (`src/sim`), **B** the bots make this exact move in those runs, **C** read in code only.

### Faridabad (the owner's delegation)

| Moment | On the screen | Her words | The one action | What visibly changes | How the code knows |
|---|---|---|---|---|---|
| F1 opening, clock stopped | Yard, pin on the kit shop, flag "asks for machines" under Mumbai | "Our job: send our machines where they free most hours. Mumbai's women ask first." | Goal "See the kitchen" | Camera runs down the line to Old mill land | Camera target is the site of a project waiting for a kit (B, P) |
| F2 | The half-built kitchen, card with its people (picture b, one side) | "This kitchen cannot open without our machines." | "Send the machines here". Other plate: "Not yet" | Flag turns to a tick, "machines promised". A crate appears on the kit shop, one part of three filled | Order "The kit of year 1" has `site` set (P, H: accepted) |
| F3 | Yard again, trains standing | "Now the trains run. Three months pass in two minutes." | Goal "Start April to June" | Trains move, months tick, speeds appear | `phase` is `dispatch` (P) |
| F4 round I | A grain train at Sangrur, third wagon empty | "Watch Punjab load: two trains by hand, the third stays empty." | Goal "Follow the grain" | Camera rides with the train to Mumbai | Round number rises (P) |
| Report I | Picture c | none | Goal "Next: July to September" | Clock starts again | Report closed |
| F5 round II | Strip I to IV appears, II lit. Crate two parts filled | "Three months are one round. Nothing waits on us, so run faster." | The speed plate "2" | Trains run faster | `speed` is 2, or round III begins |
| F6 round III | Flag "asks for steel" under Punjab, pin on a roof with bare posts | "Punjab's grain roof has stopped. It needs our steel." | Goal "See the roof", then "Send the steel" or "Not now" | Steel wagon joins the winter train. Red line on the card: "One grain train to Mumbai waits while it is unloaded." | A delivery of steelwork to Punjab exists (P: the ask arrives. H: sent in winter, roof built by July) |
| F7 round IV | Flag "asks for steel" under Mumbai too. The winter train to Mumbai drawn full: machines and fitter | "Mumbai's second kitchen asks for steel. The winter train is full with our machines." | "Send it in April". Other plate: "Details" (Trains) | A steel wagon is drawn on the April train. Flag "steel in April" | A delivery of steelwork to Mumbai starts in round I of year 2 (P: the ask arrives and the slot is taken. C for the April offer) |
| Year report | Three pictures: machines fitted and kitchen open, whose week, what is going wrong | "The kitchen is open. Next year's machines are ours to place again." | Goal "Plan year 2" | Plan tab appears | `phase` is `revision`, round 4 |

Honest costs shown to the player, measured headless: steel sent to Punjab cuts that season's grain to Mumbai from two trainloads to one, and Mumbai misses meals the next year (2.9 against none). Not sending leaves the roof stopped. Meera states both and does not choose.

### Punjab

| Moment | On the screen | Her words | The one action | What visibly changes | How the code knows |
|---|---|---|---|---|---|
| P1 opening | Grain yard, three wagons, one empty, women carrying sacks | "Women carry every sack by hand, so one train in three leaves empty." | Marked ground: "Lay a track to the yard" | Track is drawn, a crew walks to it | A line work at Sangrur exists (B) |
| P2 | Yard | "The trains run now. Watch the third wagon." | Goal "Start April to June" | Trains move | `phase` is `dispatch` |
| Report I | You did: track begun. Still short: 2 of 3 trains | none | Goal "Next: July to September" | | |
| P3 round II | Heaps of grain in the open, a cloud sign | "Grain in the open rots in the rain. Roof it." | Marked ground: "Build a grain roof" | Posts go up | A covered store project exists (B) |
| P4 round III | Roof with bare posts, flag "needs steel" | "The roof has stopped. Faridabad makes steel. Ask them." | "Ask Faridabad for steel" | Flag "asked" under Faridabad | `asks` on the project names Faridabad (B, H) |
| P5 round IV | Harvest workers on Rewari's platform | "Harvest is next. The workers come by train, so keep their seats." | Goal "See the harvest train" | Camera to the train, seats filled | Round 4 begins (C) |
| Year report | Three pictures | "Mumbai got two trains in three. Next year, a loading station." | Goal "Plan year 2" | Plan tab, and the loading station enters the build bar | `phase` is `revision` |

### Mumbai

| Moment | On the screen | Her words | The one action | What visibly changes | How the code knows |
|---|---|---|---|---|---|
| M1 opening | Lanes, women at stoves and with children | "Women here work 84 hours a week, most of it unpaid, at home." | Marked ground: "Build a creche here" | Walls rise, men of the lanes walk to the site | A creche project exists (C; guide today. B for Rewari's creche, built in one round) |
| M2 | Lanes | "It takes three months. Start the clock." | Goal "Start April to June" | Clock runs | `phase` is `dispatch` |
| Report I | You did: creche built. Who it helps: shown as room, not yet hours | none | Goal "Next" | | |
| M3 round II | Creche open, children walking in, the women's week as blocks | "The creche is open. These women work six hours a week less." | Goal "See their week" | The week picture opens with the freed blocks lit. Weeks tab appears | The creche is staffed and a rota line moved (C. Staffed by itself once the trap is closed) |
| M4 round II | Old mill land, marked | "Cooking is the longest unpaid work. Build one kitchen for the lanes." | Marked ground: "Build a common kitchen" | Hall rises | A common kitchen project exists (B, at the opening) |
| M5 round III | Kitchen stopped, a crate outline, flag "asks for machines" | "The kitchen waits for Faridabad's machines. They know we asked." | Goal "See Faridabad" | Camera to the kit shop, crate parts shown | Project stalled for a kit (H) |
| Year report | Three pictures | "When the kitchen opens, we decide who cooks there." | Goal "Plan year 2" | Plan and Weeks tabs | `phase` is `revision` |

### Rewari

| Moment | On the screen | Her words | The one action | What visibly changes | How the code knows |
|---|---|---|---|---|---|
| R1 opening | The narrowest stretch, two trains facing each other | "Two trains, one track: one of them waits here every day." | Marked ground: "Build a passing place" | Second track is staked out, a crew arrives | A passing loop project exists (C; guide today) |
| R2 | Junction | "It takes six months. Start the clock." | Goal "Start April to June" | Trains run, one waits at the stretch | `phase` is `dispatch` |
| Report I | You did: passing place begun. Still short: one train waited | none | Goal "Next" | | |
| R3 round II | Trains table appears, showing only this stretch | "Until it is built, one train goes first. Choose which." | Two plates: "Grain first", "Steel first" | The other train is drawn waiting | Route or service of one train changed (B: the Rewari bot reroutes steel. C for the plates) |
| R4 round III | Forecast arrives, a washed-out stretch in red | "Rain took this stretch. Repair it before winter trains." | Marked ground: "Repair" | Crew on the stretch | A repair work exists (C) |
| R5 round IV | Platform, fitter and instructor, one seat | "Faridabad's fitter and instructor want one seat. Faridabad must choose." | Goal "See the seat" | Camera to the train | Round IV alert for the seat exists (P) |
| Year report | Three pictures | "Every train that waited was grain Mumbai did not get." | Goal "Plan year 2" | Plan tab | `phase` is `revision` |

## 4. Cause and effect, and the round report

During a round the player watches four things, all on the map: wagons on the line (full, empty, waiting), crews walking to a site, a building rising in thirds, a flag changing under a place. Nothing is reported that was not drawn first.

The report (picture c) has three tiles at most, always in this order, and a tile with nothing to say is left out:

- **You did**: the act, as its picture, and what happens to it next.
- **What came of it** ("What will come of it" while it is still a promise): one group of people, their week or their meals before and after.
- **Going wrong**: the worst open trouble, where it is, why, and what to do about it. Red. If nothing can be done from your place, it says so.

Anything that waits on the player comes first and takes the red tile, with the press that mends it on the tile: "The kitchen waits for our fitter. Send the fitter." In the owner's own game that kitchen waited seven rounds and no screen said so. A thing the player built that stands unused is named the same way in the round it happens. The year report is the same three tiles for the year, then the aim line with what moved.

With bots only, the clock stops while the report is up (the UI sends `setSpeed` 0, then the old speed). With other people in the lobby it does not stop, and the report sits as a strip over the map for 20 seconds.

## 5. The six tables

Each table answers one question. Its first look is one picture and one decision. The full table of today is behind "Details" on the same screen.

| Table | Its one question | First look | First appears | Verdict |
|---|---|---|---|---|
| Plan | What do we build and send this year? | The line with this year's promises as wagons. One plate: "Change a promise" | Start of year 2 | Keep |
| Trains | Which train goes first? | One stretch, the trains that want it, two plates | Rewari round II. Others when a load of theirs first waits | Keep |
| Weeks | Whose week is longest, and who takes the hours? | One group's week as blocks, paid and unpaid. One plate: "Move these hours" | Mumbai round II, others at the year report | Keep |
| Kits | Who gets the machines? | Picture b | Never a tab | Remove as a tab. It is a decision on the map, opened from the kit shop or a flag |
| Congress | What do we ask of the others, and what do they ask of us? | Four places, one ask each, "Agree" or "Speak against" | When the Congress first meets (year 2, round IV) | Keep, hidden until then |
| Minutes | What happened? | The round report | Never a tab | Fold into the report. Old reports open from the months in the top left |

The kit choice (picture b): two places side by side, each with a view of the real site, the people by what they do, their week before and after in hours with the freed hours as lamp-coloured blocks, what it does to the grain trains, and in red who pays for it. One plate on each side. Below: "The other place waits one year."

## 6. Words

Plain words first. Ours arrive after the thing is seen:

| Our word | Said first as | Our word arrives |
|---|---|---|
| kit | this year's machines | Year 2, on the crate: "One set of machines is a kit" |
| shift | hours a week (a shift is six) | Weeks, "Details" |
| round | the months by name | Round II, with the strip |
| load | a trainload, a train | Trains, "Details" |
| share | not used in year one | Plan, "Details" |
| siding | a track to the yard | After it is built, as its label |
| railhead | loading station | Dropped. "Loading station" everywhere |
| passing loop | passing place | Dropped |
| covered store | grain roof | Dropped in speech, kept as the building's label |
| the Schedule | what Punjab promised Mumbai | Plan |
| Works, Plain, Harbour, Junction | Faridabad, Punjab, Mumbai, Rewari | Dropped for players |
| revision, dispatch | not said | Never. "Plan" and the months |
| adopt, draft | "Sent" | Year 2, when a draft can hold two changes |

Every string a new player meets in year one, in order, is the "Her words" and "The one action" columns of part 3, plus these shared ones: "You", "Menu", "Year 1", the four month names, "Next:", "Not yet", "Not now", "Details", "Sent", "Our aim", "Mumbai fed", "Longest week", "You did", "What came of it", "Going wrong", "hours of work a week", "hours freed", "asks for machines", "asks for steel", "machines promised", "third train empty". Counted from part 3 (her words and the quoted plates, report tiles not counted): Faridabad reads 119 words in the whole year, Punjab 92, Mumbai 84, Rewari 77. Today one look at Kits is 458.

People are named by what they do: "women who carry the sacks", "men who fill the sacks", "women who cook at home", "men who staff it", "our fitter", "our instructor".

## 7. Budget and proof

| Screen | Today | Design, as drawn | Limit |
|---|---|---|---|
| Faridabad's first screen | 111 | 51 | 50 |
| The kit choice | 458 | 111 | 110 |
| End of a round (Minutes today) | 148 | 97 | 100 |
| A table's first look | 204 to 464 | not drawn | 60 |

Every count includes the line at the top (about 10 words) and the aim (11). The first drafts were 37, 96 and 73. The aim line and "what to do" cost the difference, and I think they are worth it. The first screen and the choice are each one word over their limit.

The test: a reader with no context gets one picture and must say what they are trying to do, for whom, and what they would press. I ran it with a small model (haiku) given one image and nothing else, a fresh reader each time: four rounds for (a), two for (b), three for (c).

| Picture | Round 1 | Round 2 | Round 3 (and 4 for a) |
|---|---|---|---|
| a, first ten seconds | Press and place right. Aim: "cannot tell for sure", then guessed right. Asked what machines and the flag mean | Same. Named Mumbai's women | Named the job from her line. "For whom": cannot tell, so the women went back into her line. Round 4: job, the women and the press right, still "cannot tell for certain" |
| b, kit choice | Choice, gains and costs right. Wrong on who I am: took Faridabad for one of the places asking | Choice and costs right. "Presumably Faridabad's planner" | not rerun |
| c, end of round | Act, gain, shortage and press right | Read the gain as already won. Could not say how far the aim was | All five answers right, with the gain "projected" and "nothing for you to do yet" |

What failed and what I changed: (a) her line first stated a fact, not a job, so it now starts "Our job". (b) the title did not say whose machines, so it now says "We made one set of machines. Who gets it this year?" (c) the gain read as done, so the tile is headed "What will come of it" and says "Not yet", and the aim got its target ("aim 78").

Still open: no reader of (a) was certain of the aim from the picture alone, though each named the right press. Every reader asked what "machines" are. A picture of the machines in the kitchen belongs in step F2, and is not drawn. The lamp-coloured blocks were not understood without the words "hours freed".

## 8. Rules checked, and what needs a change

No step needs a change to the rules in `src/sim`. Checked against them:

- A kit can go only to a site with a building that waits for one. Sending it to Sangrur in year one is refused ("notPossible") in all four seasons.
- A kit sent to Old mill land is accepted in round I. If never sent, it is lost to that year.
- The kit arrives in winter and then waits for its fitter. Setting the instructor's winter travel to none gives the fitter the seat: kitchen built at the start of year 2.
- Steel offered to Punjab is accepted in any season, asked or not. Each time it displaces one grain trainload.
- The opened kitchen does not shorten anyone's week by itself. Mumbai must move the hours.

Changes outside the rules that the design needs:

| Step | Needs | Kind |
|---|---|---|
| F2, picture b with two sides | The Punjab bot builds a grain roof, never a loading station, so alone against bots only Mumbai asks. Two sides appear with a person as Punjab, or if the bot starts a station | Bot, or none |
| F6 | One press to answer an ask with a single delivery. Today "Offer a delivery" repeats every year | UI |
| Fitter | The fitter rides with the machines (trap being closed). Until then the report must say "waits for our fitter" with a press that clears the instructor's seat. Checked: that act opens the kitchen at the start of year 2 | Trap branch, then none |
| F7 | One press to offer a delivery that starts in a later season | UI |
| M3 | A new creche is staffed by itself (trap being closed). Today it stands idle until the player finds the Weeks table | Trap branch |
| Year 2 | The Mumbai bot did not move cooking hours to the kitchen in two rounds. If it never does, "Who it helps" stays a promise | Bot |
| Reports | Clock stops during a report when playing with bots | UI (`setSpeed`) |

## 9. Not checked

- The Punjab, Mumbai and Rewari scripts were not played step by step. Steps marked C rest on reading the code.
- Whether Mumbai has the masonry for a creche and a kitchen in the same year.
- What the school loses when the instructor stays home one winter.
- Years 2 to 4, the Congress, and games with more than one person.
- Controller and keyboard paths for the new plates.
- The picture test used a model, not a person who has never played.
- No first look of Plan, Trains, Weeks or Congress was drawn or tested.

## 10. New or changed rules for `docs/UI.md`

1. In year one a screen shows at most 40 words on the map, 100 on a choice, 70 on a report, 60 on a table's first look. "Show everything" lifts this.
2. Nothing appears before it is needed. Each control, figure and tab has a named moment of arrival, and arrives once with one sentence.
3. The adviser speaks one line of 15 words at most, names the people it is for, and marks one control.
4. The adviser never locks a control and never repeats a step the state already satisfies.
5. In year one, one press both lays and sends. The draft arrives in year 2.
6. The top of the map is the line: the four places in travel order, yours marked "You", one flag at most under each.
7. A choice between places is drawn as the places side by side, with people, their week before and after in hours, and who pays in red. Never as a table.
8. A round ends with three pictures at most: you did, what came of it, going wrong and what to do. What waits on the player comes first.
9. A table's first look is one picture and one decision. The full table is behind "Details".
10. Hours a week before shifts, month names before rounds, "machines" before "kit". Our own word arrives as a label on a thing already seen.
11. People are named by what they do, never by a category alone.
12. Every cost of a choice is shown beside its gain, with the same weight, before the press.
13. The aim and its progress stand in one line on the map screen at all times.
14. Nothing the player built may stand unused, and nothing may wait on the player, without the screen saying so in the same round.
