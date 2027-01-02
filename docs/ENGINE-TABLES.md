# The campaign engine: tables and messages

Printed by `node tools/engine-measure/layout.ts doc` from `src/engine/layout.ts`. Do not edit by hand. The rules stand in `ENGINE.md`.

## Tables
82 tables, 3,265,470 whole numbers, 13.06 MB. Every cell is a signed 32-bit whole number. "2w" is one number kept in two cells, base 1,000 million; "x4" is four of them. "<=" is the most that can really stand there, for all fields since the last such mark. Nothing falls below nought but what is marked "signed". The layout refuses a field whose most does not fit its width. Goods are in kg, chips in pieces, work in minutes, current in MWh.

| Table | Owner | One row for each | Rows | Cells | Fields |
|---|---|---|---|---|---|
| head | the frame | world | 1 | 64 | version; seed; round; tick; next turn (close, open, play); speed; bot point; commands accepted; won in round; lost in round; free rows x20; last number of a load; digest of the bots' picture; spare x32 <= 2e9 |
| stock | Stores | region x good | 5,040 | 40,320 | in the yard 2w <= 2e12; kept back and left out of the books 2w <= 2e12; promised to a load, pledge or site 2w <= 2e12; reserve, for rank 1 alone 2w <= 2e12 |
| ledger | Stores | good | 16 | 320 | opened, made, used, eaten, spoiled, lost, salvaged, on the way x8 2w; come in, gone out over the edge x2 2w <= 8e15 |
| ran | Works | region x kind | 12,285 | 98,280 | line-days run; line-days wanted <= 1e8; what refused the rest <= 64; how much of it was missing 2w <= 2.7e13; where, a quarter and one <= 1000; rounds it has waited <= 1000; hands saved by better tools, in thousandths <= 1000 |
| lot | Building, moving | region x kind x way x 4 places | 98,280 | 491,400 | lines running; lines shut <= 1e6; repair <= 1000; rounds run <= 1000; taught by <= 2e9 |
| kit | Building, moving | region x kind | 12,285 | 24,570 | kits waiting; of these promised to a site <= 1e6 |
| project | Building, moving | row | 4,096 | 135,168 | region; kind; way; lines; plant taken from (region, kind, way, place); repair; stage; due; meeting; order; four answers as bits; state; load; quarter; other quarter; begun in round; earliest round it can open; what held it back; what was missing; asked by, a seat and one; empty rooms it is made in <= 2e9; goods brought x4 2w <= 2e12; minutes done 2w <= 2.7e13; minutes needed 2w <= 2.7e13 |
| rig | Building, moving | region | 315 | 315 | practice at taking down and putting up <= 1000 |
| quarter | Building, moving | region x 20 quarters | 6,300 | 50,400 | town, country or none; east, in cells; north, in cells; its own name, or built since <= 2e9; places in sound, poor, endangered homes x3 <= 2e8; rooms that stand empty, in lines of offices <= 1e6 |
| standing | Building, moving | region x quarter x kind | 245,700 | 245,700 | lines that stand here <= 1e6 |
| localLine | Building, moving | region x 32 local lines | 10,080 | 60,480 | road, bus or rail; from quarter; to quarter; metres; places an hour; railways that run on it, as bits <= 2e9 |
| plot | Building, moving | row | 4,096 | 36,864 | region; kind; quarter; east; north; cells wide; cells deep; its project, and one; state <= 2e9 |
| area | Land | region | 315 | 3,780 | hectares: 5 food crops, pulses, fibre, herds, resting, forest, wet land, built x12 <= 1e9 |
| field | Land | region | 315 | 5,985 | irrigated; dried rice; small; common; co-operative <= 1e9; will to sow <= 1000; herds; landless <= 1e9; bundle agreed 2w; bundle delivered 2w <= 2e12; worst season so far, of each crop x7 <= 1000 |
| ground | Ground | region | 315 | 3,150 | soil, wells, river store, cover, ice, in millionths x5 <= 1e6; remainders x5 <= 1e9 |
| wood | Ground | region | 315 | 1,260 | hectares burnt, young, grown, old x4 <= 1e9 |
| sky | Sky | world | 1 | 40 | carbon in the air since 2030, kg 2w signed; net of this year 2w signed; fuel dug, fuel burnt x2 2w <= 8e15; methane; haze; sea; veil <= 1e8; heat of the last 24 rounds x24 <= 1e8; remainders x4 <= 1e9 |
| hot | Sky | region | 315 | 630 | minutes a day too hot to work outside, inside x2 <= 480 |
| emitted | Sky | seat | 16 | 64 | kg this year by place, by final use x2 2w <= 8e15 |
| power | Power | region | 315 | 3,780 | free, made, used, refused, each noon and evening x8; lake; battery; battery room <= 2e9; restart fuel, kg <= 2e9 |
| line | Power | region x 4 supplies over wires | 1,260 | 7,560 | from region; kind of station; noon; evening room, MWh; loss in thousandths; wires used as row <= 2e9 |
| wire | Power | stretch | 1,024 | 3,072 | MWh a round in one hour; noon; evening booked <= 2e9 |
| track | Transport | stretch | 1,024 | 41,984 | single or double; paths a round; repair; closed until; days; home region <= 2e9; sets; sets fit; sets coming; crews; berths <= 1e6; trips possible; trips reserved; trips left; trips waiting, by supply x17 <= 1e8; tonnes booked out, back x2 2w; tonnes left out, back x2 2w <= 2e12; days of its sets that are lost to this round; days of its sets that the next round still owes <= 2e9 |
| want | Transport | region x good | 5,040 | 30,240 | still wanted, kg 2w; still offered, kg 2w <= 2e12; since round; why it waits <= 1e6 |
| load | Transport | row | 12,288 | 331,776 | good; from; to; pin; rank; for whom; project or pledge; state; leg now; leaves it at tick; number of legs; wanted since round; its number in the order of booking <= 2e9; kg 2w; of these wanted 2w; of these on offer 2w <= 2e12; way, 3 stretches in a cell x8 <= 1073741823 |
| committed | Transport | region | 315 | 27,720 | reserved for this round's trips: minutes of 8 groups, water, noon, evening, 3 kinds of station, 8 rooms on wires x22 2w; charged x22 2w <= 2.7e13 |
| aside | Transport | region | 315 | 23,940 | what ranks 0 to 2 took at the last closing, of each thing x38 2w <= 2.7e13 |
| age | People | region x group x year of age | 226,800 | 226,800 | persons at home here, each once <= 2e8 |
| home | People | region x town, country | 630 | 2,520 | persons in sound, poor, endangered homes, and empty places x4 <= 2e8 |
| crew | People | region x kind x group x 4 ages | 393,120 | 393,120 | persons by their one main trade <= 2e8 |
| study | People | region x kind | 12,285 | 24,570 | minutes learnt toward the next crews 2w <= 2.7e13 |
| living | People | region x quarter | 6,300 | 6,300 | persons at home in this quarter <= 2e8 |
| away | People | row | 1,024 | 10,240 | home; where; trade; group; age band; persons; back in round; doing what; pledge; state <= 2e9 |
| move | People | region | 315 | 4,095 | persons this year: wish to go, found a home, chosen, agreed, forced, held, came, left, waiting over a year, sick x10; born, died this round x2; put out of work that ended, and not yet placed <= 2e8 |
| peopleRest | People | region x group | 2,520 | 7,560 | remainders of births, deaths, sickness x3 <= 1e7 |
| use | Hours | region x group | 2,520 | 60,480 | minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest x11 2w; of these unasked 2w <= 2.7e13 |
| commute | Hours | region x quarter | 6,300 | 50,400 | posts; posts filled; posts nobody can reach in time; of those filled, persons over the mark; minutes one way, added up; workers who live here; of these, with no work in reach; of these, who ride crushed <= 2e9 |
| looking | Hours | region x group | 2,520 | 27,720 | grown persons at work, without a way to a post, without child care, without training, with a trade and no post, with neither, too old, studying, ill, with a small child by choice, waiting for the season in the fields x11 <= 2e8 |
| riders | Hours | region x local line | 10,080 | 20,160 | riders each way a day; of these, more than it has places for <= 2e8 |
| base | Hours | region x group | 2,520 | 7,560 | minutes a day at the opening of the game, the year, the plan period x3 <= 1440 |
| freed | Hours | region x group | 2,520 | 20,160 | minutes freed this plan period to rest, building, learning, governing x4 2w <= 6e14 |
| unserved | Needs | region x group | 2,520 | 25,200 | persons without food in month 1, 2, 3 x3; home, water, light and heat, care, school and creche, household goods, journey x7 <= 2e8 |
| paid | Needs | region x need | 2,520 | 7,560 | persons served from the reserve, by extra hours, asked for payment x3 <= 2e8 |
| choice | Councils | region x 48 choices | 15,120 | 45,360 | value; round of the last change; cause <= 2e9 |
| council | Councils | region | 315 | 3,465 | tasks open; minutes each; settled by the people; settled by an office; step of hardening; seven checks as bits; captured; quiet rounds; turn in the queue; who keeps the keys; office work done, in thousandths of what is needed <= 2e9 |
| turn | Councils | region x group | 2,520 | 12,600 | people who had a turn with a vote this year, each once; people sitting now; proposals made; decided <= 2e8; rounds recall was shut <= 4 |
| books | Councils | region | 315 | 24,885 | stock of 16 goods x16 2w <= 2e12; lines of 39 kinds x39 <= 1e6; soil, wells, cover x3 <= 1e6; round they are of; by hand or drafted; last checked; gap filled in; last count by others <= 1e6 |
| trust | Trust | region x group | 2,520 | 2,520 | in the council's word <= 1000 |
| loss | Trust | region x group x cause | 20,160 | 60,480 | taken and not given back <= 1000; round; act that did it <= 2e9 |
| meeting | Trust | region | 315 | 2,835 | about which live act; what was missing; due; longest day before; persons who came; objections; answer; shifts unasked; state <= 2e9 |
| judged | Trust | region x group | 2,520 | 20,160 | order under judgement; until; meals missed; day; carrying; child care before; taken; state <= 2e9 |
| told | Trust | region | 315 | 630 | times told to, came unasked, this year x2 <= 1e6 |
| habit | Habits | region x habit | 1,890 | 9,450 | step; since; what is said; years children lived so; slid back until <= 1e6 |
| question | Habits | region x 2 | 630 | 6,300 | habit; for; against; means; example; argument; a trial of our own; due; by order; state <= 2e9 |
| band | Reaction | region | 315 | 3,150 | core persons; arms; state of the ground; since; militia out; standing force; arms of the district; signs shown <= 2e8; stores, kg 2w <= 2e12 |
| follower | Reaction | region x cause | 3,150 | 3,150 | persons, each once <= 2e8 |
| door | Reaction | region x 3 | 945 | 7,560 | kind of works; good; reason; seen, reported or not known; since; state <= 2e9; kg a round 2w <= 2e12 |
| strike | Reaction | region | 315 | 3,150 | what the band will do at the next opening: kind; good; stretch; kind of works; lines; persons killed; persons gone over; signs <= 2e9; kg 2w <= 2e12 |
| case | Reaction | row | 4,096 | 57,344 | accused; wronged; region; act; need; gain; ruling; truth; told by; held since; hearing by; truth out by; repaired; state <= 2e9 |
| machine | Machines | region | 315 | 2,520 | use of drafts in four jobs x4; skill by hand; maker; trials; fault <= 2e9 |
| robot | Machines | region x kind | 12,285 | 12,285 | robots at work <= 1e9 |
| learnt | Machines | kind of job | 16 | 64 | what trials have shown x4 <= 2e9 |
| hit | Events | region x kind | 2,520 | 5,040 | size of the blow; rounds left <= 1000 |
| blow | Events | row | 4 | 28 | long blows: kind; place; from; until; stage; stance; depth <= 2e9 |
| card | Events | row | 64 | 704 | which; where; who; need; due; answer; state <= 2e9; amount needed 2w; met 2w <= 2e12 |
| receipt | Events | ring | 16,384 | 212,992 | roll; odds; base; place; round; three factors with their acts x6; called by; answer <= 2e9 |
| mark | Events | row | 4,096 | 20,480 | what an answer left behind: kind; place; who; size; until <= 2e9 |
| person | Events | row | 512 | 6,144 | born; home; trade; side; office; group; alive; text x5 <= 2e9 |
| pledge | Pledges | row | 4,096 | 81,920 | giver; receiver; from region; to region; what; for which month; due; otherwise; signatures as bits; state <= 2e9; promised, reserved, sent, arrived, released, in the good's own unit x5 2w <= 2e12 |
| word | Pledges | seat x seat | 256 | 512 | pledges kept, broken x2 <= 1e6 |
| rule | Congress | rule | 64 | 64 | value <= 2e9 |
| mandate | Congress | row | 512 | 4,608 | which; where; since; until; asked by; body that takes over; task; task done; how it ended <= 2e9 |
| seat | Congress | seat | 16 | 128 | who plays it; line; votes; voted out until; ready; matters open; captured; takes part <= 2e9 |
| ballot | Congress | row | 32 | 512 | draft: by whom; votes as bits; terms x14 <= 2e9 |
| proof | Goals | region x group | 2,520 | 50,400 | this quarter: minutes worked 2w; adult-days 2w <= 2.7e13; longest trade over its limit, minutes 2w <= 2.7e13; persons unserved of six needs, food by month x8; adults; people of any age; had a turn this year, each once <= 2e8; proposals decided; rounds recall was shut; quarters failed as bits <= 1e6 |
| place | Goals | region | 315 | 5,355 | persons charged; in danger; in poor homes; living here; waiting over a year; forced; held; arms with a band; standing force; longer than the mark on the way to work; want work and reach none <= 2e8; ground held; tasks an office settled; acts that compelled; powers open; powers ended wrongly this year; quarters failed as bits <= 1e6 |
| past | Goals | region x soil, wells, cover | 945 | 7,560 | millionths at the opening and the last six year ends x7 <= 1e6; opened damaged <= 1 |
| streak | Goals | world | 1 | 20 | heat now, and 20 rounds ago x2; veil used; rounds in a row of each way to lose x4; what is free, as bits; founding seats; seats taking part; seats captured; an offer to return stands <= 2e9; net carbon of the year, kg 2w signed; people living 2w; opening people 2w; opening people under restoration 2w <= 8e15 |
| goal | Goals | goal | 7 | 28 | quarters passed as bits; since; last broken; where <= 2e9 |
| waited | Goals | region x group | 2,520 | 5,040 | minutes above the day of this game since round one 2w <= 5e15 |
| start | Goals | region x group | 2,520 | 20,160 | each measure of life at the opening x8 <= 2e9 |
| year | Goals | year | 40 | 2,560 | the yearly account x32 2w <= 8e15 |

