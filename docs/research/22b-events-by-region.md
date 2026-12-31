# 22b. Events by region: South Asia, Eastern and Southern Africa, North America

**How to read this.** A first batch of 33 events for three seats, in the format of brief 22, which it extends and does not replace. Everything dated 2027 or later is invented, and so is every person. Three real-world facts were checked by web search and are sourced at the end. The rest is general knowledge. A star after an event's header means it holds one of the least sure facts, listed there. Odds are guesses. Written 2026-12-31.

## The shape

**Three times of a campaign.** An event belongs to one of them. The game never stores a "phase". It reads the same things the player can see.

| When | Read from the world | What the cards are about |
|---|---|---|
| **Early** | The first eight years, or any place where "keep something back" is still taken for granted | Shortage, the lost export, old habits, debts from the three years |
| **Nearing** | Five of the seven goals have held for a year in this seat | What to do with what is no longer needed. Good news with causes. Joy |
| **Stuck** | Year 20 or later, three goals or fewer, and one of four marks stands: an emergency term renewed, a post held three terms, a council without its quorum, books that differ from the yard | Our own offices: neglect, a promise in an old plan, the same few people |

A stuck card always says which of the four marks called it. That is the owner's rule on rotation: the game must show which failure it is.

**How one event changes with the time.** Three ways, and each event below that has an "Other time" line uses one of them.
1. **A changed line.** The same place and person, with one fact different. The rule book has still not been altered. The hut is in use again.
2. **A changed cost, or a changed lock.** The answer that was cheap early is dear when stuck. An answer locked early is what the council does alone when nearing.
3. **It can no longer happen,** and says why. What is left is a line of news, or the same weather with nobody hurt. Nature's dice keep their odds in every time. Only the harm moves.

**A joy card early is often a hard card.** S6 is the plainest case: a wedding notice when nearing, two people at a bus stand in 2031.

**What it asks of the data in brief 22.** Two more reads, `goalsHeld` at a seat and `habit` at a place, and one field on `HappeningDef`: `variants: { when: Test[]; text?: string; answers?: Answer[]; becomes?: 'news' | 'never' }[]`. The first variant whose tests pass is dealt. No new mechanism.

**The header of each event** gives its time, its kind (*dice* for nature's, *story* for people's) and its tone: **G** good, **H** hard, **M** mixed. The answer marked * is what the council does alone. "Why here" is the test the owner set: if the event could be moved to another continent by changing the names, it was rewritten.

**Counts.** 11 events a seat: 4 early, 4 nearing, 3 stuck. 6 are nature's dice. 12 are good news, and 5 of those ask for nothing. Seven grow out of the history (S1, S3, S9, E3, E4, A2, A10).

**Trust** is named by group in the "Later" lines and never counted.

---

## South Asia

The seat's contradiction is women's hours and Dalit skill locked away. It needs water, homes and kitchens, and has thirty years of falling wells.

**S1. The pots** (early, story, M) "The Lalbaug ward meeting ended at eleven. Fourteen women stayed to wash three hundred plates, as they have since the strike. The minutes say: kitchen as usual. Sunita Gawde has moved that next week the washing rota is item one, taken before anyone eats."
- *Answers:* A*: Take her motion. Every delegate washes by rota, and meetings run forty minutes longer. B: Fit a dish machine: twelve fitters, one round. C: Meet in shift time, three hours each.
- *Odds:* weight grows where women's unpaid hours are two or more above men's and a ward kitchen stands. None where no woman holds a seat, and the ward's page says so.
- *Later:* A moves "housework is women's" to *tried* in this ward. B: the same fourteen load the machine. C brings sixty more women to meetings, and the mills ask for their hours back.
- *Other time:* Nearing: the rota is custom, and the quarrel is over who is excused. It costs nothing. Stuck: no motion. The fourteen stop coming, the meeting loses its quorum, and that is how the council hears of it.
- *Why here:* the revolution began in this city's kitchens (HISTORY.md, section 5: the cooks "still wash up after every ward meeting").

