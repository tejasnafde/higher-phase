// What a seat can do in its places, and what the world answers (ENGINE.md section 8). Every refusal must say what is missing, how much and where.
import { describe, expect, it } from 'vitest';
import { KINDS, WAYS } from '../../src/engine/data';
import { type Campaign, catalogue, createCampaign, type EngineEvent, type Part } from '../../src/engine/index';
import type { WorldData } from '../../src/engine/world';
import { PLACES, realWindow } from './plans';

const KITCHENS = 2, OFFICES = KINDS.findIndex((k) => /office/i.test(k.name)), MACHINES = 19, WORKSHOPS = 32, BUILDERS = 33, HOMES = 40, CEMENT = 9;
const SEATS = [0, 1, 2, 3];
let n = 0;
const act = (seat: number, part: Part) => ({ seat, n: n++, parts: [part] });
const newWorld = (seed = 1, data = realWindow()): Campaign => { const sim = createCampaign(data, seed); sim.step([]); return sim; };
/** From the play of one round to the play of the next. */
function pass(sim: Campaign, rounds = 1, seats = SEATS): EngineEvent[] {
  const events: EngineEvent[] = [];
  for (let i = 0; i < rounds; i++) {
    events.push(...sim.step(seats.map((seat) => act(seat, { type: 'ready', on: true }))));
    while (sim.state.next === 'play') events.push(...sim.step([]));
    events.push(...sim.step([]), ...sim.step([]));
  }
  return events;
}
/** Does one act and gives its refusal, or null. */
const does = (sim: Campaign, seat: number, part: Part) => { const e = sim.step([act(seat, part)]).find((x) => x.type === 'refused'); return e?.type === 'refused' ? { reason: e.reason, missing: e.missing } : null; };
const works = (sim: Campaign, at: string, kind: number) => sim.state.works(at).find((w) => w.kind === kind);

describe('building on open ground', () => {
  it('a works stands on real cells, opens when its work is done, and is run by its own people at once when it is a kitchen', () => {
    const sim = newWorld();
    expect(works(sim, 'Faridabad', KITCHENS)).toBeUndefined();
    expect(does(sim, 0, { type: 'build', at: 'Faridabad', kind: KITCHENS, lines: 3, quarter: 0 })).toBeNull();
    // Councils build too, so others may stand beside it.
    const mine = sim.state.sites('Faridabad').filter((x) => x.seat === 0);
    expect(mine).toMatchObject([{ kind: KITCHENS, lines: 3, quarter: 0, stage: 0 }]);
    expect(sim.state.plots('Faridabad')).toEqual(expect.arrayContaining([expect.objectContaining({ kind: KITCHENS, quarter: 0, standing: false })]));
    for (let i = 0; i < 6 && !works(sim, 'Faridabad', KITCHENS)?.lines; i++) pass(sim);
    const open = works(sim, 'Faridabad', KITCHENS)!;
    expect(open.lines).toBeGreaterThanOrEqual(3);
    pass(sim);
    expect(works(sim, 'Faridabad', KITCHENS)!.ran).toBeGreaterThan(0);
  });
  it('a building out in the fields takes them from the harvest and makes a quarter where nobody lives', () => {
    const sim = newWorld(), before = sim.state.quarters('Malwa').length, ground = sim.state.ground('Malwa');
    let done = false;
    for (let north = 4; north < ground.deep - 20 && !done; north += 6) for (let east = 4; east < ground.wide - 20 && !done; east += 6) {
      if (sim.state.quarters('Malwa').every((q) => Math.max(Math.abs(q.east - east), Math.abs(q.north - north)) > WAYS.apart)) done = does(sim, 1, { type: 'build', at: 'Malwa', kind: MACHINES, lines: 2, cell: [east, north] }) === null;
    }
    expect(done).toBe(true);
    const quarters = sim.state.quarters('Malwa');
    expect(quarters).toHaveLength(before + 1);
    expect(quarters.find((q) => q.name.startsWith('New quarter'))!.people).toBe(0);
  });
  it('says what is missing: ground, a quarter, a seat, and whose place it is', () => {
    const sim = newWorld();
    expect(does(sim, 0, { type: 'build', at: 'Faridabad', kind: MACHINES, lines: 2, cell: [-5, 3] })).toMatchObject({ missing: { what: 'ground', at: 'Faridabad' } });
    expect(does(sim, 0, { type: 'build', at: 'Faridabad', kind: MACHINES, lines: 2, quarter: 18 })!.reason).toBe('there is no such quarter');
    expect(does(sim, 0, { type: 'build', at: 'Mumbai', kind: MACHINES, lines: 2, quarter: 0 })!.reason).toBe('this region is not yours');
    expect(does(sim, 0, { type: 'build', at: 'Faridabad', kind: 39, lines: 2, quarter: 0 })!.reason).toBe('there is no such building');
    expect(sim.state.sites('Faridabad').filter((x) => x.seat === 0)).toEqual([]);
  });
  it('a site that waits says for what, and the older one has the goods first', () => {
    const sim = newWorld();
    for (let i = 0; i < 4; i++) sim.step([act(3, { type: 'build', at: 'Rewari', kind: HOMES, lines: 40, quarter: 0 })]);
    // The council's own waterworks is older still, and has the builders in the first round.
    pass(sim, 3);
    const mine = sim.state.sites('Rewari').filter((x) => x.kind === HOMES && x.seat === 3);
    expect(mine.length).toBeGreaterThan(1);
    expect(mine[0]!.stage).toBeGreaterThan(mine.at(-1)!.stage);
    expect(mine.at(-1)!.missing).toMatchObject({ at: 'Rewari' });
    expect(mine.at(-1)!.missing!.what).not.toBe('');
  });
  it('what was brought to a site that is given up is in the yard again', () => {
    const a = newWorld(), b = newWorld();
    for (const sim of [a, b]) { does(sim, 3, { type: 'build', at: 'Rewari', kind: HOMES, lines: 40, quarter: 0 }); pass(sim, 3); }
    const site = a.state.sites('Rewari').find((x) => x.seat === 3)!;
    expect(site.stage).toBeGreaterThan(0);
    expect(does(a, 3, { type: 'giveUp', at: 'Rewari', site: site.row })).toBeNull();
    b.step([]);
    expect(a.state.stock('Rewari', CEMENT)).toBeGreaterThan(b.state.stock('Rewari', CEMENT));
    expect(a.state.plots('Rewari').some((p) => p.kind === HOMES && p.quarter === site.quarter && !p.standing)).toBe(false);
    expect(does(a, 3, { type: 'giveUp', at: 'Rewari', site: site.row })!.reason).toBe('there is no such site');
  });
  it('one act visibly moves a number of its quarter', () => {
    // A programme of homes, and a programme of kitchens: a tenth and more of the people of the quarter they are for.
    const sim = newWorld(), people = sim.state.quarters('Rewari')[0]!.people, offers = catalogue();
    expect(40 * Number(/\d+/.exec(offers.find((o) => o.kind === HOMES)!.gives)![0])).toBeGreaterThan(people / 10);
    expect(KINDS[KITCHENS]!.serves!).toBeGreaterThan(people / 10);
  });
});