**Written by acts and ticks,** and so hashed again at every checkpoint: head, stock, ledger, kit, project, track, want, load, committed, away, use, unserved, choice, trust, loss, meeting, judged, mandate, card, pledge, word, rule, seat, ballot, power, sky, emitted, plot, quarter.

**Working room,** never saved: the claims of a closing, the worths and wishes of an opening, and one copy of the block as it stood at the last bot point.

## Classes of message
| Class | Made in | Used in | If refused | How it is kept |
|---|---|---|---|---|
| **ask** | Ask | Grant | The part refused does not run. Its reason is stored. It is asked again next round, never owed | Not kept: both phases are in the closing turn |
| **post** | Run | Post, Live or Judge, where its receiver is worked | Cannot be refused: it was granted | Not kept: same turn |
| **word** | Post, Live or Judge | a later step of the same closing: the receiver has not been worked yet | Cannot be refused: it is a fact | Not kept: same turn |
| **blow** | Blows | Blows, before Books | Taken as far as the thing is there, booked as lost | Not kept: same turn. What a band will do stands in `strike` from the closing before |
| **plan** | Choose or Settle | Settle or Book, same opening | Back to `want`, or to next round's choice, with its reason | Not kept: same turn. What is accepted is a row of its owner |
| **act** | A command | the same turn, in the order of its key | The seat is told why, and what would make it possible | The accepted act is a row of its owner; the command is in the log |
| **tick** | A pin, a date or a month's end | the same turn | Everything was reserved. If the way is shut before it leaves, the whole trip is given back. If later, it waits where it is | The load's row |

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
| Building, moving | Trust | word | something people use is open |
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
| Power | Stores | ask | fuel, inside the claim that uses the current |
| Power | Hours | ask | station hands, the same |
| Power | Ground | ask | cooling water, the same |
| Power | Sky | post | fuel burnt |
| Transport | Hours | tick | crew minutes of a whole trip, charged when it leaves |
| Transport | Power | tick | traction of a whole trip, charged when it leaves |
| Transport | Sky | tick | fuel of trains and ships |
| Transport | Stores | tick | loads out and in |
| Transport | Building, moving | tick | pieces arrived |
| Transport | Pledges | tick | receipt of a load |
| People | Hours | ask | study, journeys |
| People | Goals | word | homes, wishes to move, forced, held |
| Hours | People | post | hours of study |
| Hours | Councils | post | hours to govern |
| Hours | Goals | word | minutes worked, adult-days, longest trade |
| Hours | Goals | word | persons over the mark on the way to work |
| Hours | Needs | post | persons with no work in reach |
| Needs | Stores | ask | food of the third month, household goods, medicine |
| Needs | Stores | tick | food of the first and second month |
| Needs | Hours | ask | work by hand for what failed |
| Needs | Power | ask | light and heat |
| Needs | Sky | post | cooking and heating fires |
| Needs | Ground | post | waste returned or not |
| Needs | People | word | hunger, sickness |
| Needs | Trust | word | who went without, who paid |
| Needs | Goals | word | persons unserved, persons charged |
| Councils | Hours | ask | hours for the tasks that are open |
| Councils | Building, moving | plan | sites begun |
| Councils | Building, moving | act | works, homes and lines placed, and given up |
| Councils | Pledges | plan | offers, asks |
| Councils | Habits | plan | questions opened |
| Councils | Transport | plan | wants and surpluses |
| Councils | Events | plan | answers when nobody else does |
| Councils | Trust | act | meetings called |
| Councils | Reaction | word | an office that became a core |
| Councils | Goals | word | people who had a turn, each once; proposals decided; rounds recall was shut; tasks an office settled |
| Habits | Trust | word | an argument won fairly |
| Reaction | Stores | blow | goods through a door, raids |
| Reaction | Transport | blow | track cut |
| Reaction | People | blow | dead, gone over, come back |
| Reaction | Building, moving | blow | plant damaged |
| Reaction | Trust | word | people held, freed, killed |
| Reaction | Hours | ask | guards |
| Reaction | Goals | word | arms, standing force, held ground |
| Machines | Hours | ask | checking by hand |
| Events | Building, moving | blow | plant broken |
| Events | People | blow | dead, sick |
| Events | Ground | blow | forest burnt |
| Events | Stores | blow | goods lost |
| Events | Transport | blow | track washed out |
| Events | Pledges | blow | a need named on a card |
| Events | Habits | blow | a door opened to a question |
| Events | Reaction | blow | a wrong, a leak |
| Events | Councils | blow | a recall |
| Events | Machines | blow | one fault in all drafts of one maker |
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
| Congress | Goals | word | acts that compelled somebody, powers still open, powers ended wrongly, what is free, who took part |

