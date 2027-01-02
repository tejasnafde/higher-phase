// The map of the four places. It draws from the real ground and from what the engine says stands, runs and is being built,
// and it writes nothing back: an act goes out as a command. One scene, metres for units, and the eye always at the origin,
// so that a street in Mumbai and the whole way to the Malwa come out of the same numbers.
//
// To join it to the globe (src/render/planet/globe.ts): `eye.distance` at FURTHEST looks straight down on half a continent.
// `middle` gives the degrees under the eye, which is what the globe's own eye takes, and `look` takes degrees back.
import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, DataTexture, type InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoToneMapping, PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, SRGBColorSpace, type Texture, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderer, type IUniform } from 'three';
import type { CampaignState, Part } from '../../engine/index';
import type { RealGround } from '../../ground/real';
import { ease, LENS } from '../camera';
import { NEAR, paintCountry, readCountry, WINDOW } from './country';
import { Eye } from './eye';
import { FIELD_POINTS, MOST, NOISE, paintFields, paintNoise, paintPieces, POINTS, SEASONS, SMALL, tableOf } from './fabric';
import { degreesOf, flatOf, metresOf, METRES_A_DEGREE, MIDDLE, type Degrees, type Flat } from './frame';
import { Marks } from './marks';
import { Needs } from './needs';
import type { Hand } from './placing';
import { riversOutside } from './rivers';
import { through, TRUNKS } from './route';
import { RAIL, Traffic, Ways, type Way } from './ways';
import { AIR, LEAN } from './glsl';
import { groundMaterial } from './ground';
import { CITY, PLAIN, type Kit } from './kit';
import { Names, type Name } from './names';
import { numbers, One } from './one';
import type { Coast } from './sheet';

export { Eye } from './eye';
export type { Degrees, Flat } from './frame';

/** The map as it is, or one of two questions asked of it. */
export type Look = 'plain' | 'travel' | 'missing';

export interface Cost { calls: number; triangles: number }

export class PlaceMap {
  readonly eye = new Eye();
  readonly places: One[] = [];
  readonly cost: Cost = { calls: 0, triangles: 0 };
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(LENS, 16 / 9, 1, 1000);
  private readonly names = new Names();
  private readonly all = new Matrix4();
  private readonly country: Record<string, IUniform>;
  private readonly made: { dispose(): void }[] = [];
  private readonly tables: { blocks: DataTexture; fittings: DataTexture };
  /** What every shader shares. */
  readonly shared: Record<string, IUniform>;
  private size = 28;
  private readonly trunks: Ways;
  private readonly water: Ways;
  private readonly expresses: Traffic;
  private readonly needs: Needs;
  private readonly marks = new Marks();
  private asked: Look = 'plain';
  /** The place the player builds in, by its number. */
  private held: One | null = null;
  /** The name each place has in the engine. */
  private called = new Map<One, string>();
  private time = 0;
  private named = '';
  private warm = false;