**S2. Thin grain** (early, dice, H) "It was thirty-nine degrees at Khanna in the third week of March, with the wheat still filling. Gurmeet Kaur brought a handful to the purchase yard. The grains are thin and wrinkled. The rule book refuses a load with more than six in a hundred like that. Hers has twenty."
- *Answers:* A*: Buy it at full count. The mills get a tenth less flour from each sack. B: Refuse it, and feed her village from the store. C: Send 300 combines north from Madhya Pradesh today.
- *Odds:* a hot March, 1 in 12 across Punjab, Haryana and western Uttar Pradesh, more as heat rises. The grain is thin only where wheat went in after 20 November, because the paddy came off late.
- *Later:* A: small growers report true weights next year. B: thin grain is sold from the back of a tractor and leaves the books. C saves a tenth of the crop, and Madhya Pradesh's own late fields wait.
- *Other time:* Nearing: half the paddy is gone, wheat is sown three weeks sooner and fills before the heat. The same March comes and is a line of news. Stuck: the same card. The rule book was not changed after the last time, and Gurmeet knows what the yard will say.
- *Why here:* wheat after rice on one field is this plain's rotation, and the reason its wheat meets March. In 2022 the limit of six in a hundred was raised to eighteen for Punjab and Haryana [W1].

**S3. The seed train** (early, story, M) "Two wagons of seed wheat have stood at Jhanjharpur station for nine days. The Darbhanga committee sent them to repay what it took in 2028. Nobody from the villages has come. Ram Sagar Paswan says they will collect it when the people who took it come and say so under the banyan."
- *Answers:* A: Send them: eleven committee members, forty villages, three rounds away from their posts. B*: Leave the wagons, with a notice. C: An elected court hears the taking, in the open, at Jhanjharpur.
- *Odds:* certain once in the first twelve rounds, in each district where the world's seed says grain was taken.
- *Later:* A: the sown area is back in two seasons, and the landlords' men lose followers here: likely. B: the seed is fetched at night, and trust among the landless does not move. C names who gave the order. The landless think it just. The committee's own ward thinks it a humiliation.
- *Other time:* Stuck: the books say "repaid, 2031". The villages sow seed they kept, and report a third less land than they plough. The card arrives as a survey that does not match. Nearing, if A was done: cannot happen. Jhanjharpur sends seed to a flooded district unasked.
- *Why here:* north Bihar is where the committees took seed.

**S4. Murugan's bench** (early, story, G) "Every pump motor around Melur has been rewound by one man for twenty years. Murugan works at a bench outside his house in the colony, and has never held a post. The new technical school has sixty students, one lathe and no teacher of motors. The farmers have sent in his name."
- *Answers:* A: Appoint him now, on the farmers' word. Pumps wait longer for two rounds. B*: Examine him first: one year. C: Put the motor workshop on his street. Every student walks there.
- *Odds:* needs a new school, and a trade held by people who were kept out of posts. More likely where repairs are overdue.
- *Later:* A: forty rewinders in three years. B: he passes, and two others like him never apply. C: some families take their sons out in the first year, fewer in the second. It leaves the mark "taught from the colony", which S6 reads.
- *Other time:* Nearing: a third of the teachers came this way, and the question is whether Murugan must leave the bench for his year on the council. Stuck: he is still at the bench. The school teaches motors from a book, and pumps go to Madurai to be mended.
- *Why here:* a village and its Dalit colony are two places one street apart, and a trade follows birth. Needs a reader from Tamil Nadu before release.

**S5. Hilsa at Buxar** (nearing, story, G) "Jagdish Sahni pulled a hilsa out of the Ganga at Buxar on Thursday. Nobody has caught one there since his grandfather's time, and he did not know what it was. An old woman at the ghat told him. She also told him how to cook it, and stayed to see that he did."
- *Answers:* none. A line of news.
- *Odds:* certain once, five years after the gates at Farakka are rebuilt to let fish through, if the fishers on the Padma downstream have kept the closed season too.
- *Later:* hilsa at Prayagraj within ten years. Cooks in Kolkata dispute in print whether a fish caught so far upstream is worth eating.
- *Other time:* Stuck: the fish pass was built in year six. It has been shut since a flood, on an emergency order from the navigation office that nobody renewed and nobody ended. The fish crowd below the barrage, and it is a full card: open the gates, or hear the office first.
- *Why here:* one fish, one barrage (1975) and two countries of this seat. Before the barrage hilsa reached Prayagraj, and the catch was largest around Buxar [F1].

**S6. Notice on the board** (nearing, story, G) "On the council board in a village near Jind: Pooja and Sandeep will marry on 14 February and ask for the use of the chaupal. Her family are Jats. His are Valmikis. The council gave it by thirty-one votes to four. The four say they will come, and eat."
- *Answers:* none.
- *Odds:* needs ten years, a kitchen where everyone eats, and a council that a Dalit member has chaired.
- *Later:* nothing. It is in the minutes.
- *Other time:* Early: the same two are at Jind bus stand with one bag, and it is a hard card. A: a room and work in Rohtak today, which is what they asked for. B: twenty district delegates go to the village with them and stay a week. C*: an elected court sits in the village and hears every threat made. Their leaving counts as *forced* until they can visit. Stuck: the notice goes up and the council has had no quorum since harvest. They marry in Rohtak.
- *Why here:* it touches a grief people there really have. Needs a reader from Haryana, and a second writer.