describe('getting more out of what stands', () => {
  it('a longer day needs consent, or costs trust; either way more is made', () => {
    const plain = newWorld(), forced = newWorld();
    const no = does(forced, 0, { type: 'run', at: 'Faridabad', kind: MACHINES, run: 'more' });
    expect(no).toMatchObject({ reason: 'people do not agree to a longer day', missing: { what: 'trust', at: 'Faridabad' } });
    expect(does(forced, 0, { type: 'run', at: 'Faridabad', kind: MACHINES, run: 'more', order: true })).toBeNull();
    for (const sim of [plain, forced]) pass(sim, 2);
    expect(works(forced, 'Faridabad', MACHINES)!.ran).toBeGreaterThan(works(plain, 'Faridabad', MACHINES)!.ran);
    expect(forced.state.place('Faridabad').trust).toBeLessThan(plain.state.place('Faridabad').trust);
  });
  it('better tools are for works that make goods, and then save hands', () => {
    const sim = newWorld();
    expect(OFFICES).toBeGreaterThanOrEqual(0);
    expect(does(sim, 0, { type: 'tools', at: 'Faridabad', kind: OFFICES, lines: 1 })!.reason).toBe('there are no such works');
    expect(does(sim, 0, { type: 'tools', at: 'Faridabad', kind: MACHINES, lines: 1 })).toBeNull();
    expect(pass(sim, 6).some((e) => e.type === 'opened' && /tool/i.test(JSON.stringify(e)))).toBe(true);
  });
  it('teachers come out of the trade, in a workshop that has room', () => {
    const sim = newWorld();
    expect(does(sim, 0, { type: 'train', at: 'Faridabad', kind: BUILDERS, many: 1000 })).toMatchObject({ missing: { what: 'places in a workshop', amount: 1000, at: 'Faridabad' } });
    expect(does(sim, 0, { type: 'build', at: 'Faridabad', kind: WORKSHOPS, lines: 1, quarter: 4 })).toBeNull();
    for (let i = 0; i < 8 && !works(sim, 'Faridabad', WORKSHOPS)?.lines; i++) pass(sim);
    expect(does(sim, 0, { type: 'train', at: 'Faridabad', kind: MACHINES, many: 1e6 })).toMatchObject({ missing: { what: 'places in a workshop' } });
    expect(does(sim, 0, { type: 'train', at: 'Faridabad', kind: BUILDERS, many: 2000 })).toBeNull();
  });
  it('one meeting at a time', () => {
    const sim = newWorld();
    expect(does(sim, 2, { type: 'meet', at: 'Mumbai', about: KITCHENS, rounds: 4 })).toBeNull();
    expect(does(sim, 2, { type: 'meet', at: 'Mumbai', about: HOMES, rounds: 4 })!.reason).toBe('the last meeting still waits for its answer');
  });
  it('a second line of trains takes riders, and the journey gets shorter', () => {
    const with_ = newWorld(), without = newWorld();
    expect(does(with_, 0, { type: 'way', at: 'Faridabad', way: 'rail', from: 1, to: 2, many: 1 })).toBeNull();
    expect(does(with_, 0, { type: 'way', at: 'Faridabad', way: 'rail', from: 4, to: 4, many: 1 })!.reason).toBe('there are no such quarters');
    for (const sim of [with_, without]) pass(sim, 8);
    const line = with_.state.lines('Faridabad').find((l) => l.kind === 43 && l.from + l.to === 3 && Math.abs(l.from - l.to) === 1)!;
    expect(line.riders).toBeGreaterThan(0);
    expect(line.riders).toBeLessThanOrEqual(line.most);
    expect(line.crushed).toBe(Math.max(0, line.riders - line.room));
    expect(with_.state.place('Faridabad').overMark).toBeLessThan(without.state.place('Faridabad').overMark);
  });
});

