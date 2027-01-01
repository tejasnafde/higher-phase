# The campaign engine: tables and messages

Printed by `node tools/engine-measure/layout.ts doc`. Do not edit by hand. The rules stand in `ENGINE.md`.

## Tables
74 tables, 1,524,131 whole numbers, 6.10 MB. Every cell is a signed 32-bit whole number. "2 words" is one number kept in two cells, base 1,000 million.

| Table | Owner | Shape | Cells | What, unit, range |
|---|---|---|---|---|
| head | the frame | world | 64 | version, seed, round, tick, which turn comes next (close, open, play), number of accepted commands, free rows of each list |
| late | the frame | 4,096 rows x 10 | 40,960 | post for the next opening: identity, from, to, kind, place, what, amount in 2 words, cause, state |
| stock | Stores | region x good x 2 words | 10,080 | kg (chips: pieces), everything in the yards, 0 to 2e12 |
| held | Stores | region x good | 5,040 | tonnes of stock kept back and left out of the books |
| promised | Stores | region x good x 2 words | 10,080 | kg of stock booked for a load, a pledge or a site, and for nothing else |
| ledger | Stores | good x 8 x 2 words | 256 | opened, made, used, eaten, spoiled, lost, salvaged, on the way; kg |
| ran | Works | region x kind | 10,080 | line-days run last round, whole number |
| limit | Works | region x kind | 10,080 | which thing refused it: hands, noon, evening, water, a good, repair, no need, held ground |
| lot | Building, moving | 16,384 rows x 12 | 196,608 | place, kind, way, lines, state (kit, running, shut, in pieces, on the way, being put up), repair 0 to 1,000, round opened, taught by, for whom, pledge, load, site |
| project | Building, moving | 4,096 rows x 16 | 65,536 | region, kind, way, lines, lot, stage, kg of 4 goods delivered, minutes done in 2 words, due, meeting, order, answers of four as bits, state |
| rig | Building, moving | region | 315 | practice at taking down and putting up, 0 to 1,000 |
| area | Land | region x 12 uses | 3,780 | hectares; 5 food crops, pulses, fibre, herds, resting, forest, wet land, built |
| field | Land | region x 10 | 3,150 | irrigated, dried rice, will to sow, herds, small, common, co-operative, landless, bundle agreed, bundle delivered |
| ground | Ground | region x 5 | 1,575 | soil, wells, river store, cover, ice; millionths of whole, 0 to 1e6 |
| groundRest | Ground | region x 5 | 1,575 | remainders, one for each stock |
| wood | Ground | region x 4 | 1,260 | hectares of forest burnt, young, grown, old |
| sky | Sky | world | 64 | carbon in kg (3 words), net of this year, methane, haze, sea, veil; heat of the last 24 rounds; remainders |
| hot | Sky | region x 2 | 630 | minutes a day too hot to work outside, inside; 0 to 480 |
| emitted | Sky | seat x 2 x 2 words | 64 | tonnes this year by place and by final use |
| power | Power | region x 9 | 2,835 | noon and evening made, used, refused (MWh); lake, battery held, battery room |
| wire | Power | stretch x 3 | 3,072 | MWh a round it can carry in one of the two hours; noon and evening used |
| track | Transport | stretch x 14 | 14,336 | train paths a round, single or double, repair, closed until, days; sets, sets fit, sets coming, crews, berths; tonnes of room out and back, used out and back |
| consignment | Transport | 12,288 rows x 10 | 122,880 | what, kg in 2 words, from, to, pin, arrives, rank, for whom (pledge or site), state |
| age | People | region x 8 groups x 90 years | 226,800 | persons at home here, each counted once |
| home | People | region x town, country x 4 | 2,520 | persons housed: sound, poor, in danger; and empty places |
| crew | People | region x kind x women, men x 4 ages | 80,640 | persons by their one main trade; the sum is never more than the adults of that age |
| study | People | region x kind | 10,080 | thousand hours learnt toward the next crews |
| away | People | 1,024 rows x 10 | 10,240 | persons lent: home, where, trade, group, age band, number, back in round, doing what, pledge, state |
| move | People | region x 10 | 3,150 | persons this year: wish to go, found a home, chosen, agreed, forced, held; came, left; waiting over a year; sick |
| peopleRest | People | region x group x 4 | 10,080 | remainders of births, deaths, sickness, moves |
| use | Hours | region x group x 11 uses x 2 words | 55,440 | minutes last round: works, field, building, mending, home, care, journey, guard, learning, governing, rest |
| asked | Hours | region x group x 2 words | 5,040 | minutes of the above that were given unasked |
| base | Hours | region x group x 3 | 7,560 | minutes a day: at the opening of the game, of the year, of the plan period |
| freed | Hours | region x group x 4 x 2 words | 20,160 | minutes freed this plan period: to rest, building, learning, governing |
| unserved | Needs | region x group x 8 needs | 20,160 | persons who did not get it last round: food, home, water, light and heat, care, school and creche, household goods, journey |
| paid | Needs | region x need x 3 | 7,560 | persons served from the reserve, by extra hours, and asked for payment |
| choice | Councils | region x 24 choices x 3 | 22,680 | value, round of the last change, cause of the last change |
| council | Councils | region x 10 | 3,150 | tasks open, minutes each, tasks the people settled, tasks an office settled, step of hardening 0 to 5, seven checks as bits, captured, who decides, quiet rounds, turn in the queue |
| reported | Councils | region x goods, kinds, soil, wells, cover | 16,065 | what the books say; planning reads nothing else |
| report | Councils | region x 5 | 1,575 | round it is of, by hand or drafted, last checked by hand, gap filled in, last count by another district |
| trust | Trust | region x group | 2,520 | in the council's word, 0 to 1,000 |
| loss | Trust | region x group x 8 causes x 3 | 60,480 | what each cause has taken and not given back, its round, the act that did it |
| meeting | Trust | 1,024 rows x 10 | 10,240 | region, about which live act, what was missing then, due, day before, persons who came, objections, answer, shifts unasked, state |
| judged | Trust | 1,024 rows x 12 | 12,288 | orders under judgement: act, region, group, until; meals missed, day, carrying and child care before; taken; state |
| told | Trust | region x 2 | 630 | times told to, times came unasked, this year |
| habit | Habits | region x 6 x 5 | 9,450 | step 0 to 3, since, what is said, years children lived so, slid back until |
| question | Habits | region x 2 x 10 | 6,300 | habit, for, against, means, example, argument, a trial of our own, due, by order, state |
| band | Reaction | region x 10 | 3,150 | core persons, arms, tonnes of stores, state of the ground, since, militia out, standing force, arms of the district, signs shown, who keeps the keys |
| follower | Reaction | region x 10 causes | 3,150 | persons, each once by main cause: 5 inherited, 5 of our own making |
| door | Reaction | 512 rows x 9 | 4,608 | region, kind of works, good, reason, amount, seen or reported or not known, since, state |
| case | Reaction | 512 rows x 12 | 6,144 | accused and wronged: who, act, need, gain, ruling, truth, told by, held since, hearing by, truth out by |
| machine | Machines | region x 8 | 2,520 | use of drafts in four jobs, skill by hand, maker, trials, fault |
| robot | Machines | region x kind | 10,080 | robots at work |
| learnt | Machines | world | 64 | what trials have shown of how good machines are, by kind of job |
| hit | Events | region x 8 kinds x 2 | 5,040 | size of the blow 0 to 1,000, rounds left |
| blow | Events | 4 x 8 | 32 | the long blows: kind, place, from, until, stage, stance, depth |
| card | Events | 64 rows x 10 | 640 | open matters: which, where, who, need, met, due, answer |
| receipt | Events | 16,384 rows x 12 | 196,608 | roll, odds, base, place, round, three factors with their acts, called by, answer |
| mark | Events | 4,096 rows x 5 | 20,480 | what an answer left behind, and until when |
| person | Events | 512 rows x 12 | 6,144 | people known by name: born, home, trade, side, office, alive |
| pledge | Pledges | 4,096 rows x 18 | 73,728 | giver, receiver, what, promised, reserved, sent, arrived, released (kg, 2 words each), due, otherwise, signatures as bits, state |
| word | Pledges | seat x seat x 2 | 512 | pledges kept, broken |
| rule | Congress | world | 64 | share for machines, carbon share by seat, what is free, what may be traded, order of ranks, age of each rule |
| mandate | Congress | 512 rows x 8 | 4,096 | orders and powers: which, where, since, until, asked by, body that takes over, task, how it ended |
| seat | Congress | seat x 12 | 192 | who plays it, line, votes, voted out until, ready, matters open, captured |
| ballot | Congress | 32 rows x 16 | 512 | drafts before the Congress: terms, by whom, votes as bits |
| proof | Goals | region x group x 16 | 40,320 | this quarter: minutes worked, adult-days, longest trade (2 words each), persons unserved of six needs, adults who took a turn with a vote, proposals decided, recall open; quarters failed this year as bits |
| place | Goals | region x 12 | 3,780 | this year: persons charged, in danger, in poor homes, waiting over a year to move, forced, held; compelled acts, arms, standing force, held ground, tasks an office settled, quarters failed as bits |
| past | Goals | region x soil, wells, cover x 7 | 6,615 | at the opening, and at the last six year ends; millionths |
| streak | Goals | world | 16 | rounds in a row of each way to lose; net carbon of the year; veil used; won in round |
| goal | Goals | 7 x 4 | 28 | quarters passed this year as bits, since, last broken, where |
| waited | Goals | region x group x 2 words | 5,040 | minutes above four hours, summed from round one |
| start | Goals | region x group x 8 | 20,160 | each measure of life at the opening |
| year | Goals | 40 x 32 | 1,280 | the yearly account |