**S7. The half canal** (nearing, story, M)\* "The Sutlej-Yamuna canal has lain half dug since 1990. Buffalo stand in it at Kapoori. Punjab grows a third of the paddy it did and its wells are rising, so Haryana has stopped asking for the water. Both councils want to know what to do with a ditch two hundred kilometres long."
- *Answers:* A: Fill it and give back the land: 2,000 hands, two rounds. B*: Leave it to the buffalo. C: Line it to carry monsoon overflow into the ground: four loads of cement.
- *Odds:* needs groundwater rising for five years on both sides.
- *Later:* C lifts wells around Ambala and Patiala in wet years, and is the first thing the two councils run together.
- *Other time:* Early: the wells fall on both sides, each council claims the river, and two letters reach the Congress in one week. The honest answer is less paddy, which neither has asked for.
- *Why here:* a real canal and a quarrel since 1982, which only less paddy can end.

**S8. Two leagues, one yard** (nearing, story, G)\* "The mill lorry yard in SITE, Karachi, is empty after two now. The tape-ball league took it in March: forty teams, a tennis ball wound in electrical tape, stumps drawn on a wall. The women's league has thirty-one teams and nowhere flat. It asks for the same yard at the same hours."
- *Answers:* A*: Alternate days. B: Pave the next yard: thirty builders, one round. C: Let the two leagues settle it, and print what they settle.
- *Odds:* needs a day of five hours or less, and women's free hours within one of men's.
- *Later:* C: they settle on mixed sides on Sundays, which no council member had thought of: possible.
- *Other time:* Early: the yard is full until ten at night. The league plays in the road under a lamp, and the card is about a clinic window. Stuck: the yard is empty because the mill is short of cotton. The men play. The women's league folded when the kitchen closed.
- *Why here:* tape ball is this city's own game.

**S9. Only he can read it** (stuck, story, H) "Vinod Sawant has chaired the Thane ration committee for twenty-one years. He is elected unopposed, because the ledger is in his own system and nobody else can read it. On Monday he was in hospital and no grain moved. He is back, and asks who will learn."
- *Answers:* A: Six people learn it beside him, on half shifts, for a year. B*: Elect him again. C: Forty former clerks rewrite the ledger so any shift can read it. Rations run slow for two rounds.
- *Odds:* called by the mark "a post held three terms", where too few people were trained.
- *Later:* A: the office rotates in two years, and he teaches. C finds eleven thousand names of the dead and a store nobody knew of: possible.
- *Other time:* Early: he has chaired for fourteen months and is good at it. No card, only a line: "re-elected, unopposed". That line is the sign, shown twenty years ahead.
- *Why here:* the ration clerks carried 2028 here, and "have become permanent chairs" (HISTORY.md, section 5).

**S10. Power at two** (stuck, story, H) "Field power in Beed still comes from midnight to six. Lakshmibai Jadhav's husband was bitten by a krait at the pump on Tuesday, at two in the morning. He is alive, in hospital at Ambajogai. Day power for the fields was promised in the plan of {year}. She has brought the page."
- *Answers:* A: Day power for the fields this summer. The Aurangabad works lose a shift. B*: Boots, lamps and antivenom at every health post. C: 6,000 solar pumps, if China and Mongolia sign.
- *Odds:* called by a promise three plan periods old. The bites follow night watering in the hot months.
- *Later:* A: nobody is bitten at a pump, and the works council asks who promised away its shift. C: two years, and then the wells drop unless noon pumping is counted.
- *Other time:* Early: the same power at the same hour, as a request. The page is not yet written. Answer A then wins the farm women's trust. When stuck it only stops the loss.
- *Why here:* this grid has spared its towns by watering its fields at night.

