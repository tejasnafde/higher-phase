// Wheat one can walk into. From the air a field is a sheet with drills on it;
// near the eye tufts of real stalks stand on that sheet and break its edge.
// They are kept on a grid that moves with the camera, so that there are never
// more than a few thousand.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, type ShaderMaterial } from 'three';
import { chance, hash2 } from '../chance';
import type { Rect } from '../place';
import type { Stage } from '../stage';
import { pack, Solid } from '../solid';
import type { ParcelMap } from './parcels';

const STEP = 1.9;
const REACH = 100;
const MOST = 9200;

function tuft(): Solid {
  const g = new Solid();
  const rnd = chance(8);
  g.paint('#c79a55', 'stalks', { tint: 0.8, sway: 0.5, open: 0.8 });
  // Their light is that of the sheet they stand on, so every card looks straight up.
  // Three drills, two cards to each, and a few across so that it is full from every side.
  for (let r = 0; r < 3; r += 1) {
    const z = (r - 1) * (STEP / 3);
    for (let k = 0; k < 2; k += 1) g.card([(k - 0.5) * STEP * 0.5 + rnd.span(-0.06, 0.06), 0.51, z + rnd.span(-0.05, 0.05)], [STEP * 0.29, 0, rnd.span(-0.1, 0.1)], [0, 0.53, 0], [0, 1, 0]);
  }
  for (let k = 0; k < 3; k += 1) g.card([(k - 1) * STEP * 0.33, 0.5, rnd.span(-0.2, 0.2)], [rnd.span(-0.12, 0.12), 0, STEP * 0.3], [0, 0.52, 0], [0, 1, 0]);
  return g;
}

export class NearCrop {
  private readonly mesh: InstancedMesh;
  private readonly tint: InstancedBufferAttribute;
  private readonly m = new Matrix4();
  private readonly maps: ParcelMap[] = [];
  private readonly holes: (readonly Rect[])[] = [];
  private near: Rect[] = [];
  private lastX = Number.NaN;
  private lastZ = Number.NaN;
  constructor(private readonly stage: Stage, material: ShaderMaterial) {
    const geometry = tuft().build();
    this.tint = new InstancedBufferAttribute(new Uint8Array(MOST * 4), 4, true).setUsage(DynamicDrawUsage);
    geometry.setAttribute('iTint', this.tint);
    geometry.setAttribute('iWalk', new InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
    this.mesh = new InstancedMesh(geometry, material, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }
  /** Takes the fields of one more ground. */
  sow(map: ParcelMap): void { this.maps.push(map); this.lastX = Number.NaN; }
  /** Takes land of a ground out of the fields, where something is built. */
  clear(ground: number, holes: readonly Rect[]): void { this.holes[ground] = holes; this.lastX = Number.NaN; }
  /** Sets the tufts round the land in front of the eye. */
  fill(heading: number): void {
    const eye = this.stage.camera.position;
    const reach = Math.sqrt(Math.max(0, REACH * REACH - eye.y * eye.y));
    if (reach < 20) { this.mesh.count = 0; this.mesh.visible = false; this.lastX = Number.NaN; return; }
    const a = (heading * Math.PI) / 180;
    const cx = eye.x + Math.sin(a) * reach * 0.62;
    const cz = eye.z - Math.cos(a) * reach * 0.62;
    if (Math.hypot(cx - this.lastX, cz - this.lastZ) < 4) return;
    this.lastX = cx;
    this.lastZ = cz;
    let parcels: ParcelMap | null = null;
    for (const p of this.maps) if (p.covers(cx, cz)) parcels = p;
    this.near = [];
    for (const h of this.holes.flat()) if (h.x0 < cx + reach && h.x1 > cx - reach && h.z0 < cz + reach && h.z1 > cz - reach) this.near.push(h);
    const mats = this.mesh.instanceMatrix.array as Float32Array;
    const tints = this.tint.array as Uint8Array;
    let n = 0;
    const [i0, i1, j0, j1] = [Math.floor((cx - reach) / STEP), Math.ceil((cx + reach) / STEP), Math.floor((cz - reach) / STEP), Math.ceil((cz + reach) / STEP)];
    for (let j = j0; j <= j1 && n < MOST; j += 1) {
      for (let i = i0; i <= i1 && n < MOST; i += 1) {
        const x = (i + 0.5) * STEP;
        const z = (j + 0.5) * STEP;
        const square = (x - eye.x) * (x - eye.x) + eye.y * eye.y + (z - eye.z) * (z - eye.z);
        if (square > REACH * REACH || (x - cx) * (x - cx) + (z - cz) * (z - cz) > reach * reach) continue;
        const far = Math.sqrt(square);
        const p = parcels?.at(x, z);
        if (!p || p.crop !== 'wheat' || (this.near.length > 0 && this.near.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1))) continue;
        const own = hash2(i, j, 5);
        // Towards the edge of the circle the tufts sink into the sheet.
        const sink = Math.min(1, (REACH - far) / 30);
        const h = p.height * (1.5 + own * 0.14) * (0.62 + 0.38 * sink);
        const along = p.drilled === 'x';
        const flip = own > 0.5 ? 1 : -1;
        if (along) this.m.set(flip, 0, 0, x, 0, h, 0, 0, 0, 0, flip, z, 0, 0, 0, 1);
        else this.m.set(0, 0, flip, x, 0, h, 0, 0, -flip, 0, 0, z, 0, 0, 0, 1);
        this.m.toArray(mats, n * 16);
        const [r, g, b] = pack(p.colour);
        tints[n * 4] = r;
        tints[n * 4 + 1] = g;
        tints[n * 4 + 2] = b;
        tints[n * 4 + 3] = own * 255;
        n += 1;
      }
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, n * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tint.clearUpdateRanges();
    this.tint.addUpdateRange(0, n * 4);
    this.tint.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
