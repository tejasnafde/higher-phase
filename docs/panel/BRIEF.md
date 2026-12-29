# Brief for the panel on the campaign theory

Your NAME (fable, opus, neon or astra) is in your first message. NAME below stands for it.

You are one of four strong models arguing over the design of Higher Phase, a strategy and simulation game set on Earth from 2030, after a successful world socialist revolution. Players are delegations to the Congress of the Peoples and plan the planet to communism together: up to 10 people plus bots, a campaign of 6 to 12 hours over several days, forty years of game time. References: Hearts of Iron 4, Civilization 6, Cities: Skylines 2. The owner asked for one theory of how ALL the systems act on each other in the global campaign, solid before any more scenarios are made. The lead wrote a proposal. He wants it challenged by several models, not agreed with. The lead then keeps the strongest ideas and drops the weakest contributions, so do not be polite and do not pad.

READ FIRST, in this worktree: AGENTS.md; docs/DESIGN.md (premise, three goals, nine systems, Congress, crises and endings, the decision table); docs/research/01, 02, 03, 07 and the verdicts and links of 13 to 16 (power grid, microchips, rail and supply chains, homes and cities). Do NOT open docs/CAMPAIGN.md yet.

PART A, before you open docs/CAMPAIGN.md. Write your own theory, at most 120 lines: what the few basic quantities are, how the systems feed and block each other, what makes the whole move over forty years, how a shock travels, what one player actually decides in a round, why people who like different industries need each other, and why the player cares. Save it as docs/panel/NAME-own.md and commit, so that it cannot be adjusted afterwards.

PART B. Now read docs/CAMPAIGN.md and attack it, at most 150 lines, in docs/panel/NAME-review.md:
1. The three most serious faults, each with a concrete play situation where it breaks, and your repair.
2. What is missing altogether.
3. What should be cut or merged. More is not better: friends must hold this in their heads.
4. Where your theory is better and where it is worse than the proposal. Be specific.
5. The one idea you would put in even if everything else of yours were dropped.
6. YOUR LENS (below).

RULED BY THE OWNER, not open: everyone wins or loses together; no money and no market as the solution, no capitalist win path; schools, clinics, child care free from day one; four-hour day counting unpaid work; second, third and summer homes are taken in year one for people without homes; work can be moved to people; the bourgeoisie as a class loses and that is meant, every working group must end better off; an order that made lives better wins trust back easily; dry grain does not rot; the central trade-off is people now against more people later; choices that look impossible only because of the profit motive are right, and the player finds the real obstacle and builds it away; armed holdouts are a core campaign system; technique is a standing decision and not a tech tree; the map is where you play.

THE BAR FOR KEEPING AN IDEA. It is thrown out if it brings price, profit or a manager's bonus back in by a side door; if it treats capitalism's limits as laws of nature; if it is liberal both-sides framing or a sneer at socialism; if it hides real contradictions and errors under slogans; or if it is no fun. Marxist rigour and a good game, both.

THE CORPUS IS THE GROUND (owner: it "is always there as a knowledgebase of revolutionary principles"). It holds Marx, Engels, Lenin, Stalin, Mao, Ambedkar, Vietnamese, Korean and Soviet material, RUPE, India Forum and more. Every principle your theory rests on is anchored in a text you have actually looked up: author, work, chapter, and a short quotation. Ask it real questions before you write: how do heavy industry, light industry and agriculture set each other's pace; what did practice do to each answer; what turns officials into a new class; how is the gap between town and country closed; when does an order persuade. Use it against yourself as well: look for the text that says you are wrong. Where texts disagree, say so and keep the disagreement in the game. Search it with
  python3 -I scripts/corpus.py 'pattern' --who 'mao|stalin' --max 8
(--list shows the files; --file lenin narrows it). One search at a time. It is read only. Never copy its texts here beyond short quotations. If you cite from memory, say so.

RULES. Plain short sentences. No em dashes (U+2014), no emoji, no work or employer data. Write only in docs/panel/. No code changes, no builds, no tests, no browser, no subagents: this Mac has 8 GB. Never --no-verify; commit as the configured git identity on your own branch; do not push. zsh: quote globs, no word starting with an equals sign.

REPORT when both files are committed: your theory in five lines, your three faults in three lines, your one idea, and what you are unsure of. Under 30 lines.

## Lenses
- **fable:** the whole. Does it hold together as one theory, with real causes, or is it a list with arrows? Is there a simpler deeper principle under it from which the loops follow? What would a player remember a year later?
- **opus:** whether it can be simulated and balanced. Turn the loops into stocks, flows and delays with signs. Which loops run away, which die out, where does one strategy dominate, which quantity never binds? Propose the smallest set of equations in whole numbers for a toy world of ten seats, about a dozen goods and 160 rounds, how to test it, and which of the seven tests in the proposal are weak or can be passed by cheating.
- **neon:** political economy and history, on a world scale. Test it against what really happened in transitions: the scissors crisis, collectivisation, the Great Leap and the Cultural Revolution, Comecon, Yugoslavia, Cuba after 1990, Vietnam. Which mechanism did those show that the theory lacks or gets wrong? Is imperialism's inheritance (the drain, unequal exchange, dependence, the national question, women's unpaid work) driving the model, or only decorating it?
- **astra:** comes last and attacks the second version, as a designer of strategy games who wants to find the exploit, the dull hour and the false choice.