## Classes of message
| Class | Made in | Used in | If refused | How it is kept |
|---|---|---|---|---|
| **ask** | Ask | Grant | The part refused does not run. Its reason goes to `limit` or `unserved`. It is asked again next round, never owed | Not kept: both phases are in the closing turn |
| **post** | Run | Post | Cannot be refused: it was granted | Not kept: same turn |
| **word** | Post, Live or Judge | a later phase of the same closing | Cannot be refused: it is a fact | Not kept: same turn |
| **late** | any phase of the closing, or Blows | Blows, at the next opening | Taken as far as the thing is there; the rest lapses, and the row says so | A row of `late`, in every save until used |
| **plan** | Choose | Settle or Book, same opening | Back to the list of open wants with its reason | Not kept: same turn. What is accepted is a row of its owner |
| **act** | Play: a command | the same turn, after all claims of that turn are heard | The seat is told why, and what would make it possible | The accepted act is a row of its owner; the command is in the log |
| **tick** | Play: the turn of its pin or date | the same turn | Goods and path were reserved. If the way is shut, the load waits or turns back | The load's row |

## Messages
| From | To | Class | What |
|---|---|---|---|
| Works | Stores | ask | inputs of a recipe |
| Works | Stores | post | goods made |
| Works | Power | ask | current |
| Works | Hours | ask | hands |
| Works | Ground | ask | water |
| Works | Sky | post | coal, gas and cement burnt |
| Works | Needs | post | meals, water, care, teaching given |
| Works | Building, moving | post | wear; kits finished |
| Works | Transport | post | train sets mended, track mended |
| Works | Machines | post | robots built |
| Building, moving | Stores | ask | steel, cement, copper, parts |
| Building, moving | Hours | ask | building hours |
| Building, moving | Transport | plan | pieces to carry |
| Building, moving | Stores | post | steel from scrapped plant |
| Building, moving | People | word | homes finished |
| Building, moving | Land | word | ground built on |
| Building, moving | Power | word | new wire |
| Building, moving | Transport | word | new track |
| Building, moving | Pledges | word | job finished |
| Land | Stores | ask | fertiliser, seed |
| Land | Hours | ask | field hours |
| Land | Ground | ask | water |
| Land | Power | ask | pumping |
| Land | Stores | post | harvest |
| Land | Sky | post | methane |
| Land | Ground | post | soil worked, land cleared |
| Ground | Sky | word | carbon taken up by wood and soil, or lost by fire |
| Ground | Goals | word | soil, wells, cover at the year's end |
| Sky | Goals | word | heat, net carbon, veil |
| Power | Stores | ask | fuel |
| Power | Hours | ask | station hands |
| Power | Ground | ask | cooling water |
| Power | Sky | post | fuel burnt |
| Transport | Hours | ask | train and dock crews |
| Transport | Power | ask | traction |
| Transport | Sky | post | ships and lorries |
| Transport | Stores | tick | loads out and in |
| Transport | Building, moving | tick | pieces arrived |
| Transport | Pledges | tick | receipt of a load |
| People | Hours | ask | study, journeys |
| People | Transport | late | seats for those who move |
| People | Goals | word | homes, wishes to move, forced, held |
| Hours | People | post | hours of study |
| Hours | Councils | post | hours to govern |
| Hours | Goals | word | minutes worked, adult-days, longest trade |
| Needs | Stores | ask | food, household goods, medicine |
| Needs | Hours | ask | work by hand for what failed |
| Needs | Power | ask | light and heat |
| Needs | Sky | post | cooking and heating fires |
| Needs | Ground | post | waste returned or not |
| Needs | People | word | hunger, sickness |
| Needs | Trust | word | who went without, who paid |
| Needs | Goals | word | persons unserved, persons charged |
| Councils | Hours | ask | hours for the tasks that are open |
| Councils | Building, moving | plan | sites begun |
| Councils | Pledges | plan | offers, asks |
| Councils | Habits | plan | questions opened |
| Councils | Transport | plan | wants and surpluses |
| Councils | Events | plan | answers when nobody else does |
| Councils | Trust | act | meetings called |
| Councils | Reaction | word | an office that became a core |
| Councils | Goals | word | turns taken, proposals decided, recall open, tasks an office settled |
| Trust | Stores | late | what is kept back or given out again |
| Trust | Hours | late | shifts unasked for a live act |
| Habits | Trust | word | an argument won fairly |
| Habits | Congress | late | a movement votes a delegate out |
| Reaction | Stores | late | goods through a door, raids |
| Reaction | Transport | late | track cut |
| Reaction | People | late | dead, gone over, come back |
| Reaction | Building, moving | late | plant damaged |
| Reaction | Trust | word | people held, freed, killed |
| Reaction | Hours | ask | guards |
| Reaction | Goals | word | arms, standing force, held ground |
| Machines | Hours | ask | checking by hand |
| Machines | Councils | late | drafts for the next books |
| Events | Building, moving | late | plant broken |
| Events | People | late | dead, sick |
| Events | Ground | late | forest burnt |
| Events | Stores | late | goods lost |
| Events | Transport | late | track washed out |
| Events | Pledges | late | a need named on a card |
| Events | Habits | late | a door opened to a question |
| Events | Reaction | late | a wrong, a leak |
| Events | Councils | late | a recall |
| Events | Machines | late | one fault in all drafts of one maker |
| Events | Hours | ask | hands an answer costs |
| Pledges | Stores | act | goods reserved |
| Pledges | Transport | act | path reserved |
| Pledges | Building, moving | act | plant reserved |
| Pledges | People | act | crews reserved |
| Pledges | Ground | ask | river water let down as promised |
| Pledges | Power | ask | current promised over a wire |
| Pledges | Trust | word | kept, broken |
| Congress | Trust | act | ordered, given back |
| Congress | Pledges | act | pledges adopted |
| Congress | Councils | act | mandates of offices |
| Congress | Reaction | word | rulings, force raised or ended |
| Congress | Goals | word | acts that compelled somebody, what is free, who took part |

