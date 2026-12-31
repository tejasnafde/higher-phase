# The opening and the history prints

The owner chose the view from space on 2027-01-01, out of two that were built. It is in the game: `src/startup.ts`, wired in `src/main.ts`. The printed-only version is dropped.

- **First launch:** the name stands on the page before any script. The Earth is seen from space at night, and the regions light up as the map loads. Then it waits for a key, a click or a pad button, and settles into the printed world map behind the menu.
- **Later launches:** the same, but the menu comes by itself as soon as the map is ready.
- Any key, click or pad button during loading skips the wait. It never presses anything in the menu.
- The Earth goes when a game starts and comes back with the menu. The close-up map rests while the menu is up.
- With "stillness" on, or reduced motion asked for by the system, nothing turns or fades.

The lights stand for people, not for electricity: one a region, with towns and density marks. The clouds are procedural.

## Preview and the history prints
Run `corepack pnpm dev` and open `/dev/startup.html`. **1** is the Earth, **2** the six prints from [History, section 3](HISTORY.md#3-the-story-invented). The owner ruled that the prints are a cutscene on the first single-player campaign. The campaign is not built, so they are not in the game. Then call `history(root, false)` once, remember that it was seen or skipped, and offer a replay.

## Measurements
Apple M1, headless Chromium, 1280 by 720, production build, later launch, medians of five fresh pages. Two runs.

| | Menu ready | Name on screen | 95 of 100 menu frames within |
| --- | ---: | ---: | ---: |
| Before (name and red bar) | 3.01 and 2.83 s | 56 and 44 ms | 17.6 and 17.5 ms |
| Now | 3.14 and 3.13 s | 52 and 84 ms | 17.7 and 17.5 ms |

So the menu comes 0.1 to 0.3 seconds later. Drawing the Earth less often while loading was tried in the second run and gained nothing, so it was taken out again. What is left is making the globe.

Not measured: Windows, and a real controller.
