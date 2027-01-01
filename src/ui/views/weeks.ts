// The week of each group by sex: assigned, household and care work side by
// side, one block for one shift, against the week the game opened with.
import { FIXED_ONE, div, fx, sub, sum, type Fixed } from '../../shared/fixed';
import { averageOpeningWeek, nobodyWorse, weekPerCrew, weeksOver } from '../../shared/opening';
import type { GroupState } from '../../shared/state';
import type { GroupId, ProjectId, SiteId } from '../../shared/ids';
import type { RotaLine, Sex, WorkKind } from '../../shared/terms';
import type { ProjectCrew } from '../../shared/commands';
import { placedBy } from '../desk';
import { localRegions, longestWeek, planned } from '../look';
import { select } from '../modes';
import { openPanel, refuse, type Game, type Model, type Result } from '../model';
import { amount, press } from '../controls';
import { sign, siteSign, type Sign } from '../pictograms';
import { groupSign, processSign, regionSign } from '../signs';
import { h, type VNode } from '../vnode';
import { cap, crewCount, fig, groupName, projectName, regionName, signed, siteName, WORK, uncap } from '../words';
import { caption, cell, lay, next, stepped } from './parts';
import { ends, fact, head, key, part, row, side } from './sides';

const KINDS: WorkKind[] = ['assigned', 'household', 'care'];
const UNIT = 24;

/**
 * The groups among some whose week would be longer than the rule allows at the end of the game, and by how much. Crews of a work that is done
 * before then (`until`) go home in time: that is said as a remark and not as a warning.
 */
export function tooLong(env: Game, groups: readonly Pick<GroupState, 'id' | 'weekPerCrew'>[], among: readonly GroupId[], until: number | null = null): VNode[] {
  const { years, roundsPerYear } = env.scenario.length;
  const passes = until !== null && years !== null && until < years * roundsPerYear - 1;
  return weeksOver(env.scenario, groups.filter((g) => among.includes(g.id))).map((x) => fact(passes ? 'limit' : 'warn', [`${groupName(env, x.group)}, ${x.sex}: ${fig(x.over)} shifts a week too many. To win, ${fig(x.most)} at most in the last round`, passes ? h('small', null, 'The extra shifts end when the building is finished') : null], null, passes ? '' : 'warn'));
}

/** One bar: a block for each shift of one crew's week, and a tick where it stood at the opening. */
function bar(week: readonly RotaLine[], sex: Sex, crews: Fixed, opening: Fixed, longest: Fixed): VNode {
  const width = Math.max(13, Math.ceil(longest / FIXED_ONE) + 1) * UNIT;
  const out: VNode[] = [];
  let x = 0;
  for (const kind of KINDS) {
    let left = div(sum(week.filter((l) => l.sex === sex && l.kind === kind).map((l) => l.shifts)), crews) as number;
    while (left > 0) {
      const part = Math.min(FIXED_ONE, left) / FIXED_ONE;
      out.push(h('rect', { class: `shift ${kind}`, x: x + 1, y: 2, width: Math.max(1, part * UNIT - 2), height: 14 }));
      x += part * UNIT; left -= FIXED_ONE;
    }
  }
  const tick = (opening / FIXED_ONE) * UNIT;
  // Hours that are people's own again. Nothing else in the game is lamp yellow.
  if (tick - x > 2) out.push(h('rect.freed', { x: x + 1, y: 2, width: tick - x - 2, height: 14 }));
  out.push(h('path.opening', { d: `M${tick} 0 V18 M${tick - 4} 0 H${tick + 4}` }));
  return h('svg', { class: 'week', width, height: 18, viewBox: `0 0 ${width} 18`, 'aria-hidden': 'true' }, ...out);
}

