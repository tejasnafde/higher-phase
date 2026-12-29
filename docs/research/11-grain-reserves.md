# 11. Grain reserves: keeping a harvest when nobody keeps it for gain

**How to read this.** Three kinds of statement are kept apart.
- **Stated:** a source says it. A key such as [C1] points to the source list. A star, such as [B1*], means I saw only a search excerpt, or the source is second-hand or weak. Check starred figures before they go on screen.
- **Computed:** my arithmetic, shown.
- **Proposal** or **inference:** mine. No source supports it directly.

Units: 1 Mt = 1 million tonnes. One load = 50,000 t. Game figures come from `src/shared/scenarios/grain-line.ts` as read on 2026-12-29.

**Verdict.** Dry grain in a decent store hardly rots. What fails is getting it out again: loading hands, wagons, and someone able to receive it. Socialist reserves failed mostly in what was counted, whom it was taken from and when it was released, seldom in the building. For scenario one, the Harbour already has an emergency store of two loads. The smallest useful rule makes that store age, so it must be eaten and refilled.

## 1. How long grain keeps

**Heat and moisture decide it.** FAO gives the longest safe storage in days for grain that nobody treats [F1]:

| Moisture | 20 C | 25 C | 30 C |
|---|---|---|---|
| 13% | 180 | 115 | 90 |
| 14% | 100 | 50 | 30 |
| 15% | 50 | 30 | 15 |
| 17% | 22 | 12 | 5 |

At 30 C, one point of moisture (13% to 14%) cuts the time by two thirds. Managed stores last for years because the grain is drier, aired and fumigated.

| Crop | Moisture for long storage in heat [F1, F2] | Normal period in ordinary state stores, China [N1] |
|---|---|---|
| Wheat | 13% | 5 years |
| Paddy (in the husk) | 14% | 3 years |
| Milled rice | 13% | not given; Indian rules require a covered godown [C1, s. 3.2] |
| Maize | 13% | 3 years; an older standard says 1 to 2 [N2*] |
| Pulses | 15% (beans) | 2 years, listed with oils |

Brown rice lasts about two weeks in the tropics [I1]. I found no tested figure for milled rice kept 12 months in tropical heat.

**Loss by kind of store, hot climates first**

| Store | What the source reports |
|---|---|
| Traditional farm stores | Up to 50 to 60% lost at worst; scientific storage 1 to 2% [K1] |
| Woven bags against sealed bags, on farm | Maize, Kenya, 6 months: 36 to 48% lost against 0 to 2%. Maize, Benin, 150 days: 19 to 27% against 0.5 to 6% [K1] |
| The same, pulses | Kenya, 6 months: 60 to 96% of grains damaged in woven bags; no change in sealed ones [K1] |
| Open plinth under covers (India) | Wheat and paddy only, "usually less than one year" [C1, s. 3.2]. A 2015 committee said no more than three months [A1] |
| Covered godown, bags (India) | One Punjab godown: 0.3 to 0.4%, storage and transit [A1]. FCI and ICAR authors: 0.3% in three years, equal to silos when well managed [R1] |
| Steel silo (Moga, Punjab) | No loss or gain in store; 0.25% allowed in transit; refuses wheat above 12% moisture [A1] |
| Sealed bunker (Israel) | 15,567 t of wheat at about 11%, 15 months: 0.21% [B1*] |
| Cooled and controlled atmosphere (China) | Under 1% in state stores, by official statement [N4*] |

**Two warnings.**
- Weight misleads. Indian wheat *gained* 0.55% in store over 2017-22 because it took up water; rice lost 0.16% [C1, s. 3.9]. A store can report no loss while quality falls.
- Sealing does not replace drying. Sealed maize at 18 to 21% moisture failed after 30 days [K2*].

## 2. What a reserve costs, and which step is tightest

| Step | Figure | For one load (computed) |
|---|---|---|
| Move | 2,600 t a train (brief 09) | 19.2 trains |
| Load by hand | 50 kg bags [A1]; nine hours of free time a train [L1*] | 1 million bags; 173 train-hours at the siding |
| Load in bulk | 700 t an hour [L2*]; a train in under five hours [L3*] | Under 96 train-hours |
| Dry paddy, 21% to 14% | Mills receive it at 20 to 22% [A1]. Industrial dryers average 5.57 MJ per kg of water, range 2.58 to 14.71 [Y1] | 81 kg of water a tonne: 4,070 t of water, about 23 TJ or 6.3 GWh of heat |
| Fumigate | On average every 15 days in the audited stores [C1] | Trained crews and gas-tight covers. No shift count found |
| Chill | 44,928 kWh for 7,500 t over 180 days, a maker's slide [Y2*] | 6 kWh a tonne: 0.3 GWh a half year |
| Steel | 46 t for a 4,000 t silo [S1*] | About 575 t, shells only, without foundations or siding |
| Land | A silo needs about a third of a warehouse's land [C1] | |