## What each system reads
| System | Tables of others |
|---|---|
| Works | lot, choice, hit, band, council, learnt, robot, machine, rule, crew, mandate, habit |
| Building, moving | crew, choice, trust, rule, pledge, consignment, band, hit, meeting, habit |
| Land | ground, hot, hit, choice, trust, band, robot, rule, machine, habit, learnt |
| Ground | area, field, lot, hit, sky, choice |
| Sky | ground, wood, area, lot, rule, field |
| Power | lot, hit, hot, ground, crew, rule, choice, band |
| Transport | reported, choice, hit, band, crew, pledge, mandate, lot, rule, word, project |
| Stores | mandate, choice, lot, hot, rule |
| People | unserved, use, hot, hit, lot, band, choice, habit, trust, project, question, rule |
| Hours | age, crew, choice, robot, hot, hit, band, away, mandate, home, machine, habit, council, question, meeting, project |
| Needs | habit, age, home, lot, rule, choice, power |
| Councils | use, lot, limit, crew, age, promised, consignment, project, area, field, hot, power, track, unserved, paid, trust, loss, habit, band, machine, learnt, question, hit, blow, card, mark, pledge, word, rule, mandate, goal, study, home, sky, wire, move |
| Trust | unserved, paid, use, base, mandate, pledge, habit, project, card, case, council, choice, move, band, machine |
| Habits | hot, use, crew, lot, trust, mandate, case, council, move, age, meeting, area, robot |
| Reaction | trust, loss, unserved, council, mandate, held, field, habit, age, project, track, pledge, move, crew, hit |
| Machines | ground, hot, lot, crew, council, trust, reported, power, report, rule, use |
| Events | lot, wood, ground, sky, hot, use, trust, council, habit, band, pledge, machine, unserved, home, area, goal, move, crew, mandate, age, project, learnt |
| Pledges | consignment, project, trust, rule, away, band, council, card, seat, lot |
| Congress | council, pledge, unserved, band, goal, habit, sky, use, move, emitted, word, case, card, age, waited |
| Goals | none: only its own evidence |
