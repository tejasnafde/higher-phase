# Desktop shell

An Electron window that shows the built game from the files in the package, for
Windows and macOS. Playing with bots needs no network.

## Make the packages
From the root of the repository:
```
corepack pnpm install          # the game
corepack pnpm desktop:install  # once: Electron and the packager
corepack pnpm desktop:mac      # Apple silicon and Intel
corepack pnpm desktop:win      # Windows x64, works from a Mac too
```
Both build the game first. The compression level is in `electron-builder.env`.
The files land in `release/`, which git ignores:

| File | What it is |
|---|---|
| `HigherPhase-<version>-win-x64.zip` | Unpack and run |
| `HigherPhase-<version>-win-x64-setup.exe` | Installer for one user, no administrator |
| `HigherPhase-<version>-mac-arm64.zip` | The app for Apple silicon |
| `HigherPhase-<version>-mac-x64.zip` | The app for Intel Macs |

This folder is a pnpm workspace of its own, with its own lockfile, so an
install for the game never downloads Electron. `.github/workflows/desktop.yml`
makes the same packages on GitHub, by hand or for a `v*` tag.

Rooms need the address of a room server at build time, in `VITE_SIGNAL_URL`.
Without it the game uses the placeholder in `src/net/index.ts` and "Open a
room" fails.

## Check a package
```
node desktop/check.mjs "release/mac-arm64/Higher Phase.app/Contents/MacOS/Higher Phase" /tmp/shots
```
It starts the app with a fresh profile, plays the grain line with bots for about
a minute, and fails on page errors, failed requests or a missing map. The window
takes neither the mouse nor the keyboard. Look at the pictures it leaves.

Add `--full-screen` to check full screen as well. That takes the whole screen
and the keyboard for about 20 seconds, so use it where nobody is working.

`check.mjs` needs only Node and `playwright-core`, so on another machine a copy
of the file and `npm install playwright-core@1.66.1` beside it are enough.

## How it works
- **Files:** `app://game/` answers with `dist/` from inside the package
  (`main.mjs`). No source maps go in.
- **Closed in:** the page has no Node, opens no windows and cannot leave
  `app://game/`. The content policy lets nothing onto the network but
  WebSockets, for rooms. No `unsafe-eval`: the game does not need it.
- **Frames** follow the display. They do not slow down when the window is
  covered. Sound starts without a click.
- **Full screen** at the first start, then as it was left (`window.json`).
  F11 or Alt+Enter, on a Mac Ctrl+Cmd+F. Escape is the game's "back" and does not
  leave full screen.
- **Way out:** `preload.cjs` puts "Quit" on the title page, because the game has
  no such button. In a game: Menu, "Leave the game", then "Quit". A controller
  cannot reach "Quit"; that needs a button in `src/ui/views/menus.ts`.
- **Log:** `higher-phase.log`, with the run before in
  `higher-phase.previous.log`, at most 1 MB each, in `%APPDATA%\Higher Phase` or
  `~/Library/Application Support/Higher Phase`. Build, system, displays, the
  graphics card the picture is really drawn on, time to the first frame and to
  the map, frame times every 10 s, errors, crashes, sleep. Folder names, and
  with them the user's name, are taken out. Nothing is sent.
- **F8** saves the logs, `report.json` and a picture as one zip on the desktop.
- **Icon:** `node desktop/icon.mjs` draws it.
- **Signature:** none that is paid for. The Mac apps get an ad-hoc one, because
  Apple silicon refuses code without any. `notes-windows.txt` and
  `notes-mac.txt` tell testers how to open the app; they are in the packages as
  `READ ME FIRST.txt`.
