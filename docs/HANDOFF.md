# Handoff to the lead chat in this project (2026-12-27)

You are now the lead for Higher Phase. The first chat ran in the parent
`projects` folder and could not start children here. Read `AGENTS.md`,
`docs/DESIGN.md`, `docs/ARCHITECTURE.md` and `docs/THEORY.md` first.

## What the owner asked for
A strategy and simulation game for lovers of Civ 6, HOI4, Cities: Skylines,
Factorio and Workers and Resources, set on Earth after a successful socialist
revolution. Two goals: make people engage with a challenge that cannot be
conceived under capitalism, and be fun. Installable on Windows and macOS,
peer-to-peer at no cost, at most 10 in a lobby (mainly 2 to 5 friends, fun
solo), bots, controller support wired and wireless, AAA look and feel. A web
build is fine for debugging. Blood community contributions are welcome
checkpoints. Work may be reused from `../voidstrike` (same stack; its
`signal/` Worker, input and build plan pattern).

## State
- Repo: one commit of docs on `main`, local only. Switchboard project
  "higher-phase" is added and the owner has allowed chats in it.
- Four research briefs are committed in `docs/research/` (01 to 04), written
  by Opus agents that read their sources in excerpts, not whole books. Read
  all four before you answer the owner: each ends with corrections to
  `DESIGN.md` and a "Not found" list. Known cautions: the delegation profiles
  in 03 are design judgement, not sourced; the corpus's main Great Leap
  source denies mass starvation, so do not model famine on it alone; the
  solver in 04 is not benchmarked and several comparables rest on memory.

## Progress by the lead chat (2026-12-27)
- Next steps 1 to 4 are done. The repo is public at
  github.com/tejasnafde/higher-phase. Astra's review is
  `docs/research/05-astra-design-review.md`. `docs/DESIGN.md` is v1 on the
  branch `design-v1`, waiting for the owner's OK to merge into `main`.
- Decided: pnpm (not installed on this Mac yet), and the first playable is
  the corridor scenario in DESIGN.md, "The Last Compulsory Delivery".
- The lead changed its first answers on lines and loss states after Astra's
  review. The table "Decisions" in DESIGN.md says where and why.
- Corpus intake: no missing text had arrived (newest corpus file is dated
  2026-12-23). The Opus reading pass is still owed before v1 is final.
- Step 5 waits for the owner to approve the module map.

## Owner's answers on 2026-12-27 (answer the two questions in your first reply)
1. Question: are lines chosen in the lobby and fixed, or can players
   reshuffle their policy priorities periodically? First chat's leaning: pick
   a starting line in the lobby, then revise theses at each Congress at a
   cost (self-criticism: you bank or lose the vindication earned so far), so
   changing your mind is a real, visible act and not a free respec.
2. Win conditions: approved ("nice").
3. Question: some loss states must be recoverable, though disastrous in
   human terms. First chat's leaning: famine, regional ecological breakdown
   and a regional restoration are crises with a recovery path and lasting
   scars; only planet-wide collapse, restoration across the Congress
   majority, or a final split end the game.
4. Disk is nearly full; the owner is freeing space and asks whether to use
   pnpm or bun to share `node_modules` across worktrees. Decide and say so.
5. Create a public GitHub repo under `tejasnafde` and push. Personal identity
   only; git-guard must pass; never `--no-verify`.
6. Astra 6.3: start it as co-designer on the Codex account JDHS
   (`codex-jdhs-4fwa`, model `gpt-6.3-astra`). The owner overrode the pace
   rule for this ("use jdhs anyway").
7. Build work goes to Opus 5.6 children on the Backend, SSG, Tejas and
   Manisai Claude accounts. Check usage with `list_agents` before each batch.

## Next steps
1. Reply to the owner on points 1, 3 and 4.
2. Public repo and push.
3. Start Astra with a brief to critique `docs/DESIGN.md` and write a
   counter-proposal in `docs/research/05-astra-design-review.md`.
4. Fold the research briefs and Astra's review into `docs/DESIGN.md` v1.
5. Write shared contracts, stubs and `docs/BUILD_PLAN.md` (voidstrike's is
   the model), show the owner the map, then start the parallel build jobs.

## Corpus intake in progress
The owner is adding the texts in `docs/research/MISSING-FROM-CORPUS.md` to the
corpus. Do not wait for it: start now. Before you finalise `DESIGN.md` v1,
check which have arrived and have an Opus agent read the ones that matter
(first: Gotha, State and Revolution, Stalin's Economic Problems, Mao's
critique, Cockshott and Cottrell), then correct the design where they differ
from the briefs.
