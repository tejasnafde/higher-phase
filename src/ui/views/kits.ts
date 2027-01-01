// Kits: one a time, and every place that wants it. The table puts the places
// side by side on four rows; the card opens all nine.
import { sub, sum, type Fixed } from '../../shared/fixed';
import type { OrderId, SiteId, TechniqueId } from '../../shared/ids';
import type { Scenario, TechniqueDef } from '../../shared/scenario';
import type { OrderState } from '../../shared/state';
import type { KitTerms } from '../../shared/terms';
import { kitValues, localRegions, planned } from '../look';
import { go, openPanel, placeOf, refuse, send, type Game, type Model, type Result } from '../model';
import { picks, press } from '../controls';
import { sign, siteSign, type Sign } from '../pictograms';
import { h, type Kid, type VNode } from '../vnode';
import { cap, fig, goodName, goods, groupName, kitOrCropReason, list, plural, regionName, roundName, seatName, serviceName, signed, siteName } from '../words';
import { caption, cell, lay } from './parts';
import { choose, ends, fact, head, key, side } from './sides';

/** Kit orders that can still be settled, the soonest first. */
export const openKits = (env: Game, orders: readonly OrderState[]): OrderState[] =>
  orders.filter((o) => o.terms.kind === 'kit' && o.status !== 'ended' && (o.lastRound === null || o.lastRound >= env.state.clock.round));

/** Every site and technique a sort of kit can be fitted to. */
export function places(scenario: Scenario, kitType: number): { site: SiteId; technique: TechniqueDef }[] {
  return scenario.sites.filter((s) => s.kitSlots > 0).flatMap((s) => s.techniques.map((t) => scenario.techniques[t]!)
    .filter((t) => t.kits.count > 0 && t.kits.kitType === kitType).map((technique) => ({ site: s.id, technique })));
}

/** A train that runs from the kit's maker to the site's region and has room for freight, or null when it need not travel. */
export function trainsFor(env: Game, giver: number, site: SiteId): (KitTerms['service'])[] {
  const from = env.scenario.regions.filter((r) => env.state.regions[r.id]!.seat === giver).map((r) => r.id);
  const to = env.scenario.sites[site]!.region;
  if (from.includes(to)) return [null];
  const direct = env.scenario.services.filter((s) => from.includes(s.from) && s.to === to && s.freightSlots > 0).map((s) => s.id);
  return direct.length > 0 ? direct : [null];
}

export const netHours = (t: TechniqueDef): Fixed => sub(sub(t.hours.saved, t.hours.staff), sum([t.hours.train, t.hours.repair]));

/** What each row of a card is about. */
const ROW_SIGNS: readonly Sign[] = ['meals', 'shifts', 'people', 'stopped'];
const NINE: readonly Sign[] = ['meals', 'shifts', 'people', 'kit', 'school', 'trained', 'stopped', 'water', 'fitter'];
/** The four rows of the small card. */
function small(env: Game, t: TechniqueDef): { row: string; cell: Kid }[] {
  const saved = t.weeks.filter((x) => x.change < 0);
  const grown = t.weeks.filter((x) => x.change > 0);
  return [
    { row: 'What it gives, and to whom', cell: t.makes.need },
    { row: 'Shifts saved, after staffing it', cell: [h('b.big', null, fig(netHours(t))), h('small', null, ` a week: ${fig(t.hours.saved)} saved, ${fig(t.hours.staff)} to staff it. ${fig(t.hours.build)} once, to fit.`)] },
    {
      row: 'Whose week gets shorter or longer', cell: t.weeks.length === 0 ? 'Nobody\'s automatically. You decide who gets the shifts it saves.'
        : [...saved, ...grown].map((x) => h('div', null, h('b', null, signed(x.change)), ` ${groupName(env, x.group)}, ${x.sex}`)),
    },
    { row: 'Who can stop it', cell: t.upkeep.canStopIt.length === 0 ? 'No one outside' : [h('b', null, list(t.upkeep.canStopIt.map((s) => seatName(env, s)))), t.upkeep.partsAt === null ? '' : `, who hold the parts at ${siteName(env, t.upkeep.partsAt)}`] },
  ];
}

