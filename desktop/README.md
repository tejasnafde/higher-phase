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
makes the same packages on GitHub by hand. For a `v*` tag it also makes a draft
release: see "Releases" below.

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

`node desktop/check-update.mjs /tmp/shots` packs the game with a server on this
machine and a key made on the spot, and lets it update itself: a good version,
one that throws, one whose page dies, one that needs a newer application. On a
Windows machine to throw away, `--installer` goes on to let the installed game
replace itself. The workflow runs both. `updater.test.mjs` holds the rest: wrong
signature, wrong hash, cut off, older version, bad names, no network.

## Updates
Two layers. The **application** (Electron, over 100 MB) changes rarely. The
**game** (`dist/`, about 2 MB packed) changes often and comes as one signed file.

What the player sees is one line on the title page:

| Line | A press does this |
|---|---|
| A new version is ready. Restart to play it. | Loads the new game in the same window, in a few seconds. Without a press it is there at the next start |
| A new version is ready. Restart to install it. | Windows, installed: runs the new installer unseen and opens the game again |
| A new version is out. Open the page to download it. | macOS, or an unpacked zip: opens the page of releases |

- **When:** at the title page after the start, then every four hours, never in a
  game. A download under way waits while a game is played. Without a network the
  game simply starts and the log says so.
- **Checked:** `update.json` on the release holds version, sizes and SHA-256
  hashes under an Ed25519 signature. The public key is in the package. Only
  HTTPS to GitHub, nothing larger than announced, nothing older than what was
  here before. All of it is checked again at every start.
- **Kept:** `updates/` in the folder of the log. The game stays one file there
  and is read into memory. The version before stays beside it.
- **Going back:** a game that throws, dies or hangs for three minutes before its
  title is put aside for good, and the last one that worked comes back and says
  so. The one in the package is the last resort. A fixed game needs a new version
  number.
- **Off** while `publicKey` in `updates.json` is empty, and in `pnpm start`.

`updater.mjs` is all of it and names no game. A second game takes that file with
its test, and the parts that call it: `release.mjs` and `updates.json`
(with its own `app`, `releases` and key), `startUpdater` to `restart` and `serve`
in `main.mjs`, `window.shell` in `preload.cjs`, and one line in its menu.

### The signing key
Once, on the owner's Mac. Losing it means that no application out there takes an
update again and everyone has to download by hand, so keep a copy in a password
manager.

1. `node desktop/release.mjs key` puts the private half into the login keychain
   (`higher-phase-update-key`) and prints the public half.
2. Put the public half into `desktop/updates.json` as `publicKey` and commit it.
3. The GitHub environment `release` holds the secrets. It lets in only tags `v*`
   and branches `release-check/*`.
4. Hand GitHub the private half without showing it:
   ```
   security find-generic-password -s higher-phase-update-key -w | gh secret set UPDATE_SIGNING_KEY --env release
   ```

Never into a file, a chat or the repository. Only the two jobs that check and sign
can read it, and they run nothing from npm. It has nothing to do with Apple's key below.

### Signing on macOS
A release is signed with the owner's Developer ID certificate, under the hardened
runtime with one entitlement (`allow-jit`, which V8 needs), notarized and stapled
by `sign-mac.mjs`, and checked with `codesign` and `spctl`. That runs in a job of
its own with Apple's tools and Node alone, from six secrets in `release`:
`MAC_CSC_LINK` (the .p12 in base64), `MAC_CSC_KEY_PASSWORD`, `APPLE_TEAM_ID`,
`APPLE_API_KEY_P8`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`. A tag without them
fails in the first job. A build by hand or on your own Mac stays signed ad hoc and
says so. To try the signing without a release, push a branch `release-check/<name>`
and delete it afterwards. The signature in the app names the holder of the
certificate, and anyone can read it there.

### Releases
1. Set the same new version, three numbers, in `package.json` and
   `desktop/package.json`. Only players with the same version can share a room,
   so nothing else has to be raised for that. `PROTOCOL_VERSION` is raised
   when old saves or messages can no longer be read.
2. Raise `minShell` in `updates.json` to this version only if the game needs
   something new from `main.mjs`, `preload.cjs` or Electron, or if Electron has a
   security fix that everyone should have. Then everybody downloads the large package.
3. Merge to `main`, then `git tag v0.2.0 && git push origin v0.2.0`.
4. The workflow tests, builds, signs and leaves a **draft** release. Without the
   key it stops in the first job.
5. Try the packages from the draft, then press "Publish release", with "Set as
   the latest release" on and "pre-release" off. Now the players get it.

The room server's address comes from the repository variable `VITE_SIGNAL_URL`.

### What replaces what
- **macOS:** Electron's own updater asks for a signed application: "Your
  application must be signed for automatic updates on macOS. This is a requirement of Squirrel.Mac."
  ([Electron](https://www.electronjs.org/docs/latest/api/auto-updater)). New game
  files are not part of the application, so they need none of it, and for a new
  application the page of releases opens.
- **Windows** runs the installer without one. electron-updater is not used: with
  no certificate it has nobody's name to compare, so it would run an installer on
  the word of an unsigned file. Here the installer's hash stands in the signed manifest.
- **Windows is not signed.** At the first start a blue box says "Windows protected
  your PC". Click "More info", then "Run anyway".

## How it works
- **Files:** `app://game/` answers with `dist/` from inside the package, or with
  a newer game from the updater (`main.mjs`). No source maps go in.
- **Closed in:** the page has no Node, opens no windows and cannot leave
  `app://game/`. The content policy lets nothing onto the network but
  WebSockets, for rooms. No `unsafe-eval`: the game does not need it.
- **Frames** follow the display, or 30 or 60 a second if the player sets it. They do not slow down when the window is
  covered. Sound starts without a click.
- **Full screen** at the first start, then as it was left (`window.json`).
  F11 or Alt+Enter, on a Mac Ctrl+Cmd+F. Escape is the game's "back" and does not
  leave full screen. Settings, Display, Window does the same: the page sends
  `full` with true or false, and `main.mjs` drops anything else.
- **Way out:** "Quit" on the title page (`src/ui/views/menus.ts`), shown only in the
  packaged game. In a game: Menu, then "Quit".
- **Log:** `higher-phase.log`, with the run before in
  `higher-phase.previous.log`, at most 1 MB each, in `%APPDATA%\Higher Phase` or
  `~/Library/Application Support/Higher Phase`. Build, system, displays, the
  graphics card the picture is really drawn on, time to the first frame and to
  the map, frame times every 10 s, errors, crashes, sleep. Folder names, and
  with them the user's name, are taken out. The log is not sent
  anywhere. The shell's only request is the one for updates.
- **F8** saves the logs, `report.json` and a picture as one zip on the desktop. The picture is left out when names
  could be in it. "How to read a report" in `docs/ARCHITECTURE.md` says what is where. `clean.mjs` takes names, rooms, addresses and folders out.
- **Test versions:** packed with `HP_TEST_BUILD=1`. They also write every game to `recordings/` beside the saves (`docs/RECORDING.md`).
  Never release one: `node release.mjs clean <folder>` finds it.
- **Icon:** `node desktop/icon.mjs` draws it.
- **Signature:** on Windows none. On macOS a release is signed and notarized
  (above), and any other build gets an ad-hoc one, because Apple silicon refuses
  code without any. `notes-windows.txt` and `notes-mac.txt` tell testers how to
  open the app; they are in the packages as `READ ME FIRST.txt`.
