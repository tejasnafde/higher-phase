# 19c. Robots, world models, and who buys

**Verdict.**
1. The owner is right. Brief 19 looked at the wrong machine. World models that move robots made a large jump in 2026, and more in 2027 is the safest bet here.
2. A jump in ability is not yet a jump in work. Fewer than one humanoid in five goes to a factory or warehouse, and the ones there work at a third to half of a person's pace.
3. The best evidence for self-improving research is one outside audit: about twice the old pace at one firm. It is not proof of a runaway, and its authors do not rule one out.
4. The campaign's 5, 20 or 60 minutes is right at the bottom, too low in the middle and at the top. "Only after 2045" is too late for the top.
5. Proposed for 2060: **5, 50 or 110 minutes** a person a day, office machines included. In the fast world 25 come by 2040.
6. The world should deal how *good* the machines are. The table must *build* how many there are.
7. Knowledge jobs: the young are hired less where these tools replace tasks. There is no mass unemployment by December 2026, and one good source shows office vacancies rising again.
8. Who buys? For a while, owners, the state and the rich. Marx does not say that capital must stop because workers are poor. He says it breaks down violently, again and again.
9. So `HISTORY.md` may use the lost way up, falling wages and a crash. It should not say that capital *cannot* go on without workers' purchases.
10. The plan's advantage is not better robots. It can turn a saved hour into a shorter day instead of a dismissal.

## How to read this
**Stated:** a source says it, keyed like [R1]. A star, [R1*], means I saw an excerpt or a second-hand report. **Computed**, **guess** and **proposal** are mine. Researched 30 and 31 December 2026.

**My bias.** I am a model made by Anthropic. Its product is judged in sections 2 and 4, and its own figures appear there. It gains if you believe progress is fast, and also if you believe the harm to jobs is small. Someone else should check both sections.

## 1. Machines, December 2026

### What is shown
| Evidence | Result | Who says so |
|---|---|---|
| **GR00T 2,** a "world-action model": it predicts the next images and the next movement together [R1] | 40% success on 50 tasks never shown on that robot; 95% after five demonstrations each. The 50 were picked among those it learns well, so the 95% is partly built in | The maker, NVIDIA |
| Same, assembling parts tipped in a heap | 97 to 98 of 100 trials, with a second model watching and repairing errors. Trials last 5 to 14 minutes | The maker |
| **RoboDojo,** July: 18 real tasks, many makers' models [R2] | Best model 12.8%. A person steering the same robots: 100% | University benchmark |
| Same benchmark, simulated half | Best 8.8% in July [R2]. By November 75.8%, with a second model helping, on one of three test layouts [R1] | July: the benchmark. November: the maker |
| **Survey of 11 tasks,** February [R3] | Parcel picking is in production. Folding and tidying work in the lab. Cooking is "early research stage". Robots are "typically 3-10x slower than humans" | Epoch AI, independent, from public evidence |

- **For the owner:** a rise from 8.8% to 75.8% in four months, even in simulation and self-reported, is the shape language models showed before they became useful.
- **Against haste:** I found no independent test of a late 2026 robot model on real work.
- **Why reliability decides.** Take a job of 24 steps. At 99% a step it succeeds 79% of the time. At 99.9%, 98% (computed). Homes and fields have many steps and no engineer standing by.