FCI's own workforce fell from 52,223 (2010-11) to 29,162 (2021-22) [A1, annex 6]. The auditor quotes management that loading is "labour intensive" [C1].

**The bottleneck is despatch, at both ends.** The best evidence comes from the game's own district [C1, s. 3.6.5]:
- **Sangrur.** A silo of 100,000 t was taken over in May 2020 without its rail siding. It was filled that June. The wheat was still stuck in April 2023.
- **Barnala.** A silo of 50,000 t, exactly one load, had its siding by February 2020. It had no bulk wagons, and nobody at the other end could receive bulk grain. 48,054 t sat there for nearly four years.
- Nationally, 67,564 of 80,622 planned trains left in five years: 16% short [C1, table 4.3].

For paddy the dryer comes first, since wet paddy cannot wait. For wheat harvested in a dry April it does not matter. **Inference:** a reserve that sits before the bottleneck is not a reserve for the city. It should sit on the eaters' side of the loading platform.

**Turning over.** Oldest first is cheap if the old grain goes out as part of the normal ration, because the train was coming anyway. It is expensive if it is a separate movement. A bag store needs "a huge number of labor" to build and break stacks [R1]. I found no source for shifts per tonne turned over.

## 3. How large, who holds it, and what went wrong

**Three ways to size it**
- *By rule of lead time* (Ethiopia, 1987): people at risk x ration x months until imports land. 400 g a day for four months gave 204,600 t [E1]. This is the clearest rule I found.
- *By share of the year's eating:* 17 to 18% is quoted as the international safety line [N4*].
- *By days, in the city:* China asks its large and medium cities for 10 to 15 days [N3].

Computed for scenario one: the Harbour eats 2.5 loads a round, so two loads are 0.8 of a round, about 73 days.

### Comparison table

"Not found" means I looked and found no usable figure. H marks a source written by a hostile government.

| Country, period | Who held it | Size | Filled by | Released by | Worked | Went wrong | Source |
|---|---|---|---|---|---|---|---|
| **India**, 2017-23 | FCI and state agencies | Norm 41.1 Mt on 1 July; average held 55.0, peak 90.1 | Open purchase at support price | Ration, sales | Average stock about twice the norm | No maximum level; no policy for the excess; trains short | [C1] |
| **India**, 1997-2002 | FCI | 18 to 58 Mt | Same | Ration entitlement narrowed | Stock existed in the 2001 drought | Offtake fell 28.9% in the drought year: full stores, hungry people | [U1] |
| **USSR**, 1928-33 | State | Under 1.4 Mt expected on 1 July 1933; the famous 4.53 Mt is called "mythical" [T2*] | Procurement; exceptional measures from 1928 | Allocations of food | Reserves were drawn down to feed people | Small harvests; exports cut late; peasants' own reserves gone | [T1, T2*, X1] |
| **USSR**, 1946-47 | State | 10 Mt on 1 Feb 1947 by one count; disputed | Procurement, 17.5 of 39.6 Mt harvested [T5*] | Too little, too late | Not found | War damage, drought, and priority to stocks | [T3, T4*] |
| **USSR**, 1963 | State | 7 to 11 Mt | Procurement | Grain imports | City supply held through imports | Leaders learned of the shortfall only in mid-August | [T6, H] |
| **China**, 1956-61 | State; communes and teams | 4 to 5 Mt a year planned into reserve; about 30 Mt drawn down by 1961 | Tax in kind, quota purchase | Resale to villages; grain sent back in 1961 | Return of grain ended the famine | Rigid collection, false reports, exports | [M1, X4] |
| **China**, 2018-24 | Centre is "ballast stone", localities "first line of defense" | Wheat and rice for over a year [N4*]; 670 Mt of standard stores | Purchase | Rotation, sales, emergency | Two levels, city reserves, loss under 1% [N4*] | Not found | [N3] |
| **Vietnam**, 1978-90 | State, "National Reserves Sector" | Not found | State purchase; peasant duties | Not found | Not found | Northern shortages in 1988; corruption reported in the reserve | [V2, V3*] |
| **Vietnam**, 2021-25 | National reserve | 500,000 t in 2025: 220,000 regular, 280,000 bought to hold up the price | Tender | Free rice: 128,954 t in 2025* | One stock serves growers and disaster relief | Small: 5 kg a person (computed, 100 million people) | [V1] |
| **Laos**, from 2009 | State food enterprise; two millers on credit | About 5,000 t pilot; 25,000 t a year bought for army and officials | Credit, purchase | Mechanics "not clear" | Not found | Rules never settled. 1975-90: not found | [O1] |
| **DPRK**, 1995-97 | Public Distribution System | Stocks "negligible", gone by late June 1997 | State purchase, imports, aid | Nine-level ration: 100 to 900 g a day | Still the main cereal source for about 70% of people in 2015 [D7] | See causes below | [D1 to D4] |
| **Cuba**, from 1962 | State trade, ration book | Not found | Imports, state purchase | Ration at fixed price | One entitlement for all households* | 2025: ration rice came late when fuel or ships did* | [Q1*] |
| **GDR**, 1970s | State; reserve body* | Not found | Plan purchase | Rotation through enterprises* | Stores "generally adequate" | Wet 1977 harvest (35% water) overloaded the dryers | [G1, H] |
| **Poland**, 1970s-83 | State; private farms kept their own | Not found | Purchase; imports | Fodder favoured state farms | Farm stocks eased storage | About 4 Mt a year lost in harvest, storage and milling [G2*] | [G1, H] |
| **Hungary**, 1970s | State | Not found | Purchase | Not found | Export surplus* | Government saw that storage must grow | [G1, H] |
| **Romania**, 1970s-89 | State | Not found | Compulsory delivery* | Rationing from 1981* | Storage better than its neighbours | Food exported to repay debt while rationed at home* | [G1, H] |
| **Bulgaria**, 1970s | State | Not found | Not found | Not found | Not found | Drying and storage short* | [G1, H] |
| **Yugoslavia**, 1987 | Federal reserve | Tender for 100,000 t of wheat to rebuild it | Imports | Not found | Not found | Not found | [G3*] |
| **Albania**, 1990-91 | State | Not found | Not found | Not found | Not found | Drought, collapse of supply, then food aid* | [G4*] |
| **Ethiopia**, 1982-91 (Derg) | Relief Commission, apart from the trading body | Target 180,000 t; actual in 1984 not found | Not found | Declared emergency plus a committee | Kept apart from trading stock | Restricted grain trade; war. Later (2008) unpaid loans cut 200,000 t to 17,000 | [E1, E2] |
| **Nicaragua**, 1980s | ENABAS | Not found | Purchase at a good price | Sold below cost | Growers and eaters both supported | Contras destroyed 8% of its silos in one season; spare parts ran out | [J1] |