export function settle(m: Model, env: Game, order: OrderId, terms: Partial<KitTerms>): Result {
  const o = planned(env, m).orders.find((x) => x.id === order);
  if (!o || o.terms.kind !== 'kit') return { model: m };
  if (o.giver !== env.seat) return refuse(m, `${seatName(env, o.giver)} decides where this kit goes. You can appeal to the Congress.`);
  const t = { ...o.terms, ...terms };
  if (t.site === null || t.technique === null) return refuse(m, 'Choose where the kit goes first.');
  const trains = trainsFor(env, o.giver, t.site);
  if (!trains.includes(t.service)) t.service = trains[0] ?? null;
  return lay(m, env, { type: 'setKit', order, site: t.site, technique: t.technique, way: t.way, custody: t.custody, service: t.service });
}

export function kitsSheet(env: Game, m: Model, on: string | null): VNode {
  const w = planned(env, m);
  const all = openKits(env, w.orders);
  const order = all.find((o) => o.id === m.kit) ?? all[0];
  const own = localRegions(env);
  const kit = order?.terms.kind === 'kit' ? order.terms : null;
  const cols = kit ? places(env.scenario, kit.kitType) : [];
  const values = kitValues(env);
  const mine = order !== undefined && order.giver === env.seat;
  const was = env.state.orders.find((o) => o.id === order?.id)?.terms;
  const bare = env.scenario.sites.filter((s) => own.includes(s.region)).flatMap((s) => {
    const now = w.sites[s.id]!.technique;
    return s.techniques.filter((t) => t !== now && env.scenario.techniques[t]!.open && env.scenario.techniques[t]!.kits.count === 0 && env.scenario.techniques[t]!.answer !== null)
      .map((t) => ({ site: s, t: env.scenario.techniques[t]! }));
  });
  const rows = cols.map((c) => small(env, c.technique));
  return h('section.sheet.kits', { key: 'kits' },
    h('div.kitlist', null, h('h3', { 'data-t': 'kits' }, 'Kits to come'),
      ...all.map((o, n) => {
        const t = o.terms as KitTerms;
        return cell('div.kitorder', { class: o === order ? 'chosen' : '' }, {
          id: `kit:${o.id}`, x: 0, y: 100 + n, hint: 'A kit goes to one place. Every other place waits for the next one.', target: { kind: 'order', order: o.id },
          confirm: (mm) => go(mm, { kit: o.id }, 'move'),
        }, on, sign('kit'), h('b', null, o.title), h('span', null, t.site === null ? 'Nobody has decided where it goes' : siteName(env, t.site)), h('small', null, `Ready in ${roundName(env.scenario.length, o.firstRound)}`));
      }),
      ...env.state.kits.map((k) => h('div.kitorder.fitted', null, sign(siteSign(env.scenario, k.site)), h('b', null, siteName(env, k.site)),
        h('span', null, { inStore: 'In store', moving: 'On its way', waitingForCrew: 'Waiting for a trained crew', fitting: 'Being fitted', inUse: 'In use', wornOut: 'Worn out' }[k.status]),
        k.status === 'inUse' ? h('small', null, `Gives ${Math.round(w.sites[k.site]!.mastery.rate / 10)}% of full output while the crew learns it`) : null)),
      bare.length > 0 ? h('h3', null, 'Without a kit') : null,
      ...bare.map((b, n) => cell('div.kitorder', null, {
        id: `bare:${b.site.id}:${b.t.id}`, x: 0, y: 200 + n, hint: 'Confirm to work this way. Inspect shows the details.',
        confirm: (mm) => lay(mm, env, { type: 'setTechnique', site: b.site.id, technique: b.t.id }, 'In your draft: the work is done another way.'),
        inspect: (mm) => openPanel(mm, { kind: 'technique', order: null, site: b.site.id, technique: b.t.id }),
      }, on, sign(siteSign(env.scenario, b.site.id)), h('b', null, b.t.name), h('span', null, b.site.name), h('small', null, `${fig(netHours(b.t))} shifts a week saved`)))),
    order && kit ? h('div.main', null,
      caption(order.title, mine ? 'You decide where it goes. Every other place waits for the next kit.' : `${seatName(env, order.giver)} decides where it goes. You can compare the places and appeal to the Congress.`),
      order.why ? h('p.note', null, kitOrCropReason(env, order.why)) : null,
      h('div.scroll', null, h('table.places', null,
        h('thead', null, h('tr', null, h('th', null, ''), ...cols.map((c, n) => {
          const chosen = kit.site === c.site && kit.technique === c.technique.id;
          const changed = chosen && was?.kind === 'kit' && was.site !== kit.site;
          return cell('th', { class: `${chosen ? 'chosen' : ''} ${changed ? 'changed' : ''}` }, {
            id: `place:${c.site}:${c.technique.id}`, x: 20 + n * 15, y: 100, hint: mine ? 'Confirm to send the kit here. Inspect shows all the details.' : 'Inspect shows all the details.',
            target: { kind: 'site', site: c.site },
            confirm: (mm) => (mine ? settle(mm, env, order.id, { site: c.site, technique: c.technique.id }) : openPanel(mm, { kind: 'technique', order: order.id, site: c.site, technique: c.technique.id })),
            inspect: (mm) => openPanel(mm, { kind: 'technique', order: order.id, site: c.site, technique: c.technique.id }),
          }, on, sign(siteSign(env.scenario, c.site)), h('b', null, siteName(env, c.site)), h('small', null, regionName(env, env.scenario.sites[c.site]!.region)), chosen ? h('em', null, sign('tick'), 'The kit goes here') : null);
        }))),
        h('tbody', null,
          ...(rows[0] ?? []).map((_, r) => h('tr', null, h('th', null, sign(ROW_SIGNS[r] ?? 'works'), h('span', null, rows[0]![r]!.row)), ...rows.map((c, n) => h('td', { class: kit.site === cols[n]!.site && kit.technique === cols[n]!.technique.id ? 'chosen' : '' }, c[r]!.cell)))),
          h('tr.value', null, h('th', { 'data-t': 'kit-worth' }, sign('kit'), h('span', null, 'What one more kit is worth here')), ...cols.map((c) => {
            const v = values?.find((x) => x.site === c.site && x.technique === c.technique.id);
            return h('td', { class: kit.site === c.site && kit.technique === c.technique.id ? 'chosen' : '' }, v ? [h('b.big', null, fig(v.needsMet)), h('small', null, ` needs met, ${fig(v.shifts)} shifts a week`)] : values ? 'Not valued' : 'Being worked out');
          }))))),
      h('p.blind', null, 'The last row is calculated. It does not count who could stop the machine.'),
      h('div.terms', null,
        picks('How it is fitted', [{ value: 'fitter' as const, word: 'A fitter comes', sign: 'seats', hint: 'The fitter needs a seat on the train.' }, { value: 'drawings' as const, word: 'Drawings first', sign: 'plan', hint: 'A local crew is trained first. It takes longer, and afterwards they can repair it themselves.' }], kit.way, { id: 'way', x: 20, y: 300 }, (mm, way) => settle(mm, env, order.id, { way }), on),
        picks('Who holds it', [{ value: 'commonPlan' as const, word: 'The common plan', sign: 'people', hint: 'The common plan replaces it when it wears out, and can move it elsewhere.' }, { value: 'localCouncil' as const, word: 'The local council', sign: 'homes', hint: 'The local council decides how it is used, and pays to replace it.' }], kit.custody, { id: 'custody', x: 35, y: 300 }, (mm, custody) => settle(mm, env, order.id, { custody }), on),
        kit.site === null ? null : kit.service === null ? fact('tick', 'It stays in its district') : choose('It travels by', trainsFor(env, order.giver, kit.site).map((service) => ({ value: service, word: service === null ? 'No train' : serviceName(env, service), sign: 'freight' as const, hint: 'It uses one freight slot on every railway line it travels.' })), kit.service, { id: 'service', x: 50, y: 300 }, (mm, service) => settle(mm, env, order.id, { service }), on, placeOf(m)),
        mine ? null : press('Appeal to the Congress', { id: 'appeal', x: 65, y: 300, hint: 'The Congress hears one appeal a session, the oldest first.', confirm: (mm) => send(mm, env, [{ type: 'appeal', about: { order: order.id } }], { notice: 'Your appeal is in. The Congress hears the oldest first.' }) }, on, { sign: 'appeal' })))
      : h('div.main', null, caption('No kit is waiting for a place')));
}

