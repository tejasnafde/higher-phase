# The look of the screens, checked 2026-12-30

Pictures are 1440 by 900, from `dev/play.html`, `dev/planner.html`,
`dev/congress.html` and `dev/campaign.html`, with the new words. The map in
them is the flat dev drawing, not the real renderer, so the land itself was not
judged.

Overall the screens do not look machine-made: one narrow table face and one
heavy display face, ink on paper, one red, one lamp yellow, hairlines, no
rounded cards, no gradients, no shadows, no icons for decoration, no uppercase
tracked labels. What follows is what still reads as unfinished or generic.

## Fixed here (small, in `src/ui`)
- The line's argument on the start screen was set in the display face at body
  size, so one paragraph looked like it came from another product. It now uses
  the table face (`ui.css`, `.argument`).
- "The plan of The Plain" and "women, The Harbour." had a capital "The" inside a
  sentence. Now "the Plain", "the Harbour".
- The legend of the weeks said "Assigned, Household, Care" while every other
  screen says paid and unpaid. Now "Paid work, Housework, Care".

## Not fixed, with a picture each
1. **Start screen: the lower half is empty** (`solo.jpg`). Four delegation
   cards, one line and two buttons sit in the top 55% and stop at 1100 px wide.
   It reads as a form. The poster from the title could carry on here, or the
   cards could be taller and say what the first ten minutes hold.
2. **Top strip: nine numbers with no units** (`map-card.jpg`). "Grain 3.25",
   "Groundwater 0 of 1.5", "women 30.6, men 12.8". The unit is only in the
   tooltip. Each box needs a small unit under the figure (loads, metres, shifts
   a week). That widens the boxes, so it is a layout job, not a wording one.
3. **Top strip: labels are small and grey on near-black** (`map-card.jpg`).
   12 px in `--dust` on `--night`. On a laptop they are hard to read and on a
   phone-sized window they are not readable at all.
4. **Plan table: "x" marks a round when work cannot be done** (`plan.jpg`).
   An "x" looks like an error or a close button. A dash or an empty hatched
   cell, with "out of season" in the tooltip, would say it.
5. **Plan table: "4/5", "0/1" for slots and seats** (`plan.jpg`). Used of
   available, but nothing says which is which. The header could read "used /
   room".
6. **Bottom bar: "0 changes, 14 needs missed" under both drafts**
   (`plan.jpg`). The two drafts show the same sentence side by side when
   nothing has been changed, and it is the most alarming number on the screen
   in the smallest type.
7. **Congress: the comparison rows have no units** (`congress.jpg`). "Longest
   week 10.5", "Reserves at the end 3.75", "Carbon 32". The row label now says
   "in shifts" for the week; reserves and carbon need theirs from the scenario.
8. **Congress: the lamp-yellow bar for "+2 Fitters, men" is the only filled
   colour on the page** (`congress.jpg`). It is right that it is loud, but it
   is the same yellow as "short later" in the strip, which means something
   else.
9. **Campaign, moving a plant: the action is the least visible thing**
   (`campaign-plant.jpg`). "Ask the town to vote" is white text on the dark
   ground at the far right with no frame, while the four choices beside it are
   paper cards. It should look like the button it is.
10. **Dev pages show a white browser-default bar** (`campaign-plant.jpg`).
    Not part of the game, but it is in every picture taken for review.

## Not looked at
The real 3D map, the radial menu with a controller, the room and saved-game
screens, large text mode, and any window narrower than 1440 px.
