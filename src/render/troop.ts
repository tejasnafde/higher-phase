// Things that are somewhere else in each frame, such as the vehicles of a
// train. Whoever moves them says anew where each one is; nothing is made while
// they run.
import type { InstancedBufferAttribute, InstancedMesh, Vector4 } from 'three';
import type { Palette } from './palette';
import { crowd, disband, inside, send, type Model } from './scatter';
import { MOVERS_SEEN, type Stage } from './stage';

export class Troop {
  private readonly meshes: InstancedMesh[];
  private readonly shade: InstancedMesh | null;
  private readonly counts: number[];
  private shaded = 0;
  private readonly ball: number;
  constructor(private readonly stage: Stage, palette: Palette, name: string, private readonly model: Model, private readonly room: number) {
    const pair = palette.pair(model.finish);
    this.meshes = model.lods.map((l) => crowd(name, model.finish, l.geometry, pair.picture, room, stage.ground));
    this.counts = model.lods.map(() => 0);
    const cast = model.shade === null ? undefined : model.lods[model.shade ?? model.lods.length - 1];
    this.shade = cast ? crowd(name, model.finish, cast.geometry, pair.shadow, room, stage.movers) : null;
    const s = model.lods[0]?.geometry.boundingSphere;
    this.ball = s ? s.radius + s.center.length() : 10;
  }
  /** Starts a new frame. */
  clear(): void { this.counts.fill(0); this.shaded = 0; }
  /** One of them, its front towards (fx, fz), which is of length one; `climb` is what it rises for a metre forward. */
  add(planes: readonly Vector4[], reach: number, x: number, y: number, z: number, fx: number, fz: number, tint: Uint8Array, at: number, climb = 0): void {
    const { camera, distance, shadows } = this.stage;
    if (this.shade && distance < MOVERS_SEEN) {
      const near = shadows[0];
      if (Math.hypot(x - near.at.x, z - near.at.z) < near.radius + this.ball * 3 && this.shaded < this.room) { Troop.set(this.shade, this.shaded, x, y, z, fx, fz, climb, tint, at); this.shaded += 1; }
    }
    if (!inside(planes, x, y, z, this.ball)) return;
    const far = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);
    const { lods } = this.model;
    for (let l = 0; l < lods.length; l += 1) {
      const until = (lods[l] as Model['lods'][number]).until;
      if (far > (l === lods.length - 1 ? until : until * reach)) continue;
      const n = this.counts[l] as number;
      if (n >= this.room) return;
      Troop.set(this.meshes[l] as InstancedMesh, n, x, y, z, fx, fz, climb, tint, at);
      this.counts[l] = n + 1;
      return;
    }
  }
  private static set(mesh: InstancedMesh, i: number, x: number, y: number, z: number, fx: number, fz: number, climb: number, tint: Uint8Array, at: number): void {
    const m = mesh.instanceMatrix.array as Float32Array;
    const k = i * 16;
    m[k] = fz; m[k + 1] = 0; m[k + 2] = -fx; m[k + 3] = 0;
    m[k + 4] = 0; m[k + 5] = 1; m[k + 6] = 0; m[k + 7] = 0;
    m[k + 8] = fx; m[k + 9] = climb; m[k + 10] = fz; m[k + 11] = 0;
    m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1;
    const t = (mesh.geometry.attributes.iTint as InstancedBufferAttribute).array as Uint8Array;
    for (let c = 0; c < 4; c += 1) t[i * 4 + c] = tint[at * 4 + c] as number;
  }
  /** Gives what was added to the GPU. */
  show(): void {
    for (let l = 0; l < this.meshes.length; l += 1) send(this.meshes[l] as InstancedMesh, this.counts[l] as number);
    if (this.shade) send(this.shade, this.shaded);
  }
  dispose(): void { for (const m of [...this.meshes, this.shade]) if (m) disband(m); }
}