/** All nine rows, each a count or a named holder. */
export function techniquePanel(env: Game, m: Model, site: SiteId, technique: TechniqueId, order: OrderId | null, on: string | null): VNode {
  const t = env.scenario.techniques[technique]!;
  const s = env.scenario.sites[site]!;
  const fitted = env.state.kits.find((k) => k.site === site && k.technique === technique);
  const four = small(env, t);
  const o = planned(env, m).orders.find((x) => x.id === order);
  const crews = (c: TechniqueDef['operators']['crews']): string => (c.length === 0 ? 'Any crew' : c.map((x) => `${fig(x.crews)} ${env.scenario.skills[x.skill]!.name.toLocaleLowerCase()}`).join(', '));
  const rows: [string, Kid][] = [
    ['Makes', [t.makes.need, t.makes.goods.length > 0 ? ` ${cap(list(t.makes.goods.map((g) => goodName(env, g).toLocaleLowerCase())))} for ${list(t.makes.forRegions.map((r) => regionName(env, r))) || 'all'}.` : '']],
    ['Shifts saved', four[1]!.cell],
    ['Weeks', [four[2]!.cell, h('small', null, ` The pace of the work: ${t.pace === 'same' ? 'as before' : t.pace}.`)]],
    ['Kits, energy, freight', `${plural(t.kits.count, 'kit')}. ${t.energy.length === 0 ? 'No energy from the plan' : t.energy.map((q) => goods(env, q.amount, q.good)).join(', ')}`],
    ['Time to master', t.mastery.rounds === 0 ? 'Full output from the first round' : `${Math.round(t.mastery.startRate / 10)}% at first, full after ${plural(t.mastery.rounds, 'round')} with ${crews(t.mastery.crews)}${t.mastery.fitterTeaches ? '. A visiting fitter counts for the first' : ''}`],
    ['Who can run it', `${crews(t.operators.crews)}${t.operators.trainedAt === null ? '' : `. Trained at ${siteName(env, t.operators.trainedAt)}`}`],
    ['Repair, and who can stop it', [t.upkeep.partsAt === null ? 'No parts from outside. ' : `Parts from ${siteName(env, t.upkeep.partsAt)}. `, t.upkeep.drawingsHeldBy === null ? 'Drawings open. ' : `Drawings held by ${seatName(env, t.upkeep.drawingsHeldBy)}. `, t.upkeep.canStopIt.length === 0 ? 'No one outside can stop it.' : h('b', null, `${list(t.upkeep.canStopIt.map((x) => seatName(env, x)))} can stop it.`)]],
    ['Soil, water, carbon', t.ecology.length === 0 && t.materials.length === 0 ? 'Nothing that the plan counts' : [...t.ecology.map((e) => `${env.scenario.stocks[e.stock]!.name} ${signed(e.amount)}`), ...t.materials.map((q) => goods(env, q.amount, q.good))].join(', ')],
    ['May the crew alter it', t.crewMayChange ? 'Yes' : 'No'],
  ];
  const lamps = fitted ? ([
    ['No claim renewed', fitted.lamps.noClaimRenewed], ['Local need first', fitted.lamps.localNeedFirst], ['Local crew', fitted.lamps.localCrew],
    ['Local parts', fitted.lamps.localParts], ['Drawings open', fitted.lamps.openDrawings],
  ] as const) : [];
  return side(`technique:${technique}`, 'technique', head(t.kits.count > 0 ? 'kit' : siteSign(env.scenario, site), t.name, `${s.name}, ${regionName(env, s.region)}`, key(fig(netHours(t)), 'shifts a week saved')),
    h('dl.nine', null, ...rows.flatMap(([k, v], n) => [h('dt', null, sign(NINE[n] ?? 'works'), h('span', null, k)), h('dd', null, v)])),
    lamps.length > 0 ? h('div.lamps', null, ...lamps.map(([k, holder]) => h('span', { class: holder === null ? 'lit' : 'dark' }, sign(holder === null ? 'tick' : 'stopped'), k, h('small', null, holder === null ? 'lit' : `held by ${seatName(env, holder)}`)))) : null,
    ends(on, 1, o && o.giver === env.seat ? press('Send the kit here', { id: 'settle', x: 10, y: 1, confirm: (mm) => settle({ ...mm, panels: mm.panels.slice(0, -1) }, env, o.id, { site, technique }) }, on, { sign: 'kit', kind: 'main' }) : null));
}