**S11. Which side of the bund** (stuck, dice, H) "Manchar lake is a hand below the top of its bund. Sehwan lies on one side, and the villages of Bubak on the other. Flood Commissioner Abro, in office since the flood of {year}, wants to cut on the Bubak side tonight. He has cut twice before without asking."
- *Answers:* A*: Cut tonight. Bubak gets six hours and boats. B: Hold, and raise Sehwan's ring bund: 4,000 hands. It may fail. C, needs village flood committees: Bubak chooses where the cut goes, by dawn.
- *Odds:* 1 in 15 in a monsoon round, after rain in the Kirthar hills. Double when the Indus runs high and the lake cannot drain.
- *Later:* A: Sehwan is dry, Bubak loses its wheat sowing, and the landlords' men find listeners there. C: the villagers cut where the water runs back to the Indus soonest.
- *Other time:* Early: the same water, and no commissioner. The council has never seen this lake full, and C is locked for everyone. Nearing: the committees exist, C is what the council does alone, and Abro's post ended years ago.
- *Why here:* on 4 September 2022 this bund was cut to save Sehwan, and Bubak went under a metre of water [M1].

---

## Eastern and Southern Africa

The seat's contradiction is an industrial enclave that can lift its neighbours or drain them. It needs light in villages and repair shops.

**E1. House fourteen** (early, story, M)\* "The roses at Naivasha went to Amsterdam by air, and no plane has come since April. Forty thousand people work in the rose houses, mostly women. In house fourteen Wanjiru Kamau has planted tomatoes and sukuma wiki between the rows. The lake is lower than it should be."
- *Answers:* A*: Vegetables for Nairobi in every house: two cold wagons a day. B: Close half the houses and leave the water in the lake. Homes and work in Nakuru for whoever wants them. C: The workers decide, house by house.
- *Odds:* certain once, in the first year.
- *Later:* A: greens in Nairobi through the dry months, and a low lake. B: the lake is back in six years, and the fishers at Karagita remember who was asked. C is slow, and keeps a tenth in roses for weddings and funerals.
- *Other time:* Nearing: a line of news. House fourteen sent roses to Kisumu for a wedding. Nobody ordered it.
- *Why here:* a whole lake town that grew one flower for another continent.

**E2. Nine in a hundred** (early, dice, H)\* "Nine parts in a hundred of Kariba's working water are left. Lusaka and Harare have power six hours a day. Chipo Banda, in the north bank control room, has two requests for the same four hundred megawatts: the Copperbelt smelters, and the hospitals and water pumps."
- *Answers:* A*: Pumps, clinics and homes. A third less copper this year. B: The smelters. The copper brings solar fields from China and Mongolia in two years, if they sign. C: Draw below the line and hope for rain.
- *Odds:* a dry year on the Zambezi, 1 in 10, three times that in an El Niño year. How low the lake stands depends on what both banks drew in the two years before.
- *Later:* A: the world is short of wire. B: two dark years, then solar at noon and Kariba kept for the evening. C is right two years in three. In the third both stations stop.
- *Other time:* Nearing: the dry year comes at the same odds, noon runs on the sun, and the lake stays above half. In a wet year the floodgates open and people drive out to watch.
- *Why here:* one lake, two countries, and the smelters on the same wire as the wards.

**E3. Two crews short** (early, story, H) "Number three shaft at Carletonville went down two crews short on Monday. Forty rock drillers took Friday's train home to Gaza province. Armando Macuácua, eleven years underground, said at the gate: they burned my bed in 2028, and nobody on this board has mentioned it since."
- *Answers:* A: An open hearing at the hostel on the winter of 2028: three weeks. B*: Train new crews: a year at three quarters of the output. C: A drill school and repair shop in Xai-Xai: eighty fitters, two rounds.
- *Odds:* needs the hostels unanswered, an open border, and homes ready in Mozambique.
- *Later:* A: some come back and some do not, and they say why in public. Migrants' trust rises. The board's own ward resents it for a year. C moves work towards the men. B fills the shaft until the next Friday.
- *Other time:* Stuck: nobody remembers to be ashamed. The rooms still sleep eight. Men leave and are not replaced, and the card asks whether the shaft should run at all. Nearing: the hostel is family flats, and Macuácua's daughter teaches ventilation at Xai-Xai. Cannot happen.
- *Why here:* the mines drew men from Gaza for a century and housed them in single men's hostels. Their going home is never a cost. The card is put to the mine.

**E4. One word in twenty** (early, story, G) "The clinic in Garissa has a nurse who speaks Kiswahili and patients who speak Somali. Since Monday a handset speaks both. Forty former data taggers in Nairobi built it in their own hours and signed it. Faith Otieno says it gets one word in twenty wrong, and they cannot yet say which."
- *Answers:* A*: Use it, with a person checking every dose. B: Give them a hall, two megawatts from Olkaria and a year, for twelve languages. C: Wait for a trial.
- *Odds:* needs the taggers' claim on the machines honoured, and free hours in Nairobi.
- *Later:* A: a wrong dose is caught: likely. B: more languages at the Congress, and fewer people who learn to interpret.
- *Other time:* Stuck: the handset is in every clinic and no interpreter has been trained for fifteen years. It comes as an error: the same wrong word in forty clinics on one morning.
- *Why here:* Nairobi's taggers "list who taught the machines, and claim them" (HISTORY.md, 2029).

