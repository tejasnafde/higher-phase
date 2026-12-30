// Between the window and the land: which point of the land lies under a pixel,
// and where on the window a point of the land is.
import { Vector3 } from 'three';
import type { GroundId } from '../shared/ids';
import type { Cell, MapDef } from '../shared/works';
import type { ScreenPoint } from '../shared/view';
import { unfold, type Fold } from './fold';
import type { Heights } from './heights';
import { cellAt, type Flat } from './place';
import type { Stage } from './stage';

/** What is needed of the stage: the camera and the size of the window in CSS pixels. */
export type Sight = Pick<Stage, 'camera' | 'width' | 'height'> & { fold?: Fold | null; heights?: Pick<Heights, 'any' | 'at' | 'meet'> };

const v = new Vector3();
/** A point of the folded map where it is drawn now. */
function put(stage: Sight, x: number, y: number, z: number): Vector3 {
  if (stage.fold && (stage.fold.open > 0 || stage.fold.bend > 0)) unfold(stage.fold, x, y, z, v); else v.set(x, y, z);
  return v;
}

/** The point of the land under a pixel, or null above the horizon. */
export function landUnder(stage: Sight, at: ScreenPoint): Flat | null {
  const { camera } = stage;
  v.set((at.x / stage.width) * 2 - 1, 1 - (at.y / stage.height) * 2, 0.5).unproject(camera).sub(camera.position);
  if (stage.heights?.any) {
    v.normalize();
    const hill = stage.heights.meet(camera.position, v);
    if (hill !== null) return { x: camera.position.x + v.x * hill, z: camera.position.z + v.z * hill };
  }
  if (v.y >= -1e-6) return null;
  const t = -camera.position.y / v.y;
  return { x: camera.position.x + v.x * t, z: camera.position.z + v.z * t };
}

/** How high the land lies at a point. */
export const landAt = (stage: Sight, x: number, z: number): number => stage.heights?.at(x, z) ?? 0;

/** The cell of a ground at a point, or null off every ground. */
export function cellUnder(map: MapDef, at: Flat): ({ ground: GroundId } & Cell) | null {
  for (const g of map.grounds) {
    const c = cellAt(g, at);
    if (c) return { ground: g.id, ...c };
  }
  return null;
}

/** Where a point is on the window, or null when it is out of sight. `y` is above the land there. */
export function screenOf(stage: Sight, x: number, y: number, z: number): ScreenPoint | null {
  put(stage, x, y + landAt(stage, x, z), z).project(stage.camera);
  if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
  return { x: ((v.x + 1) / 2) * stage.width, y: ((1 - v.y) / 2) * stage.height };
}

/** The way to a point out of sight, in degrees clockwise from the top of the window; null when it is in sight. */
export function wayTo(stage: Sight, x: number, y: number, z: number): number | null {
  if (screenOf(stage, x, y, z)) return null;
  put(stage, x, y + landAt(stage, x, z), z).applyMatrix4(stage.camera.matrixWorldInverse);
  // What lies behind the eye is below the window's foot, not above its head.
  const up = v.z > 0 ? -Math.abs(v.y) - v.z : v.y;
  return ((Math.atan2(v.x, up) * 180) / Math.PI + 360) % 360;
}
