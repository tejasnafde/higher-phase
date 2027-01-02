// Made-up journeys of residents, for the bench only, until the engine says them. Everyone goes where there are posts, the
// nearer the sooner; the mark is thirty minutes. Nothing in the game may read this.
import type { CampaignState } from '../../engine/index';
import { type Flow, LONGEST, Network, type Residents } from '../place/travel';

export function sampleResidents(state: CampaignState, at: string): Residents {
  const quarters = state.quarters(at), net = new Network(quarters, state.lines(at)), flows: Flow[] = [];
  for (const h of quarters) {
    const pull = quarters.map((w) => ({ w, minutes: h === w ? 10 : net.minutes(h.q, w.q) })).filter((x) => x.minutes <= LONGEST).map((x) => ({ ...x, pull: (x.w.posts + 1) * Math.exp(-x.minutes / 28) })), all = pull.reduce((n, x) => n + x.pull, 0);
    for (const x of pull) flows.push({ home: h.q, work: x.w.q, people: Math.round((h.people * 0.36 * x.pull) / all), minutes: x.minutes });
  }
  const homes = quarters.map((h) => { const own = flows.filter((f) => f.home === h.q), sum = (of: readonly Flow[]): number => of.reduce((n, f) => n + f.people, 0); return { quarter: h.q, travel: sum(own), overMark: sum(own.filter((f) => f.minutes > 30)) }; });
  // The largest of those that are long, which is what the look asks for.
  return { homes, flows: flows.filter((f) => f.minutes > 30).sort((a, b) => b.people - a.people), sample: true };
}