**Not found as national reserves:** Mongolia, Mozambique, Angola, Burkina Faso under Sankara. In Mozambique, war cut roads and relief convoys*. Burkina's grain board was held back by price, budget and space*.

**Village granaries.** In Niger, 87% of the village cereal banks set up since 2004 were still working in August 2008; those that failed did so through management, theft, or because villagers did not feel the bank was theirs [W1*].

### Causes of failure, kept apart

| Cause | Where it shows |
|---|---|
| **War** | USSR 1946: a harvest of 39.6 Mt against 95.5 in 1940*. Nicaragua: silos as targets. Mozambique, Ethiopia |
| **Sanctions, blockade, isolation** | Nicaragua and Cuba: parts, fuel, credit. DPRK: no credit. Poland 1982-83: feed imports cut [G2*] |
| **Weather** | USSR 1931-32 and 1946; China 1959-61; DPRK floods 1995 and 1996, drought 1997; GDR 1977 |
| **Loss of trade partners** | DPRK and Cuba after 1990; Albania; Vietnam in 1988, when allies refused help [V3*] |
| **Planners' own errors** | China 1958-60: collection did not fall when harvests did. USSR: late correction. India: stock with no use rule. DPRK: maximum yield built on imported inputs |

**The four famines, with their ranges.**
- **USSR 1931-33.** 5.5 to 10.8 million deaths in the literature, as summarised by Naumenko, Markevich and Qian [T7*]. Tauger holds that the main cause was a small harvest from natural disaster. He finds that the state "did have small reserves of grain, but continually drew these down to allocate food" [T1]. Others put more weight on policy.
- **USSR 1946-47.** 1.0 to 1.5 million excess deaths. Ellman argues that state surplus stocks "seem to have been sufficient" to feed those who died [T3]. Wheatcroft answers that no such free stock existed, since much of it was already allotted [T4*].
- **China 1959-61.** 16.5 million (Coale), 30 million (Banister), 45 million (Dikotter), all as cited in [M1]. Those authors estimate that inflexible, progressive collection explains 32 to 43%.
- **DPRK 1995-2000.** 600,000 to 1 million (Goodkind and West) [D5]; a later study gives about 240,000 to 420,000 [D6*]; conjectures reach 3 million. FAO and WFP say the 1995 floods made "an already and rapidly deteriorating food supply situation much worse, rather than caused" it. They name the loss of Soviet and East European trade and inputs [D1].

**What to take from it (inference)**
1. A count that nobody can check is worse than no reserve. False reports fill the map with grain that is not there.
2. Growers' own grain is the first line of a reserve. Mao said of 1954 that a flood year was met by buying 7,000 million catties more (3.5 Mt, computed), and called it a mistake; purchase was cut the next year [X4].
3. A reserve needs a ceiling and a rule for release, fixed before the bad year.
4. Hoarded stock beside hungry people can happen without profit, when safety of the stock outranks its use.

## 4. When no one stores for gain

