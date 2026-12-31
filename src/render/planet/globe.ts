// The world map on the GPU: a ball of sea, one sheet of land, the lines, the
// towns or the people, and the names. Seven draws at most; nothing is made in a
// frame, and a picture is drawn only when something has changed.
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SphereGeometry, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, type IUniform } from 'three';
import { ease, LENS } from '../camera';
import towns from './cities.json';
import { crowdOf, figuresOf } from './figures';
import { FIGURE_FRAGMENT, LAND_FRAGMENT, LAND_VERTEX, LINE, LINE_FRAGMENT, LINE_VERTEX, ROOM, SEA_FRAGMENT, SEA_VERTEX, SEATS_ROOM, STAMP_VERTEX, TOWN_FRAGMENT } from './ink';
import { LAMP_FRAGMENT, LAMP_VERTEX, lights, NIGHT_LAND, NIGHT_SEA, order } from './night';
import { Names } from './names';
import { Orbit, pointOf, type Vec } from './orbit';
import { LAKE, NONE, REGIONS, SEAT_OF, SHAPES } from './planet';
import reliefUrl from './relief.webp';
import { MARKS, SEATS } from './seats';

export type Layer = 'relief' | 'seats' | 'people';

/** The middle of each seat, for the ruling of its mark and the place of its plate. */
export function middlesOf(): Vec[] {
  const p: Vec = { x: 0, y: 0, z: 0 };
  return SEATS.map((_, k) => {
    const sum: Vec = { x: 0, y: 0, z: 0 };
    REGIONS.forEach((r, i) => {
      if (SEAT_OF[i] !== k) return;
      pointOf(r.centre[1], r.centre[0], p);
      const w = Math.sqrt(r.km2);
      sum.x += p.x * w; sum.y += p.y * w; sum.z += p.z * w;
    });
    const l = Math.hypot(sum.x, sum.y, sum.z) || 1;
    return { x: sum.x / l, y: sum.y / l, z: sum.z / l };
  });
}

/** All lines as short straight pieces: two ends, a sort, the region on either side, and a weight. */
export function piecesOf(): { ends: Uint16Array; sort: Float32Array; count: number } {
  const { arcSides, arcStarts, arcPoints, riverStarts, riverPoints } = SHAPES;
  const arcs = arcSides.length / 2;
  const count = arcPoints.length / 2 - arcs + riverPoints.length / 2 - (riverStarts.length - 1);
  const ends = new Uint16Array(count * 4);
  const sort = new Float32Array(count * 4);
  let n = 0;
  const lay = (points: Uint16Array, from: number, to: number, kind: number, a: number, b: number, weight: (k: number) => number): void => {
    for (let i = from; i + 1 < to; i += 1) {
      ends.set([points[i * 2] as number, points[i * 2 + 1] as number, points[i * 2 + 2] as number, points[i * 2 + 3] as number], n * 4);
      sort.set([kind, a, b, weight((i - from) / (to - from))], n * 4);
      n += 1;
    }
  };
  // A river grows on its way.
  for (let i = 0; i + 1 < riverStarts.length; i += 1) lay(riverPoints, riverStarts[i] as number, riverStarts[i + 1] as number, LINE.river, -9, -9, (k) => 0.55 + k * 0.75);
  for (const kind of [LINE.region, LINE.lake, LINE.seat, LINE.coast]) {
    for (let i = 0; i < arcs; i += 1) {
      const [a, b] = [arcSides[i * 2] as number, arcSides[i * 2 + 1] as number];
      const own = b === LAKE ? LINE.lake : b >= REGIONS.length ? LINE.coast : SEAT_OF[a] === SEAT_OF[b] ? LINE.region : LINE.seat;
      if (own === kind) lay(arcPoints, arcStarts[i] as number, arcStarts[i + 1] as number, kind, a, b >= REGIONS.length ? -9 : b, () => 1);
    }
  }
  return { ends, sort, count: n };
}

const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1];
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

export class Globe {
  readonly orbit = new Orbit();
  readonly cost = { calls: 0, triangles: 0 };
  /** Whether everything has come: the relief and the face of the names. */
  whole = false;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(LENS, 1, 0.01, 20);
  private readonly names?: Names;
  private readonly towns?: Mesh;
  private readonly people?: Mesh;
  private readonly over?: Mesh;
  private readonly made: { dispose(): void }[] = [];
  private readonly all = {
    uEye: { value: new Vector3() }, uRight: { value: new Vector3(1, 0, 0) }, uPixel: { value: 1 }, uDeg: { value: 0.1 }, uSize: { value: new Vector2(1, 1) },
    uLayer: { value: new Vector3(1, 0, 0) }, uHover: { value: NONE - 1 }, uPicked: { value: NONE - 1 }, uRelief: { value: null as Texture | null }, uFacts: { value: null as DataTexture | null },
    uMiddle: { value: Array.from({ length: SEATS_ROOM }, () => new Vector3(0, 0, 1)) },
  };
  private readonly space = { value: 0 };
  private readonly progress = { value: 0 };
  private disposed = false;
  private readonly town = { value: 1 };
  private layer: Layer = 'relief';
  private dirty = true;

