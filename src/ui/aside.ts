// Where a card lies on the open map: beside what it speaks of, and never on it.
import type { Insets, ScreenPoint } from '../shared/view';

/** A box on the screen by its four sides. */
export type Box = Insets;
const GAP = 14;

const over = (a: Box, b: Box): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/** The box round some points, wider by a margin; null when there are none. */
export function boxOf(points: readonly ScreenPoint[], margin: number): Box | null {
  if (points.length === 0) return null;
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  return { left: Math.min(...xs) - margin, top: Math.min(...ys) - margin, right: Math.max(...xs) + margin, bottom: Math.max(...ys) + margin };
}

/**
 * The upper left corner for a card of a size. It stays inside the clear part of the window, off everything in `keep`
 * as long as there is room anywhere, off what is in `soft` where that costs nothing, and as near the cursor as that allows.
 */
export function cardAt(size: { w: number; h: number }, clear: Box, keep: readonly Box[], soft: readonly Box[], at: ScreenPoint): ScreenPoint {
  const inside = (p: ScreenPoint): ScreenPoint => ({
    x: Math.round(Math.max(clear.left + 8, Math.min(clear.right - 8 - size.w, p.x))), y: Math.round(Math.max(clear.top + 8, Math.min(clear.bottom - 8 - size.h, p.y))),
  });
  const xs = [at.x + 60, at.x - 60 - size.w, clear.left, clear.right];
  const ys = [at.y + 18, at.y - 18 - size.h, clear.top, clear.bottom];
  const tries: ScreenPoint[] = [...keep, ...soft].flatMap((b) => [
    ...ys.flatMap((y) => [{ x: b.right + GAP, y }, { x: b.left - GAP - size.w, y }]), ...xs.flatMap((x) => [{ x, y: b.bottom + GAP }, { x, y: b.top - GAP - size.h }]),
  ]);
  let best = inside({ x: at.x + 60, y: at.y + 18 });
  let least = Infinity;
  for (const t of tries.length > 0 ? tries : [best]) {
    const p = inside(t);
    const card: Box = { left: p.x, top: p.y, right: p.x + size.w, bottom: p.y + size.h };
    const cost = keep.reduce((n, b) => n + over(card, b), 0) * 1000 + soft.reduce((n, b) => n + over(card, b), 0) * 10 + Math.hypot(Math.max(0, card.left - at.x, at.x - card.right), Math.max(0, card.top - at.y, at.y - card.bottom));
    if (cost < least - 1) { least = cost; best = p; }
  }
  return best;
}