**What the texts say**
- **Marx, *Capital* vol. II, ch. 6, "Costs of Storage".** "Whatever may be the social form of the products-supply, its preservation requires outlays for buildings, vessels, etc." These costs are "deductions from the product", yet necessary. "The more concentrated socially the supply is, the smaller relatively are the costs." The supply needed falls as transport improves [X2].
- **Marx, *Capital* vol. II, ch. 20, sec. XI.** Stock above the year's direct needs, above all of food, "is tantamount to control by society over the material means of its own reproduction. But within capitalist society it is an element of anarchy" [X3]. This is the reserve in one sentence.
- **Marx, *Critique of the Gotha Programme*, part I, 3.** Before consumption, society deducts "reserve or insurance funds to provide against accidents, dislocations caused by natural calamities, etc." [X5].
- **Lenin to Krzhizhanovsky, 14 May 1921.** Plan for three harvests: 200, 250 and 300 million poods (3.3, 4.1 and 4.9 Mt, computed). "Deduct a reserve for the contingency of war, interruptions in railway communication" [X6].
- **Stalin, "Results of the July Plenum", 1928.** Calls for "formation, without fail, of a state grain reserve" [X1].
- **Mao, "Intra-Party Correspondence", 29 April 1959.** "Set aside a little each year and increase reserve grains year by year." He tells cadres that "many of these false statements were the result of pressure from above" [X7]. The web edition takes the text from a Red Guard collection.
- **Mao, "Economic and Financial Problems", 1942.** In the Border Region, granary accounts "were not clearly kept" [X8].
- ***Fundamentals of Political Economy* (Shanghai, 1974).** Reserves too low "cannot satisfy the needs for filling the gap"; too high, they withhold resources from present production [X9].

*Capital* vol. II is not in the corpus. I read the two chapters on marxists.org.

**What changes.** A private holder stores when he expects a higher price, so he gains from the shortage. That power goes. But his price also told others that grain was short, and gave a reason to turn stock over. A planned reserve must replace both functions (inference):

| Old signal | What a planner watches instead |
|---|---|
| Price rises | **Days of eating in hand**, by place; rations missed or cut |
| Price falls at harvest | **Room left** in the stores before the harvest, and dryers free |
| Discount on old grain | **Age of the oldest lot**; its moisture and temperature |
| Futures price | **A range of harvests**, low, middle and high, as Lenin asked, published ahead |
| Trader's inspection | **Counted stock**, checked by people who do not answer to the holder |

**Three standing rules (proposal).** *Fill* when the harvest is above the middle forecast, after seed and growers' eating. *Turn over* by age, through the normal ration. *Release* automatically below a set number of days, so no official has to admit failure first.

## 5. Techniques, and what each needs first

Each is a standing choice with a running cost, not a step on a ladder.

| Technique | What it gives | What it needs first | What it costs for good |
|---|---|---|---|
| Sealed bags, village scale | Pest loss near zero without gas | Dry grain; a supply of liners | New liners; care against tears |
| Sealed bunker | A cheap store for a glut | Grain at about 11 to 12%; flat drained ground | Slow to open; best emptied in one go |
| Dryer | Paddy and maize can be kept at all | Fuel or power at harvest | About 6.3 GWh of heat a load |
| Bulk handling | Fast despatch, no head-loads | Siding, bulk wagons **and a bulk receiver** | Spare parts; a decision on the loaders' work and pay |
| Fans and chilling | Years of life in heat | Steady power, trained operators | About 6 kWh a tonne each half year |
| Heat and moisture probes | Trouble seen early | Someone free to act on the reading | Repair, calibration |
| Milling near the eaters | Paddy keeps longer than milled rice | Power and a mill at the city | Husk travels: more wagons |
| Hardier varieties | Smaller losses in a hot March | Years of seed work | Seed fund, trials |
| Spreading stores by region | One bad monsoon does not hit all | Trust in shared counts | Longer hauls |

China reports ventilation in 750 Mt and circulation fumigation in 280 Mt of storage [N3]. India planned 14.03 Mt of silos and had 1.97 Mt by September 2023 [A1]. The difference lies in organisation as much as in equipment (inference).

## 6. Crops by place and climate

**How sure is this?** Zhao and others (2017) give the change in world yield for each 1 C of global warming, without adaptation or the CO2 effect: maize -7.4% (+/- 4.5), wheat -6.0 (+/- 2.9), rice -3.2 (+/- 3.7), soya -3.1 (not significant) [Z1]. Newer crop models with CO2 differ. By 2100 under high emissions they give maize -24% but wheat +18%, with model disagreement still large [Z2]. Direction is safer than size.

Staples and limits below are general knowledge, not checked against a source for each cell. The shifts are cited.

