// The build menu as a list, the card beside a ghost, and the paper that asks
// who builds a thing once it is put down.
import type { ProjectCrew } from '../../shared/commands';
import { div, sum, type Fixed } from '../../shared/fixed';
import { roundOfYear } from '../../shared/calendar';
import { crewsAt, firstReason, groundUnder, needsOf, placeAct, readyIf, trialOf, whatOf, buildRows, checkDemolish, type BuildRow, type Needs } from '../ground';
import { planned } from '../look';
import { changePanel, closePanel, looking, send, type Game, type Menu, type Model, type Panel, type Placing, type Result } from '../model';
import { take } from '../modes';
import { buildingSign, goodSign, sign } from '../pictograms';
import { groupSign } from '../signs';
import { h, type Kid, type VNode } from '../vnode';
import { cap, fig, goodName, goods, groupName, holderLine, metres, plotName, plural, roundName, stretchName, uncap, workName } from '../words';
import { amount, away, becomes, picks, press } from '../controls';
import { buildTile } from './place';
import { lay, stepped } from './parts';
import { ends, fact, head, key, part, row, side } from './sides';
import { MENU_NAMES } from './strip';
import { tooLong } from './weeks';

export const costLine = (env: Game, c: BuildRow['cost'], from = false): string => [
  ...c.goods.map((q) => goods(env, q.amount, q.good)), `${fig(c.shifts)} shifts a week`, plural(c.rounds, 'round'), c.kit ? 'the year\'s kit' : '',
].filter(Boolean).join(', ').replace(/^/, from ? 'From ' : '');

/** The lines of the menu, as the list and the panel of a plot both show them. */
export function menuRows(env: Game, m: Model, menu: Menu | null, plot: number | null, on: string | null, y: number): VNode[] {
  const p = plot === null ? null : env.scenario.map!.plots[plot]!;
  const ground = p?.ground ?? groundUnder(env, env.cursor);
  return buildRows(env, m, menu, p?.id ?? null, ground).map((r, n) => {
    const siding = r.what.kind === 'line' && env.scenario.map!.lineWorks[r.what.work]!.kind === 'siding';
    return row(r.what.kind === 'building' ? buildingSign(env.scenario, r.what.building) : 'rail', r.name, { id: r.id, x: 0, y: y + n, hint: r.note, confirm: (mm) => take(mm, env, r.what, env.cursor, plot) }, on, { small: r.against ?? costLine(env, r.cost, siding), off: r.against });
  });
}

/** The list under an entry of the bar. The map shows where each can stand, and what fits nowhere is folded away. */
export function buildPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'build' }>, on: string | null): VNode {
  const ground = p.plot === null ? groundUnder(env, env.cursor) : env.scenario.map!.plots[p.plot]!.ground;
  const rows = buildRows(env, m, p.menu, p.plot, ground);
  const fit = rows.filter((r) => r.against === null);
  const shown = p.all ? rows : fit;
  const rest = rows.length - fit.length;
  return h('div.panel.lens', { key: `build:${p.menu}` }, h('header', null, h('h2', null, MENU_NAMES[p.menu]), p.plot === null ? null : h('span.small', null, plotName(env, p.plot))),
    fit.length === 0 && !p.all ? h('p', null, 'Nothing of this kind fits here.') : h('div.tiles', null, h('div', null, ...shown.map((r, n) => buildTile(env, m, r, p.plot, ground, { x: n * 10, y: 0 }, on)))),
    h('div.ends', null, away('Close', { id: 'close', x: 0, y: 60, confirm: closePanel }, on),
      rest === 0 ? null : press(p.all ? 'Only what fits' : `${rest} that ${rest === 1 ? 'does' : 'do'} not fit`, { id: 'rest', x: 10, y: 60, confirm: (mm) => changePanel(mm, { ...p, all: !p.all }) }, on, { goes: true })));
}

/** Needs against what is in store. A gap is a word as well as a colour. */
function needLines(env: Game, n: Needs): VNode[] {
  return n.goods.map((q) => h('li', { class: q.store < q.amount ? 'lacks' : '' }, sign(goodSign(env.scenario, q.good)), h('b', null, fig(q.amount)), h('span', null, `${goodName(env, q.good).toLocaleLowerCase()}, ${fig(q.store)} in store`), q.store < q.amount ? sign('warn') : null));
}

/** What it would wait for, where that can be seen from the stores; else only that it is a long way off. */
const notYet = (env: Game, n: Needs): string => {
  const waits = n.goods.filter((q) => q.store < q.amount).map((q) => goodName(env, q.good).toLocaleLowerCase());
  return waits.length > 0 ? `It will wait for ${waits.join(' and ')}.` : 'It would not be finished in the rounds the plan looks ahead.';
};

