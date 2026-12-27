// dev/bots.html: delegations of bots alone. The Congress is played one turn at a time, with what each does and why.
import type { Comparison, DraftState } from '../../shared/state';
import { corridor as scenario } from '../../shared/scenarios/corridor';
import { botActs, previewVote } from '../bots';
import { createSim } from '../clock';
import { mustSign, qualifies } from '../congress';
import { compareDraft } from '../planner';
import { h, num, PHASE, STAGE, table, words } from './words';

const say = words(scenario);
const page = document.getElementById('page') as HTMLElement;
let seed = 1;
let sim = open();
let log: { head: string; lines: string[] }[] = [];
let passed: { title: string; votes: string[] }[] = [];

function open() {
  const made = createSim(scenario, seed);
  made.step(scenario.seats.map((x) => ({ seat: scenario.seats[0]!.id, round: 0, type: 'setControl' as const, target: x.id, control: 'bot' as const })));
  return made;
}

/** One lockstep turn. The ballots are read before it, for they go when the session closes. */
function turn(): void {
  const { clock, congress } = sim.state;
  const head = `${congress ? STAGE[congress.stage] : PHASE[clock.phase]}, ${say.when(clock.round)}`;
  const ballot = congress?.stage === 'draftVote' || congress?.stage === 'finalVote' ? congress.stage : null;
  if (ballot && congress) {
    passed.push({
      title: ballot === 'draftVote' ? 'First ballot: between the drafts' : 'Last ballot: the draft against carrying on',
      votes: scenario.seats.map((x) => {
        const v = previewVote(sim.state, scenario, x.id, ballot);
        return `${x.name}: ${say.choice(v.choice, congress.drafts)}. Because ${say.reason(v.reason)}.`;
      }),
    });
  }
  const events = sim.step([]);
  if (events.some((e) => e.type === 'congressStage' && e.stage === 'readback')) passed = [];
  const lines = events.map((e) => (e.type === 'worked' || e.type === 'dispatched' ? null : say.event(e, sim.state))).filter((x) => x !== null);
  if (lines.length > 0) log.unshift({ head: head.charAt(0).toUpperCase() + head.slice(1), lines });
}
function until(done: () => boolean): void {
  for (let i = 0; i < 500 && sim.state.clock.phase !== 'ended'; i += 1) {
    turn();
    if (done()) break;
  }
  draw();
}

const ROWS: { name: string; read: (c: Comparison) => string }[] = [
  { name: 'Needs missed', read: (c) => num(c.needsMissed) },
  { name: 'Longest week, in shifts', read: (c) => num(c.longestWeek) },
  { name: 'Reserves at the end', read: (c) => say.goods(c.reserves) },
  { name: scenario.stocks[0]?.name ?? 'Carbon', read: (c) => num(c.carbon) },
  { name: 'Whose week grows', read: (c) => c.losesShift.map((x) => `${say.group(x.group)}, ${x.sex}: ${num(x.shifts)}`).join('; ') || 'nobody' },
];

function draftView(d: DraftState): HTMLElement {
  const c = { w: sim.state };
  return h('div', { class: 'card' },
    h('h3', {}, `Draft ${d.id}, version ${d.version}: ${d.terms.title}`),
    h('p', {}, `Tabled by ${say.seat(d.sponsor)} as ${d.role === 'repair' ? 'the affected council\'s repair' : 'an alternative'}.`),
    h('ul', {}, say.draft(d.terms).map((x) => h('li', {}, x))),
    h('p', { class: qualifies(c, d) ? '' : 'bad' }, `Must sign: ${mustSign(c, d.terms).map((x) => `${say.seat(x)} (${d.signedBy.includes(x) ? 'signed' : 'not yet'})`).join(', ') || 'nobody'}.`));
}

