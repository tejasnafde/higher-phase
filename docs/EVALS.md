# Played games as evals

**Ruled by the owner, 2027-01-02:** games he and his friends play on test versions become evals that run without a screen. Also ruled: no setting of a game may take away free needs, the end of the old powers, or people governing.

**A recording holds** the version of the game and its rules, settings, seed, seats (person or bot), every accepted command with its turn, refused presses with their reason, screens and pauses, the state hash at each checkpoint, and the figures of each round.

| Eval | What runs | Passes when |
|---|---|---|
| **Same game again** | The recording on the version it was played on | Every hash is equal. Any crash or split happens again here |
| **Speed** | The same, timed | No slower than the last version, median and worst, on the same machine |
| **New rules, old moves** | The moves on today's rules; a move that no longer fits is skipped and counted | The figures are read beside the old ones: meals missed, longest day, way to work, goals passed. Never read as what the player would have done |
| **A bot from here** | Bots take over the player's seat at chosen rounds | Shows whether the position could still be won, and which round lost it |
| **Did they understand?** | No simulation: refused presses, long pauses, things built and never used, screens opened and shut at once | Fewer of each from one test version to the next |

**Honest limits.** After a change of rules an old recording is a hint and no longer a proof: people would have played differently. When too many moves are skipped the game is set aside. A few friends are not all players.

**Where they lie.** On the owner's machines, never in this public repository. A fault found in one becomes a small test written by hand, without the recording. Recording is in test versions only (`BEFORE-RELEASE.md`).