export function weeksSheet(env: Game, m: Model, on: string | null): VNode {
  const w = planned(env, m);
  const own = localRegions(env);
  const longest = longestWeek(w);
  const target = env.scenario.win.conditions.find((c) => c.kind === 'longestWeekCut');
  const mark = env.state.verdict.openingLongestWeek;
  const past = weeksOver(env.scenario, w.groups);
  let y = 100;
  const rows: VNode[] = [];
  const regions = [...env.scenario.regions].sort((a, b) => Number(own.includes(b.id)) - Number(own.includes(a.id)) || a.id - b.id);
  for (const region of regions) {
    rows.push(h('tr.region', null, h('th', { colspan: 7 }, sign(regionSign(env.scenario, env.state, region.id)), region.name)));
    for (const g of env.scenario.groups.filter((x) => x.region === region.id)) {
      const now = w.groups[g.id]!;
      const opening = weekPerCrew(g.week, g.crews);
      const sexes = (['women', 'men'] as const).filter((s) => g.crews[s] > 0);
      sexes.forEach((sex, n) => {
        const week = now.weekPerCrew[sex];
        const change = sub(week, opening[sex]);
        const isLongest = longest !== null && week === longest.shifts;
        const cells = [
          h('td.sex', null, sign(sex), cap(sex)), h('td.n', null, fig(g.crews[sex])),
          h('td.bar', null, bar(now.week, sex, g.crews[sex], opening[sex], longest?.shifts ?? fx(12))),
          h('td.n.total', null, fig(week)), h('td.n', { class: change > 0 ? 'worse' : change < 0 ? 'better' : '' }, change === 0 ? '' : `${signed(change)} ${change > 0 ? 'longer' : 'shorter'}`),
          h('td.standing', null, isLongest ? 'Longest week' : '', past.filter((x) => x.group === g.id && x.sex === sex).map((x) => h('span.warn', null, `${isLongest ? ', ' : ''}${fig(x.over)} too long`))),
        ];
        if (n > 0) { rows.push(h('tr', { class: isLongest ? 'longest' : '' }, ...cells)); return; }
        rows.push(h('tr.first', { class: isLongest ? 'longest' : '' },
          cell('th', { rowspan: sexes.length }, {
            id: `group:${g.id}`, x: 0, y: y++, target: { kind: 'group', group: g.id },
            hint: own.includes(region.id) ? 'Opens this group\'s working week.' : 'Another delegation decides this group\'s week. You can read it.',
            confirm: (mm) => openPanel(mm, { kind: 'rota', group: g.id }), inspect: (mm) => openPanel(mm, { kind: 'rota', group: g.id }),
          }, on, sign(groupSign(env.scenario, g.id)), h('span', null, g.name)), ...cells));
      });
    }
  }
  return h('section.sheet.weeks', { key: 'weeks' },
    h('div.main', null,
      caption('The working week, in shifts for each crew', `One block is one shift of ${fig(env.scenario.rules.shiftHours)} hours. Unpaid work at home is counted like paid work.`),
      h('div.key', null,
        h('svg', { width: 0, height: 0, 'aria-hidden': 'true' }, h('defs', null, h('pattern', { id: 'hatch-week', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, h('rect', { width: 2, height: 5, fill: '#11161c' })))),
        ...KINDS.map((k) => h('span', null, h('svg', { width: 24, height: 18, 'aria-hidden': 'true' }, h('rect', { class: `shift ${k}`, x: 1, y: 2, width: 22, height: 14 })), WORK[k])),
        h('span', null, h('svg', { width: 12, height: 20, 'aria-hidden': 'true' }, h('path.opening', { d: 'M6 0 V20 M2 0 H10' })), 'how long the week was at the start'),
        h('span', null, h('svg', { width: 24, height: 18, 'aria-hidden': 'true' }, h('rect.freed', { x: 1, y: 2, width: 22, height: 14 })), 'shifts freed since')),
      h('div.scroll', null, h('table.weektable', null,
        h('thead', null, h('tr', null, h('th', null, 'Group'), h('th', null, ''), h('th.n', { 'data-t': 'crew' }, 'Crews'), h('th', { 'data-t': 'week' }, 'Work in a week'), h('th.n', { 'data-t': 'shift' }, sign('shifts'), 'Shifts'), h('th.n', { 'data-t': 'record' }, 'Since the start'), h('th', null, ''))),
        h('tbody', null, ...rows)))),
    h('aside.dock', null, longest ? [
      h('h3', { 'data-t': 'longest-week' }, 'Longest week'), h('p.small', null, `${groupName(env, longest.group)}, ${longest.sex}, ${regionName(env, env.scenario.groups[longest.group]!.region)}`),
      h('div.onething', null, h('span.face', null, sign(groupSign(env.scenario, longest.group))), key(fig(longest.shifts), 'shifts a week')),
      h('p.becomes', { 'aria-label': 'Longest week' }, sign('shifts'), h('b', null, fig(mark)), h('i', { 'aria-label': 'becomes' }), h('b', null, fig(longest.shifts)), h('span.small', null, 'since the start')),
      target && target.kind === 'longestWeekCut' ? fact('limit', 'at most, to win', fig(sub(mark, target.shifts))) : null,
      env.scenario.win.conditions.some((c) => c.kind === 'longestWeekCut' || c.kind === 'groupWeekCut') ? h('p.small', null, nobodyWorse(env.scenario) ? 'A week can get longer for a time to shorten a longer one. To win, nobody may work more in the last round than at the start.' : `A week can get longer to shorten a longer one, up to ${fig(averageOpeningWeek(env.scenario))} shifts, the average at the start. A week that started above that may not be longer than it was.`) : null,
      press('At the start, and now', { id: 'record', x: 40, y: 99, hint: 'What has changed since the start: working weeks, meals, water, and food for other cities.', confirm: (mm) => openPanel(mm, { kind: 'record' }) }, on, { sign: 'people', goes: true }),
    ] : null));
}

/** Replaces one line of a week. Care moves to the other sex: it cannot vanish. */
function setLine(m: Model, env: Game, group: GroupId, week: readonly RotaLine[], at: number, shifts: Fixed): Result {
  const line = week[at]!;
  let after = week.map((l, i) => (i === at ? { ...l, shifts } : l));
  if (line.kind === 'care') {
    const other = after.findIndex((l) => l.kind === 'care' && l.sex !== line.sex);
    if (other < 0) return refuse(m, 'Nobody else in this group can take over this care.');
    after = after.map((l, i) => (i === other ? { ...l, shifts: (l.shifts + line.shifts - shifts) as Fixed } : l));
    if (after[other]!.shifts < 0) return refuse(m, 'There is no more care to move. Care can pass from one person to another, and it cannot be cut.');
  }
  return lay(m, env, { type: 'setRota', group, week: after });
}

/** Shifts on a building site. What is only on the desk is changed where it was placed. */
function crewOn(m: Model, env: Game, project: ProjectId, crew: ProjectCrew): Result {
  if (placedBy(env.state, m.desks[m.desk], project) !== null) return select(m, { kind: 'project', project });
  return lay(m, env, { type: 'assignCrews', project, ...crew });
}

export function rotaPanel(env: Game, m: Model, group: GroupId, on: string | null): VNode {
  const w = planned(env, m);
  const g = env.scenario.groups[group]!;
  const own = localRegions(env).includes(g.region);
  const now = w.groups[group]!;
  const standing = env.state.groups[group]!.week;
  const limit = w.planned.limits.find((l) => l.kind === 'week' && l.group === group);
  // Where a crew can be put to work: homes are not workplaces, and an empty hall is none yet.
  const free = env.scenario.sites.filter((s) => {
    const t = w.sites[s.id]!.technique;
    return s.region === g.region && [...s.capacity, ...(t === null ? [] : env.scenario.techniques[t]!.processes)].some((r) => env.scenario.processes[r.process]!.kind !== 'household');
  });
  let y = 0;
  const line = (l: RotaLine, i: number): VNode => {
    // Work given on this desk can still be sent somewhere else. Standing work changes by its shifts.
    const fresh = own && l.kind === 'assigned' && l.project === undefined && !standing.some((x) => x.kind === 'assigned' && x.sex === l.sex && x.site === l.site);
    const p = l.process === null ? undefined : env.scenario.processes[l.process];
    const where = l.project !== undefined ? cap(projectName({ ...env, state: w }, l.project)) : l.kind === 'assigned' ? siteName(env, l.site ?? -1) : p?.name ?? (l.kind === 'care' ? 'Children, the old, the sick' : 'The rest of the housework');
    const was = standing[i]?.sex === l.sex && standing[i]?.site === l.site && standing[i]?.kind === l.kind && standing[i]?.process === l.process && standing[i]?.project === l.project ? standing[i]!.shifts : (0 as Fixed);
    const what: Sign = l.project !== undefined ? 'gang' : l.kind === 'assigned' ? siteSign(env.scenario, l.site ?? -1) : p ? processSign(env.scenario, p.id) : l.kind === 'care' ? 'care' : 'home';
    return amount([h('b', null, where), fresh ? h('small', null, 'new') : null], [l.shifts !== was ? h('small.was', null, fig(was)) : null, fig(l.shifts)], {
      id: `line:${i}`, x: 0, y: y++, hint: l.kind === 'care' ? 'Care of people. It can pass between women and men, and it cannot be cut.' : l.kind === 'household' ? 'Unpaid housework. It gets shorter only when a kitchen, creche or other service takes the work over.' : fresh ? 'New this round. Confirm moves it to another workplace.' : 'Paid shifts at a workplace.',
      ...(fresh ? { confirm: (mm: Model): Result => {
        const open = free.map((s) => s.id).filter((s) => s === l.site || !now.week.some((x) => x.sex === l.sex && x.kind === 'assigned' && x.site === s));
        return lay(mm, env, { type: 'setRota', group, week: now.week.map((x, k) => (k === i ? { ...x, site: next(open, l.site as SiteId, 1) } : x)) });
      } } : {}),
      adjust: (mm, n, large) => (l.project !== undefined && own ? crewOn(mm, env, l.project, { group, sex: l.sex, shifts: stepped(l.shifts, n, large, 1, 5) }) : own ? setLine(mm, env, group, now.week, i, stepped(l.shifts, n, large, l.kind === 'household' ? 0.2 : 1, l.kind === 'household' ? 1 : 5)) : refuse(mm, 'Another delegation decides this group\'s week.')),
    }, on, what);
  };
  const half = (sex: Sex): VNode | null => {
    if (g.crews[sex] === 0) return null;
    const idle = free.filter((s) => !now.week.some((l) => l.sex === sex && l.kind === 'assigned' && l.site === s.id));
    return h('div.rows', null, part([sign(sex), `${cap(sex)}, ${crewCount(g.crews[sex])}`], 'week', h('b', null, `${fig(now.weekPerCrew[sex])} each`)),
      ...now.week.map((l, i) => (l.sex === sex ? line(l, i) : null)),
      own && idle.length > 0 ? row(siteSign(env.scenario, idle[0]!.id), `Add a shift at ${idle[0]!.name}`, {
        id: `add:${sex}`, x: 0, y: y++, hint: 'Adds one paid shift a week at a workplace with nobody on it.',
        confirm: (mm) => {
          const site = idle[0]!.id;
          return lay(mm, env, { type: 'setRota', group, week: [...now.week, { sex, kind: 'assigned', site, process: null, shifts: fx(1) }] });
        },
      }, on) : null);
  };
  const classes = env.scenario.sites.filter((s) => {
    const t = w.sites[s.id]!.technique;
    const runs = [...s.capacity, ...(t === null ? [] : env.scenario.techniques[t]!.processes)];
    return runs.some((r) => env.scenario.processes[r.process]!.trains.length > 0);
  });
  const sent = m.desks[m.desk].commands.find((c) => c.type === 'train' && c.group === group);
  const sentCrews = sent?.type === 'train' ? sent.crews : (0 as Fixed);
  return side(`rota:${group}`, 'rota', head(groupSign(env.scenario, group), g.name, regionName(env, g.region), key(fig(now.weekPerCrew.women > now.weekPerCrew.men ? now.weekPerCrew.women : now.weekPerCrew.men), 'shifts in the longest week here', null, false, 'week')),
    own ? null : h('p.foreign', null, 'Another delegation decides this week'), fact('care', 'crews of children, old and sick people', fig(g.dependants)),
    half('women'), half('men'), ...tooLong(env, [now], [group]),
    ...(own ? classes.flatMap((s) => {
      const skill = env.scenario.skills.find((k) => {
        const t = w.sites[s.id]!.technique;
        return [...s.capacity, ...(t === null ? [] : env.scenario.techniques[t]!.processes)].some((r) => env.scenario.processes[r.process]!.trains.some((x) => x.skill === k.id));
      });
      if (!skill) return [];
      return [amount([h('b', null, 'Crews in class'), h('small', null, s.name)], fig(sentCrews), {
        id: `train:${s.id}`, x: 0, y: y++, hint: `After training they are: ${uncap(skill.name)}.`,
        adjust: (mm, n) => {
          const crews = stepped(sentCrews, n, false, 1, 1, 0, g.crews.women + g.crews.men);
          return train(mm, env, group, skill.id, s.id, crews);
        },
      }, on, 'school')];
    }) : []),
    own ? amount([h('b', null, 'Most paid shifts'), h('small', null, 'a week for each crew')], limit && limit.kind === 'week' ? fig(limit.shifts) : 'no limit', {
      id: 'limit', x: 0, y: y++, hint: 'The plan will never assign this group more. Confirm removes the limit.',
      adjust: (mm, n) => lay(mm, env, { type: 'setLimit', remove: false, limit: { kind: 'week', group, shifts: stepped(limit && limit.kind === 'week' ? limit.shifts : fx(5), limit ? n : 0, false, 1, 1) } }),
      confirm: (mm) => (limit ? lay(mm, env, { type: 'setLimit', remove: true, limit }) : { model: mm }),
    }, on, 'limit') : null,
    ends(on, y++));
}

/** Sending no crews takes the class off the desk; there is nothing standing to restore. */
function train(m: Model, env: Game, group: GroupId, skill: number, site: SiteId, crews: Fixed): Result {
  if (crews > 0) return lay(m, env, { type: 'train', group, skill: env.scenario.skills[skill]!.id, crews, site });
  const desk = m.desks[m.desk];
  const next = { ...desk, commands: desk.commands.filter((c) => !(c.type === 'train' && c.group === group)) };
  return { model: { ...m, desks: m.desk === 0 ? [next, m.desks[1]] : [m.desks[0], next] }, sound: 'move' };
}
