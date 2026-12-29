# The look of the screens, checked 2026-12-30

Pictures come from `dev/play.html`, `dev/planner.html`, `dev/congress.html` and
`dev/campaign.html`. Each of five screens has a `-before` and an `-after`. They
are 1440 by 900, but `solo-after`, `congress-after` (1280 by 800) and
`plan-after` (1260 by 720) are smaller to stay under 150 KB. The map in them is the flat dev drawing, so the land itself was
not judged.

The direction: one narrow table face and one heavy display face, ink on paper,
one red, one lamp yellow, hairlines. No rounded cards, soft gradients, shadows,
decorative icons or uppercase tracked labels.

## What each colour means
- **Red**: compulsory, short, broken, or a week that gets longer.
- **Lamp yellow**: hours that are people's own. Rest in the campaign, lit
  windows, and the shifts freed since the start in the table of weeks. Nothing
  else is yellow, and focus is never a colour: ink and paper change places.
- **Green**: a council, or something that is sound.

## Fixed
1. **Top strip** (`map-card`): a unit stands under every figure, and "x of y"
   says "used this round" or "used each week". The boxes stand in three groups:
   goods, trains, and shifts. A shortage is a red stamp with its round. Labels
   are 15 px, 14 px in a narrow window. Where the names of the delegations do
   not fit, the strip says how many are ready.
2. **Units of goods**: `GoodDef.short` in `src/shared/scenario.ts`, filled in
   for both scenarios and read only by `src/ui`.
3. **Congress** (`congress`): every figure has its unit. A longer week is red.
4. **Plan table** (`plan`): out of season is an empty hatched cell with a key
   below the table. Trains and trained crews stand under "used / room".
5. **Bottom bar** (`plan`): what will be missed is said once, beside the
   drafts. An untouched draft says "No changes".
6. **Start screen** (`solo`): the lower half holds the first year of the chosen
   delegation, one wagon for each round. Pointing at another delegation shows
   its year. The room screen has the same band.
7. **Moving a plant** (`campaign-plant`): the action is a solid button. It is
   red when the order would be sent without asking the town.
8. **Dev bar**: paper, in the game's table face, and below the game instead of
   over it.
9. **Radial menu**: the middle says what is being built and where, or which
   tables. What does not fit is dimmed. Number keys show only for a keyboard.
10. **Large text** now enlarges the strip, the bar and every note. Before, it
    changed only part of the text.
11. **1100 px**: the plan and the timetable fit, and the empty forecast cell is
    gone. **1920 px**: the start screen fills the window.

## Still weak
- Saved games and settings are plain tables with an empty lower half.
- Both scenarios are called "The Last Compulsory Delivery". The start screen
  tells them apart by "1 of 2" and by the text above.
- At 1100 px with large text the plan shows about half its rows at once and has
  to be scrolled.
- Campaign, a day: two captions on the ring of 2058 run into each other ("the
  pump works" and "the common kitchen").
- The campaign pictures do not follow the large text setting.

## Not looked at
The real 3D map, a real controller (the ring was driven by a simulated one), and
any window narrower than 1100 px.