### What is deployed
| Place | Figure | Source |
|---|---|---|
| Factories, old kind | 5 million industrial robots, most following a script | [R4], in brief 19 |
| Service robots sold to firms, 2025 | About 250,000*, up 24%: 117,000 for transport, 45,000 for cleaning, 17,000 for farms | Trade federation [R5] |
| Humanoids, 2025 | 6,900 reported sold [R5]; market firms count 13,000 to 16,000 [R6*] | They do not agree on what a humanoid is |
| Humanoids, first half of 2026 | Over 22,000; 12.8% to manufacturing, 4.9% to logistics, over 60% to shows, research and data collection [R7*]. Other counts: 19,100 to 30,000* | Market firms |
| Who makes them | Chinese firms: 97% by one count [R8*] | |
| Pace | 30 to 50% of a person, on stacking boxes and checking quality; 80% is the aim for 2027 [R6*] | The maker's officer |
| Car plant trial | 90,000 parts in 1,250 hours [R9]. That is 72 an hour, against 129 if the target cycle ran without a pause (computed). Its aims are published, its rate of human rescue is not | The maker |
| Towels | 200,000 folded in three months, 99% accepted; napkins at 60% of human speed | The maker, through [R3] |
| Apples | 80% of attempts succeed; 7.5 seconds an arm [R10] | Researchers, own field trial |
| Homes | First deliveries of one US$20,000 model reported this month [R11*]; reviewers say people steer much of it from afar | Press |

The brief's two secondary figures hold, with a warning: the counts rest on makers' reports and differ by half.

### What limits the number
- **Repair comes first.** One trade report gives 200 to 500 hours between failures, against over 50,000 for a fixed arm [R12*]. At 500 hours and 16 hours a day a robot stops about 12 times a year (computed).
- **Batteries:** 2 to 4 hours, less under load [R13*]. Swapping packs solves it at the price of more packs.
- **Screws and magnets.** Precision roller screws come from few makers [R14*]. China made about 94% of the strongest magnets in 2024 [R15*]. Magnet estimates run from 1.3 to 3.5 kg a robot*. A billion robots would need 1.3 to 3.5 million tonnes, or 6 to 17 years of today's output if that is about 200,000 tonnes* (computed).
- **Power is not the wall.** A billion robots at 0.3 kW (guess), 16 hours a day, use about 1,750 TWh a year (computed), without the computing halls. That is large, and possible.
- **Data.** Models now learn from about a million hours of filmed human work [R1]. So the workers' hands are the raw material. Brief 19 told how garment workers near Delhi refused the cameras.
- **Politics.** In July the United States barred new models of foreign humanoids [R8*].

## 2. Research that speeds itself up

**What is claimed.** Anthropic says machines wrote 96% of its merged code on one day in November, and led about 51% of its research work, up from under 1% in February [S1*]. OpenAI wants an automated researcher by March 2028 [S1*]. These are the firms' own numbers.

**The best evidence for.**
- METR, an outside evaluator, spent eleven weeks inside Anthropic. It finds benchmark scores rising 1.9 times as fast as before October 2025 (range 1.5 to 2.8), and guesses that about 80% of the speed-up is due to AI. It saw no clear bottleneck for the next twelve months [S2].
- The length of task that models finish half the time doubles about every 3.6 months on METR's combined set [S3].

**The best evidence against.**
- Across the public models it tested, the same evaluator does "not see strong acceleration or deceleration" [S3].
- Models have worse judgement than experts where feedback is slow or unclear [S3]. Most politics, care and farming is like that.
- Work done by machines alone is not yet a large part of the gain [S2].
- The firm blacked out most of the evidence METR found most informative, so readers must take its word [S2].

**The owner's 10 to 100 times.** I believe the experience, and it is not odd: staff at Anthropic reported 12 times in October. METR calls such polls "only very loose evidence", and the pace of the whole firm rose about twofold [S2]. Both can be true. One person's drafts multiply, and the work then waits for a test, a decision, a customer or a part.

**What it means for robots (my judgement).** Software for robots will improve quickly. A gearbox still has to run 5,000 hours before anyone knows that it lasts 5,000 hours, and a foundry takes years. Self-improving research shortens the wait for skill far more than the wait for machines.

## 3. Three paths

### The sum
> minutes saved = robots x hours a day x speed against a person x share that truly replaces work x 60 / people alive