/** Beside the ghost: what it needs, whose week it lengthens, whose land it takes, and when it would be ready. */
export function ghostCard(env: Game, m: Model): VNode | null {
  const { mode } = m;
  if (m.screen !== 'map' || m.panels.length > 0 || mode.kind === 'inspect') return null;
  const box = (sound: boolean, ...kids: Kid[]): VNode => h(`aside.ghost${sound ? '' : '.bad'}`, { key: 'ghost', 'data-ghost': 'true' }, ...kids);
  if (mode.kind === 'route') {
    return box(mode.joins, h('b', null, mode.joins ? 'The route is complete' : 'The route does not reach the end yet'), h('ul', null, ...mode.route.map((p) => h('li', null, env.scenario.paths[p]!.name))));
  }
  if (mode.kind === 'kit') {
    const p = mode.onto?.kind === 'project' ? planned(env, m).works!.projects.find((x) => x.id === (mode.onto as { project: number }).project) : undefined;
    return box(mode.allowed, h('b', null, mode.allowed && p ? `The kit goes to the ${workName(env, p.what)}` : 'Nothing here needs a kit'), mode.allowed ? h('p', null, 'Every other place waits a year for the next kit.') : null);
  }
  if (mode.kind === 'demolish') {
    const why = checkDemolish(env, m, mode.onto);
    const b = mode.onto?.kind === 'building' ? env.state.works!.buildings.find((x) => x.id === (mode.onto as { building: number }).building) : undefined;
    const def = b ? env.scenario.map!.buildingTypes[b.type]! : undefined;
    return box(why === null, h('b', null, why ?? (def ? `${def.name} will be taken down` : 'The siding will be removed')),
      why === null && def ? h('ul', null, h('li', null, `${fig(sum(def.demolition.map((s) => s.shifts)))} shifts a week for a round`), ...def.salvage.map((q) => h('li', null, `Back into store: ${goods(env, q.amount, q.good)}`))) : null);
  }
  const what: Placing | null = mode.kind === 'build' ? (mode.spot ? { kind: 'building', building: mode.building, spot: mode.spot } : null) : mode.place ? { kind: 'line', work: mode.work, place: mode.place } : null;
  if (!what) return null;
  const ground = what.kind === 'building' ? what.spot.ground : what.place.kind === 'ground' ? what.place.spot.ground : null;
  // The card leads with what the menu says, then the rest.
  const reasons = [...new Set([mode.reasons, ...mode.reasons.map((r) => [r])].flatMap((r) => firstReason(env, m, ground, r) ?? []))];
  const n = needsOf(env, m, whatOf(what));
  const cells = what.kind === 'line' && what.place.kind === 'ground' ? what.place.spot.length : 0;
  const length = cells > 0 ? metres(env, cells, ground ?? 0) : null;
  if (reasons.length > 0) return box(false, h('b', null, `${reasons[0]}.`), reasons.length > 1 ? h('ul', null, ...reasons.slice(1, 3).map((r) => h('li', null, r))) : null, length && m.laid ? h('p', null, length) : null);
  const crews = n.region === null ? [] : crewsAt(env, m, n.region).slice(0, 2);
  const ready = readyIf(env, m, trialOf(env, m, what));
  const waits = ready === undefined && env.sim.previewWorks !== undefined;
  return box(true,
    h('b', null, what.kind === 'line' && what.place.kind === 'stretch' ? stretchName(env, what.place.stretch) : length ?? n.plot?.name ?? ''),
    h('ul', null, ...needLines(env, n), n.kit ? h('li', null, sign('kit'), h('span', null, 'The year\'s kit, for the last stage')) : null,
      h('li', null, sign('shifts'), h('b', null, fig(n.shifts)), h('span', null, `shifts a week, ${n.rounds === 1 ? 'for a round' : `over ${plural(n.rounds, 'round')}`}`))),
    crews.length > 0 ? h('p', null, 'Shortest weeks here: ', crews.map((c) => `${uncap(groupName(env, c.group))}, ${c.sex}, ${fig(c.week)}`).join('; ')) : null,
    n.plot ? h('p', null, `${holderLine(env, n.plot.holder)}.`, ...n.loses.map((x) => ` It gives ${fig(x.runs)} runs of "${uncap(env.scenario.processes[x.process]!.name)}" now.`)) : null,
    waits ? h('p', null, env.calm ? 'Working out when it would be ready.' : 'Hold it still to see when it would be ready.') : ready === undefined ? null : h('p', null, ready === null ? notYet(env, n) : `Ready in ${roundName(env.scenario.length, ready)}, if you give it crews.`));
}

