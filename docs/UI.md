# The language of the screens

One rule book for every screen and every agent. It replaces `docs/copy/LOOK.md`,
which now only records what was checked on 2026-12-30. Words follow
`docs/COPY.md`. The working parts are in `src/ui/controls.ts`, `pictograms.ts`
and `guide.ts`, and the parts of a side panel in `views/sides.ts`; `dev/ui.html` shows each
one in each state, and `dev/panels.html?p=shortage` one panel on a real game. Use those, and do not
draw a control by hand. Sources stand in brackets: "owner" is the owner's own
word, A and B with a number are the parts of `docs/research/26-interface.md`,
where the links are, as is C. We take principles from other games, never an asset or a
layout.

## The player knows nothing
This holds for the whole game, not for some screens [owner]. No player knows
railways, this setting or our systems. So:
- plain words first, and a name of ours only after the screen has shown the thing;
- explain a thing when it starts to matter, where it matters, and not before [B1];
- what a stranger cannot act on yet is not in the first look.

## Rules
1. **One question for each screen**, and one **goal**: the arrow-shaped button in
   the lower right corner (Start, Ready, Send 2 changes). After five seconds a
   stranger can say what they are trying to do and what they would press [B rule 2].
2. **The way out is always lower left**: Close, Back, or Menu on the map. Escape
   and the controller's back button do the same [B5].
3. **Three things never look alike** [A2, A rule 5]. A button that *does*
   something is a plate with a dark edge below. A button that *goes* somewhere is a
   plate with a cut corner, no edge, and a small arrow where there is room.
   Information has no plate at all.
4. **One control for each kind of choice** [owner; B4, B rule 5]. Two to five named
   things: all in sight. Six or more: a list. Yes or no: a switch. Only an amount
   has a minus and a plus, with the amount between them.
5. **Symbol, number, word, together** [A2, B3]. The word goes only where the same
   row is repeated and its label is already on the screen. Hover is never the only
   way to learn a symbol. At most four new symbols at a time.
6. **Repeat a sign to say how many, and add the number.** Up to six. Never enlarge
   a sign to mean more [B3, Neurath 1936]. A part is a sign cut short.