**E5. Sacks at Chalinze** (nearing, story, G) "Forty sacks of charcoal have stood by the road at Chalinze for three weeks. Dar es Salaam cooks on electricity now, and the lorries do not stop. Mzee Juma Mrisho has burned miombo for thirty years. He would like to know what the council thinks he is for."
- *Answers:* A*: He and two hundred burners keep the woodland: firebreaks, bees, the count of trees. B: Buy this last load for the smiths. C: A place at the Morogoro furniture works for any who want one.
- *Odds:* needs electric cooking in eight homes of ten in Dar es Salaam.
- *Later:* A: honey in six years and a closed canopy in fifteen. It counts towards healing.
- *Other time:* Early: the lorries stop every day. The card is the bare hills behind Chalinze, and it costs stoves and a power line. Stuck: the power fails three evenings in seven, charcoal is back, and Juma's son has taken up the kiln.
- *Why here:* the city was fed its fuel from this woodland, along this road.

**E6. The last tent** (nearing, story, G) "The last tent in Kakuma came down on Tuesday. The camp opened in 1992. Nyandeng Deng was born in it. She is a mason, and by her own count has built three hundred of the town's houses. Her brother went back to Bor when the road opened. She says she is home."
- *Answers:* none.
- *Odds:* certain once, when every household in Kakuma has a house, water and a vote.
- *Later:* Kakuma sends its own delegate. She asks first for a secondary school.
- *Other time:* Stuck: there are still tents on the north side. An office lists 61,000 people as "awaiting return" and has not asked one of them in twenty years. That is a wrong with a name, and a full card: close the list and enrol them where they live.
- *Why here:* a camp that stood for more than fifty years.

**E7. Less water downhill** (nearing, story, G)\* "Johannesburg has mended its pipes and needs a fifth less water from Katse. Lesotho's council asks to keep the difference. 'Mamello Mokhethi farms at Mafeteng, where the maize fails two years in five. She has watched that water leave through a tunnel for most of her life."
- *Answers:* A*: Lesotho keeps it: a canal to Mafeteng, 900 builders, three years. B: Gauteng goes on drawing, and stores it against a dry year. C: Split it, and pipe the villages beside the lake first.
- *Odds:* needs Gauteng's leaks mended.
- *Later:* A: Mafeteng's maize holds in a dry year. C: the lakeside villages, which the dam passed by, get taps before anyone gets a canal.
- *Other time:* Early: Johannesburg's pipes lose four litres in ten and there are no crews. Villages above the lake carry buckets past the dam wall. A hard card: 2,000 pipe fitters that Gauteng does not have, or go on drawing.
- *Why here:* a mountain country's water runs by tunnel to the enclave.

**E8. The hut in the vanilla** (nearing, story, G)\* "Voahangy is nine. She asked what the hut in the vanilla field at Sambava is for. Her grandmother slept in it for three months before every harvest, with a machete, and pricked the family's mark into each green pod. Nobody has slept there for six years. The goats use it."
- *Answers:* none.
- *Odds:* needs "mine first" gone to custom, and needs free for five years.
- *Later:* nothing.
- *Other time:* Early: the export has stopped, the pods are still the one thing the village can trade, and the hut is in use. A boy is caught with marked pods, and the village's own elected court hears it in the open. Stuck: the hut is in use again. Vanilla has become a private store, kept back.
- *Why here:* every flower of this crop is fertilised by hand here, which is why it was worth a night watch.

**E9. What is in the nkhokwe** (stuck, story, H) "Kasungu district reports its maize stores empty and asks for relief. A nurse on her rounds counted full nkhokwe behind the houses in four villages. Both are true. In the dry year of {year} the plan took this district's maize for Lilongwe and gave it back eleven months late."
- *Answers:* A: Send the relief, and say what you know. B*: Send inspectors to count. C: Make it the rule: each village keeps three months of maize, in the open and on the books.
- *Odds:* called by the mark "books that differ from the yard", after a promise kept late.
- *Later:* C: hiding becomes counting, and the plan knows a reserve it can lean on. B: the granaries move indoors.
- *Other time:* Early: the same hiding, learned under the Cordon, and C is cheap. Nearing: the books match. Kasungu offers maize to Tete before it is asked.
- *Why here:* the household granary is the old reserve of this maize country, and El Niño years empty it.

