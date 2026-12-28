import { describe, expect, it } from 'vitest';
import { eyeOf, slantAt, type Pose } from '../../src/render/camera';
import { clearSlant, Headroom } from '../../src/render/headroom';
import { without, type Parcel } from '../../src/render/plain/parcels';

const pose = (x: number, z: number, distance = 40, heading = 0): Pose => ({ at: { x, z }, distance, heading, slant: slantAt(distance) });

describe('room for the camera', () => {
  const room = new Headroom();
  room.box(0, 0, 6, 20, 0, 28);
  room.box(-300, -300, 5, 30, Math.PI / 2, 9);
  const need = (x: number, z: number): number => room.need(x, z);

  it('leaves the camera alone where nothing stands', () => {
    expect(clearSlant(pose(900, 900), need)).toBe(slantAt(40));
    expect(need(60, 0)).toBe(0);
  });
  it('never leaves the eye in or just over a thing, from any side', () => {
    for (let x = -60; x <= 60; x += 3) for (let z = -80; z <= 80; z += 5) for (const heading of [0, 70, 200]) {
      const p = pose(x, z, 45, heading);
      p.slant = clearSlant(p, need);
      const eye = eyeOf(p);
      if (Math.abs(eye.x) < 6 && Math.abs(eye.z) < 20) expect(eye.y).toBeGreaterThan(28);
    }
  });
  it('turns a box with the thing', () => {
    expect(need(-325, -300)).toBeGreaterThan(9);
    expect(need(-300, -325)).toBe(0);
  });
  it('climbs without a jump', () => {
    let last = need(40, 0);
    for (let x = 40; x > 0; x -= 0.5) { const now = need(x, 0); expect(Math.abs(now - last)).toBeLessThan(1.6); last = now; }
  });
  it('reads bodies of triangles across the seams of its tiles', () => {
    const body = new Headroom();
    body.body([250, 6, -2, 262, 6, -2, 250, 6, 3], [0, 1, 2]);
    expect(body.need(251, 0)).toBeGreaterThan(6);
    expect(body.need(258, -1)).toBeGreaterThan(6);
  });
});

describe('fields round what is built', () => {
  const field: Parcel = { x0: 0, z0: 0, x1: 200, z1: 100, crop: 'wheat', drilled: 'x', height: 0.6, colour: '#c8a05e', own: 0.5 };
  const area = (list: readonly Parcel[]): number => list.reduce((s, p) => s + (p.x1 - p.x0) * (p.z1 - p.z0), 0);
  it('takes out just the land that is built on', () => {
    const left = without([field], [{ x0: 50, z0: 20, x1: 100, z1: 60 }]);
    expect(area(left)).toBe(200 * 100 - 50 * 40);
    expect(left.every((p) => p.x1 <= 50 || p.x0 >= 100 || p.z1 <= 20 || p.z0 >= 60)).toBe(true);
  });
  it('leaves other fields as they are and drops one that is covered', () => {
    expect(without([field], [{ x0: 300, z0: 0, x1: 400, z1: 100 }])).toEqual([field]);
    expect(without([field], [{ x0: -10, z0: -10, x1: 300, z1: 300 }])).toEqual([]);
  });
});
