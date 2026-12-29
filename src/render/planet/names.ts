// The names on the globe: plates for the seats from afar, and the regions' own
// names near by, as many as there is room for. One sheet, one draw.
import { BufferAttribute, CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, type IUniform, ShaderMaterial } from 'three';
import { NAME_FRAGMENT, NAME_VERTEX } from './ink';
import { type Orbit, pointOf, type Vec } from './orbit';
import { REGIONS } from './planet';
import { SEATS } from './seats';
import { swatch } from './swatch';

const FACE = '"PT Sans Narrow"';
const SIDE = 2048;
/** Dots of the sheet for each pixel. */
const FINE = 2;
/** Degrees under a pixel at which plates give way to names. */
const PLATES = 0.052;
/** The same, at which names may stand among the figures of the people layer. */
const CLOSE = 0.018;

/** Long names stand in two rows. */
export function rowsOf(name: string): string[] {
  if (name.length < 15) return [name];
  const words = name.split(' ');
  let best = [name];
  let least = name.length;
  for (let i = 1; i < words.length; i += 1) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const long = Math.max(...two.map((t) => t.length));
    if (long < least) { least = long; best = two; }
  }
  return best;
}

export class Names {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly n = SEATS.length + REGIONS.length;
  private readonly at = new Float32Array(this.n * 3);
  /** Half the size of each, in pixels. */
  private readonly box = new Float32Array(this.n * 2);
  private readonly room = new Float32Array(this.n);
  private readonly order = new Uint16Array(this.n);
  private readonly spot: InstancedBufferAttribute;
  private readonly piece: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly wanted = new Uint8Array(this.n);
  private readonly shown = new Uint16Array(this.n);
  private readonly sheet: CanvasTexture;
  private readonly p: Vec = { x: 0, y: 0, z: 0 };
  private readonly s: Vec = { x: 0, y: 0, z: 0 };

