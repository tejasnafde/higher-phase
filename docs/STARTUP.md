# Higher Phase openings

Run `corepack pnpm dev --port 5368` and open [/dev/startup.html](http://localhost:5368/dev/startup.html). **1** replays printed Earth. **2** starts in space, then drops the cloud and air glow as the same globe settles into print. Pick a 1, 3 or 10 second load, or **Real load** for the map's actual preparation and shader passes. **Short** models a later launch. A key, click or gamepad button skips the introduction. A real load must still finish. Add `?bare` to hide the controls.

## Cost at 1280 by 720

Apple M1, Chromium 150 headless, three fresh pages per production build, medians. A disposable entry ran the same game with the new opening, the name in the first HTML and no second map drawn underneath the menu. Menu time excludes waiting for a key. Frame times are the median and 95th percentile of 120 menu frame intervals. Heap is live JS after collection, excluding GPU memory. Download is the extra uncompressed payload relative to build 86ad7e4.

| Opening | First paint | Menu | Frame ms | Heap | Extra |
| --- | ---: | ---: | ---: | ---: | ---: |
| Existing | 152 ms | 2.987 s | 16.7 / 18.0 | 290 MiB | 0 |
| Printed Earth | 60 ms | 3.259 s | 16.7 / 18.6 | 298 MiB | 2.41 MiB |
| From space | 52 ms | 3.241 s | 16.7 / 18.7 | 298 MiB | 2.41 MiB |

## Handoff

The dev page previews the actual title view, without actions. No shipped entry changed. In `src/main.ts`, replace the loading screen with `startup(uiRoot, short, space)`, keep polling input and pass `renderer.loaded` to `opening.show(progress, now, ui.view.still)`. Send skip input to `opening.skip()`. When show returns true, show the existing UI. Keep calling show at 1 behind the title and dispose on departure. Keep the first HTML name, record a completed launch, and test the desktop update and Quit rows with a controller.

The world map draws its own land and sea. Each region gets a light. The other marks use town populations and regional density, with illustrative positions. The extra cost is mostly the world geometry and relief. To trim the 254 to 272 ms menu delay, draw only on progress changes during loading and cap the opening canvas at 720 pixels.