**E10. August wind** (stuck, story, H) "The August wind is blowing the mine dump over Snake Park again. The dust is yellow and gets into the bread. Sister Nomsa Dlamini has kept a list of children with bad chests since {year}: 412 names. The plan said the dump would be gone in ten years. Three offices have held the file."
- *Answers:* A: Move it: 900 hands and forty lorries for three years. B*: Wet it and sow grass. C: Homes ready elsewhere in Soweto for families who choose to go, and grass.
- *Odds:* called by an old promise. The wind is certain every August.
- *Later:* the three offices are named in the minutes whatever is chosen. B holds until a dry year kills the grass.
- *Other time:* Early: the same dust, and no promise yet. It is a request, and A competes with homes.
- *Why here:* the gold dumps stand inside the city, beside the townships that were put there.

**E11. The school moves again** (stuck, dice, H)\* "For the third time the lake has reached the school at Kampi ya Samaki. The relocation office moved it in year nine and year sixteen, and has a flat site ready near the water. The Ilchamus elders want a ridge five kilometres from the boats. Teacher Lekirimpoto is using the church."
- *Answers:* A: The ridge: sixty builders, two rounds, a lorry for the boat crews. B*: The office's site. Likely wet within fifteen years. C: The ridge, and close the office. Its maps go to the elders.
- *Odds:* Lake Baringo rises 1 in 8 in a wet year. Called as a card by the mark "an emergency term renewed".
- *Later:* C: the next move, if there is one, is decided in a week.
- *Other time:* Early: the first move. There is no office, so elders and council choose together. Nearing: the lake rises at the same odds and the school is already on the ridge.
- *Why here:* the Rift Valley lakes have been rising since about 2010.

---

## North America

The seat's contradiction is to use less while giving land back. It holds most of the computing halls and much grain, and no longer imports the labour it lived on.

**A1. Ten days at Salinas** (early, story, H) "Three thousand hectares of lettuce at Salinas must be cut in ten days. The crews from Michoacán and Oaxaca have gone home, or onto the six-hour boards. Six hundred former claims adjusters volunteered. They cut a third as fast, and two fainted on Monday. Lupe Herrera, who stayed, is showing them the knife."
- *Answers:* A*: Lupe's people teach. Half the crop is lost. B: Ask Latin America for crews: same board, same vote, homes ready. C: Plough in two thirds and sow beans a machine can cut.
- *Odds:* certain once in the first two years, in every hand-cut crop.
- *Later:* A: a school of cutting, and salad in Chicago two months a year. B needs that seat's signature, and is remembered as asked or as summoned. C ends the hardest stoop work in the valley.
- *Other time:* Nearing: machines do the bending and people cut for four hours. Cannot happen. Lupe's school sends teachers to Yuma.
- *Why here:* the seat ate from fields that people from another seat cut.

**A2. Forty places at Lima** (early, story, M) "The second repair course at Lima has forty places and six hundred applicants. The written test favours former analysts. Curtis Hale drove freight out of Bellevue yard for twenty-two years and was promised a place on the first course. Under 'reason for applying' he has written: I was promised."
- *Answers:* A: Drivers first. The course runs three months longer. B*: By test score. C: Double the course: twelve linemen leave the lines to teach, and this winter's outages last longer.
- *Odds:* needs the first course's mark from the opening.
- *Later:* A: the band in the Ohio hills loses followers: likely. Former analysts ask what a promise to them is worth. B: a good class, and Hale's name on another list.
- *Other time:* Stuck: the class of 2030 chairs the district, and their children are coached for the test. Hale's grandson applies. The mark is "the same few swapping posts".
- *Why here:* HISTORY.md, section 5: the first course "went to people with diplomas".

**A3. Minus ten at Memphis** (early, dice, H) "The river gauge at Memphis reads minus ten feet. Two thousand barges are tied up between Cairo and Baton Rouge, loaded with maize and soya that the Convention owes to Mumbai and Mombasa. Captain Darnell Pickett can push fifteen barges where he pushed forty, each half full."
- *Answers:* A*: Half-loaded tows: three times the crews and the diesel. B: Rail to the Gulf: forty trains a round, taken from steel. C: North through Duluth, before the Seaway freezes in December.
- *Odds:* 1 in 9 an autumn. Double after a dry summer on the Ohio and the Missouri.
- *Later:* a delivery kept is a promise kept, the known cause of trust in the southern ports. Late, Mumbai plans without it.
- *Other time:* Nearing: less maize is grown and it goes by wire-fed rail. The river falls at the same odds. The barges sit, and children walk out to Tower Rock.
- *Why here:* the continent's grain goes down one river.

