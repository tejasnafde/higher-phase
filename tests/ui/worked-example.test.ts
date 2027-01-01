// The worked example of the corridor, entered with a controller. Every planning
// and Congress command of the fixture has to come out of the interface as it
// stands there. The clock and the bots are not played here: src/sim does that.
import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/shared/commands';
import type { SeatId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import { corridor, GROUP, ORDER, SEAT, SERVICE, SITE, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import type { CongressStage, WorldState } from '../../src/shared/state';
import { CONGRESS } from '../../src/ui/dev/conditions';
import { fakeApply } from '../../src/ui/dev/fake';
import { steps } from '../fixtures/corridor-worked-example';
import { textOf, type VNode } from '../../src/ui/vnode';
import { Player } from './player';

const ALL = Object.values(SEAT) as SeatId[];
/** What a seat sends in one step of the example, without its word that it is ready. */
const wanted = (label: string, seat: SeatId): Command[] => steps.find((s) => s.label.startsWith(label))!.commands.filter((c) => c.seat === seat && c.type !== 'ready');
function at(round: number, stage: number, change: (s: WorldState) => void = () => {}): WorldState {
  const s = openingState(corridor, 1, ALL);
  s.clock = { ...s.clock, round, stage };
  change(s);
  return s;
}
const play = (state: WorldState, commands: Command[]): void => { for (const c of commands) fakeApply(state, corridor, c); };
/** What the cell in focus says. */
const focused = (p: Player): string => { const find = (n: VNode): VNode | null => (n.focus?.id === p.page.on?.id ? n : n.kids.reduce<VNode | null>((a, k) => a ?? (typeof k === 'string' ? null : find(k)), null)); return textOf(find(p.page.root)!); };
/** The title is written by the interface, from the order and the technique. */
const untitled = (c: Command): Command => (c.type === 'tableDraft' ? { ...c, draft: { ...c.draft, title: '' } } : c);

describe('planning, from the first revision', () => {
  it('Punjab cuts ten loads to eight', () => {
    const p = new Player(corridor, at(0, 0), SEAT.plain, 'timetable');
    p.turnBy(`load:${ORDER.grain}:0`, -1).turnBy(`load:${ORDER.grain}:2`, -1);
    expect(p.sent).toEqual([]);
    expect(p.adopt()).toEqual(wanted('Revision, year one', SEAT.plain));
  });
  it('Mumbai signs what Punjab offers, and then the three classes', () => {
    const s = at(0, 0);
    play(s, wanted('Revision, year one', SEAT.plain));
    const p = new Player(corridor, s, SEAT.harbour);
    p.press(`order:${ORDER.grain}`).press('sign');
    expect(p.adopt()).toEqual(wanted('Revision, year one', SEAT.harbour));
    play(s, wanted('Revision, year one', SEAT.works));
    p.changed(s).press(`order:${ORDER.instructor}`).press('sign');
    expect(p.adopt()).toEqual(wanted('Mumbai signs', SEAT.harbour));
  });
  it('Faridabad sends the kit to the kitchen and keeps the instructor at home for a round', () => {
    const p = new Player(corridor, at(0, 0), SEAT.works, 'kits');
    p.press(`place:${SITE.kitchen}:${TECHNIQUE.commonKitchen}`).sheet('timetable').press(`train:${corridor.services.find((s) => s.passengerSeats > 0)!.id}`).turnBy(`load:${ORDER.instructor}:3`, -1);
    expect(p.adopt()).toEqual(wanted('Revision, year one', SEAT.works));
  });
  it('Rewari moves the grain train to the morning and back', () => {
    const s = at(1, 2);
    const p = new Player(corridor, s, SEAT.junction, 'timetable');
    p.press(`train:${SERVICE.grainTrain}`).press('window:1');
    const there = p.adopt();
    expect(there).toEqual(wanted('Round 1', SEAT.junction));
    play(s, there);
    s.clock.round = 2;
    p.changed(s).press('window:0');
    expect(p.adopt()).toEqual(wanted('Round 2', SEAT.junction));
  });
  it('Mumbai opens the store and staffs the kitchen', () => {
    const s = at(4, 5, (w) => { w.sites[SITE.kitchen]!.technique = TECHNIQUE.commonKitchen; });
    const p = new Player(corridor, s, SEAT.harbour);
    p.turnBy(`reserve:${SITE.store}:0:emergency`, -2).sheet('weeks');
    const line = (group: number, name: string): string => {
      const week = p.model.panels.length ? s.groups[group]!.week : [];
      return `line:${week.findIndex((l) => l.sex === 'women' && l.kind === 'household' && (name === 'cook') === (l.process !== null))}`;
    };
    // The dockers' women give up two shifts of cooking for two in the kitchen.
    p.press(`group:${GROUP.dockers}`).turnBy(line(GROUP.dockers, 'cook'), -2, true).press('add:women');
    const added = p.page.foci.findIndex((f) => f.id === 'add:women') - 1;
    p.to(p.page.foci[added]!.id);
    for (let i = 0; i < 6 && !/Common kitchen/.test(focused(p)); i++) p.give({ type: 'confirm' });
    p.give({ type: 'adjust', steps: 1, large: false }, { type: 'back' });
    p.press(`group:${GROUP.fishCrews}`).turnBy(line(GROUP.fishCrews, 'cook'), -3, true).turnBy(line(GROUP.fishCrews, 'cook'), -2).give({ type: 'back' });
    const got = p.adopt();
    const want = wanted('Revision, year two', SEAT.harbour);
    const sorted = (all: Command[]): unknown => all.map((c) => (c.type === 'setRota' ? { ...c, week: c.week.map((l) => JSON.stringify(l)).sort() } : c));
    expect(sorted(got)).toEqual(sorted(want));
  });
});

describe('the Congress of year two', () => {
  const sitting = (stage: CongressStage, seat: SeatId): WorldState => {
    const s = CONGRESS.find((c) => c.key === 'drafts')!.make(seat).state;
    s.seats.forEach((x) => { x.control = 'player'; });
    s.congress!.stage = stage;
    return s;
  };
  const drafts = (s: WorldState): void => { play(s, wanted('Congress: the shed', SEAT.plain)); play(s, wanted('Congress: the shed', SEAT.works)); };

  it('Punjab and Faridabad table their drafts, and Faridabad signs its own', () => {
    const s = sitting('drafts', SEAT.plain);
    const plain = new Player(corridor, s, SEAT.plain, 'congress');
    plain.press('table').press('custody:1');
    expect(plain.sent).toEqual([]);
    const tabled = plain.press('tabled').taken();
    expect(tabled.map(untitled)).toEqual(wanted('Congress: the shed', SEAT.plain).map(untitled));
    play(s, tabled);
    const works = new Player(corridor, s, SEAT.works, 'congress');
    works.press('table').press('tabled');
    play(s, works.sent);
    works.changed(s).press('sign:1');
    expect(works.taken().map(untitled)).toEqual(wanted('Congress: the shed', SEAT.works).map(untitled));
  });
  it('Mumbai amends, the sponsor accepts, and both who carry it sign version two', () => {
    const s = sitting('amendments', SEAT.harbour);
    drafts(s);
    const harbour = new Player(corridor, s, SEAT.harbour, 'congress');
    harbour.press('amend:0').press('custody:0');
    expect(harbour.sent).toEqual([]);
    const amendment = harbour.press('offer').taken();
    expect(amendment).toEqual(wanted('Congress: Mumbai amends', SEAT.harbour));
    play(s, amendment);
    const plain = new Player(corridor, s, SEAT.plain, 'congress');
    play(s, plain.press('accept:0').sent);
    plain.changed(s).press('sign:0');
    expect(plain.taken()).toEqual(wanted('Congress: the sponsor accepts', SEAT.plain));
    const works = new Player(corridor, s, SEAT.works, 'congress');
    expect(works.press('sign:0').taken()).toEqual(wanted('Congress: the sponsor accepts', SEAT.works));
  });
  it('every seat votes, first between the drafts and then against carrying on', () => {
    for (const seat of ALL) {
      const s = sitting('draftVote', seat);
      drafts(s);
      const p = new Player(corridor, s, seat, 'congress');
      expect(p.press(seat === SEAT.works ? 'vote:1' : 'vote:0').taken()).toEqual(wanted('Congress: the vote between', seat));
      s.congress!.stage = 'finalVote'; s.congress!.surviving = s.congress!.drafts[0]!.id;
      p.changed(s);
      expect(p.press(seat === SEAT.works ? 'vote:none' : 'vote:0').taken()).toEqual(wanted('Congress: the vote against', seat));
    }
  });
  it('covers every kind of act the example uses', () => {
    const used = new Set(steps.flatMap((s) => s.commands.map((c) => c.type)));
    expect([...used].sort()).toEqual(['amend', 'answerAmendment', 'ready', 'setKit', 'setOrder', 'setReserve', 'setRota', 'setService', 'signBurden', 'signOrder', 'tableDraft', 'vote']);
  });
});
