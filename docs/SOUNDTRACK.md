# The soundtrack

Everything below is in the game. Hear it by delegation and moment on `dev/soundtrack.html`, which uses the game's own player; effects are on `dev/score.html`. It was written by a program that cannot hear: it rests on measurement and musical reasoning, and the owner's ear decides.

## The owner's ruling (2027-01-02)
- Of the three directions offered, all are used. Which one plays depends on the player's delegation and on the point in the game.
- **The Internationale is heard once in the whole game, at an ending that is won.** The opening, the title and the loading screen have the game's own tune.

## One tune, and one missing note
A call climbs two notes and reaches: D E **A**, D E **C**, D E **D**, higher each time. Its five notes have no third above home, so it is neither major nor minor. **F sharp is missing, and play gives it back:** when forced work ends or hours are returned, the call reaches a fourth time, to F sharp, and home becomes a full chord. All four delegations play this tune, so it is one score.

## Who plays when, as built
| Moment | Plain | Harbour | Works | Junction |
|---|---|---|---|---|
| Opening and title | The whole tune without F sharp, by brass, iron and choir, the same for everyone. It begins while the game loads and runs on | | | |
| Planning, or the clock stopped in a round | Bowed string asks; pipe answers | Piano asks; clarinet answers | One horn asks; women answer | Steel bars ask; reeds answer |
| Round, first years (three parts) | Low steel string, soft drum, bowed string | Double bass, hand drum, clarinet and violin in turn | Tuba, great drum, horns | Striding string, tuned drums in front, steel bars |
| + each machine kit | Plucked string, wood, low bows, steel plate | Piano, bouncing cellos, small steel bars, horn | Brake drums, belts, anvil, snare and trombones | More bars, rail-joint wood, a string that never stops, plate |
| + each order given freely | Humming, then open voices | Violas, then high violins | Men humming, then women | Humming, then open voices |
| + each shift given back | Pipe, second bow, the tune doubled | Flute, cellos, clarinet beside the violin | Women, trombones, men singing the tune | Reeds, pipe, a bow beside the tune |
| People go without | The newest parts leave; the tune climbs two notes and stops | the same | the same | the same |
| A win for working people | The fourth reach: pipe and people | Violins and flute | Trumpets, bell and everybody singing | Bow and people |
| Deaths | The score goes quiet. No sad tune | the same | the same | the same |
| Congress | Horns speak, women answer; who is heard depends on the stage, and only a drum and a hum are left while votes are counted. The same for everyone | | | |
| Ending, won | The fourth reach, then the refrain of The Internationale once, then a quiet choir for as long as anyone stays | | | |
| Ending, lost | One trombone that begins the call and does not reach | | | |

- **Spectators**, and seats that have no band yet, hear the plain's band.
- **What counts as a win:** an order that was forced and is now given freely, a shift given back, or a good made free. It is not told while people go without.
- **Changes fall on a first beat** and fade. A new part waits for the next four bars, and a drum figure three times over announces it. Planning has no beat, so it gives way within about a second.
- **A round does not come back within two minutes:** its form is sixteen sections of four bars, and tests hold every band to it, sparse, half full and full.
- **Local only:** the music reads the frame and writes nothing back.

## How it is made
Notes are played live and only the sounds are made ahead. The plan was to mix whole pieces ahead; a finished mix cannot lose a voice at the moment people go without, and two minutes of it would hold 42 MB.

- Models are worked out in a worker, one at a time. Recordings are fetched and decoded by the browser away from the page.
- The sounds of one delegation and of the hall (title, Congress, endings) are kept, and no others.
- A part whose sounds are late stays out. A scene whose sounds are late lets the one before it go on for a moment, and then begins with what there is.

| Measured on the owner's M1, other agents at work | Before | After |
|---|---|---|
| Worker time up to the title, effects included | 2.5 s | 12.7 s; brass and drum begin before the choir is made |
| Worker time over a whole game of one delegation (harbour) | 3.3 s | 19.6 s, of which 6 s as the Congress opens, for the endings |
| The round's own sounds, everything earned | not measured apart | Plain 2.2 s, harbour 0.2 s, works 8.0 s, junction 2.3 s |
| Sound in memory for the score | 83 MB with the effects | 45 MB at the title, 83 MB in a round (harbour), 88 MB in the Congress |
| Longest block of the page | 0.26 s, once, as the sound device opens | 0.27 s, the same one |
| Longest tick of the player after that | 9 ms | 8 ms |
| Sound files | none | 3.3 MB, CC0 |

Loudness in the game at its usual volumes: rounds -21 LUFS in the first years to -18 with everything, trouble -24, a win -14 to -16, planning -24 to -27, Congress -19 to -27, title -18, won -17, lost -24. Nothing clips.

## What is borrowed
| Idea | From | In |
|---|---|---|
| D E G A C from D | Steps with many owners: Raga Megh, Carnatic Madhyamavati, the Chinese shang mode [1]. We take the steps; a raga is far more | All |
| Eight beats; a figure three times over, landing on the first beat | Keherva and tihai [2, 3] | Plain, junction; the announcement in all |
| Three, three and two | Sub-Saharan Africa, and with enslaved people to the Americas [4] | Plain, harbour |
| Music made of machines | Mosolov's *Zavod*, 1926 to 1927; Avraamov's Symphony of Sirens, Baku, 1922 [5, 6]. The idea, no bar of either | Works |
| The Internationale | Pierre De Geyter, 1888, public domain; harmony and setting made here | Ending, won |

Recordings are single notes from VSCO 2 CE and VCSL, CC0 (`THIRD-PARTY.md`). The choir is modelled: no recorded one with an allowed licence was found.

**Not checked by any musician.** Players from Punjab and from Mumbai should hear the bands that stand for them before release, separately, named and paid, and able to refuse. A region of the campaign gets a band only the same way.

Sources, all Wikipedia, read 2027-01-01, enough to begin with only: [1] Pentatonic scale, [2] Keherwa, [3] Tihai, [4] Tresillo (rhythm), [5] Iron Foundry, [6] Arseny Avraamov.

## Still the owner's to decide
1. Real singers for the choir, the part most likely to sound false?
2. Who asks the musicians from the regions, and is there money to pay them?