| Region | Main staples | Limits | Expected shift |
|---|---|---|---|
| **Punjab and the Indo-Gangetic plain** | Wheat, rice | Groundwater, spring heat | India: wheat -9.1% per 1 C (+/- 5.4) [Z1]; rice -10 to -30% and maize -25 to -70% across 1 to 4 C [P10]. **Maize is no safe refuge from heat** |
| **Deccan and dry India** | Sorghum, millets, pulses | Rain, thin soils | No regional figure found |
| **Mekong and mainland South-East Asia** | Rice | Salt water, floods | Vietnam rice -5.5 to -8.5% at +1 C; Cambodia rice -45% by 2080 [P10] |
| **North and north-east China** | Wheat, maize, soya | Water in the north, short season | China maize -8.0% per 1 C (+/- 6.1) [Z1]; NE maize -17% by 2030 in one study [P10] |
| **Russia, Kazakhstan, Ukraine** | Wheat, barley | Drought, winter | Russia wheat -7.8% per 1 C (+/- 6.3) [Z1]; high latitudes gain in newer models [Z2] |
| **Europe** | Wheat, maize | South: water and heat | Maize -10 to -25% at 1.5 to 2 C, -50 to -100% at 4 C; the north does better than the south (high confidence) [P13] |
| **North America** | Maize, soya, wheat | Heat; plains aquifers | US maize -10.3% per 1 C (+/- 5.4) [Z1]; small grains in southern Canada may gain, less so past 2.5 C [P14] |
| **Mexico and Central America** | Maize, beans | Dry corridor, steep land | By 2050 (A2 scenario): maize -4 to -21%, beans -19%, rice -23% [P12] |
| **Brazil and the Plate** | Soya, maize, wheat | Clearing of the Cerrado, drought | Brazil maize -5.5% per 1 C (+/- 4.5) [Z1]; Cerrado soya and maize among the worst hit (high confidence) [P12] |
| **West Africa and the Sahel** | Millet, sorghum, maize, cassava | Rain, soil nutrients | Maize -9% at 1.5 C, -41% at 4 C; sorghum -2% at 1.5 C, -5% at 2 C [P9]. Cassava suitability -3.7 to +17.5% by 2030, Africa-wide [Z3*] |
| **East and southern Africa** | Maize, sorghum, cassava, wheat | Rain, labour at weeding | All Africa, three main cereals: median -10% with adaptation at 2 C, -33% without [P9] |
| **Australia** | Wheat | Winter rain | South-west wheat down by up to 30% by 2050 (high confidence) [P11] |

**Two points for the campaign**
- **Bad years come together.** IPCC cites a rise in the chance of simultaneous maize failure from 6% to 40% a year at 1.5 C and 54% at 2 C. A separate study puts losses above 10% in all four top maize exporters at once at 7% a year at 2 C and 86% at 4 C [P5]. Trade between regions insures less; stock insures more.
- **Water and heat pull apart.** In Punjab maize saves water but suffers from heat. In West Africa sorghum loses less than maize. The best crop really does differ by place.

## 7. Proposal for the first scenario

**Lead's note, 2026-12-29.** This section was written against the rules on `build`, before the
work on weather and summer crops was merged. On that branch (`a9acf75`) paddy already grows seven
loads and maize and pulses five, two of either are pledged to other cities, and a hot March is
already in the weather. So the yields in rule 1, and the sums that start from them, must be fitted
to those rules before anything is built.

**Rejected by the owner:** rule 4, the store that ages. It contradicts section 1: dry grain in a
decent store keeps for longer than the scenario lasts. Keeping grain costs loading, a train,
room, and the people elsewhere who go without it. Loss belongs to grain left in the open. What
stands is that other cities fetch grain with their own gang and wagons, or the player keeps it.

**Where the game stands.** In the code I read, neither summer crop yields any grain. Paddy costs 0.35 m of water, maize and pulses 0.10. So maize must win. The Harbour's emergency store at Borivali already holds two loads, which never age. I found no hot March in the weather rows.

### Variant A: "Keep or send on" (my pick)

**The one new thing to learn:** *stored grain gets old, so a reserve must be eaten and refilled.*

1. **Harvest.** In round three paddy brings in **two** loads, maize and pulses **one**. The player gives each paddy load an order: *keep* or *send on*. Maize and pulses always go on.
2. **Send on.** Other cities take it with **their own gang and wagons**, one load a round, by the older line from Bathinda. It uses none of the Plain's shifts. It does use one of that line's two slots, which are the way round when fog shuts the single line. It counts on a row, "Fed elsewhere".
3. **Keep.** The load goes to Borivali on the player's own loading, slot and unloading. If the store is full, the oldest load comes out and is eaten that round in place of a new arrival. That is the whole of turning over.
4. **Age.** A load past its second year loses half. The two opening loads are already one year old. Grain left on the open plinths through a second monsoon can no longer be kept.
5. **Release.** If the Harbour's meals would fall short, the store opens by itself. The council may also open it. Neither counts as an emergency order, which the scenario's win rule forbids. Seed and village grain are never counted as reserve.

**A bad year.** A hot March takes 13%: 17.25 x 0.13 = 2.2 loads (computed). What is left to send falls from 10.4 to 8.2.
- With hand loading only eight loads can leave anyway. **The hot March is then hidden by the loading problem.**
- With the railhead and home cooking, the Harbour is 1.8 loads short. A fresh store of two covers that once. A store let go to one load does not.
- With common kitchens the need is eight, and the reserve is hardly touched. Kitchens are a reserve too.