  private constructor(canvas: HTMLCanvasElement, country: DataTexture, fine: { land: Texture; light: Texture }, readonly kit: Kit) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(new Color(AIR), 1);
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.info.autoReset = false;
    const most = this.renderer.capabilities.getMaxAnisotropy();
    const array = (data: Uint8Array, n: number, layers: number, repeat: boolean): DataArrayTexture => {
      const t = new DataArrayTexture(data, n, n, layers);
      t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = SRGBColorSpace; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, most);
      if (repeat) { t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping; }
      t.needsUpdate = true;
      return t;
    };
    const noise = new DataTexture(paintNoise(), NOISE, NOISE, RGBAFormat, UnsignedByteType);
    noise.wrapS = RepeatWrapping; noise.wrapT = RepeatWrapping; noise.magFilter = LinearFilter; noise.minFilter = LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
    this.tables = { blocks: numbers(tableOf(kit.lists, MOST), MOST * 2, kit.lists.length), fittings: numbers(tableOf(kit.fittings, SMALL), SMALL * 2, kit.lists.length) };
    this.shared = {
      uNoise: { value: noise }, uFields: { value: array(paintFields(), FIELD_POINTS, SEASONS.length, true) }, uPieces: { value: array(paintPieces(kit.lists, kit.ground, LEAN), POINTS, kit.lists.length, false) }, uCountry: { value: country }, uWindow: { value: new Vector4(...WINDOW) }, uLand: { value: fine.land }, uLight: { value: fine.light }, uNear: { value: new Vector4(...NEAR) },
      uOn: { value: new Vector3(MIDDLE.lon, MIDDLE.lat, METRES_A_DEGREE) }, uFar: { value: 1 }, uTime: { value: 0 }, uSeason: { value: 0 }, uLook: { value: new Vector2() }, uPoint: { value: 0.0005 },
    };
    this.country = { uShift: { value: new Vector3() }, uEye: { value: new Vector3() }, uCorner: { value: new Vector2() }, uGrid: { value: new Vector4(1, 1, Math.cos(0.1), Math.sin(0.1)) }, uTowns: { value: new Vector4(0.25, 0.05, 0.24, 1) }, uCity: { value: CITY.beyond }, uKnots: { value: Array.from({ length: 8 }, () => new Vector4(0, 0, 0, 0)) } };
    const g = new BufferGeometry(), F = 9_000_000;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-F, 0, -F, F, 0, -F, -F, 0, F, F, 0, F]), 3));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    const m = groundMaterial({ ...this.shared, ...this.country }, kit, false, false), sheet = new Mesh(g, m);
    sheet.frustumCulled = false; sheet.matrixAutoUpdate = false; sheet.renderOrder = 5;
    this.scene.matrixAutoUpdate = false;
    this.scene.add(sheet, this.names.mesh);
    this.water = new Ways(this.scene, { ...this.shared, ...this.country }, false, 6);
    this.trunks = new Ways(this.scene, { ...this.shared, ...this.country }, false, 7);
    this.expresses = new Traffic(this.scene, { ...this.shared, ...this.country }, false);
    this.needs = new Needs();
    this.scene.add(this.needs.mesh, this.marks.mesh);
    this.made.push(fine.land, fine.light, this.water, this.trunks, this.expresses, this.needs, this.marks);
    this.made.push(g, m, noise, country, this.tables.blocks, this.tables.fittings, this.shared.uFields!.value as DataArrayTexture, this.shared.uPieces!.value as DataArrayTexture);
  }
  /** Makes the map. The coast is that of Mumbai. The kit says what stands in a block of town (kit.ts). */
  static async open(canvas: HTMLCanvasElement, grounds: readonly RealGround[], coast: Coast, kit: Kit = PLAIN): Promise<PlaceMap> {
    const [country, fine] = await Promise.all([paintCountry(), readCountry(), document.fonts.load('700 40px "PT Sans Narrow"').catch(() => undefined)]), map = new PlaceMap(canvas, country, fine, kit);
    for (const g of grounds) map.places.push(new One(g, map.shared, map.tables, kit, map.scene, g.id === 'mumbai' ? coast : undefined));
    map.name();
    map.rail();
    map.water.show(riversOutside(map.places));
    await map.renderer.compileAsync(map.scene, map.camera);
    return map;
  }
  /** The railway between the places, by the stations it passes. */
  private rail(): void {
    const middle = (id: string): Flat | null => { const p = this.places.find((o) => o.ground.id === id), q = p?.ground.quarters.reduce((a, b) => (b.people > a.people ? b : a)); return p && q ? { x: p.site.origin.x + metresOf(q.x), z: p.site.origin.z + metresOf(q.y) } : null; };
    const ways = Object.entries(TRUNKS).flatMap(([key, t]): Way[] => { const a = middle(t.from), b = middle(t.to); return a && b ? [{ key, kind: RAIL, line: through(t.by.map(([lon, lat]) => flatOf({ lat, lon })), t.by.length > 20 ? 4 : 14), stage: 1, full: 0 }] : []; });
    this.trunks.show(ways);
    for (const p of this.places) p.rail(ways.map((w) => w.line));
    this.expresses.run(ways, 14, 30);
  }
  /** Shows what the engine says. `names` gives each place its name there. Call it after every turn and every act. */
  tell(state: CampaignState, names: Readonly<Record<string, string>>): void {
    const needs: Parameters<Needs['write']>[0][number][] = [];
    for (const p of this.places) {
      const name = names[p.ground.id];
      if (!name) continue;
      this.called.set(p, name);
      p.tell(state, name);
      for (const q of state.quarters(name)) { const at = p.quarters.find((x) => x.q === q.q)!.at; needs.push({ x: p.site.origin.x + at.x, y: p.high(at.x, at.z), z: p.site.origin.z + at.z, people: q.people, served: [...q.serves.map((s) => s.persons), q.sound].map((n) => Math.min(1, n / Math.max(1, q.people))) }); }
    }
    this.needs.write(needs);
    // A building far from everything begins a quarter, and a quarter has a name.
    const now = this.places.flatMap((p) => p.quarters.map((q) => q.name)).join('\n');
    if (now !== this.named) { this.named = now; this.name(); }
    this.season(state.round % 4);
    if (!this.warm) { this.warm = true; this.warmUp(); }
  }
  /**
   * Draws everything there is once, unseen, while the player still waits for the map. The graphics card makes ready what it
   * needs for a thing when that thing is first drawn, and that took from one to three seconds in the middle of a zoom.
   */
  private warmUp(): void {
    const was: (() => void)[] = [];
    this.marks.begin(); this.marks.cross(0, 0, 1); this.marks.end(1, 1);
    this.scene.traverse((o) => {
      const m = o as Mesh, g = m.geometry as Partial<InstancedBufferGeometry> | undefined, { visible, frustumCulled } = o;
      was.push(() => { o.visible = visible; o.frustumCulled = frustumCulled; });
      o.visible = true; o.frustumCulled = false;
      if (g?.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; was.push(() => { g.instanceCount = 0; }); }
      if (o instanceof InstancedMesh && o.count === 0) { o.count = 1; was.push(() => { o.count = 0; }); }
    });
    this.renderer.render(this.scene, this.camera);
    for (const back of was) back();
  }
  /** Shows land that must stay empty, in metres of the place. */
  keep(id: string, zones: readonly { x: number; z: number; metres: number }[]): void { this.places.find((p) => p.ground.id === id)?.keep(zones); }
  /** Asks one of the two questions, or none. */
  ask(look: Look): void { this.asked = look; }

  /** Takes a thing in the hand over a place, or lays it down with null. */
  hold(id: string, thing: Hand['thing']): void {
    for (const p of this.places) if (p.hand?.thing) { p.hand.drop(); p.show(); }
    const p = this.places.find((o) => o.ground.id === id);
    this.held = thing && p?.hand ? p : null;
    if (!this.held) return;
    this.held.hand!.hold(thing);
    this.point(this.eye.width / 2, this.eye.height / 2);
  }
  get hand(): Hand | null { return this.held?.hand ?? null; }
  /** Brings what is held under a point of the picture. */
  point(px: number, py: number): void {
    const p = this.held, at = p && this.landAt(px, py);
    if (p && at && p.hand!.point({ x: at.x - p.site.origin.x, z: at.z - p.site.origin.z })) p.show();
  }
  /** Moves it by cells, the way the eye looks, and lets the eye follow. */
  nudge(right: number, up: number): void {
    const p = this.held;
    if (!p) return;
    // Right on the picture is the nearest of the four ways on the ground.
    const turns = ((Math.round(this.eye.heading / 90) % 4) + 4) % 4, [e, n] = [[right, up], [up, -right], [-right, -up], [-up, right]][turns]!;
    p.hand!.nudge(e!, n!);
    p.show();
    const m = p.hand!.middle, out: [number, number] = [0, 0], x = p.site.origin.x + m.x, z = p.site.origin.z + m.z;
    if (!this.onPicture(x, p.high(m.x, m.z), z, out) || Math.abs(out[0] / this.eye.width - 0.5) > 0.3 || Math.abs(out[1] / this.eye.height - 0.5) > 0.28) { this.eye.to.x += (x - this.eye.to.x) * 0.35; this.eye.to.z += (z - this.eye.to.z) * 0.35; }
  }
  /** Puts it down. What comes back is an act for the engine; null says that it stays in the hand. */
  put(): Part | null { const p = this.held, part = p?.hand?.put() ?? null; p?.show(); return part; }
  /** The land under a point of the picture, on the country sheet; null above the horizon. */
  landAt(px: number, py: number): Flat | null {
    const { at } = this.eye, r = this.eye.rayAt(px, py);
    if (r.dy > -0.02) return null;
    let high = 0, x = 0, z = 0;
    // Hills lift the land towards the eye: a few looks find where the line of sight meets it.
    for (let i = 0; i < 6; i += 1) { const t = (r.y - high) / -r.dy; x = at.x + r.x + r.dx * t; z = at.z + r.z + r.dz * t; const p = this.places.find(({ site: s }) => x > s.origin.x && z > s.origin.z && x < s.origin.x + s.wide && z < s.origin.z + s.deep); high = (high + (p ? p.high(x - p.site.origin.x, z - p.site.origin.z) : 0)) / 2; }
    return { x, z };
  }
  private name(): void {
    const all: Name[] = [];
    for (const p of this.places) {
      const { origin, wide, deep } = p.site;
      for (const q of p.quarters.length > 0 ? p.quarters : p.ground.quarters.map((g) => ({ name: g.name, people: g.people, at: { x: metresOf(g.x), z: metresOf(g.y) } }))) { const { x, z } = q.at; all.push({ text: q.name, x: origin.x + x, y: p.high(x, z), z: origin.z + z, people: q.people }); }
      all.push({ text: p.ground.name, x: origin.x + wide / 2, y: 0, z: origin.z + deep / 2, people: p.ground.quarters.reduce((n, q) => n + q.people, 0) * 10, whole: true });
    }
    this.names.write(all);
  }
  resize(width: number, height: number, pixel: number): void {
    this.renderer.setPixelRatio(pixel);
    this.renderer.setSize(width, height, false);
    this.eye.width = width; this.eye.height = height;
    this.camera.aspect = width / height;
    this.size = Math.max(20, height * 0.0235);
  }
  get middle(): Degrees { return degreesOf(this.eye.at); }
  look(at: Degrees, distance: number, heading = 0, now = false): void { this.eye.look(flatOf(at), distance, heading, 0, now); }
  /** Round of the year from April, from nought to three. */
  season(k: number): void { this.shared.uSeason!.value = k; }

  draw(dt: number): void {
    const { eye, camera, shared, all } = this;
    eye.step(dt);
    const over = eye.over, d = eye.distance;
    camera.near = Math.max(4, d * 0.06); camera.far = d * 30;
    camera.updateProjectionMatrix();
    camera.position.set(over.x, over.y, over.z);
    camera.up.set(Math.sin((eye.heading * Math.PI) / 180), 0, -Math.cos((eye.heading * Math.PI) / 180));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    shared.uFar!.value = d;
    shared.uTime!.value = ((shared.uTime!.value as number) + dt) % 3600;
    (this.country.uShift!.value as Vector3).set(-eye.at.x, 0, -eye.at.z);
    (this.country.uEye!.value as Vector3).set(over.x + eye.at.x, over.y, over.z + eye.at.z);
    shared.uPoint!.value = (2 * Math.tan((LENS / 2) * (Math.PI / 180))) / eye.height;
    const look = shared.uLook!.value as Vector2, near = (now: number, to: number): number => (Math.abs(to - now) < 0.01 ? to : ease(now, to, dt, 9));
    look.set(near(look.x, this.asked === 'travel' ? 1 : 0), near(look.y, this.asked === 'missing' ? 1 : 0));
    this.time += dt;
    for (const p of this.places) { p.turn(eye.at, over, all); p.step(this.time, d); }
    this.trunks.mesh.visible = d > 6000;
    // From high up the line lies over the hills it crosses; near by they hide it.
    this.trunks.mesh.material.depthTest = d < 14_000;
    this.water.mesh.material.depthTest = d < 14_000;
    if (d > 9000) this.expresses.step(this.time * Math.max(1, d / 30_000), Math.max(1, d / 2600)); else this.expresses.mesh.visible = false;
    this.needs.place((x, y, z, out) => this.onPicture(x, y, z, out), look.y, this.size, eye.width, eye.height, d);
    this.names.place((n, out) => this.onPicture(n.x, n.y, n.z, out), this.size, eye.width, eye.height, d, dt);
    this.marks.begin();
    for (const p of this.places) { p.ask(this.asked === 'travel'); if (this.held === p || (!this.held && p.seen)) p.mark(this.marks, (x, y, z, out) => this.onPicture(x, y, z, out), this.size, this.time); }
    this.marks.end(eye.width, eye.height);
    this.renderer.info.reset();
    this.renderer.render(this.scene, camera);
    this.cost.calls = this.renderer.info.render.calls;
    this.cost.triangles = this.renderer.info.render.triangles;
  }
  /** The point of the picture where a point of the country sheet shows. False when it lies behind the eye. */
  onPicture(x: number, y: number, z: number, out: [number, number]): boolean {
    const e = this.all.elements, X = x - this.eye.at.x, Z = z - this.eye.at.z, w = e[3]! * X + e[7]! * y + e[11]! * Z + e[15]!;
    if (w <= 0) return false;
    out[0] = ((e[0]! * X + e[4]! * y + e[8]! * Z + e[12]!) / w + 1) * 0.5 * this.eye.width;
    out[1] = (1 - (e[1]! * X + e[5]! * y + e[9]! * Z + e[13]!) / w) * 0.5 * this.eye.height;
    return true;
  }
  dispose(): void { for (const p of this.places) p.dispose(); for (const m of this.made) m.dispose(); this.names.dispose(); this.renderer.dispose(); }
}