export function placePanel(env: Game, m: Model, p: Extract<Panel, { kind: 'place' }>, on: string | null): VNode {
  const what = whatOf(p.what);
  const n = needsOf(env, m, what);
  const crews = n.region === null ? [] : crewsAt(env, m, n.region);
  const has = (group: number, sex: string): Fixed => p.crews.find((c) => c.group === group && c.sex === sex)?.shifts ?? (0 as Fixed);
  const given = sum(p.crews.map((c) => c.shifts));
  const set = (mm: Model, crew: ProjectCrew): Result => changePanel(mm, { ...p, crews: [...p.crews.filter((c) => c.group !== crew.group || c.sex !== crew.sex), ...(crew.shifts > 0 ? [crew] : [])].sort((a, b) => a.group - b.group || a.sex.localeCompare(b.sex)) });
  const act = placeAct(p.what, p.start, [...p.crews]);
  const ready = readyIf(env, m, act);
  const waits = n.goods.filter((q) => q.store < q.amount);
  return side('place', 'place', head(what.kind === 'building' ? buildingSign(env.scenario, what.type) : 'rail', cap(workName(env, what)), n.plot ? `${n.plot.name}. ${holderLine(env, n.plot.holder)}` : '', ready ? key(roundName(env.scenario.length, ready), 'ready') : key(plural(n.rounds, 'round'), 'of work')),
    part('What it needs', 'works'),
    h('ul.needs', null, ...needLines(env, n), n.kit ? h('li', null, sign('kit'), h('span', null, 'The year\'s kit, for the last stage')) : null, n.trained > 0 ? h('li', null, sign('trained'), h('b', null, fig(n.trained)), h('span', null, 'trained shifts a week in the last stage')) : null),
    part('Who builds it', 'shift', h('span.count', { class: given < n.shifts ? 'lacks' : '' }, `${fig(given)} of ${fig(n.shifts)} shifts a week`)),
    ...crews.map((c, k) => {
      const v = has(c.group, c.sex);
      const then = (c.week + div(v, c.crews)) as Fixed;
      return amount([h('b', null, `${groupName(env, c.group)}, ${c.sex}`), v === 0 ? h('small', null, `week of ${fig(c.week)}`) : becomes('shifts', fig(c.week), fig(then), 'a week', true)], fig(v), {
        id: `crew:${c.group}:${c.sex}`, x: 0, y: k, hint: 'Confirm gives this group the missing shifts. Their week gets that much longer.', target: { kind: 'group', group: c.group },
        adjust: (mm, steps, large) => set(mm, { group: c.group, sex: c.sex, shifts: stepped(v, steps, large, 1, 4) }),
        confirm: (mm) => set(mm, { group: c.group, sex: c.sex, shifts: (given < n.shifts ? v + n.shifts - given : 0) as Fixed }),
      }, on, groupSign(env.scenario, c.group));
    }),
    ...tooLong(env, planned(env, m).groups.map((g) => {
      const more = (sex: 'women' | 'men'): Fixed => { const c = crews.find((x) => x.group === g.id && x.sex === sex); return (c ? g.weekPerCrew[sex] + div(has(g.id, sex), c.crews) : g.weekPerCrew[sex]) as Fixed; };
      return { id: g.id, weekPerCrew: { women: more('women'), men: more('men') } };
    }), p.crews.map((c) => c.group), ready),
    picks('Work starts', [{ value: true, word: 'At once', sign: 'go' }, { value: false, word: 'Later, mark it out', sign: 'pause', hint: 'A marked-out site shows on every delegation\'s map and uses no goods or crews.' }], p.start, { id: 'start', x: 0, y: 40 }, (mm, start) => changePanel(mm, { ...p, start }), on),
    fact(waits.length > 0 || (given === 0 && n.shifts > 0) ? 'warn' : 'round', given === 0 && n.shifts > 0 ? 'No crew is on it yet.' : ready ? `Ready in ${roundName(env.scenario.length, ready)}.` : ready === null || waits.length > 0 ? notYet(env, n) : `${cap(plural(n.rounds, 'round'))} of work, from round ${roundOfYear(env.scenario.length, env.state.clock.round)}.`),
    ends(on, 50, [
      press('Send it now', { id: 'send', x: 10, y: 50, hint: 'It takes effect now and every delegation sees it.', confirm: (mm) => { const r = send(mm, env, [act], { notice: 'Sent. Every delegation can see it.' }); return r.commands ? { ...r, model: { ...looking(r.model), panels: [], selection: null } } : r; } }, on),
      press('Add to draft', {
        id: 'lay', x: 20, y: 50, hint: 'Nothing takes effect until you send the draft.',
        confirm: (mm) => {
          const r = lay(mm, env, act, 'In your draft. Send the draft to start it.');
          if (r.sound === 'refuse') return r;
          const made = planned(env, r.model).works!.projects;
          return { ...r, model: { ...looking(r.model), panels: [], selection: { kind: 'project', project: made[made.length - 1]!.id } }, sound: 'stamp' };
        },
      }, on, { kind: 'main' }),
    ], 'Back'));
}