**The cost both ways.** With ordinary monsoons, a paddy year lowers the water by 0.49 m and a maize year by 0.24 (computed: 0.14 for wheat plus 0.35 or 0.10).

| Paddy summers in four | Water fall | Against the 1.5 m limit |
|---|---|---|
| 0 | 0.96 m | Safe, but the reserve is not renewed from paddy |
| 1 | 1.21 m | Safe |
| 2 | 1.46 m | Just inside |
| 3 | 1.71 m | Broken |

So the water already in the game allows **two paddy summers**, and one weak monsoon in a paddy year (+0.14 m) spoils the second. The question becomes *which* summers, not which crop. That is the reason for my pick.

**What the player sees.** Two stacks at Borivali, each with its harvest year painted on the end, and one line: "Mumbai can eat for 10 weeks from this." (Computed: 0.8 x 13 = 10.4 weeks.) An old stack turns dull before it is lost, never after. The forecast shows the chance of a hot March two rounds ahead, as other weather does.

**Invented figures:** two loads and one load of summer grain; the visiting gang's one load a round; two years of life and the loss of half; the opening age; the chance of a hot March (try 0.2 from year two); any extra dock shifts for a swap (try two a load). Two years is deliberately shorter than China's three for paddy and five for wheat, to fit a four-year game. Say so in the notes.

**What could still break it.** Once the railhead runs, spare wheat (0.4 load a year, plus the old pile) may fill the store without any paddy. Then maize is best again. Rule 4 on plinth grain is there to limit this. It is the first thing to measure. I do not claim balance.

### Variant B: "The claim"

There is no ageing store. Each summer load sent on earns a written claim on the city that ate it. In a short round the Harbour may call the claim, and a load arrives one round later on that city's wagons. It is smaller to build and shows solidarity well. But it hides the work of storage, which the owner asked for, and it fails when both regions have the same bad year (section 6).

**Pick: A.** It uses a store, a limit and a line the game already has. It makes the water limit bite as a choice of years, and it teaches the true lesson of Sangrur: grain counts when it can reach the eaters.

## 8. Proposal for the campaign

1. Two levels of reserve: a local one in days of eating, a world one held in different climates.
2. Size = people at risk x ration x rounds until help lands. Better transport shrinks it, as Marx says.
3. Crops differ by region in grain, water, labour and heat. Warming moves these numbers during play.
4. Bad harvests grow more linked past 1.5 C, so the world store matters more later.
5. The map shows *reported* stock. Inspection by workers from elsewhere turns it into *counted* stock.
6. Pressing a region for targets raises its reports, not its grain.
7. Taking growers' own reserve or seed fills the store now and cuts the next harvest.
8. A ceiling and a release rule are voted before the bad year. Changing them in the crisis costs time.
9. Sealing, drying, bulk handling and chilling are standing choices, each with crews, power and parts.
10. War, blockade, weather and lost partners appear as separate causes, so players can answer each.

## Sources

Opened unless starred. "Corpus" means read there; the link is the corpus record's own.

**Storage and handling**
- [F1] FAO, *Grain storage techniques*, T0522E, "Temperature and moisture". https://www.fao.org/4/T0522E/T0522E09.htm
- [F2] FAO, X5065E, ch. 4. https://www.fao.org/4/X5065E/x5065e04.htm
- [I1] IRRI, Rice Knowledge Bank, storage. http://www.knowledgebank.irri.org/step-by-step-production/postharvest/storage
- [K1] Kumar and Kalita, "Reducing Postharvest Losses during Storage of Grain Crops", 2017. https://pmc.ncbi.nlm.nih.gov/articles/PMC5296677/
- [K2*] *Foods* 13(5) 760, 2024. https://pmc.ncbi.nlm.nih.gov/articles/PMC10930799/
- [B1*] Navarro and others, "Airtight storage of wheat in a PVC covered bunker". https://www.sciencedirect.com/science/article/abs/pii/B9780444424174500591
- [R1] *Frontiers in Sustainable Food Systems*, 2021, policy brief by FCI and ICAR authors. https://www.frontiersin.org/articles/10.3389/fsufs.2021.675626/full
- [A1] ICRIER and ADM Institute, *Reducing Post-Harvest Losses in India*. https://www.icrier.org/pdf/Reducing-post-harvest-losses-in-India.pdf
- [Y1] *Processes* 12(3) 532, 2024, review of energy in paddy drying. https://mdpi.com/2227-9717/12/3/532
- [Y2*] Graintechnik, sales slides. https://www.iaom.org/wp-content/uploads/06graintechnik18sar.pdf
- [S1*] AusLCI, steel silo record. https://www.auslci.com.au/process/c5b2406b-0366-3778-87d6-f41b5ce4bd5e/
- [L1*] Lok Sabha papers of 2005 on free loading time. [L2*] Business Standard, 2008. Excerpts only.
- [L3*] A silo operator's own page. https://www.adaniagrilogistics.com/silo-storage

