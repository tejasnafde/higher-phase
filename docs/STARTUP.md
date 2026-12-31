# Higher Phase openings

Run `corepack pnpm dev --port 5368` and open [the preview](http://localhost:5368/dev/startup.html). **1** replays printed Earth. **2** starts in space and fades into the same print. **3** replays six posters from [History, section 3](HISTORY.md#3-the-story-invented), ending in March 2030.

Choose 1, 3 or 10 seconds, **Real load** for actual map preparation or 30 seconds to read the posters. **Short** models later launches. Other keys, clicks and gamepad buttons skip the opening. A real load must still finish. Add `?bare` to hide the controls.

## Measurements

Apple M1, headless Chromium 150, 1280 by 720. Medians of three fresh pages per production build. A temporary entry used the game's real loader and menu, with the name in the HTML and the hidden map paused at the menu. Times exclude waiting for a key. Frames show median and 95th percentile over 120 menu intervals. Heap is live JS after collection, excluding GPU memory. Extra bytes are uncompressed relative to 86ad7e4.

| Opening | First paint | Menu | Frame ms | Heap | Extra |
| --- | ---: | ---: | ---: | ---: | ---: |
| Existing | 152 ms | 2.987 s | 16.7 / 18.0 | 290 MiB | 0 |
| Printed Earth | 60 ms | 3.259 s | 16.7 / 18.6 | 298 MiB | 2.41 MiB |
| From space | 52 ms | 3.241 s | 16.7 / 18.7 | 298 MiB | 2.41 MiB |

Both use the world map, one light per region plus town and density marks. The clouds are procedural. Geometry and relief account for most extra bytes. To reduce the 254 to 272 ms menu delay, try drawing only on progress changes during real loading and capping the canvas at 720 pixels.

History alone in the preview, one three-second run, took 48 ms to first paint, 16.7 / 18.4 ms per frame and 1.8 MiB of JS heap. Its source is 10.5 KiB, 4 KiB gzipped.

## To ship

The preview draws the real menu without actions. Leave the game's menu intact. In `src/main.ts` replace the loader with `startup(uiRoot, short, space)`. Feed `renderer.loaded` to `opening.show(progress, now, ui.view.still)`, route skip input to `opening.skip()`, and enable the UI when show returns true. Keep drawing at 1 behind the title, dispose on exit and recreate on return. Preserve the early HTML name, remember completed launches and test desktop update, Quit and pad focus.

Call `history(root, false)` only on the first solo campaign. Save completion or skip locally and offer replay. The campaign hook is pending.
