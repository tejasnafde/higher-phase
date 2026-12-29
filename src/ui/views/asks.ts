// The part of a train's panel that is about its hours and its way. The council
// that keeps the timetable sets them and answers what it is asked; the others
// have the same controls, and what they set is what they ask for.
import type { ServiceId, StretchId } from '../../shared/ids';
import type { TrainAsk, TrainWish } from '../../shared/state';
import { answer, answerWords, askFor, asksTrains, effectsOf, hasLeft, openAsk, sendBy, theTrain, waysOf, waysRound, wayName, wishOf, wishWords, without } from '../asks';
import { deskOf, keeper, planned, routeOf, setsTrains } from '../look';
import type { Game, Model, Result } from '../model';
import { enterRoute, select } from '../modes';
import { h, type Kid, type VNode } from '../vnode';
import { cap, fig, list, pathName, roundName, seatName, theSeat, uncap } from '../words';
import { button, choice, lay, setting } from './parts';

const left = (env: Game, id: ServiceId): VNode | null => (hasLeft(env, id) ? h('p.note', null, 'It has left this round. A change stays in your draft and can be sent when the next round opens.') : null);

/** What granting a wish would do to others, in sentences. */
function effects(env: Game, m: Model, id: ServiceId, wish: TrainWish): VNode {
  const e = effectsOf(env, m, id, wish);
  const all = [...e.trains.map((words) => ({ words, worse: true })), ...e.short ?? []];
  return h('ul.does', null, ...all.map((x) => h('li', null, x.words)),
    e.short === undefined ? h('li', null, 'Working out who would go short.') :
    e.short === null ? h('li', null, 'Who would go short can only be worked out when the next round opens.') : e.short.length === 0 ? h('li', null, 'Nobody would go short because of it.') : null);
}

/** The controls of a train: they set it for its keeper, and make up an ask for everybody else. */
export function trainControls(env: Game, m: Model, id: ServiceId, on: string | null): Kid[] {
  const w = planned(env, m);
  const now = w.services[id]!;
  const windows = env.scenario.rules.windows;
  const way = routeOf(env, w, id);
  const by = h('p', null, `By ${list(way.map((p) => pathName(env, p)))}.`);
  const sets = setsTrains(env);
  if (!sets && !asksTrains(env)) return [h('p.foreign', null, `${seatName(env, keeper(env))} sets when it runs.`), h('p', null, now.runs ? `It leaves in the ${uncap(windows[now.window] ?? '')}. It ${now.priority ? 'goes first' : 'gives way'} on a shared line.` : 'It does not run this year.'), by];
  const wish: TrainWish = sets ? { runs: now.runs, window: now.window, priority: now.priority, route: null } : wishOf(env, m, id);
  const set = (mm: Model, to: Partial<TrainWish>): Result => {
    if (!sets) return askFor(mm, env, id, { ...wish, ...to });
    if (to.route) return sendBy(mm, env, id, to.route);
    return lay(mm, env, { type: 'setService', service: id, runs: now.runs, window: now.window, priority: now.priority, ...to });
  };
  const ways = waysOf(env, id);
  const goes = ways.find((x) => JSON.stringify(x) === JSON.stringify(wish.route ?? way)) ?? null;
  const others = (x: readonly number[]) => ways.find((y) => y !== x) ?? [];
  const value = (asked: string, is: string): Kid => (asked === is ? asked : [asked, h('small', null, `now ${is.charAt(0).toLocaleLowerCase()}${is.slice(1)}`)]);
  const order = (first: boolean): string => (first ? 'Goes first' : 'Gives way');
  const runs = (yes: boolean): string => (yes ? 'Runs' : 'Does not run');
  const name = (x: readonly number[]): string => cap(wayName(env, x as typeof way, others(x)));
  return [
    sets ? null : h('p.foreign', null, `${seatName(env, keeper(env))} sets when it runs and by which route. A change you make here is sent to it as a request.`),
    setting('Leaves in the', value(windows[wish.window] ?? '', windows[now.window] ?? ''), { id: 'window', x: 0, y: 20, hint: 'Two trains that leave at the same time of day on one line block each other.', ...choice(windows.map((_, k) => k), wish.window, (mm, window) => set(mm, { window })) }, on),
    setting('On a shared line', value(order(wish.priority), order(now.priority)), { id: 'first', x: 0, y: 21, ...choice([true, false], wish.priority, (mm, priority) => set(mm, { priority })) }, on),
    setting('This year', value(runs(wish.runs), runs(now.runs)), { id: 'runs', x: 0, y: 22, ...choice([true, false], wish.runs, (mm, yes) => set(mm, { runs: yes })) }, on),
    goes && ways.length > 1 ? setting('Route', value(name(goes), name(way)), { id: 'way', x: 0, y: 23, hint: 'Every route the railway lines allow.', ...choice(ways, goes, (mm, route) => set(mm, { route })) }, on) : by,
    ways.length > 1 ? button('Choose the route on the map', { id: 'route', x: 0, y: 24, hint: sets ? 'Pick one railway line after another until the train reaches its end.' : `Pick one railway line after another. The route is then sent to ${theSeat(env, keeper(env))} as a request.`, confirm: (mm) => enterRoute(mm, env, id) }, on) : null,
    sets ? left(env, id) : null,
  ];
}