function draw(): void {
  const { state } = sim;
  const { clock, congress } = state;
  const now = congress ? compareDraft(state, scenario, null) : null;
  const next = clock.phase === 'ended' ? [] : scenario.seats.flatMap((x) => {
    const acts = botActs(state, scenario, x.id);
    return acts.map((a) => [x.name, a.command.type === 'ready' ? 'has nothing to add, and is ready' : a.command.type === 'vote' ? `votes: ${say.choice(a.command.choice, congress?.drafts ?? [])}` : DOES[a.command.type] ?? a.command.type,
      a.reason ? say.reason(a.reason) : '']);
  });
  page.replaceChildren(
    h('header', {}, h('h1', {}, congress ? `Congress, session ${congress.session}` : 'Four delegations, no players'),
      h('div', { class: 'when' }, h('b', {}, PHASE[clock.phase] ?? clock.phase), say.now(clock.round),
        congress ? h('div', {}, STAGE[congress.stage] ?? '') : null,
        state.end ? h('div', {}, state.end.outcome === 'won' ? 'The plan is fulfilled' : 'The mandate has failed') : null)),
    h('nav', {},
      h('button', { class: 'main', disabled: state.end !== null, onclick: () => { turn(); draw(); } }, 'One turn'),
      h('button', { disabled: state.end !== null, onclick: () => { const { stage } = sim.state.clock; until(() => sim.state.clock.stage !== stage); } }, 'To the next stage'),
      h('button', { disabled: state.end !== null || congress !== null, onclick: () => until(() => sim.state.clock.phase === 'congress') }, 'To the Congress'),
      h('button', { disabled: state.end !== null, onclick: () => until(() => false) }, 'To the end'),
      h('button', { onclick: () => { sim = open(); log = []; passed = []; draw(); } }, 'Start again'),
      h('p', {}, `turn ${clock.turn}, hash ${sim.hash().toString(16).padStart(8, '0')}`)),
    h('main', {},
      h('section', { class: 'wide' }, h('h2', {}, 'What each will do next'),
        next.length === 0 ? h('p', { class: 'quiet' }, state.end ? 'The game is over.' : 'They wait to hear the others.') : table(['Delegation', 'Act', 'Decided by'], next, true)),
      h('section', { class: 'narrow' }, h('h2', {}, 'The dispute'),
        congress?.dispute ? h('p', {}, `${state.orders.find((o) => o.id === congress.dispute?.order)?.title}. The council it falls on is ${say.seat(congress.dispute.affected)}.`)
          : h('p', { class: 'quiet' }, congress ? 'Nothing is in dispute.' : 'The Congress is not sitting.'),
        congress && congress.readback.length > 0 ? h('p', {}, `${congress.readback.filter((x) => x.kept).length} of ${congress.readback.length} promises read back were kept.`) : null,
        h('h3', {}, 'Lines'), table(['Delegation', 'Line'], state.seats.map((x) => [say.seat(x.id), say.line(x.line)]), true)),
      congress && congress.drafts.length > 0 && now ? h('section', { class: 'full' }, h('h2', {}, 'The drafts against carrying on as now'),
        table(['', 'As now', ...congress.drafts.map((d) => `Draft ${d.id}`)], ROWS.map((r) => [r.name, r.read(now), ...congress.drafts.map((d) => r.read(d.comparison))]), true)) : null,
      congress && congress.drafts.length > 0 ? h('section', { class: 'half' }, h('h2', {}, 'Drafts'), congress.drafts.map(draftView)) : null,
      congress && congress.drafts.length > 0 ? h('section', { class: 'half' }, h('h2', {}, 'Amendments'),
        congress.amendments.length === 0 ? h('p', { class: 'quiet' }, 'None offered yet.') : congress.amendments.map((m) => h('div', {},
          h('h3', {}, `${say.seat(m.seat)}, to draft ${m.draft} version ${m.version}: ${m.answer === 'open' ? 'waits for an answer' : m.answer}`),
          h('ul', {}, say.draft({ title: '', changes: m.terms.change ? [m.terms.change] : [], burdens: m.terms.burdens, pledges: m.terms.pledges }).map((x) => h('li', {}, x)))))) : null,
      h('section', { class: 'half' }, h('h2', {}, 'The votes of this session'),
        passed.length === 0 ? h('p', { class: 'quiet' }, 'No ballot has been held.') : passed.map((b) => h('div', {}, h('h3', {}, b.title), h('ul', {}, b.votes.map((v) => h('li', {}, v)))))),
      h('section', { class: 'half' }, h('h2', {}, 'What happened'),
        log.length === 0 ? h('p', { class: 'quiet' }, 'Take one turn to begin.') : h('ul', { class: 'log' }, log.slice(0, 8).flatMap((x) => [h('li', { class: 'head' }, x.head), ...x.lines.map((l) => h('li', {}, l))])))),
  );
}

const DOES: Record<string, string> = {
  setOrder: 'sets an order to what it can carry', signOrder: 'signs an order', setKit: 'settles where a kit goes', setRota: 'shares out the week again', setTechnique: 'changes how a site works',
  setReserve: 'opens a reserve', setRuns: 'changes what is sown', train: 'sends crews to a class', answerProposal: 'answers a proposal', tableDraft: 'tables a draft', endorseDraft: 'supports a draft', amend: 'offers an amendment',
  answerAmendment: 'answers an amendment', signBurden: 'signs what a draft asks of it',
};
draw();