## What each system reads
| System | Tables of others |
|---|---|
| Works | lot, standing, commute, choice, hit, band, council, learnt, robot, machine, rule, crew, mandate, habit |
| Building, moving | living, area, crew, choice, trust, rule, pledge, load, band, hit, meeting, habit, ran |
| Land | ground, hot, hit, choice, trust, band, robot, rule, machine, habit, learnt |
| Ground | area, field, lot, hit, sky, choice |
| Sky | ground, wood, area, lot, rule, field |
| Power | lot, hit, hot, ground, crew, rule, choice, band, books |
| Transport | books, choice, hit, band, crew, pledge, mandate, lot, rule, word, project, move, power |
| Stores | mandate, choice, lot, hot, rule, trust |
| People | quarter, commute, looking, unserved, use, hot, hit, lot, band, choice, habit, trust, project, question, rule |
| Hours | quarter, standing, localLine, living, age, crew, choice, robot, hot, hit, band, away, mandate, home, machine, habit, council, question, meeting, project, trust, committed |
| Needs | quarter, living, standing, habit, age, home, lot, rule, choice, power |
| Councils | quarter, standing, localLine, living, commute, use, lot, ran, crew, age, load, project, area, field, hot, power, track, want, unserved, paid, trust, loss, habit, band, machine, learnt, question, hit, blow, card, mark, pledge, word, rule, mandate, goal, study, home, sky, wire, move |
| Trust | commute, unserved, paid, use, base, mandate, pledge, habit, project, card, case, council, turn, choice, move, band, machine |
| Habits | hot, use, crew, lot, trust, mandate, case, council, turn, move, age, meeting, area, robot |
| Reaction | trust, loss, unserved, council, mandate, field, habit, age, project, track, pledge, move, crew, hit |
| Machines | ground, hot, lot, crew, council, trust, books, power, rule, use |
| Events | lot, wood, ground, sky, hot, use, trust, council, habit, band, pledge, machine, unserved, home, area, goal, move, crew, mandate, age, project, learnt |
| Pledges | load, project, trust, rule, away, band, council, card, seat, lot |
| Congress | council, pledge, unserved, band, goal, habit, question, sky, use, move, emitted, word, case, card, age, waited |
| Goals | none: only its own evidence |

In the phase Books alone, Councils also read stock, ground, lot, to write their books.

**Order of work inside a closing.** Post: Stores, Works, Building, moving, Land, Power, Transport, Hours, Needs. Live: Ground, Sky, Land, Power, Transport, People. Judge: Councils, Congress, Pledges, Reaction, Habits, Machines, Trust. Prove: Goals.
