import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { distanceAt, ease, eyeOf, FURTHEST, LENS, NEAREST, nearnessAt, pushed, scaleAt, slantAt, turnBetween, type Pose } from '../../src/render/camera';
import { landUnder, screenOf, wayTo, type Sight } from '../../src/render/sight';

describe('one zoom', () => {
  it('goes from nearness to distance and back', () => {
    expect(distanceAt(0)).toBeCloseTo(FURTHEST);
    expect(distanceAt(1)).toBeCloseTo(NEAREST);
    for (let n = 0; n <= 1; n += 0.05) expect(nearnessAt(distanceAt(n))).toBeCloseTo(n);
  });
  it('gets steeper all the way up and never jumps', () => {
    let last = slantAt(NEAREST);
    for (let n = 1; n >= 0; n -= 0.002) {
      const s = slantAt(distanceAt(n));
      expect(s).toBeGreaterThanOrEqual(last - 1e-9);
      expect(s - last).toBeLessThan(1);
      last = s;
    }
  });
  it('passes through the three scales in order', () => {
    const seen = new Set<string>();
    for (let n = 1; n >= 0; n -= 0.01) seen.add(scaleAt(distanceAt(n)));
    expect([...seen]).toEqual(['district', 'region', 'globe']);
  });
  it('stays where it is when the clock runs back', () => {
    expect(ease(34, 38, -3, 5)).toBe(34);
  });
  it('eases by time and not by frames', () => {
    let a = 0;
    for (let i = 0; i < 60; i += 1) a = ease(a, 10, 1 / 60, 5);
    let b = 0;
    for (let i = 0; i < 20; i += 1) b = ease(b, 10, 1 / 20, 5);
    expect(a).toBeCloseTo(b);
  });
  it('turns the short way', () => {
    expect(turnBetween(350, 10)).toBeCloseTo(20);
    expect(turnBetween(10, 350)).toBeCloseTo(-20);
  });
  it('pushes up the screen towards where it looks', () => {
    expect(pushed({ x: 0, z: 0 }, 0, 0, 10).z).toBeCloseTo(-10);
    expect(pushed({ x: 0, z: 0 }, 90, 0, 10).x).toBeCloseTo(10);
    expect(pushed({ x: 0, z: 0 }, 0, 10, 0).x).toBeCloseTo(10);
  });
});

describe('window and land', () => {
  const pose: Pose = { at: { x: -3600, z: -8820 }, distance: 1500, heading: -24, slant: 19 };
  const camera = new PerspectiveCamera(LENS, 1.6, 10, 30000);
  const e = eyeOf(pose);
  camera.position.set(e.x, e.y, e.z);
  camera.lookAt(pose.at.x, 0, pose.at.z);
  camera.updateMatrixWorld(true);
  const sight: Sight = { camera, width: 1440, height: 900 };
  it('puts the point looked at in the middle', () => {
    const p = screenOf(sight, pose.at.x, 0, pose.at.z);
    expect(p?.x).toBeCloseTo(720);
    expect(p?.y).toBeCloseTo(450);
  });
  it('finds the land under a pixel and the pixel over the land', () => {
    for (const at of [{ x: 100, y: 300 }, { x: 1300, y: 800 }, { x: 720, y: 500 }]) {
      const land = landUnder(sight, at);
      const back = land && screenOf(sight, land.x, 0, land.z);
      expect(back?.x).toBeCloseTo(at.x, 3);
      expect(back?.y).toBeCloseTo(at.y, 3);
    }
  });
  it('points the way to what is out of sight, and is silent about what is in sight', () => {
    expect(wayTo(sight, pose.at.x, 0, pose.at.z)).toBeNull();
    const right = pushed(pose.at, pose.heading, 5000, 0);
    expect(wayTo(sight, right.x, 0, right.z)).toBeGreaterThan(45);
    expect(wayTo(sight, right.x, 0, right.z)).toBeLessThan(135);
    const behind = pushed(pose.at, pose.heading, 0, -6000);
    expect(Math.abs((wayTo(sight, behind.x, 0, behind.z) ?? 0) - 180)).toBeLessThan(30);
  });
});
