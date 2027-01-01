# 26. Interface design: what to take from strategy games

Two research reports, 2027-01-01. Sources are linked; each report ends with what it could not confirm.

# Part A. Hearts of Iron 4, Victoria 3 and Crusader Kings 3

**Sources.** The Paradox forum and wikis blocked automated reading. I read diaries #29, #30, #31 and #61 as full text from Steam's news API; the links below are that API's own post links. Panel descriptions come from screenshots I viewed. The Victoria 3 (V3) ones are pre-release ("WIP"), and the HOI4 ones are from a 2021 guide.

## 1. Panels
**V3 building (Glassworks), [diary #29](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4224939931828485137)**
1. Name, then type and place ("Building in Kanto").
2. Tabs: Information, Workforce, Modifiers.
3. Picture beside one large number (productivity) with its rank.
4. Level with minus and plus, next to two labelled bars: employment, cash.
5. Production methods: four icons, no words.
6. Process: inputs, arrow, outputs, each as icon, amount, money.
7. Weekly balance.

**V3 state, Buildings tab (same diary)**
1. Name, then four tabs: Overview, Buildings, Population, Information.
2. Sections: Urban, Resource, Agriculture.
3. Picture tiles with a short name, "1/13", earnings and a bar. Unbuilt options are dimmed with a plus.
4. Footer: peasants, and a tick for qualifications.

**HOI4 division designer, [EIP guide](https://eip.gg/hoi4/guides/division-designer/)**
- Left: a grid of unit symbols, with plus for a free slot and a padlock for a locked one.
- Right: about 30 stats in three typed columns, then terrain pictures with small boot, sword and shield marks.
- Bottom: actions and cost.
- My judgement: copy the grid, not the stat sheet.

There are no explanatory sentences in any of the three.

**Rule:** Do name, one key number, bars, then picture tiles, because the player sees state and options before reading.

## 2. Icons
From [diary #30](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4237325463671854588):
- **Goods and buildings:** detailed mini illustrations.
- **Mechanics and stats:** few colours and a strong silhouette, because they appear small and in many places.
- **Learning:** the team admits players may not remember the colour codes at once and hopes they become familiar.
- **Buttons:** navigation and action buttons use different shades; action buttons also get a gold border.

Other findings:
- HOI4's artist allows [at most three things in one icon](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4589754330728363884).
- V3 reserves red and green for bad and good. It [removed them from market balance](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4613399405940606179) because players chased green when a shortage could be intentional.
- In running text, the icon sits before the coloured term ("£ Money"), and the term opens a tooltip.

**Rule:** Do pair each icon with its word wherever it is introduced, because symbols alone are not learned at once.

## 3. Nested tooltips
- **How:** coloured terms open further tooltips. V3 offers [three lock modes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4224939931828485137): mouse tendency, timer, action.
- **Solved:** the first tooltip holds only the essentials.
- **Worse:** tooltips closed by accident, so V3 [changed their positioning](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-74-ux-improvements). One critic says they explain things [without letting you act](https://streamsofconsciousness.blog/2025/02/24/victoria-3-has-the-worst-ui-ive-ever-seen/).
- **Controller:** CK3 console [rejected a virtual mouse](https://www.paradoxinteractive.com/games/crusader-kings-iii/news/ck3-console-dev-diary-3-uiux-and-controls) in favour of D-pad navigation, radial menus and on-screen prompts. Nested tooltips need a mode [summoned by holding the left stick](https://thesixthaxis.com/2022/03/29/crusader-kings-3-console-review), which the reviewer calls "hidden".

**Rule:** Do give terms one short card with a link to act, opened by hover or a visible button, because hover does not exist on a controller.

## 4. What to do next
- **HOI4:** alert icons [jump to the panel that fixes the problem](https://www.gamepressure.com/heartsofiron4/interface/z78eb8).
- **V3 Current Situation:** lists pressing issues and opportunities; [clicking one lets you decide directly](https://www.gamepressure.com/victoria-3/game-interface/z210557). Pinned lists sit at the right.
- **V3 journal:** [goals, looming disasters, progress bars, timeouts](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4237326104320072109). Events wait in the outliner and on the map instead of popping up.
- **V3 tutorial:** each task has [up to two optional lessons](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-51-tutorials). "Tell me How" highlights the buttons; "Tell me Why" gives the reasoning.
- **CK3:** cut a [67-box tutorial to about a third](https://gamedeveloper.com/design/deep-dive-refreshing-the-crusader-kings-iii-tutorial-mode-through-optimized-ux).

**Rule:** Do keep one short list where every line opens the place to act, because a warning without a route is more reading.

## 5. What is bad
These are individual opinions, not usability data.
- V3: [too many clickthroughs](https://steamcommunity.com/app/529340/discussions/0/3782499798638364851), information separated from its action, and priorities such as unemployment buried.
- V3: [scrolling for what once fit one screen](https://steamcommunity.com/app/529340/discussions/0/3826410479325621800), and menus that contradict each other.
- V3's own fix: [about half the notifications cut](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-74-ux-improvements) for most countries.
- HOI4: one reviewer found actions ["clunky, out of place or unintuitive"](https://www.gamespew.com/2016/06/hearts-iron-iv-review/).

**Rule:** Do put the action beside the number it changes, because separating them is a recurring V3 complaint.

## 6. Map modes and lenses
From [diary #29](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4224939931828485137):
- Five round lens buttons sit at bottom centre; each brings its own map mode.
- The flow: choose Production, the Resources tab, then Iron Mines. The map colours, and a list shows each state with capacity and cost. Unavailable options are folded away.
- Most information panels switch the map mode when opened.
- Right-click is the reverse: pick the thing, then the action.

**Rule:** Do "choose action, then place" from a bottom bar, because the map then shows where it is possible.

## Ten rules, ranked
1. Replace panel prose with name, key number, bars and tiles.
2. Put each action beside its number.
3. Keep one "needs attention" list that jumps to the fix.
4. Use a bottom lens bar: action first, then place.
5. Make buttons look unlike information, and "go" unlike "do".
6. Give each term one short card, reachable by controller.
7. Draw flat silhouettes, at most three elements, with a word beside them.
8. Keep red for "bad" only. With one red, mark "good" by shape or sign.
9. Offer optional How and Why on real tasks.
10. Make empty panels say what is missing, why, and what to do.

The second half of 8 and the controller part of 6 are my adaptations.

## Not confirmed
- HOI4's state window layout and alert colours: no readable source.
- CK3 diary #16 on lock modes: seen only in search excerpts.
- A Victoria 3 console edition: one search found none.
- Exact icon sizes, and any recorded talk by a Paradox UX designer.
- Whether current V3 panels still match the 2022 screenshots.

No repo files were changed.

# Part B. Game design and interface principles

**Six findings, then ten ranked rules.** I read the tutorial study, the Isotype book passages, the pictograph study's conclusions and the Xbox guidelines directly. Most of the other pages I read through a fetch tool's summary.

## 1. Onboarding
- A study of 45,000+ players found that tutorials helped only the most complex of three games. In-context teaching gave 29% more play time there, against 12% out of context. Restricting player freedom did not help ([Andersen 2012](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/chi2012.pdf)).
- George Fan: do rather than read, spread out mechanics, and keep to about eight words on screen ([GDC 2012](https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan)).
- Firaxis said "nobody played the tutorial", and that Civilization 6's advisors could not highlight buttons. Civilization 7 teaches during play ([TechRadar](https://www.techradar.com/gaming/consoles-pc/civilization-7-interview-preview-gamescom-art-direction)).
- Cities: Skylines 2's interface was "long criticised for being confusing or cluttered". Its rework brings clearer icons and more prominent demand bars ([eTeknix](https://www.eteknix.com/iceflake-giving-cities-skylines-2-ui-an-extreme-makeover-with-their-first-big-update/)).

**Do** teach one action inside the first real plan and highlight its control, **because** in-context teaching worked best in the complex game.

## 2. Consequences and feedback
- Subset Games: "we would sacrifice cool ideas for the sake of clarity every time." Playtesters read three sentences about a weapon and still did not understand it. Ma called a small animation "a thousand times more effective" ([Game Developer](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-)).
- Slay the Spire first showed enemy attacks as symbols for damage ranges. Playtests showed that exact numbers were more engaging and spared players memorising symbols ([Wikipedia, citing interviews](https://en.wikipedia.org/wiki/Slay_the_Spire)).
- Sid Meier: after a choice, "the worst thing you can do is just move on" ([GDC 2012](https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions)).

**Do** preview each order on the map with a symbol and a number, **because** players grasp a shown effect faster than a described one.

## 3. Symbols
- Few icons are universal. Labels should always be visible, not only on hover. If a fitting icon takes over five seconds to think of, use a word ([NN/g](https://www.nngroup.com/articles/icon-usability/)).
- Working memory holds about four chunks ([Cowan](https://memory.psych.missouri.edu/assets/doc/articles/2001/cowan-bbs-2001.pdf)). Introducing at most four new symbols at a time is my inference, not a tested icon limit.
- Never use colour alone; add shape, pattern or text ([XAG 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103)).
- Text inside icons must meet the minimum text size ([XAG 101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)).

Isotype rules, from [Neurath's 1936 book](https://archive.org/details/internationalpic00neur):
- A sign stands for a fixed amount. More signs mean more things; never enlarge the sign.
- Signs must be distinct, and simple enough to set in lines like letters.
- Use seven base colours, as few shades as possible, each recognisable when seen alone.
- The first look gives the main point, the second the lesser points, the third the details. A fourth should give nothing more.
- Use no more than 5 or 6 second-level divisions.

A modern test supports repeated pictographs for small values and for recall under memory load. Decorative pictures distracted readers ([Haroz 2015](https://tableau.com/sites/default/files/2023-01/Haroz_CHI_2015.pdf)).

**Do** show small quantities as rows of equal signs plus a number, **because** rows can be counted and scaled pictures are ambiguous.

## 4. Hierarchy and text
- Use at most three type sizes and two large elements. Blur the screen to check what stands out ([NN/g](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)).
- More than two levels of disclosure usually gets users lost ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/)).
- Minimum default text at 1080p is 26 px on console and 18 px on PC, scalable to 200% ([XAG 101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)). Standard text contrast is 4.5:1 ([XAG 102](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102)).
- Steppers suit numbers from 0 to about 10 that stay near a default ([Balsamiq](https://balsamiq.com/learn/steppers/)). Named options are not numbers, so show them all as choices (my inference).

**Do** replace the side panel with one headline, a few facts and one "details" level, **because** emphasis fails when everything has it.

## 5. Controller and mouse
- Frostpunk tried about five schemes before organising by player activity: global actions on the left trigger, building actions on the right, with fixed confirm and close buttons ([Game Developer](https://gamedeveloper.com/design/the-simple-most-difficult-challenge-of-bringing-frostpunk-to-consoles)).
- Frostpunk 2's radial menus pause time ([Xbox Wire](https://news.xbox.com/en-us/2025/09/18/adapting-frostpunk-2s-depth-to-a-gamepad/)).
- All UI should work by digital input alone, with predictable focus and a list alternative to a zoomed map ([XAG 112](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/112)).

**Do** give every action a focus position and keep confirm and back fixed, **because** inconsistent controls disorient players.

## 6. Interesting decisions
- Meier: good decisions have trade-offs, depend on the situation and come with enough information. Complex decisions back to back feel out of control; trivial ones at slow moments bore (GDC link above).
- A study of reviews and interviews found that players quit over missed information, and that intrigue and information matter as much as early fun ([Cheung 2014](https://microsoft.com/en-us/research/wp-content/uploads/2016/02/First20Hour20-20CHIPlay20201420-20preprint2.pdf)).

**Do** show one goal and each option's gain and cost, **because** a choice without a visible cost is not a real decision.

## Ten rules, ranked, each with a one-player test
1. **Preview consequences on the map.** Before confirming, the player predicts what will change.
2. **State one goal and one next action.** After 10 seconds, ask "what are you trying to do, and what would you click?"
3. **Show gain and cost on every option.** They name what they gave up.
4. **Teach by doing, in context.** They finish a first plan with no help from you.
5. **Show named options as visible choices.** They list the options without clicking.
6. **Pair symbols with labels and numbers.** Cover the labels and ask what each symbol means.
7. **Report result and cause after each round.** They explain why grain rose or fell.
8. **Cut text: three sizes, two levels.** Show the screen for five seconds and ask what mattered most.
9. **Repeat equal signs for quantity; never rely on colour alone.** They compare two regions in greyscale.
10. **Meet 26 px on television and 18 px on PC, fully playable by D-pad.** They read aloud from the sofa and complete a plan without a mouse.

One player can reveal a problem but cannot prove a rule works.

## Not confirmed
- How many icons a player can learn at once, or a minimum size for icons without text.
- Hodent's own onboarding advice: the article I opened was cut off.
- Developer statements on onboarding in Offworld Trading Company, Frostpunk or Against the Storm.
- The claim that Into the Breach spent half its development on UI (secondhand only).
- Hard data on the first ten minutes. Cheung covers the "first hour" of mostly commercial games.
- The Xbox pages I read are archived copies; check [docs.xbox.com](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display) before fixing the numbers.

# Part C. How Hearts of Iron 4 does its tabs

Read on 2027-01-01 and 02, for the owner's question about menus and tabs. The
official wiki blocks automated reading. What follows comes from two guides, one
list of keys, one forum thread and pictures I looked at.

## What is there
- **Figures on top, with pictures**; the notification icons under them. A click on
  a notification opens the panel that changes its cause, and a click on the flag
  opens politics ([gamepressure, interface](https://www.gamepressure.com/heartsofiron4/interface/z78eb8)).
- **A row of picture tabs, without words**, right under the figures at the upper
  left ([official pictures on the store page](https://store.steampowered.com/app/394360)).
- **One letter for each window**: Q government, W research, E diplomacy, R trade,
  T construction, Y production, U recruitment, I logistics
  ([defkey](https://defkey.com/hearts-of-iron-4-shortcuts); the same windows in
  [gamepressure, controls](https://www.gamepressure.com/heartsofiron4/controls/z88eb9)).
  The letters are the row of the keyboard, in the order of the tabs.
- **The window stands at the left, over the map.** In the pictures production takes
  about a fifth of the width, from under the bar to the foot, with its name and a
  cross on top. The map beside it stays in sight. The focus tree is the
  exception: it covers the whole map, and the figures and tabs stay above it.

## What it teaches
1. The row never goes away, so one learns where things are once.
2. Key, tab and window are in one order.
3. A table is as wide as its matter. A list leaves the map in sight; a tree takes it all.
4. An alert is a door to the table that fixes it.

## What we do otherwise
- **A word beside each picture.** Their row has none, and must be learnt by
  hovering. That breaks rule 5 of `docs/UI.md`.
- **Numbers and not letters**, 1 to 6: the letters move our camera, and a thread
  on [changing their keys](https://admin-forum.paradoxplaza.com/forum/threads/guide-editing-keyboard-shortcuts.1172316)
  tells how tab letters clash with the keys for armies.
- **The count stands on the tab**, not in a second row of icons.

## Not confirmed
- That only one window opens at a time, that the same key or Escape closes it, and
  that it slides in. This is from general knowledge; no page I could read says it.
  The list of keys gives Escape as "Game menu".
- The widths are measured by eye in pictures of different versions.