/** What has been asked for a train: one's own ask and its answer, and for the keeper each ask with what it would do. */
export function trainAsks(env: Game, m: Model, id: ServiceId, on: string | null): Kid[] {
  const mine = env.seat !== null && env.seat === keeper(env);
  const all = env.state.services[id]?.asks ?? [];
  if (mine) return all.filter((a) => a.answer === undefined).map((a, n) => toAnswer(env, m, id, a, n, on));
  const own = all.find((a) => a.seat === env.seat);
  const laid = deskOf(m).commands.find((c) => c.type === 'askForTrain' && c.service === id);
  const the = theSeat(env, keeper(env));
  /** What it would do to others stands under the ask, so that the answer can be guessed at. */
  const then = (wish: TrainWish): Kid[] => (wishWords(env, env.state, id, wish) === null ? [] : [h('h4', null, `If ${the} agrees`), effects(env, m, id, wish)]);
  const words = (a: TrainAsk): string => wishWords(env, env.state, id, a.wish) ?? `keep ${theTrain(env, id)} as it runs now`;
  const out: Kid[] = [];
  if (own?.answer) out.push(h('p.answered', { class: own.answer }, answerWords(env, m, id)));
  if (laid?.type === 'askForTrain') {
    const said = laid.wish && wishWords(env, env.state, id, laid.wish);
    out.push(h('div.ask', null, h('p', null, said ? `In your draft: ask ${the} to ${said}.` : 'In your draft: your request is withdrawn.'), h('p.note', null, 'It is sent when you send the draft.'), said ? left(env, id) : null, laid.wish ? then(laid.wish) : null,
      button('Remove from draft', { id: 'undo', x: 0, y: -20, confirm: (mm) => ({ model: { ...without(mm, (c) => c.type === 'askForTrain' && c.service === id), notice: null }, sound: 'back' }) }, on)));
  } else if (own && !own.answer) {
    out.push(h('div.ask', null, h('p', null, `You have asked ${the} to ${words(own)}.`), h('p.note', null, `Asked in ${roundName(env.scenario.length, own.round)}. No answer yet.`), then(own.wish),
      button('Withdraw the request', { id: 'takeback', x: 0, y: -20, confirm: (mm) => askFor(mm, env, id, null) }, on)));
  }
  for (const a of all) if (a.seat !== env.seat && !a.answer) out.push(h('p.note', null, `${seatName(env, a.seat)} has asked ${the} to ${words(a)}.`));
  return out;
}