**A4. The crew at Chilchinbeto** (early, story, G)\* "A line crew from Columbus has wired four hundred homes in Chilchinbeto chapter in six weeks. The Navajo utility asked for them, and the chapter fed them. Thirteen thousand homes are still dark. The crew wants to stay until spring. Ohio wants its linemen back before the ice."
- *Answers:* A*: Home on the day agreed. Forty Diné apprentices carry on, more slowly. B: Stay until spring. Ohio's outages last longer. C: The apprentices winter in Columbus on storm repair, and go home as crew chiefs.
- *Odds:* needs a request from the nation's own utility. Nothing is sent that was not asked for.
- *Later:* C: the Navajo utility wires the rest itself in four years.
- *Other time:* Stuck: nine thousand homes are still dark in year 22. Crews came for three summers and stopped. The chapter has built its own solar and asks for wire only.
- *Why here:* lines carried power from this land to Phoenix for fifty years, past these houses.

**A5. Fences in Gove County** (nearing, story, M) "Gove County voted to take its fences down, 61 in 100. The irrigation wells gave out years ago. The Cheyenne and Arapaho council will bring four hundred buffalo and run the herd with the county. Marlene Zerr voted yes. Her son grows dryland wheat and voted no."
- *Answers:* A*: Fences down on the yes farms only, with more fence than before. B: Wait a year. Seat the wheat farmers on the herd council. C: Return the title to the Cheyenne and Arapaho. Farms stay, by their leave.
- *Odds:* needs the aquifer spent and a first act of land returned elsewhere.
- *Later:* C is the promise of 2030 kept in one county. Other counties ask whether they are next, some in hope.
- *Other time:* Early: the wells still give a little, the county votes no, and nobody has yet asked the Cheyenne and Arapaho what they want.
- *Why here:* the seat's contradiction, in one county.

**A6. The oaks on Claiborne** (nearing, story, G)\* "The road on stilts over Claiborne Avenue came down in {year}, and oaks were planted where it stood. On Sunday the second line came up the avenue in their shade. Odell Fontenot is eighty-four. Her mother used to describe the old oaks, cut in the sixties. Odell walked the whole route."
- *Answers:* none.
- *Odds:* certain once, twelve years after the road is taken down.
- *Later:* nothing.
- *Other time:* Stuck: the road is still up. Nobody chose to keep it. The lorries on it feed a city that never got its rail. The parade goes underneath.
- *Why here:* a motorway was driven down this avenue.

**A7. The nitrate plant** (nearing, story, G) "The nitrate plant at the Des Moines waterworks has not run since May. For the first summer since it was built, the Raccoon River is under the limit. Deb Sorensen and her crew of nine have a clean plant and nothing to put through it."
- *Answers:* A*: Mothball it. The crew goes to replacing lead pipes. B: Ship the vessels to Punjab, whose wells have the same trouble, if South Asia signs. C: Run it one more summer.
- *Odds:* needs a third less fertiliser upstream for five years.
- *Later:* B: the crew goes with the vessels for a season and comes back knowing how Punjab did without paddy.
- *Other time:* Stuck: it runs a hundred days a year, and more maize is sown each spring because the reserve asks for it.
- *Why here:* a city that filters its farms out of its drinking water.

**A8. Thirty pickups** (nearing, story, M) "The Oshawa line has built tram bogies since {year}. The crew found parts for thirty pickups in the old stores and asks for two weeks to build them. They are for Attawapiskat and the winter road, where no rail goes. Hamilton's trams would be two weeks late."
- *Answers:* A*: Yes. B: No. Send the parts north as spares. C: Yes, and the crew drives them up the ice road from Moosonee. A month away.
- *Odds:* weight grows with mastered plant and a request from the north.
- *Later:* C: the crew comes home with Attawapiskat's own list: a water plant and forty houses.
- *Other time:* Stuck: Oshawa never stopped building pickups, because nobody rebuilt the suburbs. The request is an ordinary order.
- *Why here:* a car town, and a road made of ice.