  constructor(middles: readonly Vec[], uniforms: Record<string, IUniform>) {
    const seats = SEATS.length;
    const p: Vec = { x: 0, y: 0, z: 0 };
    middles.forEach((m, i) => this.at.set([m.x, m.y, m.z], i * 3));
    REGIONS.forEach((r, i) => { pointOf(r.centre[1], r.centre[0], p); this.at.set([p.x, p.y, p.z], (seats + i) * 3); this.room[seats + i] = r.room; });
    const by = REGIONS.map((_, i) => i).sort((a, b) => (REGIONS[b]?.people ?? 0) - (REGIONS[a]?.people ?? 0));
    for (let i = 0; i < seats; i += 1) this.order[i] = i;
    by.forEach((i, k) => { this.order[seats + k] = seats + i; });

    const canvas = document.createElement('canvas');
    canvas.width = SIDE;
    canvas.height = SIDE;
    this.piece = new InstancedBufferAttribute(new Float32Array(this.n * 4), 4);
    this.size = new InstancedBufferAttribute(this.box, 2);
    this.spot = new InstancedBufferAttribute(new Float32Array(this.n * 3), 3).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.sheet = new CanvasTexture(canvas);
    this.sheet.flipY = false;
    this.sheet.premultiplyAlpha = true;
    this.sheet.minFilter = LinearMipmapLinearFilter;
    this.sheet.magFilter = LinearFilter;
    this.write(canvas);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('aCorner', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPiece', this.piece);
    g.setAttribute('iBox', this.size);
    g.setAttribute('iSpot', this.spot);
    g.instanceCount = this.n;
    const material = new ShaderMaterial({ name: 'world names', vertexShader: NAME_VERTEX, fragmentShader: NAME_FRAGMENT, uniforms: { ...uniforms, uSheet: { value: this.sheet } }, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false });
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
  }
  /** Writes them again, once the face has come. */
  write(canvas = this.sheet.image as HTMLCanvasElement): void {
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.clearRect(0, 0, SIDE, SIDE);
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    let x = 0, y = 0, row = 0;
    const take = (i: number, w: number, h: number): void => {
      if (x + w > SIDE) { x = 0; y += row + 2; row = 0; }
      if (y + h > SIDE) throw new Error('more names than the sheet has room for');
      this.piece.setXYZW(i, x / SIDE, y / SIDE, w / SIDE, h / SIDE);
      this.size.setXY(i, w / 2 / FINE, h / 2 / FINE);
      row = Math.max(row, h);
    };
    SEATS.forEach((s, i) => {
      c.font = `700 ${15 * FINE}px ${FACE}`;
      const text = s.name.toLocaleUpperCase('en');
      const [h, mark] = [27 * FINE, 27 * FINE];
      const w = Math.ceil(c.measureText(text).width) + mark + 22;
      take(i, w, h);
      c.fillStyle = '#ece0c4';
      c.fillRect(x, y, w, h);
      swatch(c, s.mark, s.ink, x, y, mark, h, 13);
      c.fillStyle = '#1b1c1e';
      c.fillRect(x, y, w, 4);
      c.fillRect(x, y + h - 4, w, 4);
      c.fillText(text, x + mark + 11, y + h / 2 + 2);
      x += w + 2;
    });
    REGIONS.forEach((r, i) => {
      c.font = `700 ${13 * FINE}px ${FACE}`;
      const rows = rowsOf(r.name);
      const w = Math.ceil(Math.max(...rows.map((t) => c.measureText(t).width))) + 14;
      const h = rows.length * 14 * FINE + 10;
      take(SEATS.length + i, w, h);
      c.textAlign = 'center';
      rows.forEach((t, k) => {
        const [tx, ty] = [x + w / 2, y + 5 + (k + 0.5) * 14 * FINE];
        c.strokeStyle = 'rgba(234, 218, 178, 0.88)';
        c.lineWidth = 7;
        c.strokeText(t, tx, ty);
        c.fillStyle = '#1d1613';
        c.fillText(t, tx, ty);
      });
      c.textAlign = 'left';
      x += w + 2;
    });
    this.piece.needsUpdate = true;
    this.size.needsUpdate = true;
    this.sheet.needsUpdate = true;
  }
  /** Chooses the names there is room for. Only when the camera has moved. With `figures` on the map the regions' names wait until there is room between them. */
  place(o: Orbit, figures = false): void {
    const deg = o.degreesPerPixel;
    const far = deg > PLATES;
    const seats = SEATS.length;
    const { box, spot, p, s, at } = this;
    const out = spot.array as Float32Array;
    let taken = 0;
    for (let k = 0; k < this.n; k += 1) {
      const i = this.order[k] as number;
      this.wanted[i] = 0;
      if (i < seats !== far) continue;
      p.x = at[i * 3] as number; p.y = at[i * 3 + 1] as number; p.z = at[i * 3 + 2] as number;
      o.project(p, s);
      const w = box[i * 2] as number, h = box[i * 2 + 1] as number;
      if (figures && !far) { if (deg > CLOSE) continue; s.y += 1 / deg + h + 2; }
      if (s.z < (far ? 0.16 : 0.1) || s.x < w || s.y < h || s.x > o.width - w || s.y > o.height - h) continue;
      // A name may stand out over its region, but not lie on three others.
      if (!far && w > ((this.room[i] as number) / deg) * 1.9) continue;
      let free = true;
      for (let j = 0; free && j < taken; j += 1) {
        const l = this.shown[j] as number;
        free = Math.abs((out[l * 3] as number) - s.x) > w + (box[l * 2] as number) + 3 || Math.abs((out[l * 3 + 1] as number) - s.y) > h + (box[l * 2 + 1] as number) + 1;
      }
      if (!free) continue;
      out[i * 3] = s.x;
      out[i * 3 + 1] = s.y;
      this.wanted[i] = 1;
      this.shown[taken] = i;
      taken += 1;
    }
    for (let i = 0; i < this.n; i += 1) out[i * 3 + 2] = this.wanted[i] as number;
    spot.needsUpdate = true;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.sheet.dispose(); }
}
