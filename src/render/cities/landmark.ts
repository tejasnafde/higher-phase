// One of its sort on Earth: a model and where it stands. Its file says all of it, so that nobody has to touch a place to add one.
import type { Kind, Sized } from './kind';
import type { Mark } from './place';

/** Where it stands: degrees, the way its front looks (0 south, 90 west), metres round it that stay free, the ground there, and numbers of its own where several stand together. */
export interface Stands<P extends Sized> extends Omit<Mark, 'kind' | 'how'> { readonly how?: Partial<P> }
export interface Landmark<P extends Sized = any> extends Kind<P> { readonly stands: readonly Stands<P>[] }
export const landmark = <P extends Sized>(k: Omit<Kind<P>, 'size' | 'stiff'> & { readonly size?: 'landmark' | 'site'; readonly stands: readonly Stands<P>[] }): Landmark<P> => ({ ...k, size: k.size ?? 'landmark', stiff: true });

/** All that stands within so many kilometres of a point. */
export function marksNear(all: Readonly<Record<string, Landmark>>, [lon, lat]: readonly [number, number], km: number): Mark[] {
  return Object.values(all).flatMap((k) => k.stands.filter((s) => { const d = ((s.at[0] - lon + 540) % 360) - 180; return Math.hypot(d * Math.cos((lat * Math.PI) / 180), s.at[1] - lat) * 111 < km; }).map((s): Mark => ({ ...s, kind: k } as Mark)));
}