describe('what can be read', () => {
  it('the mean and the persons over the mark, from the first round', () => {
    const sim = newWorld();
    pass(sim);
    for (const name of PLACES) {
      const p = sim.state.place(name);
      expect(p.meanMinutes, name).toBeGreaterThan(5);
      expect(p.meanMinutes, name).toBeLessThan(90);
      expect(p.overMark, name).toBeGreaterThan(0);
      expect(p.overMark, name).toBe(sim.state.quarters(name).reduce((m, q) => m + q.overMark, 0));
    }
  });
  it('every works that ran less than it was wanted for says what held it, and where', () => {
    const sim = newWorld(3);
    let idle = 0;
    for (let round = 0; round < 6; round++) {
      pass(sim);
      for (const name of PLACES) for (const w of sim.state.works(name)) if (w.ran < w.wanted) { idle++; expect(w.missing, `${name}, ${w.name}, round ${round}`).toMatchObject({ at: name }); expect(w.missing!.what).not.toBe(''); }
    }
    expect(idle).toBeGreaterThan(0);
  });
  it('whoever holds the clock hears each system, and every beginning has its end', () => {
    const open: string[] = [], heard = new Set<string>(), probe = { begin(name: string) { open.push(name); heard.add(name); }, end(name: string) { expect(open.pop()).toBe(name); } };
    const sim = createCampaign(realWindow(), 1, undefined, probe), blind = createCampaign(realWindow(), 1);
    for (const s of [sim, blind]) { s.step([]); n = 0; pass(s); s.hash(); }
    expect(open).toEqual([]);
    expect(heard.size).toBeGreaterThanOrEqual(24);
    for (const name of ['grant', 'carriage', 'hash', 'copy']) expect([...heard]).toContain(name);
    expect(sim.hash()).toBe(blind.hash());
  });
});

describe('the same code on a larger world', () => {
  /** The window so many times over, each with names of its own and a line to the next. Shape only: no number in it means anything. */
  function many(times: number): WorldData {
    const one = realWindow(), life = one.life!, out = { ...one, regions: [] as WorldData['regions'][number][], stretches: [] as WorldData['stretches'][number][], life: { ...life, places: [] as typeof life.places[number][], kilometres: {} as Record<string, number> } };
    for (let i = 0; i < times; i++) {
      const name = (x: string) => `${x} ${i}`, take = (rows: NonNullable<WorldData['regions'][number]['noon']>) => rows.map((row) => row.map((x) => (x.length === 3 ? [x[0], x[1], name(x[2]!)] : x))) as unknown as typeof rows;
      for (const r of one.regions) out.regions.push({ ...r, name: name(r.name), noon: take(r.noon!), evening: take(r.evening!) });
      for (const s of one.stretches) { out.stretches.push({ ...s, name: name(s.name), a: name(s.a), b: name(s.b), home: name(s.home) }); out.life.kilometres[name(s.name)] = life.kilometres[s.name]!; }
      for (const p of life.places) out.life.places.push({ ...p, at: name(p.at) });
    }
    return { ...out, seats: one.seats.map((s) => ({ ...s, regions: Array.from({ length: times }, (_, i) => `${s.regions[0]!} ${i}`) })) };
  }
  it('sixteen regions close their books, and two machines agree', () => {
    const a = newWorld(1, many(4)), b = newWorld(1, many(4));
    for (const sim of [a, b]) { n = 0; pass(sim, 2); }
    expect(a.state.round).toBe(2);
    expect(a.hash()).toBe(b.hash());
  }, 60_000);
});