  constructor(canvas: HTMLCanvasElement, night = false) {
    this.renderer = new WebGLRenderer({ canvas, alpha: night, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x10161d, night ? 0 : 1);
    const { scene } = this;
    scene.matrixAutoUpdate = false;
    if (REGIONS.length > ROOM || SEATS.length > SEATS_ROOM) throw new Error('more regions or seats than the sheets have room for');
    const middles = middlesOf();
    middles.forEach((m, i) => this.all.uMiddle.value[i]?.set(m.x, m.y, m.z));
    this.all.uFacts.value = this.facts();

    this.add(new SphereGeometry(1, 128, 64), SEA_VERTEX, night ? NIGHT_SEA : SEA_FRAGMENT, 0, false, { uSpace: this.space });
    this.add(this.land(), LAND_VERTEX, night ? NIGHT_LAND : LAND_FRAGMENT, 1, false, { uProgress: this.progress, uSpace: this.space });
    if (night) {
      const lamps = lights();
      const g = this.stamps(lamps);
      g.setAttribute('iWhen', new InstancedBufferAttribute(Float32Array.from(lamps, (l) => l.when), 1));
      this.add(g, LAMP_VERTEX, LAMP_FRAGMENT, 2, true, { uProgress: this.progress });
    } else {
      const lines = this.lines();
      this.add(lines, LINE_VERTEX, LINE_FRAGMENT, 2, true, { uOver: { value: 0 } });
      this.over = this.add(lines, LINE_VERTEX, LINE_FRAGMENT, 3, true, { uOver: { value: 1 } });
      const dots = (towns as [string, number, number, number][]).map(([, lon, lat, m]) => ({ lat, lon, size: Math.sqrt(m) }));
      this.towns = this.add(this.stamps(dots), STAMP_VERTEX, TOWN_FRAGMENT, 4, true, { uShow: this.town }, { TOWN: '' });
      this.people = this.add(this.stamps(figuresOf(REGIONS).map((f) => ({ ...f, size: f.tall }))), STAMP_VERTEX, FIGURE_FRAGMENT, 5, true);
      this.names = new Names(middles, this.all as unknown as Record<string, IUniform>);
      scene.add(this.names.mesh);
    }

    const loader = new TextureLoader();
    const relief = loader.loadAsync(reliefUrl).then((t) => {
      if (this.disposed) { t.dispose(); return; }
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.wrapS = RepeatWrapping;
      t.anisotropy = 8;
      this.all.uRelief.value = t;
      this.dirty = true;
      this.made.push(t);
    });
    const face = night ? undefined : document.fonts.load('700 28px "PT Sans Narrow"').then(() => { if (!this.disposed) this.names?.write(); }, () => undefined);
    void Promise.allSettled([relief, face]).then(() => { this.whole = true; this.dirty = true; });
  }
  private add(g: BufferGeometry, vertexShader: string, fragmentShader: string, order: number, transparent: boolean, more: Record<string, IUniform> = {}, defines: Record<string, string> = {}): Mesh {
    const m = new ShaderMaterial({ name: `world ${order}`, vertexShader, fragmentShader, uniforms: { ...this.all, ...more }, defines, transparent, depthTest: false, depthWrite: false, side: FrontSide });
    const mesh = new Mesh(g, m);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);
    this.made.push(g, m);
    return mesh;
  }
  /** What the shader has to know of each region: its ink and seat; how crowded it is, its cold and its mark. */
  private facts(): DataTexture {
    const data = new Float32Array(ROOM * 2 * 4);
    REGIONS.forEach((r, i) => {
      const seat = SEATS[SEAT_OF[i] as number];
      data.set(seat ? [...rgb(seat.ink), SEAT_OF[i] as number] : [0.7, 0.7, 0.7, -1], i * 4);
      data.set([crowdOf(r), order(i), r.terrain === 'ice' ? 1 : r.terrain === 'cold' ? 0.22 : 0, seat ? MARKS.indexOf(seat.mark) : -1], (ROOM + i) * 4);
    });
    const t = new DataTexture(data, ROOM, 2, RGBAFormat, FloatType);
    t.minFilter = NearestFilter;
    t.magFilter = NearestFilter;
    t.needsUpdate = true;
    this.made.push(t);
    return t;
  }
  private land(): BufferGeometry {
    const { vertices, owners, triangles } = SHAPES;
    const n = owners.length;
    const at = new Float32Array(n * 3);
    const own = new Float32Array(n);
    const p: Vec = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < n; i += 1) {
      pointOf((vertices[i * 2 + 1] as number) / 65535 * 180 - 90, (vertices[i * 2] as number) / 65535 * 360 - 180, p);
      at[i * 3] = p.x; at[i * 3 + 1] = p.y; at[i * 3 + 2] = p.z;
      own[i] = owners[i] as number;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('aOwner', new BufferAttribute(own, 1));
    g.setIndex(new BufferAttribute(triangles, 1));
    return g;
  }
  private lines(): InstancedBufferGeometry {
    const { ends, sort, count } = piecesOf();
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('aCorner', new BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iEnds', new InstancedBufferAttribute(ends, 4, true));
    g.setAttribute('iSort', new InstancedBufferAttribute(sort, 4));
    g.instanceCount = count;
    return g;
  }
  private stamps(all: readonly { lat: number; lon: number; size: number }[]): InstancedBufferGeometry {
    const at = new Float32Array(all.length * 4);
    const p: Vec = { x: 0, y: 0, z: 0 };
    all.forEach((s, i) => { pointOf(s.lat, s.lon, p); at.set([p.x, p.y, p.z, s.size], i * 4); });
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('aCorner', new BufferAttribute(new Float32Array(CORNERS), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iAt', new InstancedBufferAttribute(at, 4));
    g.instanceCount = all.length;
    return g;
  }

  resize(width: number, height: number, pixel: number): void {
    this.renderer.setPixelRatio(pixel);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.orbit.width = width;
    this.orbit.height = height;
    this.all.uPixel.value = pixel;
    this.all.uSize.value.set(width * pixel, height * pixel);
    this.dirty = true;
  }
  illuminate(progress: number, space: number): void {
    this.space.value = space;
    this.progress.value = progress;
    this.dirty = true;
  }
  show(layer: Layer, now = false): void {
    this.layer = layer;
    if (now) this.all.uLayer.value.set(layer === 'relief' ? 1 : 0, layer === 'seats' ? 1 : 0, layer === 'people' ? 1 : 0);
    this.dirty = true;
  }
  /** Which region is under the hand, and which is chosen; NONE for neither. */
  mark(hover: number, picked: number): void {
    // NONE is also what lies beyond a coast in the lines, so nothing is one less.
    const [h, p] = [hover === NONE ? NONE - 1 : hover, picked === NONE ? NONE - 1 : picked];
    if (h === this.all.uHover.value && p === this.all.uPicked.value) return;
    this.all.uHover.value = h;
    this.all.uPicked.value = p;
    this.dirty = true;
  }
  /** Draws a picture if anything has changed since the last; says whether it did. */
  draw(dt: number): boolean {
    const { all, orbit, camera, layer } = this;
    const moved = orbit.step(dt);
    const l = all.uLayer.value;
    const [r, s, p] = LAYERS[layer];
    if (Math.abs(l.x - r) + Math.abs(l.y - s) + Math.abs(l.z - p) > 0.004) { l.set(ease(l.x, r, dt, 10), ease(l.y, s, dt, 10), ease(l.z, p, dt, 10)); this.dirty = true; } else l.set(r, s, p);
    if (!moved && !this.dirty) return false;
    this.dirty = false;
    camera.position.set(orbit.eye.x, orbit.eye.y, orbit.eye.z);
    camera.up.set(orbit.up.x, orbit.up.y, orbit.up.z);
    camera.lookAt(0, 0, 0);
    all.uEye.value.copy(camera.position);
    all.uRight.value.set(orbit.right.x, orbit.right.y, orbit.right.z);
    all.uDeg.value = orbit.degreesPerPixel;
    this.town.value = l.x;
    if (this.towns) this.towns.visible = l.x > 0.05;
    if (this.people) this.people.visible = l.z > 0.5;
    if (this.over) this.over.visible = all.uHover.value > NONE || all.uPicked.value > NONE;
    this.names?.place(orbit, l.z > 0.5);
    this.renderer.render(this.scene, camera);
    this.cost.calls = this.renderer.info.render.calls;
    this.cost.triangles = this.renderer.info.render.triangles;
    return true;
  }
  dispose(): void {
    this.disposed = true;
    this.names?.dispose();
    for (const m of this.made) m.dispose();
    this.renderer.dispose();
  }
}
const LAYERS: Readonly<Record<Layer, readonly [number, number, number]>> = { relief: [1, 0, 0], seats: [0, 1, 0], people: [0, 0, 1] };