**India and China**
- [C1] CAG of India, Report 20 of 2023. Link in brief 09, section 12.
- [U1] RUPE, *Aspects* 36, "Hunger". Corpus. https://rupe-india.org/36/hunger.html
- [N1] China, Measures on the storage of grain and oil, art. 20. https://lsj.beijing.gov.cn/tsfzlm/202201/P020220129406858052461.pdf
- [N2*] LS/T 1211-2008. http://www.chsrn.com/chsrn/file/2023-08-07/2c905ceb89b05a0f6350189cf375f532cac.pdf
- [N3] State Council white paper, *Food Security in China*, 2019. https://china.usc.edu/node/21088
- [N4*] PolicyCN, report of an official statement, 2024. https://policycn.com/commentaries/national-grain-reserves-able-to-supply-the-state-for-over-a-year-42499
- [M1] Meng, Qian and Yared, "The Institutional Causes of China's Great Famine". https://www.kellogg.northwestern.edu/faculty/qian/resources/MPQY_FINAL.pdf

**USSR**
- [T1] Tauger, *Natural Disaster and Human Actions in the Soviet Famine of 1931-1933*. Corpus. https://carlbeckpapers.pitt.edu/ojs/cbp/article/view/89/90
- [T2*] Davies, Tauger and Wheatcroft, *Slavic Review*, 1995; opening page only. https://www.cambridge.org/core/journals/slavic-review/article/stalin-grain-stocks-and-the-famine-of-19321933/3359EB3EEF22890B969720BEE5BDF9A7
- [T3] Ellman, 2000, abstract. https://ideas.repec.org/a/oup/cambje/v24y2000i5p603-30.html
- [T4*] Zima 1996 and Wheatcroft 2012, as quoted on Wikipedia, "Soviet famine of 1946-1947".
- [T5*] Harvest and procurement of 1946: *Seventeen Moments in Soviet History*, Michigan State University.
- [T6] CIA memorandum, 26 December 1963. https://nsarchive.gwu.edu/sites/default/files/documents/smg7qj-7lorz/16.pdf
- [T7*] NBER working paper 29089; excerpt only. https://www.nber.org/system/files/working_papers/w29089/w29089.pdf

**Other countries**
- [V1] VnEconomy, January 2026. https://en.vneconomy.vn/vietnam-reaches-record-500000-tons-in-national-food-reserves.htm
- [V2] *Doi Moi: Vietnam's Renovation Policy and Performance* (corpus, part 5), quoting *Dai Doan Ket*, 1990. https://hdl.handle.net/1885/133702
- [V3*] Christian Science Monitor, 25 April 1988, citing Western diplomats. https://csmonitor.com/1988/0425/o1cam.html
- [O1] FAO, *Lao PDR Rice Policy Study*. https://www.fao.org/3/a-i3177e.pdf
- [D1] FAO/WFP mission, December 1995. https://www.fao.org/4/W0051e/W0051e00.htm
- [D2] The same, December 1996. https://www.fao.org/4/w3690e/w3690e00.htm
- [D3] The same, mid 1997. https://www.fao.org/4/W5502e/W5502e00.htm
- [D4] The same, November 1997. https://www.fao.org/4/w7289e/w7289e00.htm
- [D7] FAO, *Outlook for Food Supply and Demand in 2015/16*, DPRK. Corpus. https://www.ncnk.org/sites/default/files/content/resources/publications/a-i5572e.pdf
- [D5] Goodkind and West, 2001, abstract. https://ideas.repec.org/a/bla/popdev/v27y2001i2p219-238.html
- [D6*] Spoorenberg and Schwekendiek, 2012; excerpt only.
- [Q1*] Cuban and foreign press, 2025-26; excerpts only.
- [G1] NATO Economic Committee, AC/127-WP/592 Add. 1, 1978. The Bulgarian storage remark is from an excerpt of the companion paper. https://mfa.bg/upload/77493/AC_127-WP_592-ADD1_ENG_NHQL555876.pdf
- [G2*] Christian Science Monitor, 23 August 1983, citing a US expert report. https://csmonitor.com/1983/0823/082349.html
- [G3*] Reuters, 1987, in the Reuters-21578 test set. https://metacpan.org/release/KWILLIAMS/reuters-21578/source/test/15582
- [G4*] US country study, Albania. https://countrystudies.us/albania/89.htm
- [E1] IFPRI, *Strategic Grain Reserves in Ethiopia*, 2011. https://cgspace.cgiar.org/server/api/core/bitstreams/b17b2cda-991c-4255-9442-b99fab96bbee/content
- [E2] FAO, W4979E. https://www.fao.org/4/w4979e/w4979e0f.htm
- [J1] *Envio* 42, December 1984. https://www.revistaenvio.org/articulo/3818
- [W1*] The New Humanitarian, on cereal banks in Niger; excerpt only.

