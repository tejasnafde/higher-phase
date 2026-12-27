# Higher Phase: rules for agents

A strategy and simulation game set on Earth after a successful world socialist
revolution. Players are delegations to the Congress of the Peoples and must
plan the planet to communism. Peer-to-peer, at most 10 in a lobby, bots,
controller support. Ships as a desktop app for Windows and macOS; the same
build runs in a browser for debugging.

Read `docs/DESIGN.md` and `docs/ARCHITECTURE.md` before you write anything.

## Hard rules
- **Take the politics seriously.** Players and characters are principled
  Marxist-Leninists. No parody, no gulag jokes, no "both sides" framing, no
  capitalist win path. Failure comes from real contradictions and honest
  errors. When you state what a text says, cite it (author, work, chapter).
- **Assets are built here or come in under an allowed licence.** The table
  in `THIRD-PARTY.md` says which licences are allowed, and `docs/assets/`
  says what to take and what to make. Models made here come from Blender
  Python scripts in `assets/blender/`. Every outside file is listed in
  `THIRD-PARTY.md` with its source and licence in the same commit. A download
  link is not a licence. Never add GPL or AGPL code written by others.
- **Make it, do not trace it.** Work in the style of an artist still in
  copyright is made from scratch: no tracing, no sampling, no redrawing of
  one specific work.
- **The corpus is read only.** `../radicalize-me-v2/data/corpus` may be read
  for research. Never edit it, and never copy its texts into this repo: quote
  short passages with a citation.
- **Stay in your module.** Each folder under `src/` has one owner. Import
  siblings only through `src/shared`. `src/main.ts` belongs to the integrator.
- `src/sim` is deterministic: no `Math.random()`, no `Date`, no DOM, no
  timers, fixed iteration order, fixed-point numbers in state.
- No em dashes (U+2014) and no emoji anywhere: code, comments, UI copy, commits.
- No work or employer data in this repo. Commit only as the repo's configured
  git identity. Never use `--no-verify`. Merge, never rebase.

## Commands
pnpm is not installed globally here; corepack runs the version named in
`package.json`.
- `corepack pnpm install`: install into this worktree
- `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`: the
  three gates; all must pass before a commit is called done
- `corepack pnpm dev`: dev server on port 5299. Stop it when you are done

`docs/BUILD_PLAN.md` says who owns which folder and what each job delivers.

## This machine
- 8 GB RAM, many agents at once, and the disk fills up (21 GB free on
  2026-12-27). The package manager is pnpm, so worktrees share one package
  store: use `pnpm install`, never `npm install`, and check free space first
  (`df -h .`). Never a watch mode. Start a dev server, check, stop it.
  One Playwright run at a time.
- Shell is zsh on macOS: no `timeout` (use `gtimeout`), quote globs, BSD sed.

## Quality bar
This must not look, read or sound machine-made. No default three.js look, no
purple gradients, no filler copy. The direction is Soviet modernism and
constructivist print, taken seriously. For visual work, take a screenshot and
look at it. Say plainly what you did not check.