function toAnswer(env: Game, m: Model, id: ServiceId, a: TrainAsk, n: number, on: string | null): VNode {
  const w = planned(env, m);
  const laid = deskOf(m).commands.find((c) => c.type === 'answerTrain' && c.service === id && c.from === a.seat);
  const said = laid?.type === 'answerTrain' ? laid.agree : null;
  // With the agreement on the desk the train runs as wished there. What changes is read against the world as it stands.
  const now = said ? env.state.services[id]! : w.services[id]!;
  const way = said ? routeOf(env, env.state, id) : routeOf(env, w, id);
  const windows = env.scenario.rules.windows;
  const rows: [string, string, string][] = [
    ['This year', now.runs ? 'Runs' : 'Does not run', a.wish.runs ? 'Runs' : 'Does not run'], ['Leaves in the', windows[now.window] ?? '', windows[a.wish.window] ?? ''],
    ['On a shared line', now.priority ? 'Goes first' : 'Gives way', a.wish.priority ? 'Goes first' : 'Gives way'],
    ...(a.wish.route ? [['Route', cap(wayName(env, way, a.wish.route)), cap(wayName(env, a.wish.route, way))] as [string, string, string]] : []),
  ];
  const differ = rows.filter(([, is, asked]) => is !== asked);
  const y = -40 + n * 3;
  return h('div.ask', { key: `ask:${a.seat}` }, h('h4', null, `${seatName(env, a.seat)} asks`),
    h('p', null, `${cap(wishWords(env, said ? env.state : w, id, a.wish) ?? 'nothing that is not already so')}.`),
    differ.length === 0 ? null : h('table.kind', null, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Now'), h('th', null, 'Asked for'))), h('tbody', null, ...differ.map(([what, is, asked]) => h('tr', null, h('th', null, what), h('td', null, is), h('td', null, h('b', null, asked)))))),
    said === null ? h('h4', null, 'If you agree') : null, said === null ? effects(env, m, id, a.wish) : null,
    said === null ? null : h('p', null, h('b', null, `In your draft: you ${said ? 'agree' : 'refuse'}.`), ' It is sent when you send the draft.'),
    said === false ? null : left(env, id),
    h('div.row', null, said === null ? [
      button('Agree', { id: `agree:${a.seat}`, x: 0, y, hint: 'The train changes when you send the draft.', confirm: (mm) => answer(mm, env, id, a.seat, true) }, on, 'strong'),
      button('Refuse', { id: `refuse:${a.seat}`, x: 10, y, hint: 'The train runs as it does now. They are told you refused.', confirm: (mm) => answer(mm, env, id, a.seat, false) }, on),
    ] : button('Remove from draft', { id: `undo:${a.seat}`, x: 0, y, confirm: (mm) => ({ model: { ...without(mm, (c) => c.type === 'answerTrain' && c.service === id && c.from === a.seat), notice: null }, sound: 'back' }) }, on)));
}

/** For a line that is shut, broken or may be: each train of one's own with a way round it, as one press. */
export function roundIt(env: Game, m: Model, stretches: readonly StretchId[], y: number, on: string | null): Kid[] {
  if (!setsTrains(env) && !asksTrains(env)) return [];
  const paths = [...new Set(stretches.map((s) => env.scenario.map!.stretches[s]!.path))];
  const all = paths.flatMap((p) => waysRound(env, m, p));
  if (all.length === 0) return [];
  const w = planned(env, m);
  return [h('h4', null, 'Another route'), ...all.map(({ service, way, asked }, n) => {
    const by = `send ${theTrain(env, service)} by ${wayName(env, way, routeOf(env, w, service))}`;
    const least = Math.min(...way.map((p) => w.paths[p]!.freightSlots));
    return button([h('b', null, asked ? `You ask ${theSeat(env, keeper(env))} to ${by}` : setsTrains(env) ? cap(by) : `Ask ${theSeat(env, keeper(env))} to ${by}`), h('small', null, asked ? 'Open the train' : `${fig(least as never)} loads a round can pass there.`)], {
      id: `by:${service}`, x: 0, y: y + n, target: { kind: 'service', service }, hint: 'Adds it to your draft and opens the train, with what the change would do.',
      confirm: (mm) => { const r = asked ? { model: mm } : sendBy(mm, env, service, way); return r.sound === 'refuse' ? r : { ...select(r.model, { kind: 'service', service }), model: { ...select(r.model, { kind: 'service', service }).model, notice: r.model.notice } }; },
    }, on, 'remedy');
  })];
}
/** A line under a train in the timetable: what is asked of it, for those whom it concerns. */
export function askedLine(env: Game, m: Model, id: ServiceId): string | null {
  const all = (env.state.services[id]?.asks ?? []).filter((a) => a.answer === undefined);
  if (env.seat === keeper(env)) return all.length === 0 ? null : `${list(all.map((a) => seatName(env, a.seat)))} ${all.length === 1 ? 'asks' : 'ask'} for a change`;
  const mine = env.state.services[id]?.asks?.find((a) => a.seat === env.seat);
  if (mine?.answer) return mine.answer === 'agreed' ? 'agreed' : 'refused';
  return mine ? 'requested, no answer yet' : openAsk(planned(env, m), id, env.seat) ? 'your request is in your draft' : null;
}
