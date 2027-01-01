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

/** Between a tooltip and what it explains, and between it and the edge of the window. */
export const NEAR = 8;
/**
 * Where a tooltip lies: beside what it explains and never on it, whole inside the window, off what is in `keep` where
 * there is room, and near. Where no side is high enough it says how high it may be, and the rest is scrolled.
 */
export function besideOf(size: { w: number; h: number }, window: Box, on: Box, keep: readonly Box[] = []): ScreenPoint & { h: number } {
  const [left, top, right, bottom] = [window.left + NEAR, window.top + NEAR, window.right - NEAR, window.bottom - NEAR];
  const x = (v: number): number => Math.max(left, Math.min(right - size.w, v));
  const tries: (ScreenPoint & { h: number })[] = [];
  const below = (at: number, y: number): void => { const from = Math.max(top, y); tries.push({ x: x(at), y: from, h: Math.min(size.h, bottom - from) }); };
  const above = (at: number, foot: number): void => { const to = Math.min(bottom, foot); const h = Math.min(size.h, to - top); tries.push({ x: x(at), y: to - h, h }); };
  const level = (at: number, y: number): void => { if (at >= left && at + size.w <= right) { const h = Math.min(size.h, bottom - top); tries.push({ x: at, y: Math.max(top, Math.min(bottom - h, y)), h }); } };
  for (const b of [on, ...keep]) {
    for (const at of [on.left, on.right - size.w, b.left, b.right + NEAR, b.left - NEAR - size.w]) { below(at, Math.max(on.bottom, b === on ? 0 : b.bottom) + NEAR); above(at, Math.min(on.top, b === on ? Infinity : b.top) - NEAR); below(at, on.bottom + NEAR); above(at, on.top - NEAR); }
    level(b.right + NEAR, on.top - NEAR);
    level(b.left - NEAR - size.w, on.top - NEAR);
  }
  let best = tries[0]!;
  let least = Infinity;
  for (const t of tries) {
    const box: Box = { left: t.x, top: t.y, right: t.x + size.w, bottom: t.y + t.h };
    if (t.h <= 0 || over(box, on) > 0) continue;
    const gap = Math.hypot(Math.max(0, box.left - on.right, on.left - box.right), Math.max(0, box.top - on.bottom, on.top - box.bottom));
    // Losing height costs most, then lying on another paper, then distance.
    const cost = (size.h - t.h) * 100 + keep.reduce((n, b) => n + over(box, b), 0) * 0.05 + gap + Math.abs(t.x - x(on.left)) * 0.01;
    if (cost < least - 0.001) { least = cost; best = t; }
  }
  return { x: Math.round(best.x), y: Math.round(best.y), h: Math.floor(best.h) };
}