**Theory and texts**
- [X1] Stalin, "Results of the July Plenum", 1928. Corpus. https://www.marxists.org/reference/archive/stalin/works/1928/07_13.htm
- [X2] Marx, *Capital* vol. II, ch. 6. https://www.marxists.org/archive/marx/works/1885-c2/ch06.htm
- [X3] The same, ch. 20, sec. XI. https://www.marxists.org/archive/marx/works/1885-c2/ch20_03.htm
- [X4] Mao, "On the Ten Major Relationships", 1956. Corpus. https://www.marxists.org/reference/archive/mao/selected-works/volume-5/mswv5_51.htm
- [X5] Marx, *Critique of the Gotha Programme*. Corpus. https://www.marxists.org/archive/marx/works/1875/gotha/ch01.htm
- [X6] Lenin to Krzhizhanovsky, 1921. Corpus. https://www.marxists.org/archive/lenin/works/1921/may/14.htm
- [X7] Mao, "Intra-Party Correspondence", 1959. https://www.marxists.org/reference/archive/mao/selected-works/volume-8/mswv8_30.htm
- [X8] Mao, "Economic and Financial Problems in the Anti-Japanese War", 1942. Corpus. https://www.marxists.org/reference/archive/mao/selected-works/volume-6/mswv6_35_10.htm
- [X9] *Fundamentals of Political Economy* (the Shanghai Textbook). Corpus, part 22 of 31.

**Climate**
- [Z1] Zhao and others, *PNAS*, 2017. https://pmc.ncbi.nlm.nih.gov/articles/PMC5584412/
- [Z2] Jagermeyr and others, *Nature Food* 2, 2021. https://experts.illinois.edu/en/publications/climate-impacts-on-global-agriculture-emerge-earlier-in-new-gener/
- [Z3*] Jarvis and others, *Tropical Plant Biology* 5, 2012; excerpt only. https://link.springer.com/doi/10.1007/s12042-012-9096-7
- [P5], [P9] to [P14] IPCC AR6 WGII, chapters 5 and 9 to 14; searched, not read through. https://www.ipcc.ch/report/ar6/wg2/downloads/report/IPCC_AR6_WGII_Chapter05.pdf (change the number for the others)

## Not found

- Shifts per tonne for turning over, stacking or fumigating. Yearly cost of carrying a tonne of buffer stock.
- Reserve sizes for Cuba, and for any East European state except the Yugoslav tender. For this region the corpus has nothing on reserves, and the one full source is NATO's.
- Stocks in Ethiopia in 1984; in Vietnam before 1990; in Laos 1975-90; in Mongolia, Mozambique, Angola and Burkina Faso at any date.
- A state's own account of its reserve for any row on Eastern Europe, the DPRK or Cuba.
- Blocked or failed: ScienceDirect (bunker), Business Standard 2008, The New Humanitarian, NBER 29089, a Human Rights Watch report and two USAID papers on Mozambique, the USDA paper on Eastern Europe, the Oxfam study of West African reserves, China's grain administration site.

## Literature we lack

Checked against the corpus on 2026-12-29 by title, author and link. None of these is in it. Most useful first.

1. **R. W. Davies, M. B. Tauger, S. G. Wheatcroft, "Stalin, Grain Stocks and the Famine of 1932-1933", 1995.** How much grain did the state really hold, and how did a false figure enter the record?
2. **Marx, *Capital*, volume II, 1885.** The theory of stock, and of the reserve as control by society. Free on marxists.org.
3. **Kenneth R. Walker, *Food Grain Procurement and Consumption in China*, 1984.** What was taken, resold and kept, province by province?
4. **R. W. Davies and S. G. Wheatcroft, *The Years of Hunger*, 2004.** Which part of 1931-33 was harvest, which was planning, and what was corrected when?
5. **S. G. Wheatcroft, "The Soviet Famine of 1946-1947, the Weather and Human Agency in Historical Perspective", 2012.** Were the 1947 stocks free to use?
6. **Medea Benjamin, Joseph Collins, Michael Scott, *No Free Lunch: Food and Revolution in Cuba*, 1984.** How did the ration and its stocks work from inside?
7. **Karl-Eugen Wadekin, *Agrarian Policies in Communist Europe*, 1982.** How did the East European states buy and hold grain? A state reserve history from the GDR would be better, but I found no title.
8. **Stephan Haggard and Marcus Noland, *Famine in North Korea*, 2007.** How did the distribution system fail? Hostile in politics; read it against the FAO reports.
9. **Adam Fforde and Stefan de Vylder, *From Plan to Market: The Economic Transition in Vietnam*, 1996.** How did state grain purchase work before and after 1986?
10. **Alemayehu Lirenso, work on Ethiopia's Agricultural Marketing Corporation, 1980s.** Exact title not confirmed. What did quota purchase do to growers' own stocks?
