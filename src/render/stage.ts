// The camera's film: what is drawn, in which order, and how it is printed. The
// scene goes to a target with depth, the corners are darkened from that depth,
// and one last pass sets the tones the way ink would.
import {
  BufferAttribute, BufferGeometry, Camera, Color, DepthTexture, Group, LessEqualCompare, LinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter,
  NoBlending, OrthographicCamera, PerspectiveCamera, RedFormat, RGBFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedInt101111Type, UnsignedIntType, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, type InstancedBufferGeometry, type InstancedMesh, type LineSegments, type Texture, type Vector4,
} from 'three';
import { eyeOf, LENS, type Pose } from './camera';
import { followFold, type Fold } from './fold';
import { Heights } from './heights';
import { Lamps } from './lamps';
import { createLight, type Light } from './light';
import { GRADES, Pace } from './pace';
import type { RenderQuality } from '../shared/render';

/** Above this distance people and carts are too small for their shadows to be seen to move. */
export const MOVERS_SEEN = 650;
/** The shadow of a great rotor is seen to turn from much further. */
const ROTORS_SEEN = 2600;
const AO_VERTEX = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** What a frame cost, for the measuring page. */
export interface Cost { calls: number; triangles: number }

function shadowTarget(size: number): WebGLRenderTarget {
  const depth = new DepthTexture(size, size, UnsignedIntType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  return new WebGLRenderTarget(size, size, { format: RedFormat, type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: depth, generateMipmaps: false });
}

/**
 * One sun, two maps: a fine one round what is looked at and a wide one behind it. A map covers more than is asked
 * for, and is drawn again only when what is asked for leaves it.
 */
export class ShadowMap {
  readonly camera = new OrthographicCamera();
  target: WebGLRenderTarget;
  /** Middle and radius on the land of what it covers. */
  readonly at = new Vector3();
  radius = 0;
  texel = 1;
  /** To be drawn again in this frame. */
  stale = true;
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly spot = new Vector3();
  private readonly bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor(private size: number) {
    this.camera.matrixWorldAutoUpdate = false;
    this.target = shadowTarget(size);
  }
  resize(size: number): void {
    if (size === this.size) return;
    this.dispose();
    this.size = size;
    this.target = shadowTarget(size);
    this.radius = 0;
    this.stale = true;
  }
  /** Covers a disc of land. The middle goes by whole texels, so that edges do not crawl. */
  fit(x: number, z: number, wanted: number, sun: Vector3, from: Matrix4, y = 0, hills = 0): void {
    this.right.set(-sun.z, 0, sun.x).normalize();
    this.up.crossVectors(sun, this.right).normalize();
    this.spot.set(x, y, z);
    // By the land and not by the map: along the sun's way the map reaches far, but what throws the shadows was picked by the disc.
    const held = Math.hypot(x - this.at.x, z - this.at.z) + Math.abs(y - this.at.y) * 0.8 + wanted <= this.radius;
    if (held && this.radius < wanted * 1.75) return;
    this.stale = true;
    const radius = wanted * 1.22;
    this.radius = radius;
    // What stands high reaches further up the map than the land it stands on.
    const rise = Math.min(hills, radius * 0.6);
    const half = radius * sun.y + Math.max(Math.min(60, radius * 0.4), rise * Math.hypot(sun.x, sun.z));
    const tx = (2 * radius) / this.size;
    const ty = (2 * half) / this.size;
    this.at.copy(this.spot);
    const a = Math.round(this.spot.dot(this.right) / tx) * tx;
    const b = Math.round(this.spot.dot(this.up) / ty) * ty;
    const c = this.at.dot(sun);
    const reach = radius * Math.hypot(sun.x, sun.z) + 160 + rise;
    this.camera.left = -radius;
    this.camera.right = radius;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.near = 0;
    this.camera.far = reach * 2;
    this.camera.position.set(0, 0, 0).addScaledVector(this.right, a).addScaledVector(this.up, b).addScaledVector(sun, c + reach);
    this.camera.matrixWorld.makeBasis(this.right, this.up, sun).setPosition(this.camera.position);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.camera.updateProjectionMatrix();
    from.copy(this.bias).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse);
    this.texel = tx;
  }
  dispose(): void { this.target.depthTexture?.dispose(); this.target.dispose(); }
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly light: Light;
  /** What is seen, and what only throws its shadow. */
  readonly scene = new Scene();
  /** The land, all that stands on it and the sky over it. */
  readonly ground = new Group();
  readonly shades = [new Scene(), new Scene()] as const;
  /** What walks and drives throws its shadow apart from what stands still. */
  readonly movers = new Scene();
  /** How many sorts of great rotors there are. */
  rotors = 0;
  readonly camera = new PerspectiveCamera(LENS, 1, 1, 40000);
  readonly shadows = [new ShadowMap(GRADES.medium.shadow), new ShadowMap(GRADES.medium.shadow)] as const;
  /** The land of grounds that have hills. */
  readonly heights = new Heights();
  /** The light of lamps on each ground, while they burn. */
  readonly lamps: Lamps;
  /** Where the folded line lies on the Earth; null when it lies nowhere. */
  fold: Fold | null = null;
  setFold(fold: Fold | null): void {
    this.fold = fold;
    const { uAnchors, uLean, uHomes } = this.light.uniforms;
    (uAnchors?.value as Vector4[]).forEach((v, i) => { const a = fold?.anchors[i]; if (a) v.set(a.x, a.z, a.wx, a.wz); else v.set(0, 0, 0, 0); });
    (uLean?.value as Vector3[]).forEach((v, i) => { v.fromArray(fold ? (i === 0 ? fold.lean.x : fold.lean.z) : [0, 0, 0]); });
    (uHomes?.value as Vector2[]).forEach((v, i) => { const h = fold?.homes[i]; v.set(h?.x ?? 1e9, h?.z ?? 1e9); });
    (this.light.uniforms.uFold?.value as Vector4).set(fold?.radius ?? 1e6, 0, 0, 0);
  }
  /** Opens it out as far as the height of the camera asks. */
  unfold(distance: number): void {
    if (!this.fold) return;
    followFold(this.fold, distance);
    (this.light.uniforms.uFold?.value as Vector4).set(this.fold.radius, this.fold.open, this.fold.bend, this.fold.night);
  }
  /** Width of a pixel at a distance of one metre. */
  readonly pixel = { value: 0.001 };
  readonly cost: Cost = { calls: 0, triangles: 0 };
  /** Which of the sun's maps were drawn in this frame, one bit for each: for the bench. */
  redrawn = 0;
  /** Parts of the work the bench leaves out, to see what they cost. */
  readonly without = new Set<string>();
  width = 1;
  height = 1;
  /** Metres from the eye to what it looks at. */
  distance = 1;
  readonly pace = new Pace();
  /** The grade it draws at, which can be lower than the one that was picked. */
  quality: RenderQuality = 'medium';
  picked: RenderQuality = 'medium';
  private ratio = 1;
  private live: WebGLRenderTarget | null = null;
  private held = false;
  private film: WebGLRenderTarget | null = null;
  private corners: WebGLRenderTarget | null = null;
  private readonly flat = new Scene();
  private readonly flatCamera = new Camera();
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly cornerPass: ShaderMaterial;
  private readonly printPass: ShaderMaterial;
  private readonly target = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.renderer.autoClear = false;
    this.renderer.setClearColor(new Color(0, 0, 0), 1);
    this.light = createLight(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    Object.assign(this.light.uniforms, this.heights.uniforms);
    this.lamps = new Lamps(this.light.uniforms);
    for (const s of [this.scene, ...this.shades, this.movers, this.flat]) s.matrixWorldAutoUpdate = false;
    this.scene.add(this.ground);
    this.cornerPass = new ShaderMaterial({
      name: 'corners', depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: AO_VERTEX,
      uniforms: { uDepth: { value: null }, uBack: { value: new Matrix4() }, uRange: { value: new Vector2() }, uScale: { value: new Vector2() }, uTexel: { value: new Vector2() }, uShare: { value: new Vector2() } },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uDepth; uniform mat4 uBack; uniform vec2 uRange; uniform vec2 uScale; uniform vec2 uTexel; uniform vec2 uShare;
        float away(vec2 uv) { float d = textureLod(uDepth, clamp(uv, 0.0, 1.0) * uShare, 0.0).r * 2.0 - 1.0; return 2.0 * uRange.x * uRange.y / (uRange.y + uRange.x - d * (uRange.y - uRange.x)); }
        vec3 point(vec2 uv) { float z = away(uv); vec4 p = uBack * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return p.xyz / -p.z * z; }
        void main() {
          // From the middle of a pixel of the full picture; between two, neighbours fall together and draw lines.
          vec2 uv = (floor(vUv / uTexel) + 0.5) * uTexel;
          vec3 p = point(uv);
          float z = -p.z;
          if (z > uRange.y * 0.5) { gl_FragColor = vec4(1.0); return; }
          vec3 r = point(uv + vec2(uTexel.x, 0.0)) - p, l = p - point(uv - vec2(uTexel.x, 0.0));
          vec3 t = point(uv + vec2(0.0, uTexel.y)) - p, b = p - point(uv - vec2(0.0, uTexel.y));
          vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
          // A corner of a room near by, the foot of a tree from the air.
          float radius = clamp(z * 0.014, 0.5, 16.0);
          float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
          float sum = 0.0;
          for (int i = 0; i < 10; i++) {
            float f = (float(i) + 0.5) / 10.0;
            float a = turn + float(i) * 2.39996;
            vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * radius / z * uScale;
            vec3 d = point(uv + o) - p;
            float len = length(d);
            sum += max(dot(d / max(len, 0.0001), n) - 0.06, 0.0) * (1.0 - smoothstep(radius * 0.8, radius * 2.2, len));
          }
          gl_FragColor = vec4(clamp(1.0 - sum / 10.0 * 2.1, 0.0, 1.0));
        }`,
    });
    this.printPass = new ShaderMaterial({
      name: 'print', depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: AO_VERTEX,
      uniforms: { uFilm: { value: null }, uCorners: { value: null }, uTexel: { value: new Vector2() }, uTurn: { value: 0 }, uShare: { value: new Vector2() }, uCorner: { value: 1 } },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uFilm; uniform sampler2D uCorners; uniform vec2 uTexel; uniform float uTurn; uniform vec2 uShare; uniform float uCorner;
        vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
          // Only a part of the film is used when frames ran over.
          vec2 at = vUv * uShare;
          vec3 c = texture2D(uFilm, at).rgb;
          float ao = 1.0;
          if (uCorner > 0.5) {
            // Four taps between texels average four by four of them.
            vec2 most = uShare - uTexel * 1.5;
            ao = 0.25 * (texture2D(uCorners, min(at + uTexel, most)).r + texture2D(uCorners, min(at - uTexel, most)).r
              + texture2D(uCorners, min(at + vec2(uTexel.x, -uTexel.y), most)).r + texture2D(uCorners, min(at + vec2(-uTexel.x, uTexel.y), most)).r);
          }
          float bright = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c *= mix(ao, 1.0, smoothstep(0.7, 2.6, bright) * 0.6);
          c = film(c * 0.66);
          // Ink in the shadows, paper in the lights.
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, 0.93);
          c = mix(c, c * vec3(0.9, 0.99, 1.1) + vec3(0.002, 0.004, 0.007), (1.0 - smoothstep(0.0, 0.32, l)) * 0.7);
          c = mix(c, c * vec3(1.02, 1.0, 0.955), smoothstep(0.4, 1.0, l));
          c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
          vec2 e = vUv - 0.5;
          c *= 1.0 - dot(e, e) * 0.22;
          float grain = fract(sin(dot(gl_FragCoord.xy + uTurn, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          c += grain * 0.018;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.screen = new Mesh(g, this.cornerPass);
    this.screen.frustumCulled = false;
    this.flat.add(this.screen);
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.ratio = ratio;
    this.expose();
  }
  setQuality(level: RenderQuality): void {
    if (level === this.picked && this.film) return;
    this.picked = level;
    this.quality = level;
    this.pace.reset();
    this.expose();
  }
  private sunlit = true;
  /** The sun's maps are as they are now and hold nothing: what stands without shadows reads as lit. */
  private bare = false;
  /** Milliseconds that a picture takes longer than at sixty a second because the player wants fewer. */
  private slack = 0;
  setDetail({ shadows, fps }: { shadows: boolean; fps: number }): void {
    this.slack = fps > 0 ? Math.max(0, 1000 / fps - 1000 / 60) : 0;
    if (shadows === this.sunlit) return;
    this.sunlit = shadows;
    this.bare = false;
    for (const s of this.shadows) s.stale = true;
  }
  /** Draws at a grade for a while without anybody having picked it: to have it ready. */
  tryAt(level: RenderQuality): void { this.quality = level; this.expose(); }
  /** Gives the sun's maps something to be read from before the first picture: a shader that reads a map which is not there yet is not drawn at all. */
  prime(): void {
    for (const t of [this.shadows[0].target, this.shadows[1].target, this.live]) { this.renderer.setRenderTarget(t); this.renderer.clear(true, true, false); }
    this.renderer.setRenderTarget(null);
    (this.light.uniforms.uShadow0 as { value: Texture | null }).value = this.shadows[0].target.depthTexture;
  }
  /** Waits until the GPU has done all it was given. */
  finish(): void {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  /** Pictures that may be with the GPU at once. The bench changes it to see what it costs. */
  ahead = 3;
  /** Pictures handed over that the GPU has not finished, the oldest first. */
  private readonly under: WebGLSync[] = [];
  /** Pictures drawn since the start, for the bench: a frame in which the GPU was behind draws none. */
  drawn = 0;
  /**
   * The GPU has as many pictures as it may have. A browser goes on taking them, hundreds if it is let, and each new one
   * is shown only when all before it are done: a cheap place would leave its queue to the next, dear one.
   */
  get behind(): boolean {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    let first = this.under[0];
    while (first && gl.clientWaitSync(first, 0, 0) !== gl.TIMEOUT_EXPIRED) {
      gl.deleteSync(first);
      this.under.shift();
      first = this.under[0];
    }
    return this.under.length >= this.ahead;
  }
  /** Marks the end of a picture, to see later whether the GPU has come that far. */
  private mark(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) this.under.push(sync);
    gl.flush();
    this.drawn += 1;
    // The desktop shell counts pictures by this for its log.
    this.renderer.domElement.dataset.drawn = String(this.drawn);
  }
  /** The canvas was emptied, so a picture has to follow in this frame whatever the GPU is at. */
  emptied = false;
  /** Takes the time of a frame. What is too slow at medium with the fewest pixels goes on at low, until the player picks a grade again: to and fro would be worse than either. */
  keep(ms: number): void {
    this.pace.feed(Math.max(1, ms - this.slack));
    if (this.quality !== 'medium' || !this.pace.beaten) return;
    this.quality = 'low';
    this.pace.reset();
    this.expose();
  }
  /** Makes the film for the size and the grade. The film keeps its size while the pace changes; only less of it is used. */
  private expose(): void {
    const grade = GRADES[this.quality];
    const r = Math.min(this.ratio, grade.ratio);
    // The canvas goes by the grade that was picked. When the pace goes to low by itself only the film gets smaller and the last pass draws it larger: to resize a canvas can stop the picture.
    const shown = Math.min(this.ratio, GRADES[this.picked].ratio);
    const { domElement: canvas } = this.renderer;
    if (this.renderer.getPixelRatio() !== shown || canvas.width !== Math.floor(this.width * shown) || canvas.height !== Math.floor(this.height * shown)) {
      this.renderer.setPixelRatio(shown);
      this.renderer.setSize(this.width, this.height, false);
      this.emptied = true;
    }
    const w = Math.max(1, Math.floor(this.width * r));
    const h = Math.max(1, Math.floor(this.height * r));
    this.film?.depthTexture?.dispose();
    this.film?.dispose();
    this.corners?.dispose();
    // Eleven, eleven and ten bits: half the memory of half floats, and memory is what a pixel costs here.
    this.film = new WebGLRenderTarget(w, h, { format: RGBFormat, type: UnsignedInt101111Type, samples: grade.samples, depthTexture: new DepthTexture(w, h, UnsignedIntType), generateMipmaps: false });
    this.film.scissorTest = true;
    this.corners = new WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { format: RedFormat, type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
    this.corners.scissorTest = true;
    for (const s of this.shadows) s.resize(grade.shadow);
    this.live?.depthTexture?.dispose();
    this.live?.dispose();
    this.live = shadowTarget(grade.shadow);
    this.bare = false;
    this.held = false;
    const u = this.light.uniforms;
    (u.uShadow1 as { value: Texture | null }).value = this.shadows[1].target.depthTexture;
    (u.uShadowSize as { value: number }).value = grade.shadow;
    (u.uSpare as { value: number }).value = grade.spare ? 1 : 0;
    this.camera.aspect = this.width / this.height;
  }

  /** How high the land lies round what is looked at, evened out so that the eye does not hop over every bank. */
  lift(pose: Pick<Pose, 'at' | 'distance'>): number {
    const { heights } = this;
    if (!heights.any) return 0;
    const r = Math.min(400, pose.distance * 0.14);
    let sum = heights.at(pose.at.x, pose.at.z) * 2;
    for (let k = 0; k < 8; k += 1) sum += heights.at(pose.at.x + Math.cos((k * Math.PI) / 4) * r, pose.at.z + Math.sin((k * Math.PI) / 4) * r);
    return sum / 10;
  }
  /** Points the camera. `shift` moves the middle of the picture, in CSS pixels, into the part no panel covers. */
  aim(pose: Pose, shiftX: number, shiftY: number): void {
    this.distance = pose.distance;
    const e = eyeOf(pose);
    const lift = this.lift(pose);
    this.camera.position.set(e.x, e.y + lift, e.z);
    this.camera.up.set(0, 1, 0);
    if (pose.slant > 80) this.camera.up.set(Math.sin((pose.heading * Math.PI) / 180), 0, -Math.cos((pose.heading * Math.PI) / 180));
    this.camera.lookAt(this.target.set(pose.at.x, lift, pose.at.z));
    this.camera.near = Math.max(0.6, pose.distance * 0.06);
    this.camera.far = 24000 + pose.distance * 3;
    if (shiftX !== 0 || shiftY !== 0) this.camera.setViewOffset(this.width, this.height, -shiftX, -shiftY, this.width, this.height);
    else if (this.camera.view) this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.pixel.value = (2 * Math.tan((LENS * Math.PI) / 360)) / this.height;
    const u = this.light.uniforms;
    (u.uEye?.value as Vector3).copy(this.camera.position);
    this.lamps.see(pose.at.x, pose.at.z);
    const sun = u.uSun?.value as Vector3;
    const a = (pose.heading * Math.PI) / 180;
    const wide = Math.max(1, this.camera.aspect / 1.6);
    const d = Math.min(pose.distance, 9000);
    const [near, broad] = this.shadows;
    const hills = this.heights.any ? this.heights.top : 0;
    near.fit(pose.at.x + Math.sin(a) * d * 0.08, pose.at.z - Math.cos(a) * d * 0.08, d * 0.56 * wide, sun, u.uShadowFrom0?.value as Matrix4, lift, hills);
    // Not both in one frame, if it can wait for one.
    if (near.stale && !this.held && broad.radius > 0) this.held = true;
    else {
      this.held = false;
      broad.fit(pose.at.x + Math.sin(a) * d * 1.3, pose.at.z - Math.cos(a) * d * 1.3, d * 2.2 * wide, sun, u.uShadowFrom1?.value as Matrix4, lift, hills);
    }
    (u.uShadowTexel?.value as Vector2).set(near.texel, broad.texel);
  }

  /** The sun's maps. What stands still is kept; what moves is drawn over a copy of it. */
  private castShadows(): void {
    const { renderer, live } = this;
    this.redrawn = 0;
    if (!live) return;
    for (const i of [0, 1] as const) {
      const s = this.shadows[i];
      if (!s.stale) continue;
      s.stale = false;
      this.redrawn |= i + 1;
      renderer.setRenderTarget(s.target);
      renderer.clear(true, true, false);
      renderer.render(this.shades[i], s.camera);
    }
    const near = this.shadows[0];
    const slot = this.light.uniforms.uShadow0 as { value: Texture | null };
    slot.value = near.target.depthTexture;
    if (this.distance > (this.rotors > 0 ? ROTORS_SEEN : MOVERS_SEEN)) return;
    renderer.setRenderTarget(live);
    renderer.clear(true, true, false);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const frameOf = (t: WebGLRenderTarget): WebGLFramebuffer => (renderer.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, frameOf(near.target));
    renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frameOf(live));
    gl.blitFramebuffer(0, 0, live.width, live.height, 0, 0, live.width, live.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    renderer.setRenderTarget(null);
    renderer.setRenderTarget(live);
    renderer.render(this.movers, near.camera);
    slot.value = live.depthTexture;
  }

  /** What has been handed to the GPU already. */
  private readonly warmed = new WeakSet<object>();
  /** Shaders are on their way, and nothing can be done until the driver has them. */
  waiting = false;
  /**
   * Hands everything that stands on the stage, seen or not, to the GPU before it is needed: shaders are made beside the
   * frames, then buffers go over a few at a time, each drawn once into a corner nobody sees. Without this the first look
   * at a new place stops the picture.
   */
  *warm(): Generator<void> {
    if (!this.film) return;
    const { renderer } = this;
    const scenes: readonly (readonly [Scene, Camera])[] = [[this.scene, this.camera], [this.shades[0], this.shadows[0].camera], [this.shades[1], this.shadows[1].camera], [this.movers, this.shadows[0].camera]];
    const all: { mesh: Mesh; camera: Camera }[] = [];
    for (const [scene, camera] of scenes) scene.traverse((o) => {
      const mesh = o as Mesh;
      if ((mesh.isMesh || (o as LineSegments).isLineSegments) && !this.warmed.has(mesh) && mesh.geometry.attributes.position) all.push({ mesh, camera });
    });
    if (all.length === 0) return;
    // Shaders first, one for each sort of material. The driver makes them on threads of its own where it can.
    const sorts = new Map<string, (typeof all)[number]>();
    for (const one of all) sorts.set(`${(one.mesh.material as ShaderMaterial).uuid}${(one.mesh as InstancedMesh).isInstancedMesh === true}`, one);
    let waiting = 0;
    // The driver keeps a pipeline for each kind of target, so these are small ones of the same kinds as the real ones.
    const small = this.film.clone();
    small.setSize(4, 4);
    small.scissorTest = false;
    const shade = shadowTarget(4);
    const targetFor = (camera: Camera): WebGLRenderTarget => (camera === this.camera ? small : shade);
    for (const { mesh, camera } of sorts.values()) {
      const key = mesh.material as ShaderMaterial;
      if (this.warmed.has(key)) continue;
      this.warmed.add(key);
      const was = mesh.visible;
      mesh.visible = true;
      waiting += 1;
      const settle = (): void => { waiting -= 1; };
      // A shader is made for the kind of target it draws into, and the picture is drawn into a film first.
      renderer.setRenderTarget(targetFor(camera));
      renderer.compileAsync(mesh, camera, this.scene).then(settle, settle);
      renderer.setRenderTarget(null);
      mesh.visible = was;
      yield;
    }
    while (waiting > 0) { this.waiting = true; yield; }
    this.waiting = false;
    // Then the buffers. Each mesh is drawn by itself, so that nobody has to walk through the whole scene for it.
    for (const { mesh, camera } of all) {
      this.warmed.add(mesh);
      if (!mesh.parent) continue;
      const crowd = mesh as InstancedMesh;
      const [seen, count, culled] = [mesh.visible, crowd.count, mesh.frustumCulled];
      mesh.visible = true;
      mesh.frustumCulled = false;
      if (crowd.isInstancedMesh && count === 0) crowd.count = 1;
      // Nothing of none is drawn, and a shader is only finished when something is.
      const many = mesh.geometry as InstancedBufferGeometry;
      const none = many.isInstancedBufferGeometry && many.instanceCount === 0;
      if (none) many.instanceCount = 1;
      renderer.setRenderTarget(targetFor(camera));
      renderer.render(mesh, camera);
      renderer.setRenderTarget(null);
      mesh.visible = seen;
      mesh.frustumCulled = culled;
      if (crowd.isInstancedMesh) crowd.count = count;
      if (none) many.instanceCount = 0;
      yield;
    }
    for (const t of [small, shade]) { t.depthTexture?.dispose(); t.dispose(); }
  }

  /** Draws one frame. */
  draw(): void {
    const { film, corners, renderer } = this;
    if (!film || !corners) return;
    renderer.info.reset();
    // New maps come with every new size and grade, and one that was never written to would leave the whole map undrawn.
    if (!this.sunlit) { if (!this.bare) this.prime(); this.bare = true; }
    else if (!this.without.has('shadow')) this.castShadows();
    const share = this.pace.share;
    const w = Math.max(1, Math.round(film.width * share));
    const h = Math.max(1, Math.round(film.height * share));
    film.viewport.set(0, 0, w, h);
    film.scissor.set(0, 0, w, h);
    renderer.setRenderTarget(film);
    renderer.clear(true, true, false);
    if (this.without.size > 0) this.scene.traverse((o) => { const m = (o as Mesh).material as ShaderMaterial | undefined; if (m) o.layers.set(this.without.has(m.name) ? 1 : 0); });
    if (!this.without.has('scene')) renderer.render(this.scene, this.camera);

    const c = this.cornerPass.uniforms;
    (c.uDepth as { value: Texture | null }).value = film.depthTexture;
    (c.uBack?.value as Matrix4).copy(this.camera.projectionMatrixInverse);
    (c.uRange?.value as Vector2).set(this.camera.near, this.camera.far);
    const t = Math.tan((LENS * Math.PI) / 360);
    (c.uScale?.value as Vector2).set(0.5 / (t * this.camera.aspect), 0.5 / t);
    (c.uTexel?.value as Vector2).set(1 / w, 1 / h);
    (c.uShare?.value as Vector2).set(w / film.width, h / film.height);
    const cw = Math.max(1, Math.round(corners.width * share));
    const ch = Math.max(1, Math.round(corners.height * share));
    corners.viewport.set(0, 0, cw, ch);
    corners.scissor.set(0, 0, cw, ch);
    const darken = GRADES[this.quality].corners && !this.without.has('ao');
    this.screen.material = this.cornerPass;
    renderer.setRenderTarget(corners);
    if (darken) renderer.render(this.flat, this.flatCamera);

    const p = this.printPass.uniforms;
    (p.uFilm as { value: Texture | null }).value = film.texture;
    (p.uCorners as { value: Texture | null }).value = corners.texture;
    (p.uTexel?.value as Vector2).set(1 / corners.width, 1 / corners.height);
    (p.uShare?.value as Vector2).set(w / film.width, h / film.height);
    (p.uCorner as { value: number }).value = darken ? 1 : 0;
    this.screen.material = this.printPass;
    renderer.setRenderTarget(null);
    renderer.render(this.flat, this.flatCamera);
    this.cost.calls = renderer.info.render.calls;
    this.cost.triangles = renderer.info.render.triangles;
    this.emptied = false;
    this.mark();
  }

  dispose(): void {
    for (const s of this.under) (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(s);
    this.under.length = 0;
    this.film?.depthTexture?.dispose();
    this.film?.dispose();
    this.corners?.dispose();
    for (const s of this.shadows) s.dispose();
    this.live?.depthTexture?.dispose();
    this.live?.dispose();
    this.screen.geometry.dispose();
    this.cornerPass.dispose();
    this.printPass.dispose();
    this.light.dispose();
    this.renderer.dispose();
  }
}