- "Share" takes off idling, tending, rescue and repair. All four inputs are **guesses**. The number of people is the usual UN projection, from memory: 8.6, 9.2, 9.7, 10.0 and 10.2 billion.
- "Robots" means machines that can be taught many jobs. Pumps, tractors, washing machines and fixed arms are not counted. They save more, sooner.
- **The ceiling.** Physical work open to robots, after tractors and common kitchens have done their part: farming 22 minutes, making 22, building 13, moving 7, cooking and cleaning 47, mines and energy 15. Together **126 minutes** (computed from brief 19's table; the halving of farm and kitchen work is a guess). Care of people is left out on purpose.

| Path | Year | Robots, millions | Hours x speed x share | Work replaced a robot | Minutes saved |
|---|---|---|---|---|---|
| **Slow:** they stay clumsy outside halls | 2030 | 0.5 | 6 x 0.35 x 0.4 | 0.8 h | 0 |
| | 2040 | 5 | 8 x 0.4 x 0.5 | 1.6 h | 0 |
| | 2050 | 40 | 10 x 0.5 x 0.6 | 3 h | 1 |
| | 2060 | 150 | 12 x 0.6 x 0.6 | 4.3 h | **4** |
| **Middle:** good in works and kitchens by the 2040s | 2030 | 2 | 8 x 0.4 x 0.5 | 1.6 h | 0 |
| | 2040 | 40 | 14 x 0.6 x 0.6 | 5 h | 1 |
| | 2050 | 250 | 16 x 0.8 x 0.65 | 8.3 h | 13 |
| | 2060 | 600 | 18 x 0.9 x 0.7 | 11.3 h | **41** |
| **Fast:** reliable by the early 2030s | 2030 | 5 | 10 x 0.5 x 0.5 | 2.5 h | 0 |
| | 2040 | 200 | 18 x 0.9 x 0.7 | 11.3 h | 15 |
| | 2050 | 600 | 20 x 1.2 x 0.75 | 18 h | 63 (held at half the ceiling) |
| | 2060 | 900 | 20 x 1.5 x 0.75 | 22.5 h | **88** (held at 70% of it) |

*Worked example, middle 2050:* 250 million x 8.32 hours x 60 / 9,700 million people = 12.9 minutes.

- **By 2070** (same method): slow 12 minutes with 400 million robots, middle 63 with 900 million, fast 88. In the fast world robots beyond that do new work: forests, soil, old housing.
- **Is it possible to build them?** At eight years' life (guess), 900 million robots mean 112 million new ones a year. That is about as many machines as the world makes cars, and each is some twentieth of a car's weight (from memory). The fast path needs the stock to grow 45% a year through the 2030s. The middle needs 35%, the slow 26%.
- **Against the banks.** Goldman Sachs expects 890,000 humanoids shipped in 2030 [F1*]. Adding up a smooth rise from its 2026 figure gives 1.8 million by then, my middle path (computed). Morgan Stanley sees about 1 billion by 2050 [F2*], above my fast path. Banks sell shares in this.
- **War and revolution are not in the table.** They could take ten years off any path.

### Which work, and when (guesses)
| Work | Slow | Middle | Fast |
|---|---|---|---|
| **Stores, loading, sorting** | 2035 | Now to 2032 | Now to 2030 |
| **Making** | Simple loading | Most loading, some fitting, 2045 | Most fitting, 2038 |
| **Field** | Weeding, spraying | Fruit and vegetables on level land, 2045 | Terraces and orchards too, 2042 |
| **Common kitchen** | Washing up | Preparing, washing, serving, 2042 | Whole shifts with one cook, 2036 |
| **Cleaning** | Floors | Halls, wards, laundries, 2040 | Homes, 2037 |
| **Building** | Surveying, carrying | Works-made homes put up on site, 2050 | Much of a site, 2042 |
| **Care** | Fetching | Lifting, night rounds | Lifting, washing if the person wants it. Never the company |
| **Repair** | People | People, with a machine that finds the fault | Robots repair robots, people judge and invent |

### New figures
Office machines come on top. For the world's average day I take 2 minutes (slow), 4, 7 then 9 (middle), and 10, 16 then 20 (fast), for 2040, 2050 and 2060. The top is brief 19's case in which the exposed quarter of jobs is halved.

| Total minutes | 2040 | 2050 | 2060 | 2070 |
|---|---|---|---|---|
| **Slow** | 2 | 3 | **5** | 15 |
| **Middle** | 5 | 20 | **50** | 75 |
| **Fast** | 25 | 80 | **110** | 110 |

**Is the present text wrong?** Its 5 stays. Its 20 is what the middle reaches in 2050, not the end. Its 60 is passed by the fast world before 2050. Its "after 2045" fits the middle path only. I give no odds. If forced: slow 3 in 10, middle 5, fast 2 (guess).

**A warning for the design.** These are minutes per human being, children included, out of about 158 paid and 85 in home kitchens and cleaning. For each adult, 110 minutes is about 2 hours 20 (computed, with 77% adults). In the fast world the four-hour day will nearly fall into the table's lap. The other six goals must then do the work.

## 4. Displacement and demand

### Jobs, late 2026
| Evidence that it has begun | Evidence that it has not, or not yet |
|---|---|
| United States payrolls: workers aged 22 to 25 in exposed jobs stand 19% below where they would be. The cause is fewer hires, not dismissals [J1] | The same paper: "no evidence of widespread, economy-wide job displacement". Experienced workers show no gap. Its authors call it descriptive, not causal |
| Denmark: firms that took up AI in 2023 had 11% lower employment growth than others by late 2025 [J2] | Denmark's total employment is not visibly affected, nor are pay or the young as a whole. Those not hired found work elsewhere [J3] |
| Long unemployment in the United States: 28% have searched for 27 weeks or more, the highest outside a recession since 1950 [J4] | Unemployment 4.0%. Vacancies are **rising** in software and banking, the sectors that had dragged them down [J4] |
| India's five largest software firms have added no jobs, net, since fiscal 2023 [J5*] | Tens of thousands of beginners are still hired each year. How much is due to AI is disputed [J5*] |

**Reading.** The gate narrows first. A person who is never hired is in no redundancy figure. I found **no** measured fall in manual wages caused by office workers coming down. The owner's chain is a sound forecast of what capital would do with much better machines. It is not yet an observed fact.

### Marx and Lenin
- **The reserve army.** Accumulation makes "a disposable industrial reserve army, that belongs to capital quite as absolutely as if the latter had bred it at its own cost". In ordinary times it "weighs down the active labour-army", whose members must "submit to overwork" (*Capital* vol. 1, ch. 25, s. 3). Those set free include "their future substitutes in the rising generation" (ch. 25, s. 3). That is the missing young hire of 2026. This is how a lawyer's lost post lowers a cook's wage: through competition, without anyone deciding it.
- **Selling is not making.** "The conditions of direct exploitation, and those of realising it, are not identical." Sales are limited by "consumer power based on antagonistic conditions of distribution" (vol. 3, ch. 15).
- **The root.** "The ultimate reason for all real crises always remains the poverty and restricted consumption of the masses", set against capital's drive to produce as if there were no limit (vol. 3, ch. 30).
- **But Marx blocks the easy version.** It is "sheer tautology" to say crises come from too little buying. They are "always prepared by precisely a period in which wages rise generally" (vol. 2, ch. 20, s. 4). Higher pay is no cure, and low pay alone is not the cause.
- **The labour aristocracy.** High monopoly profit "makes it economically possible to bribe the upper strata of the proletariat", and imperialism tends "to create privileged sections also among the workers" (Lenin, *Imperialism*, ch. 8). Lenin meant workers of about 1916. Stretching this to a whole salaried middle class after 1945 is our step, and not his.

### Was the post-war settlement made from fear of the USSR?
**For.** After 1917 elites in threatened countries conceded shorter hours and transfers (Rasmussen and Knutsen, abstract only) [W1]. The first statistical test finds that rivalry between the blocs drove welfare spending up on both sides, most of all in the 1970s [W2]. Closeness to communist events goes with lower top incomes in rich countries, more so where unions and communist parties were strong [W3].

**Against.** The same test finds no such effect in the 1960s, and no reinforcement from large communist parties [W2]. Korpi gives the credit to workers' own organisation [W4*], and Swenson finds employers who wanted some reforms [W4*]. Hedin argues that in Sweden Soviet influence worked mostly through images, and set employers and workers apart [W5].

**Judgement.** Fear of revolution raised the price that organised workers could charge. It did not replace organising. Colonial and unequal trade helped to pay (`DESIGN.md`, system 6). So write "a concession won by organised workers, made cheaper to grant by empire and more urgent by the USSR". "A gift made out of fear" would erase the workers.

### Who buys?
**The simple answer, "nobody", fails.** The counter-case is serious:
1. **Owners sell to each other.** Mines sell to foundries, foundries to robot works, robot works to mines. A 2026 paper, not peer reviewed, shows on paper a closed economy of firms with no human consumers at all [D1]. The idea is old. Tugan-Baranovsky argued something near it, and Marx grants part of it: constant capital circulates "at first independent of individual consumption".
2. **The rich buy.** The top tenth is put at about 45% of United States consumer spending. The author of the figure trusts its rise and not its level [D2*].
3. **The state buys:** arms, halls, police, and allowances that keep people alive and quiet.
4. **It is visible.** AI building was about 0.8% of United States output in early 2026, and the leading source of growth in private investment [D3].

**The reply.** Marx finishes the sentence: consumption "definitely limits it nevertheless, since constant capital is never produced for its own sake" (vol. 3, ch. 18). It "may go on undisturbed for some time", and then returns fail to come in. Lenin held both halves against Tugan-Baranovsky: machine-making can and must outgrow consumer goods, and cannot run "in complete independence" of them (*A Note on the Question of the Market Theory*, 1898). Also, profit comes from living labour. If all firms shed it, the rate of profit is pressed down (vol. 3, ch. 13 to 15).

**Where that leaves us (my judgement).** Marx's reply rests on production for profit through a market. If a few owners held machines that did *everything*, they would need neither wages nor sales. That would hardly be capitalism, and it would be worse. No evidence puts it near 2030.

**If they can sell to each other, what follows for workers?**
- *They lose a weapon.* A strike hurts only where labour is needed. Power shrinks first in offices, and lasts longest in ports, grids, care, farms and repair.
- *Hunger beside plenty is stable for longer than we would like.* Food can be cheap and still out of reach.
- *Crisis is likely, and a crisis frees nobody by itself.* It can end in fascism or war.
- *So the time to act is while labour still counts.* For the 2030 opening that is a better reason than "nobody is left to buy".

**For `HISTORY.md` (proposal):** gates close to the young; office people compete for manual work; wages fall in the rich countries too; investment feeds on itself, then the returns fail and the halls crash; the state offers allowances and police; dockers, grid crews, nurses and laid-off clerks organise together. Every link has a source above except the manual wage and the last one, and the game may invent those openly.

## 5. What the plan can do, and what the game should change

**What capital cannot do with the same machine**
- *Use it where wages are low.* Capital compares the robot with the wage, so the worst-paid work gets machines last (*Capital* vol. 1, ch. 15, s. 2, as read in brief 19). A plan compares hours with hours, and can send the first ones to cane fields and sewers.
- *Shorten everyone's day.* A firm that saves a tenth of its hours dismisses a tenth of its people.
- *Let care, teaching and governing grow.* Capital grows them only where someone pays.
- *Share what one robot learns.* The federation counts 171 makers of humanoids [R5], each guarding its data.

**What capital does well, said fairly.** Rivalry between 171 makers tries many designs fast. A plan that picks one too early gets one fault everywhere. Keep several.

### Eight proposals
| | Rule or choice | Figures (proposed) | System |
|---|---|---|---|
| 1 | **The world deals quality, the table builds number.** The seed sets pace, reliability and which work robots can learn. Minutes come only from robots built, placed and kept running | Reach by 2060: 5, 50, 110 minutes. Signs show in trials over years 3 to 12, not 5 to 25 | 1, 8 |
| 2 | **A robot is a kit with a fitter.** Too few fitters, and the fleet stands. Fitters come from the best crews, who also mend pumps | At 500 hours between faults and 4 hours a repair: 47 fitters per 1,000 robots. At 5,000 hours: 5 (computed, 1,000 working hours a year each) | 2, 8 |
| 3 | **Where first?** One block goes to the heaviest work, the longest week, or the branch that makes more robots. Each is right in some worlds | The card shows whose week falls, by sex | 2, 3 |
| 4 | **The metal is wanted elsewhere.** Magnets and copper also make wind turbines, motors and tractors. Old robots are a mine | 1.3 to 3.5 kg of magnets each; life 8 years | 1, 6 |
| 5 | **The crew decides, and can stop it.** They vote it in, hold the switch, and agree before they are filmed to teach it. Skip this, and proposals from the floor dry up and trust falls | One round to ask. Skipped: a slower start and an open grievance | 5 |
| 6 | **A trade someone loved.** When a trade goes, its people choose: teach, keep a hand workshop, or move. Without a workshop the skill is gone in a generation, and so is the way back when the fleet stops | 1 in 20 of the old crew keeps the craft alive | 2, 5, 8 |
| 7 | **Who holds the works?** The opening stock of robots and most of their makers sit in East Asia. Share machines, share drawings, or build second works? Each has a lamp on the transfer card | 0.5, 2 or 5 million robots in 2030, by world | 6, 8 |
| 8 | **One fault, one morning.** A shared model fails everywhere, or someone seizes the controls from afar. Two or more designs halve the reach and cost a tenth of the gain | One long blow in fast worlds | 8, 9 |

**Every world winnable without them.** Set the pace of the game on pumps, tractors, rail and common kitchens. In a robot world the metal, power and fitters spent on robots are not spent on those. A table that refuses robots must reach the same day by year 35 to 40.

**The fast world's own troubles.** The day is short by 2050 and the meeting hall is empty, because nobody needs a neighbour any more. The fitters' college holds the only hands that can restart a city. A cook of thirty years is thanked and has nowhere to go. Robots can clear a hillside in a week, and somebody must say no. Wear leaves a mountain of dead machines. Short hours do not prove the goal "people govern", and people must still do it.

**How to test it.** In the toy world run 40 unseen worlds four ways: no robots, all robots, a fixed share, and try first then choose. The first must win about as often as the last. "All robots" must lose in most slow worlds. If robots are always worth building, raise the need for fitters before anything else.

## 6. What is weakest
- **Section 3 is arithmetic on guesses.** Double the speed and share, and the middle path becomes the fast one. Its use is to show *which* guess matters: hours of real work per robot, more than the count.
- **The best robot results are makers' own,** weeks old, on chosen tasks. Repair, magnet and battery figures come from trade pages.
- **Not checked:** the counts of humanoids at their source; the original interview on pace; the books of Korpi, Swenson, and Rasmussen and Knutsen; war taxation as a rival cause of the post-war settlement; jobs in China, Africa and Latin America; measured rescue rates; armies' use of robots.
- **Not run:** any simulation.

## 7. Sources
**Robots.** [R1] NVIDIA, GR00T 2 white paper, December 2026, in part, https://research.nvidia.com/labs/gear/gr00t-2/assets/gr00t2_whitepaper.pdf. [R2] RoboDojo, https://arxiv.org/abs/2607.04434, tables 1 and 2. [R3] Epoch AI, 10 February 2026, https://epoch.ai/publications/where-autonomy-works-evaluating-robot-capabilities-in-2026. [R4] International Federation of Robotics, see brief 19 [B2]. [R5] Same, service robots 2026, summary, https://ifr.org/img/worldrobotics/Executive_Summary_WR_2026_-_Service_Robots.pdf (the total of 250,000 only in excerpt). [R6*] https://e.vnexpress.net/news/tech/tech-news/humanoid-robots-only-half-as-efficient-as-humans-says-third-largest-global-maker-ubtech-5009929.html, after the *Financial Times*. [R7*] Counterpoint, through https://www.humanoidsdaily.com/news/global-humanoid-shipments-surpass-22-000-in-h1-2026-as-agibot-leads-and-form-factor-debates-intensify. [R8*] https://www.techtimes.com/articles/327758/20260920/china-humanoid-factory-hits-10-minute-production-pace-us-bans-new-robot-imports.htm. [R9] https://www.figure.ai/news/production-at-bmw. [R10] https://arxiv.org/abs/2606.14089. [R11*] Headline in *Interesting Engineering*, 30 December 2026, and review pages. [R12*] https://eu.36kr.com/en/p/4133977808398082. [R13*] https://www.smashingrobotics.com/how-long-does-a-humanoid-robot-battery-last. [R14*] McKinsey, excerpt. [R15*] IEA figures, excerpt; the rest of the magnet figures from newsletters.
**Research.** [S1*] Press reports of the firms' statements. [S2] METR, 5 November 2026, https://metr.org/blog/2026-11-05-anthropic-ai-rd-acceleration-assessment/. [S3] METR, 20 November 2026, https://metr.org/blog/2026-11-20-q4-2026-capability-update/. Both in part.
**Forecasts.** [F1*] https://finance.yahoo.com/technology/ai/articles/goldman-sachs-just-supercharged-humanoid-135551371.html. [F2*] Morgan Stanley, excerpt.
**Jobs.** [J1] Brynjolfsson, Chandar and Chen, abstract of August 2026, https://digitaleconomy.stanford.edu/publications/canaries-in-the-coal-mine/. [J2] Danmarks Nationalbank working paper, abstract, https://www.nationalbanken.dk/en/news-and-knowledge/publications-and-speeches/working-paper/2026/ai-adoption-and-firm-size-employment-effects-in-monthly-administrative-data. [J3] Its analysis no. 16, 16 September 2026, in part, https://www.nationalbanken.dk/media/zvyhig12/artificial-intelligence-and-the-labour-market-the-transition-has-begun.pdf. [J4] https://hiringlab.indeed.com/2026/12/04/november-2026-jobs-report/. [J5*] Trade pages.
**Welfare and the USSR.** [W1] https://www.cambridge.org/core/elements/reforming-to-survive/8513341F3D95D3392917AFC4CC211A31. [W2] Obinger and Schmitt, 2011, https://www.socium.uni-bremen.de/f/a9c45e6d68.pdf, results and conclusion. [W3] Sant'Anna and Weller, abstract, https://cede.uff.br/wp-content/uploads/sites/251/2021/04/TD-144-SANTANNA-A.-WELLER-L.-2019.-The-threat-of-communism-during-Cold-War.-A-constraint-to-income-inequality.pdf. [W4*] Second-hand. [W5] Hedin, 2022, https://www.europenowjournal.org/2022/10/09/re-assessing-the-soviet-impact-on-western-welfare-states/.
**Demand.** [D1] Sharma, https://arxiv.org/abs/2608.20231. [D2*] Zandi of Moody's, through a summary of a Bloomberg column, April 2026. [D3] https://epoch.ai/data-insights/ai-datacenter-share-gdp.
**Texts.** Marx and Lenin checked in the corpus or at marxists.org, in passages.