7. **A panel reads from top to bottom** [A1]: its name and its plain kind ("Grain market yard, Sangrur", "Grain
   market"); its picture
   beside *one* large number; two or three labelled bars; goods in, arrow, goods
   out; what can be done. No explanatory sentence.
8. **One level of Details, never a third** [B4]. Details stands lower right in a
   panel and beside the way out on a menu.
9. **An action stands beside the number it changes, and shows it before and after**:
   2, arrow, 5 [A5, B2, B rule 1]. The work and the time it
   takes stand under it, each with its word; the goods it needs are in the hint line
   [B6]. On the map the ghost shows the same.
10. **Choose the action, then the place** [A6]. An entry of the bottom bar is a
    lens: it lights the ground where that can stand and folds away what fits
    nowhere. Pointing at a place first and then choosing stays the way back.
11. **One list, "Needs attention", three lines at most.** Every line opens the place
    to act [A4]. A warning without a way is not shown.
12. **One voice at a time.** The card "what to do now" has one action and its place.
    "Show me how" marks the one control to press, on the map, in the bar or inside
    a panel; "Why" gives one short reason. Both are optional [A4, B1]. While it is up
    the secretary waits. It never blocks anything else [B1].
13. **Every term has one short card** [A3]. Point at it, move the focus to it, or
    press the button that the bar names. A dotted line marks a term. The card leads
    with the symbol.
14. **No meaning by colour alone** [B3, XAG 103]. Trouble has the triangle as well as
    red, sound has the tick as well as green.
15. **Mouse, keys and controller reach the same things** [B5, XAG 112]. Each control
    has an `id` and an `x, y`. A control that cannot be used says why. An empty panel
    says what is missing and what to do [A rule 10].
16. **No false precision.** At first look a week is rounded to half a shift. The exact
    figure is in Details, and a number the player sets is never rounded.
17. **A hint is one short sentence**, like "Opens this group's working week."
18. **The full tables are tabs** [C]. One row under the strip, on the map and on every
    table, in one order: plan, trains, weeks, kits, Congress, minutes. Each tab has a
    symbol, a word and its key, 1 to 6. The same tab, the same key, or Escape
    closes the table. Only one is open. A controller opens the tables from the radial
    menu and turns them with its shoulders. A table is as wide as its matter: where that leaves the map
    in sight, a click on the map goes there.
19. **A number on a tab means something there waits for this player**, with the triangle,
    and the hint says what. A tab without work has no number.
20. **A shortage is drawn as a chain**: the cause on the left in red, the people on the
    right in a frame, each link a symbol, a number and a word. Three to five links.

21. **Trains are shown on the ground they cover.** The places stand in a row; each line between
    two of them shows its room in wagons, taken and free, and is red with the triangle when it is full. Under it
    each train lies over its own stretch with what it carries, and moves along it while the round
    runs. One round is in sight, I to IV. The train that is chosen has its card at the right:
    its loads round by round, then when it leaves, who goes first, whether it runs, its route. A
    load is picked up in one round and put down in another, and the picture turns to the round
    it hangs over, with the room there before and after. No drawing that only a railway worker
    can read: the graph of slanted lines is gone.
22. **A page starts where one acts, not where nothing changes.** A vote starts on the first proposal. A cell
    that is not to be the start has `later`.

## States
| State | Look |
|---|---|
| Rest | Does: plate, 3 px edge below. Goes: plate, cut corner |
| Pointed at, or focus | A 4 px ring outside the plate: ink on paper, chalk on the night bar. The same for mouse, keys and controller |
| Pressed | The plate sinks onto its edge |
| Chosen | Ink and paper change places, no edge, a tick |
| Cannot be used | Dashed outline, no fill |

A sign takes the ink of its plate (`currentColor`), and what is cut out of it takes the
ground of its plate (`--under`). A plate that changes its ground sets `--under` in the same
rule. Nothing else may colour a sign: `tests/ui/hover.test.ts` reads the style sheet for
it. A tooltip opens only after the pointer has moved, and stays while the
pointer crosses the gap to it.

## Four sizes
The unit `--u` is one pixel in a window of 1280 by 720 and grows with the window.
At 1920 by 1080 it is 1.5. Research asks for three sizes [B4]; the fourth is kept
because units under numbers would otherwise shout as loud as the numbers.

| Size | at 720p | at 1080p | Large, 1080p | Job |
|---|---|---|---|---|
| Title | 38 | 57 | 65 | What screen this is, or the one number of a panel |
| Heading | 24 | 36 | 41 | Names and numbers |
| Body | 19 | 28 | 33 | Sentences and the words on plates |
| Small | 16 | 24 | 27 | Units and labels. Never a sentence one must read |

The least allowed is 18 px at 1080p on a desk and 26 px on a television [B4, XAG
101]. Small passes the first always, and the second from Large on, which is the
television setting. **Check at 1280 by 720:** 18 px at 1080p is 12 px there and 26
is 17.4, so nothing may be set under 16. `tests/ui/language.test.ts` reads the
style sheet for it, and `tests/ui/pages.test.ts` checks each pair of ink and
ground for 4.5 to 1 [B4, XAG 102].

**The player sets a size over all of this:** Small 0.9, Normal 1, Large 1.15, Very
large 1.3 (`--size`). Every new screen is looked at with Small and Very large at 1280
by 720. Two things grow less, because they would not fit:
- the head, the tabs and the foot stay as at Normal (`--b`);
- the plan, the trains and the working week stop at 1.08. Setup stops at 1.1.

At Small in a window of 720 lines the least text is 14 px. That is the player's choice.

## Colours
| Colour | Meaning, and nothing else |
|---|---|
| Ink, paper, chalk, night | Everything that has no other meaning. The goal is chalk on night |
| Slate | A plate on the night bar |
| Red | Bad or compulsory: short, late, broken, by order, a longer week [A2] |
| Lamp yellow | Hours that are people's own |
| Green | Sound: a council, something that works. Always with its tick |

**Colours for the colour-blind** are made right for everyone; there is no mode. Each
pair that says different things lies more than 12 apart (CIEDE2000) for full sight and
for the three common kinds of colour blindness. `tests/ui/sight.test.ts` checks it.
Before, the lowest were: green and teal marks 4.1, red and green overlays 7.1, red and
green words 9.6. Shape or word still says it first.

No rounded cards, soft gradients, shadows, uppercase tracked labels, or symbols
that carry no meaning.

## Components
| Name | In code | Use |
|---|---|---|
| Plate | `press` | An action |
| Way | `press` with `goes` | Opens another place |
| Goal | `goal` | The one main action, lower right |
| Main plate | `press` with kind `main` | The one thing a side panel is for, lower right |
| Way out | `away` | Back, Close, lower left |
| Picks | `picks` | Two to five named things |
| List | `lister` | Six or more named things |
| Switch | `toggle` | Yes or no |
| Amount | `amount` | A number that goes up and down |
| Figure | `figure` | Symbol, number, word |
| Repeated | `repeated` | Up to six, drawn as that many signs |
| Before and after | `becomes` | What a choice would change |
| Stamp | `tag` | A state, red or green. Never pressed |
| What to do now | `task`, `guide.ts` | One step, Show me how, Why |
| Needs attention | `attention` in `guide.ts` | Up to three ways to where it hurts |
| First look | `views/place.ts` | The panel of rule 7 |
| Lens | `buildPanel` in `views/build.ts` | What an entry of the bar offers |
| Side panel | `side`, `head`, `part`, `row`, `fact`, `trouble`, `ends` in `views/sides.ts` | Every side panel is made of these |
| Remedy | `remedyTiles` in `views/remedies.ts` | What can be done: what it changes, before and after, and what it costs |
| Tab | `views/tabs.ts` | Rule 18 |
| Railway of a round | `timetableSheet` in `views/timetable.ts` | Rule 21 |
| Table of choices | `comparison` in `views/congress.ts` | A decision between whole proposals: "No change" is the first column, then each proposal. What one can do and what is proposed stand above the figures |
| Card of a term | `tips.ts` | Rule 13 |

## The way to a game
Title, New game, Scenarios, Choose your place, and with friends the room.
Back is one step each time and keeps what was chosen. The title names no scenario.
What is said of a scenario is read from its definition (`src/ui/scenario-facts.ts`).
Its picture is `src/ui/pictures/<key>.jpg`, taken from our own map without the
names, which can change: `dev/map.html?shot=region` at 1280 by 572 (add
`&scenario=corridor` for one without ground), with the material of the mesh called
`names` made invisible from the console. Until a scenario has a picture, its railway
is drawn. Why it is so: `docs/research/27-menus.md`.
Which scenarios are offered is the list in `src/offered.ts`. One alone has no list:
its words stand beside the picture. From two on the list is at the left.

| Screen | Words | Picture |
|---|---|---|
| Title, no save | 8 | `docs/copy/menu-title.jpg` |
| New game | 27 | `docs/copy/menu-new.jpg` |
| Scenarios | 54, of them 36 the premise | `docs/copy/menu-scenarios.jpg`; with twenty made-up ones `menu-scenarios-twenty.jpg` |
| Choose your place | 41 | `docs/copy/menu-setup.jpg` |
| The same, with friends | 53 | `docs/copy/menu-setup-friends.jpg` |

## Saving
The game saves by itself as a round opens, before any train runs, and once more when
the player leaves it or closes the window (`src/ui/autosave.ts`). Making a save costs
5 to 8 ms, so it waits for a quiet frame, half a second at most. "Saved" stands in the
hint line for 2.5 s and never takes the place of another notice. In a room only the
host's machine saves. **Load** keeps "Saved by you" apart from "Saved automatically".
Leaving the same round again replaces the last save of leaving it.
Only an automatic save is ever dropped, and only after the newer one is written.
When there is no room the screen says so once and the game goes on.

All saves are in localStorage: 42 KB at the opening, 126 KB after 16 rounds, the last
ten together 1.1 MB of about 5 MB, 0.1 to 0.2 ms to write (bots only, Chromium,
2027-01-02). In the running game the first write of a session took 5 ms, those after it
0.2 to 2.7 ms. It stays here because a write must also be done before a window closes,
which IndexedDB cannot promise. Measure again when a game grows past 30 rounds or 300 KB for one save.

## Settings and the menu of a game
**Settings** are one screen, the same from the title and from a game: five tabs, Game,
Display, Sound, Controls and Accessibility (`src/ui/views/settings.ts`). What a line
sets stands on the left, its control on the right. Each tab has its own reset, which
asks once. Rules for a new setting:
1. It does something on this machine now, or it is not shown. So "Window" stands only in
   the packaged game, and the controller's buttons only when one is connected.
2. It is read back by itself (`readEach` in `src/ui/settings.ts`): a broken value costs
   only itself.
3. It belongs to one tab in `OF_TAB`, or the reset misses it.

**Keys:** press an action, then the new key. If another action has that key, the two
change places, and the screen says so. Enter, Escape, Tab, the arrows and the numbers
are fixed, so nobody can lock himself out. Names are those of a keyboard from the
United States.

**The menu of a game** holds Resume, Save, Load, Settings, Main menu and, on the desktop,
Quit. Nothing else goes in: the tables are tabs and the forecast is in the bar. Alone,
the game stands still while the menu or what it opened is open, then goes on as it was.
With friends it runs on, and the menu says so. Leaving asks only if something would be
lost. In every such question the safe answer is lit first.

**F8** saves a report, in the browser as on the desktop. In a test version (`RECORDING.md`) **F9** shows the figures of
`src/monitor`, for us and not for players, so nothing on a screen names it, and the title page says in one line that games are recorded.

## Every use of `setting()` today, and what it becomes
Done on 2027-01-02, every row.

| Where | Setting | Becomes |
|---|---|---|
| menus | Your line | Picks, under Details (done) |
| menus | Volume, music, effects | Amount (done) |
| menus | Size, map quality | Picks (done) |
| menus | Animation, adviser | Switch (done) |
| menus | Save automatically, Keep | Picks (done) |
| menus | Your name | A field to type in (done) |
| plan | Year | Picks (done) |
| asks | Leaves in the | Picks |
| asks | On a shared line (goes first or waits) | Picks |
| asks | This year (runs or not) | Switch |
| asks | Route | Picks; list from six |
| panels: shortage | Shortage 1 of n | List, each with its symbol |
| panels: order, goods | Round I to IV | Amount, one for each round |
| panels: order | Good | Picks with symbols; list from six |
| panels: order | Train | List |
| panels: party | Who goes | List |
| panels: power | Where; who takes over the work after | Picks |
| panels: power | How much | Amount |
| panels: power | Last round in force | List of rounds |
| spare | Each thing that can be spared | Amount |
| things: building | Used for | Picks (done in the first look) |
| things: project | Crews of each group | Amount |
| things: project | Work begins (at once, later) | Picks |
| things: project | Gets goods and crews (before the others, after them) | Picks |
| build | Crews of each group | Amount |
| build | Work starts | Picks |
| kits | How it is fitted; who holds it | Picks |
| kits | It travels by | List |
| weeks | Crews at each place; crews sent to class | Amount |
| weeks | Most paid shifts a week | Amount |
| congress | The order (ends, continues) | Picks |
| congress | If it is missed | Picks, one below the other |
| congress | What is measured | List |
| congress | The kit goes to; how it is fitted; who holds it | Picks |
| congress | Round I to IV; how much; it will change by | Amount |
| congress | In return; to; in | Picks; list from six |
| congress | By the end of | List of rounds |
| congress | The line | Picks |
| congress | Without harm to | List |
| congress | It says the order will | Picks |

## Symbols
Drawn from scratch on a 48 by 48 sheet, one ink with the ground cut out, no
stroke thinner than 2.5, and at most three things in one picture [A2]. It must read at 24 px and hold at 96. **Bold** is still
to draw; the name after it says what the picture is.

- **Goods**: grain (ear), seed (shoot), meals (bowl), machine kit (wheel in a
  crate), steel (beams), brick and block (courses), crop in the ground (fields),
  freight (open wagon), passengers (coach), trained crew (wheel on the chest),
  water (drop), carbon or freight budget (chimney and smoke).
- **Buildings**: railhead (silo over a wagon), covered store (shed), open plinth
  (sacks on a slab), common kitchen (bowl), canteen (plate), creche (adult and
  child), housing (homes), lined watercourse (fields), school workshop
  (blackboard), jig shop (wheel), works (chimney and saw roof), recharge well
  (well head), siding and passing loop (second track), **second
  track**, **bridge**, dock (crane), clinic, power, mine.
- **People**: women, men, delegations (a table), track gang, unloading crew, care,
  field crew (hoe), train crew (cap and lamp), fitter (spanner),
  instructor (pointer), household with land, landless labourer,
  seasonal worker (bundle), worker of the informal settlements.
- **Work**: work at home, shifts (clock), lay track, take down (pick), class
  (blackboard), cook (bowl), **sow**, harvest (sickle blade in wheat),
  **weigh**, **load by hand** and **unload by hand** (sack up, sack down), **cover
  the stacks**, **repair**.
- **Ways to work**, the same wherever travel is shown, on the map and off it: on foot
  (a stride), by cycle, by bus (from the front), by train (from the front, rails under it).
  Each goes with its minutes, and a way nobody can take has a cross over it. A train or a
  bus that carries more people than it has places for is **packed**: the same front with
  heads filling it, and how full it is as a percentage, set on the line itself. The map
  draws them in `src/render/place/marks.ts`.
- **Trains**: one wagon for its load: grain, kit, goods, coach. **Mixed train**,
  **local train**.
- **Alerts**: short (triangle), stopped (octagon), weather (cloud), request
  (speech), by order (stamp), train held (stopped over wagon), **full** (wagon
  heaped over), idle (wheel with a bar), limit (drop at a line), line
  closed, **armed band**.
- **Actions**: back, done, comes in, goes out, send a request, build (the
  building), take down, sign, vote (paper into a box), appeal, **propose**, pause,
  **move**, limit, **rest**.
- **Outside a game**: time to play (hourglass, because the clock means shifts),
  years (calendar), players (two heads at a table), the whole world (globe).
- **Time and weather**: round (a quarter of a disc), rain, heat, fog,
  flood on the line.

## Before you call a screen done
Take a screenshot at 1280 by 720. Look at it for five seconds. Write down the
first three things the eye lands on, what one is trying to do here, and what one
would press. If that is not the goal or the task, change the screen, not the text.
Then look at it in grey.
