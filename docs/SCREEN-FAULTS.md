# First game on the grain line and the corridor

## Fixed

| Where | How to repeat it | What changed | JPEG |
|---|---|---|---|
| Top strip | At 1280 by 720 with Large text, start as the Plain. The date ran into Grain. | Narrower gaps leave room for the date and delegation. | [Before](shots/screen-strip-before.jpg) / [After](shots/screen-strip-after.jpg) |
| Year four | With water over the limit and too much freight booked, the right end of the strip disappeared. | The strip makes room for both warnings and the ready count. | [Before](shots/screen-warnings-before.jpg) / [After](shots/screen-warnings-after.jpg) |
| Map | In the corridor, the first alert crossed Barn and drying shed. On the grain line, zoom back in from the globe and watch the two long alerts along the top. | Names give way under an alert or stem. Pins stack using actual caption widths, including for controller focus. | [Before](shots/screen-captions-before.jpg) / [After](shots/screen-captions-after.jpg) |
| Solo setup and room | Focus the Harbour in a short window. Its hint covered the first year. | The hint sits below the scrolling text. | [Before](shots/screen-setup-before.jpg) / [After](shots/screen-setup-after.jpg) |
| Room | Host a room and press M or controller Start. The title opened without leaving the room. | These shortcuts now leave. Escape and controller Back also work. | |
| Plan | With no edits, move right from Draft B. Focus disappeared for two presses. | Navigation skips hidden draft buttons and forecasts that do not fit. | [Before](shots/screen-focus-before.jpg) / [After](shots/screen-focus-after.jpg) |
| Timetable | Open year one at 1280 by 720 with Large text. Round IV ran off the right. | Narrower cell padding fits all four rounds. | [Before](shots/screen-timetable-before.jpg) / [After](shots/screen-timetable-after.jpg) |
| Saved games | Save a solo game and return to the list. The seat began with a stray comma. | Only names present in the save are separated. | [Before](shots/screen-saves-before.jpg) / [After](shots/screen-saves-after.jpg) |
| Result | Read the minutes, then go back. The map opened with a dead Ready button. | Back returns to the result. Speed and Ready disappear after the last round. | [Before](shots/screen-result-before.jpg) / [After](shots/screen-result-after.jpg) |

## Choices left open

1. Both scenarios use the same title, even in saves. Should setup and saves add “Grain line” and “Corridor” beside it?
2. At 720 pixels high, some first-year notes and the record below the result buttons need scrolling. The mouse wheel works. Moving focus alone cannot reach every paragraph. Which controls should scroll text without a button?

## Checks

In Chromium, played the Plain with three bots in each scenario, saved, resumed, voted and reached “The plan fell short”. Used seed 12 and Ready to advance. Checked title, setup, room, saves, settings, adviser, nested tips, map, all six tables and result with mouse, keyboard and a simulated gamepad. Each run checked the screens at 1280 by 720, 1440 by 900 and 1920 by 1080 by resizing, at each text size.

The repeated runs used the flat test map. Also completed both games with the 3D renderer. Rooms used the local test transport. No game console errors. Chromium warned about audio before the first gesture. The packaged shell, physical controller, live room service and a winning play-through were not tested.

Typecheck and build passed. The full suite passed 1,612 tests with 18 skipped before the last CSS and save-row edits. Rechecked 141 UI and renderer tests and the new save test separately. The build warned about bundle size.
