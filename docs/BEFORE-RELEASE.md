# Before a public release

What has to be true first, and what has to come out. No release before the owner has played several games of both modes and says so.

## Take out: everything we record while testing
**Ruled by the owner, 2027-01-02:** only he and his friends test now, so test versions may record a great deal. **A public version keeps nothing but what the game needs.**

All of it hangs on one switch, set when a package is built. Without the switch the code is not in the package at all. The switch is off unless somebody turns it on, so forgetting it gives a clean package.

| In test versions only | Must be gone |
|---|---|
| Every command, press and screen opened, with the time | [ ] |
| Full timings, memory and network delay for the whole game | [ ] |
| Recordings sent from friends' machines to the host's | [ ] |
| Kept recordings of earlier games, and the folder they lie in | [ ] |
| The panel for timings | [ ] |
| The browser's store of recordings, the random key a host is known by, and Shift+F8 | [ ] |
| The line on the title page that games are recorded | [ ] |
| A hash every 25 turns in a game alone, and the graphics card's clock | [ ] |

| Stays | Why |
|---|---|
| Comparing the state between players | The game cannot be played together without it |
| A short crash record on the player's own machine | Saved and sent only by hand |

- [ ] The release check fails if a package holds any of the first table.
- [ ] One public package is opened and played, and its folder and its traffic are looked at.

## Also
- [ ] Settings of a game: standard has been won by people, not only by bots.
- [ ] Readers from the places shown have read the texts about them (`CAMPAIGN.md`, `DESIGN.md`).
- [ ] Musicians from the places have heard the music (`SOUNDTRACK.md`).
- [ ] Every outside file has its row and credit (`THIRD-PARTY.md`).
