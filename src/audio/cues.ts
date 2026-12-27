// Which events are heard, how loud and from where. Pure: a frame in, cues out.
import type { SimEvent } from '../shared/events';
import type { RegionId, ServiceId } from '../shared/ids';
import type { Frame } from '../shared/net';
import type { ViewState } from '../shared/view';
import type { EffectId } from './effects';

export interface Cue {
  sound: EffectId;
  gain: number;
  /** -1 left to 1 right, by where it is on the map. */
  pan: number;
  /** Seconds to wait. */
  after: number;
  /** Paper and hands stay near; everything else is out in the world. */
  near: boolean;
}

/** What a frame asks of the effects. */
export interface Heard {
  cues: Cue[];
  /** People died. No sound is made of it: the score goes quiet. */
  hush: boolean;
}

/** Sets the effects against the score. */
export const EFFECT_LEVEL = 1.15; // tuning

/** The same sound at most so often in one frame, this far apart. */
const REPEATS = 2;
const APART = 0.55;

export function cuesOf(frame: Frame, view: ViewState): Heard {
  const { scenario, events, localSeat } = frame;
  const found: Cue[] = [];
  let hush = false;

  const span = Math.max(1, ...scenario.regions.map((r) => Math.abs(r.at.x)));
  const focus = focusOf(frame, view);
  /** Out in the world, at a region. */
  const there = (sound: EffectId, gain: number, region: RegionId | undefined, after = 0): void => {
    const at = region === undefined ? undefined : scenario.regions[region];
    // From high up the ground is faint; close to one place, the others are.
    const far = view.scale === 'globe' ? 0.35 : view.scale === 'region' ? 0.75 : focus === null || focus === region ? 1 : 0.4;
    found.push({ sound, gain: gain * far, pan: at ? (at.at.x / span) * 0.65 : 0, after, near: false });
  };
  /** On the table in front of the player. */
  const here = (sound: EffectId, gain: number, after = 0): void => void found.push({ sound, gain, pan: 0, after, near: true });
  const from = (service: ServiceId): RegionId | undefined => scenario.services[service]?.from;

  const one = (e: SimEvent): void => {
    switch (e.type) {
      // On a map the train is heard when it leaves, not when the books are written.
      case 'dispatched': return scenario.map ? undefined : there('train', 0.7, from(e.service));
      case 'trainDeparted': return there('train', 0.7, e.region);
      case 'projectPlaced': return e.seat === localSeat ? here('stamp', 0.6) : undefined;
      case 'constructionStage': return there('crate', 0.6, scenario.sites[e.site]?.region);
      case 'constructionStalled': return there('missed', 0.5, scenario.sites[e.site]?.region);
      case 'constructionCompleted': return there('kit', 0.85, scenario.sites[e.site]?.region);
      case 'deliveryMade': return there(scenario.kitTypes.some((k) => k.good === e.good) ? 'crate' : 'unload', 0.75, e.to, 0.5);
      case 'lateArrival': {
        const receipt = frame.state.receipts.find((r) => r.id === e.receipt);
        return there('unload', 0.5, receipt?.to, 0.5);
      }
      case 'deliveryMissed': return there('missed', 0.95, e.to, 0.2);
      case 'worked': {
        const site = scenario.sites[e.site];
        return site?.kind === 'kitchen' && e.runs > 0 ? there('kitchen', 0.7, site.region, 1.2) : undefined;
      }
      case 'kitMoved': return e.status === 'inUse' ? there('kit', 0.85, scenario.sites[e.site]?.region) : undefined;
      case 'shortage': return there('bowl', 0.9, e.region, 0.9);
      case 'reserveOpened': return there('bolt', 0.6, scenario.sites[e.site]?.region);
      case 'pledgeSettled':
        if (e.as === 'kept' || e.as === 'madeGood') here('kept', 0.8);
        else if (e.as === 'missed') here('missed', 0.7);
        return;
      case 'goodFreed': return e.free ? here('kept', 0.8) : undefined;
      case 'orderAdopted': return here('stamp', 0.8);
      case 'pledgeMade': case 'burdenSigned': return here('pen', 0.8);
      case 'draftTabled': case 'appealBrought': case 'receiptMismatch': case 'thesisJudged': case 'thesisCorrected': return here('paper', 0.8);
      case 'amendment': return here(e.what === 'accepted' ? 'pen' : 'paper', 0.8);
      case 'congressStage': return here('bell', 0.6);
      case 'voteResult':
        here('ballot', 0.9);
        return e.ballot === 'finalVote' && e.winner !== null ? here('stamp', 0.9, 1.3) : undefined;
      case 'powerRetired': return here('bolt', 0.8);
      case 'commandRefused': return e.seat === localSeat ? here('refuse', 0.8) : undefined;
      // One's own lever is pulled by the ui.
      case 'readyChanged': return e.ready && e.seat !== localSeat ? here('ready', 0.4) : undefined;
      case 'deaths': hush = true; return;
      default: return;
    }
  };
  for (const e of events) one(e);
  return { cues: merge(found), hush };
}

/** The region the camera is on, or null. */
function focusOf(frame: Frame, view: ViewState): RegionId | null {
  const f = view.focus;
  if (f?.kind === 'region') return f.region;
  if (f?.kind === 'site') return frame.scenario.sites[f.site]?.region ?? null;
  return null;
}

/** Ten trains leaving at once are heard as two, the nearest first. */
function merge(cues: readonly Cue[]): Cue[] {
  const count = new Map<EffectId, number>();
  return [...cues].sort((a, b) => b.gain - a.gain).flatMap((c) => {
    const n = count.get(c.sound) ?? 0;
    count.set(c.sound, n + 1);
    return n < REPEATS ? [{ ...c, after: c.after + n * APART, gain: n ? c.gain * 0.75 : c.gain }] : [];
  });
}