**A9. Hall seven** (stuck, story, H) "Hall seven at Ashburn lists thirty megawatts of work. Tasha Greene read the meter: forty-four. The hall's council has not changed in fourteen years, because nobody else can run it. The other fourteen megawatts write the quarterly reports of forty districts, as a favour. Those districts stopped counting their stores some time ago."
- *Answers:* A: Cut to thirty. Forty councils count by hand next quarter. B*: List the favour and carry on. C: Open the hall: sixty people from other trades learn it for a year, at half output.
- *Odds:* called by the mark "a post held three terms".
- *Later:* A: the hand counts differ from the drafts in nine districts. Nobody lied. C: the hall rotates in three years.
- *Other time:* Early: a hall that hides its work goes dark, under the Columbus rule. Nobody would call it a favour.
- *Why here:* most of the world's halls are here.

**A10. Eleven on a Tuesday** (stuck, story, H) "Eleven people came to the Toledo east ward council on Tuesday. The quorum is forty. It has been the same eleven since spring. The day at the Jeep plant is still seven hours, and then there is supper. Ray Kowalczyk, secretary since 2031, moves that the quorum be ten, so that they are legal."
- *Answers:* A*: A quorum of ten. B: Meet in shift time: two plant hours a week each. C: Draw the council by lot from every shift for six months, with cover: 300 hands.
- *Odds:* called by the mark "a council without its quorum".
- *Later:* A: legal, and still eleven. C: half of those drawn stand again.
- *Other time:* Early: fourteen hundred came to a hall that holds six hundred. The card was about loudspeakers in the car park.
- *Why here:* the vote to seek power was taken in this city.

**A11. Powell at 3,490** (stuck, dice, H)\* "Lake Powell stands at 3,490 feet. Any lower and the turbines at Glen Canyon take in air. The shortage order is in its seventh year and divides the river as in 1922. The river council, with the tribal nations and the delta on it, has not met since year nine. Phoenix has ninety days stored."
- *Answers:* A*: Renew the order. Arizona's canal loses most. B: Rest the Imperial Valley's alfalfa for a year. C: Call the river council and be bound by its count.
- *Odds:* a dry year on the upper Colorado, 1 in 4. Called as a card by the mark "an emergency term renewed".
- *Later:* C: the nations with the oldest rights divide the water, and the delta, in another seat, signs.
- *Other time:* Early: 3,560 feet. Everything is being divided afresh and the council meets gladly. Nearing: the dry year comes and the shares already fit the river.
- *Why here:* one river promised to more users than it has water for.

---

## Not checked, and weak points
- **Three facts were checked by search, and only as search summaries:** the grain limit of 2022 [W1], hilsa at Buxar [F1], the cut at Manchar [M1]. Every other real-world fact is from general knowledge.
- **Least sure:** S7, the canal's length. S8, that tape ball began in Karachi. E1, the number of rose workers. E2, that the two banks overdrew Kariba. E7, Johannesburg's leak rate. E8, that pods were pricked with a mark. E11, why the Rift lakes rise. A4, the count of dark homes. A6, the year the oaks were cut. A11, that 3,490 feet is the lowest level for power.
- **Needs a reader from the place before release** (brief 22, rule 8): S3, S4 and S6 on caste; E3 on the hostels; E6 on Kakuma; A4, A5, A8 and A11 on the nations named. I am none of these readers. Family names carry caste and nation and were chosen from memory.
- **The seats are unevenly covered.** South Asia has no event in Nepal, Sri Lanka or Bangladesh. Eastern and Southern Africa has none in Ethiopia or the Horn. North America has one in Canada and none in the Arctic.
- **Seven events grow from the history,** where the hub's brief said two or three. Cut S9 and A10 first.
- **The three "times" and their reads are proposals.** "Five of seven goals" and "year 20" were not run in the toy world. Odds, crews and loads are guesses and were not weighed against each other.
- The years in the cards are fixed where the history fixes them. Elsewhere `{year}` must be filled.
- No card was read aloud, translated, or tried with a controller.

## Sources
[W1] Press Information Bureau, Ministry of Consumer Affairs, Food and Public Distribution, 15 May 2022, https://pib.gov.in/PressReleasePage.aspx?PRID=1825532. [F1] "No silver sheen in the Ganga", Dialogue Earth, 15 April 2016, https://dialogue.earth/en/pollution/no-silver-sheen-in-the-ganga/; catch figures in *Down To Earth*, "Fishing in barraged waters". [M1] *Dawn*, "'Relief cut' on Manchhar dyke aggravates flooding in five Sindh UCs", September 2022, https://www.dawn.com/news/1708583. Inside the repo: brief 22, HISTORY.md, CAMPAIGN.md.
