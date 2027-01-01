# The first game: a guided first year as Punjab

Words and order for the adviser, Meera Joshi, on the grain line. Not built,
except steps 2, 4, 9 and 10, which the card "what to do now" gives in short
(`lessonNow` in `src/ui/guide.ts`).
Today she points at parts of the screen (`STEPS` in `src/ui/terms.ts`, `ORDER`
in `src/ui/adviser.ts`) and never says what the player is trying to do. This
replaces those seven steps for Punjab. The other three delegations need
their own table.

The reader knows nothing: not railways, not Punjab, not the game. Each step
says one thing, asks for one action, and uses a word only after the screen has
shown it. She speaks as "we". 25 words at most.

## The steps

| # | Moment it appears | What the player sees | Meera Joshi says | The one thing the player does | What visibly changes |
|---|---|---|---|---|---|
| 1 | Year 1, round I, the map has opened on the grain market | Sacks stacked in the open, a train, the figures along the top | We speak for Punjab, the farms that feed Mumbai. In four years: everyone eats, and no grain is taken from us by order. | Presses Next | The list of what it takes to win opens beside her |
| 2 | Step 1 heard | A red pin on the grain market: "Ten loads are scheduled. Eight can leave." | Mumbai is owed ten trainloads this year. Our labourers carry every sack by hand and can load eight. Open the red pin. | Opens the pin | The loading card: booked and loadable for each round, then "What can be done" |
| 3 | The loading card is open | "Release 2 loads of grain from Seed store" among the answers | The quick answer here is our seed. Each trainload of seed we send is 6.75 trainloads of wheat we cannot harvest next spring. | Presses Next, and leaves the seed alone | Nothing. The seed store still holds 2 |
| 4 | Same card | "Railhead" among the answers. Choosing it opens the ground beside the grain market, where "Siding" is offered | We want a railhead: a loading station where machines fill the wagons. It needs a siding first, a side track where a whole train can stand. Choose Siding. | Chooses Railhead on the card, then Siding on the ground, and places the siding beside the railway | The outline is red until it is 700 m long, then shows its cost: 1.4 loads of steel, 0.7 of masonry, 8 shifts a week, one round |
| 5 | The siding is placed and asks "Who builds it" | Groups of Punjab with their working weeks | Somebody has to build it: eight shifts a week for one round. Choose who. Their week gets longer by that much. | Gives the shifts to one group, then "Add to draft" | That group's week goes up by 8 shifts. The siding is marked out on the map |
| 6 | The siding is in the draft | The loading card again: "You give this. You can lower it" | An old order takes ten trainloads from us whether we can load them or not. Nobody here ever signed it. Open the order. | Opens the order "The Schedule: grain for Mumbai" | The order: 3, 3, 2, 2 by round, marked "Compulsory", Punjab "not signed" |
| 7 | The order is open | Four rounds with amounts | Lower rounds I and II to two. Changing it is signing it: we then give eight because we agreed to, not because it is taken. | Lowers two rounds | The order reads 8 a year. "Compulsory" is gone. Punjab has signed, Mumbai has not yet |
| 8 | The order is changed | The pin on the grain market is gone. A pin may appear over Mumbai | Mumbai is now two trainloads short, and everyone can see it. That ends when it cooks in common or we load by machine. | Presses Next | Nothing |
| 9 | Step 8 heard | The bar at the foot: "Send 3 changes" | Nothing has happened yet. These changes are only a draft, and only you can see them. Send them. | Presses Send | The draft is empty. Every delegation sees the siding and the new order |
| 10 | The draft is sent | The Ready button | Press Ready. When all four delegations are ready the trains leave. One round is three months, about two minutes here. | Presses Ready | The clock starts. The grain train is loaded and leaves |
| 11 | Round II opens | The siding is built. The order row shows 2 sent, 2 received | The siding is finished, and two trainloads reached Mumbai as we agreed. Next we build the railhead beside it, the loading station that fills the wagons by machine. | Opens the build list | The railhead can now be placed beside the siding |
| 12 | Year 2 opens | The Weeks table, and "At the start, and now" on it | That was one year. This page shows what changed since the start: working weeks, meals and water. | Opens "At the start, and now" | The record of the year |

## Rules checked against the code

- Eight of ten can leave: `loadByHand` loads 2 a round, the order asks 3, 3, 2, 2
  (`grain-line.ts`). The pin text is from `alertsOf` in `src/ui/alerts.ts`.
- Seed: one load sown gives 6.75 at the wheat harvest (`harvestWheat`). Seed is
  taken only if a player releases the reserve or uses Emergency dispatch. It is
  never taken automatically (`src/sim/round.ts`, reserves and `levy`).
- Siding: 700 m to 1,200 m; 0.2 steel and 0.1 masonry for each 100 m, 8 shifts a
  week, one round; it loads nothing alone and the railhead must touch one
  (`grain-line-map.ts`). The mandi opens with 1.5 steel and 2 masonry.
- Signing: the giver's signature alone ends compulsion, and a change made by the
  giver signs the order (`sign` and `setOrder` in `src/sim/planning.ts`). The
  bot in Mumbai signs once the giver has (`src/sim/bots.ts`).
- Doing nothing: eight loads leave each year and the game is lost at the end
  (`tests/sim/grain-routes.ts`).
- Order of building: the siding first, the railhead second. On the loading card
  the player chooses Railhead, the thing wanted; the ground then offers Siding,
  because a railhead must touch one (`lessonNow`, steps `loads` and `siding`).
- Railhead: masonry 2, then steel 1, then the year's kit in round IV; 3 more
  loads a round can be loaded (`grain-line-map.ts`).

## What the present code cannot do

| Step | Gap |
|---|---|
| 1 | No page of aims on the map. The conditions exist only as the tooltip `win` and on the end page |
| 2 | The adviser points at the first pin, whichever it is. She cannot ask for the loading pin |
| 3, 4 | No step can point at one answer inside an open card. Steps end when any panel opens. Not checked in play: that the seed is listed among the answers at the opening |
| 5 | She is hidden while a panel is open or while something is being placed (`open` in `adviser.ts`) |
| 6, 7 | No step knows an order. "Changed and signed" can be read from the draft (`setOrder` for order 0), but nothing does so |
| 8 | Not checked in play: whether a shortage pin for Mumbai shows on Punjab's map at once. Do not build this line until it is seen |
| 11, 12 | No step is tied to a round opening or to a thing being finished. Both can be read from the state (`works.tracks`, `receipts`, the clock) |
| All | Steps are the same for every delegation and scenario. A table for each delegation needs a key of seat and scenario |

Step 7 uses "not because it is taken", a contrast the copy rules refuse. It is
kept here because the contrast is the point of the scenario. Rewrite it if a
plainer line is found.
