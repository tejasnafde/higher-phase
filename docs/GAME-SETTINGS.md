# Settings of a game, chosen before it starts

**Ruled by the owner, 2027-01-02:** the limit on travel to work, and things like it, can be changed when a game is set up, as in Civilization VI's advanced setup and the custom game rules of Hearts of Iron IV. Which settings exist, and their steps, is proposed below and is tuned once the game runs.

What the two do: Civilization VI has a box for each way to win, a turn limit, and a scale from 0 to 4 for disasters ([Civilization wiki](https://civilization.fandom.com/wiki/Starting_a_new_game_(Civ6)), search summary only). Hearts of Iron IV has rules chosen before the start, with sliders that strengthen the large countries ([developer diary](https://forum.paradoxplaza.com/forum/threads/hoi4-dev-diary-custom-gameplay-rules.1112994/page-4), search summary only).

| Group | Setting | Standard | Other steps |
|---|---|---|---|
| **To win** | Longest way to work, one way | 30 minutes | 20, 45, 60 |
| | The day, all work and travel counted | 4 hours | 5, 6 |
| | The worst-off may fall behind the best-off by | 1 hour a day | half an hour, 2 hours |
| | Everybody means | everybody | 1 in 1,000 may be missed |
| **How it starts** | Machines and stores | as in 2030 | fuller, emptier |
| | Damage to soil and water | as in 2030 | lighter, heavier |
| | Trust | low | middling, very low |
| | Longest way to work that people accept | 90 minutes | 60, 120 |
| **What goes wrong** | Floods, droughts, sickness | as expected | fewer, more, far more |
| | The climate | as expected | slower, faster |
| | The old owners fight back | as expected | weaker, stronger |
| **The table** | Delegations, people and bots | host's choice | |
| | How well bots play | good | careful, sharp |
| | Length | 40 years | 20, without end |

**Rules for building it**
1. A setting is a whole number in the table `rule`, filled before the first round. It is in the hash and in the save, so every player has the same. It does not change during a game, except where the Congress may decide it.
2. Every setting is read from that one place. A rule that needs one never keeps its own copy.
3. Three ready sets (an easier first game, standard, hard) and then "change it yourself". A new player sees only the sets.
4. In a room everybody sees what the host changed from the standard before pressing ready.
5. Standard is the one we tune. Another mix may be unwinnable, and the screen says so.
6. **No setting takes away** free needs, the end of the old powers, or people governing. There is no capitalist way to win.
7. The scenario of the four places takes the settings that make sense in four years and hides the others.

The screen comes with the other new screens. All its words are written by Fable, and each setting has a symbol.
