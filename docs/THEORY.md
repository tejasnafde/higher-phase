# Theory map (v0)

Which texts each system rests on, what the owner's corpus already holds, and
what is missing. The corpus is `radicalize-me-v2/data/corpus/*.jsonl`
(13,039 documents on 2026-12-27; read only, never copied into this repo).

## What the corpus holds (title counts, 2026-12-27)
| Topic | In the corpus |
|---|---|
| Transition, the commune state | Lenin collected works (3,200+ documents: drafts of Immediate Tasks, Tax in Kind, A Great Beginning), parts of Anti-Duhring. Not held, despite title matches: Critique of the Gotha Programme, State and Revolution, On Cooperation (found by brief 01) |
| Accumulation debate | Preobrazhensky (35), Bukharin (92), Trotsky (240), Stalin (47) |
| Mass line, contradictions | Mao Selected Works (177), On the Ten Major Relationships, Peking Review (134) |
| Restoration | Szymanski, Is the Red Flag Flying? (19 parts); Park, The Political Economy of Counterrevolution in China (12 parts); Deng (148) as the primary source for the other side |
| Uneven development | Cope, Divided World Divided Class (20 parts); Amin (32); RUPE; Nkrumah, Cabral, Sankara, Fanon |
| Social reproduction | Kollontai (67), Zetkin (40), Krupskaya (29) |
| Planning in practice | Allende (53), Guevara (5), DPRK collections, Vietnam and Laos |
| Ecology | Dialectics of Nature (21) |

## What was missing on 2026-12-27
Since then Foster, Saito, Emmanuel, Hickel, the Patnaiks, Barkai, Vettese and
Pendergrass, and Kornai's *The Socialist System* have arrived (brief 10). Still
missing: Kornai's *Economics of Shortage*, Feldman's essays, the Anshan charter's
own text, the main text of *The Civil War in France*.

| Gap | Why the game needs it |
|---|---|
| Marx, Critique of the Gotha Programme; Lenin, State and Revolution and On Cooperation | The basis of the win conditions; the briefs list more gaps under "Not found" |
| Stalin, Economic Problems of Socialism in the USSR | The law of value under socialism, commodity production between sectors |
| Mao, A Critique of Soviet Economics; the Shanghai Textbook | The critique of the above, politics in command |
| Guevara, the budgetary finance system debate (1963 to 1964) | Moral against material incentives as a mechanic |
| Kantorovich, The Best Use of Economic Resources | Linear programming and valuations in kind: the plan solver |
| Cockshott and Cottrell, Towards a New Socialism | Labour-time accounting, computable planning |
| Glushkov (OGAS), Beer (Cybersyn) | The planning technology tree |
| Feldman and Mahalanobis growth models | Department I against Department II as numbers |
| Kornai, Economics of Shortage; Nove | The strongest criticisms, so the failure states are honest |
| Marx on metabolism (Capital vol. 3), Foster, Saito | The metabolic rift as a map mechanic |
| Emmanuel, Unequal Exchange; Hickel on drain | Sizing what the core owes |
| The Anshan constitution, Dazhai, Chollima and Taean | Workplace governance choices |
| Vettese and Pendergrass, Half-Earth Socialism | The closest existing game and its planning model |

Missing texts that are free to read are candidates for the corpus itself: that
intake is a separate task in `radicalize-me-v2`, with its own licence rules.

## System to source
| System (DESIGN.md) | Main sources |
|---|---|
| 1 Planning in kind | Kantorovich, Leontief, Cockshott and Cottrell, Glushkov, Beer |
| 2 Labour time | Grundrisse (disposable time), Capital vol. 1 ch. 10, Gotha |
| 3 Accumulation | Capital vol. 2 reproduction schemes, Preobrazhensky, Bukharin, Feldman |
| 4 Work to need | Gotha, State and Revolution ch. 5, Stalin 1952, Mao's critique |
| 5 Mass line | Mao (Some Questions Concerning Methods of Leadership), Guevara, Lenin on bureaucracy (Better Fewer, But Better) |
| 6 Contradictions | On Contradiction, Correct Handling, Ten Major Relationships |
| 7 Planet | Marx on metabolism, Engels (Dialectics of Nature), Foster, Saito |
| 8 Uneven development | Lenin (Imperialism), Amin, Emmanuel, Cope, RUPE |
| 9 Fronts | Lenin on subbotniks (A Great Beginning), GOELRO, war communism and its costs |
| 10 Withering | State and Revolution, Civil War in France, Szymanski, Park |

## Research briefs
Each file in `docs/research/` reads its sources and answers the same four
questions: what tension does the text describe, what choices did real planners
face, what went wrong and why, and how could a player feel it in 30 seconds.
