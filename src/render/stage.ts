// The camera's film: what is drawn, in which order, and how it is printed. The
// scene goes to a target with depth, the corners are darkened from that depth,
// and one last pass sets the tones the way ink would.
import {
  BufferAttribute, BufferGeometry, Camera, Color, DepthTexture, HalfFloatType, LessEqualCompare, LinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter,
  NoBlending, OrthographicCamera, PerspectiveCamera, RedFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, type Texture,
} from 'three';
import { eyeOf, LENS, type Pose } from './camera';
import { createLight, type Light } from './light';

const SHADOW = 2048;
const AO_VERTEX = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** What a frame cost, for the measuring page. */
export interface Cost { calls: number; triangles: number }

/** One sun, two maps: a fine one round what is looked at and a wide one behind it. */
class ShadowMap {
  readonly camera = new OrthographicCamera();
  readonly target: WebGLRenderTarget;
  /** Middle and radius on the land of what it covers. */
  readonly at = new Vector3();
  radius = 0;
  texel = 1;
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor() {
    this.camera.matrixWorldAutoUpdate = false;
    const depth = new DepthTexture(SHADOW, SHADOW, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = LinearFilter;
    depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(SHADOW, SHADOW, { format: RedFormat, type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: depth, generateMipmaps: false });
  }
  /** Fits the map round a disc of land. Sizes go in steps and the middle by whole texels, so that edges do not crawl. */
  fit(x: number, z: number, wanted: number, sun: Vector3, from: Matrix4): void {
    const radius = 1.18 ** Math.ceil(Math.log(wanted) / Math.log(1.18));
    this.radius = radius;
    const half = radius * sun.y + Math.min(60, radius * 0.4);
    this.right.set(-sun.z, 0, sun.x).normalize();
    this.up.crossVectors(sun, this.right).normalize();
    const tx = (2 * radius) / SHADOW;
    const ty = (2 * half) / SHADOW;
    this.at.set(x, 0, z);
    const a = Math.round(this.at.dot(this.right) / tx) * tx;
    const b = Math.round(this.at.dot(this.up) / ty) * ty;
    const c = this.at.dot(sun);
    const reach = radius * Math.hypot(sun.x, sun.z) + 160;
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
  dispose(): void { this.target.dispose(); this.target.depthTexture?.dispose(); }
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly light: Light;
  /** What is seen, and what only throws its shadow. */
  readonly scene = new Scene();
  readonly shades = [new Scene(), new Scene()] as const;
  readonly camera = new PerspectiveCamera(LENS, 1, 1, 40000);
  readonly shadows = [new ShadowMap(), new ShadowMap()] as const;
  /** Width of a pixel at a distance of one metre. */
  readonly pixel = { value: 0.001 };
  readonly cost: Cost = { calls: 0, triangles: 0 };
  width = 1;
  height = 1;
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
    this.renderer.setClearColor(new Color(0, 0, 0), 1);
    this.light = createLight(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    for (const s of [this.scene, ...this.shades, this.flat]) s.matrixWorldAutoUpdate = false;
    const [near, wide] = this.shadows;
    const u = this.light.uniforms;
    (u.uShadow0 as { value: Texture | null }).value = near.target.depthTexture;
    (u.uShadow1 as { value: Texture | null }).value = wide.target.depthTexture;
    (u.uShadowSize as { value: number }).value = SHADOW;
    this.cornerPass = new ShaderMaterial({
      name: 'corners', depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: AO_VERTEX,
      uniforms: { uDepth: { value: null }, uBack: { value: new Matrix4() }, uRange: { value: new Vector2() }, uScale: { value: new Vector2() }, uTexel: { value: new Vector2() } },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uDepth; uniform mat4 uBack; uniform vec2 uRange; uniform vec2 uScale; uniform vec2 uTexel;
        float away(vec2 uv) { float d = texture2D(uDepth, uv).r * 2.0 - 1.0; return 2.0 * uRange.x * uRange.y / (uRange.y + uRange.x - d * (uRange.y - uRange.x)); }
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
          for (int i = 0; i < 12; i++) {
            float f = (float(i) + 0.5) / 12.0;
            float a = turn + float(i) * 2.39996;
            vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * radius / z * uScale;
            vec3 d = point(uv + o) - p;
            float len = length(d);
            sum += max(dot(d / max(len, 0.0001), n) - 0.06, 0.0) * (1.0 - smoothstep(radius * 0.8, radius * 2.2, len));
          }
          gl_FragColor = vec4(clamp(1.0 - sum / 12.0 * 2.1, 0.0, 1.0));
        }`,
    });
    this.printPass = new ShaderMaterial({
      name: 'print', depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: AO_VERTEX,
      uniforms: { uFilm: { value: null }, uCorners: { value: null }, uTexel: { value: new Vector2() }, uTurn: { value: 0 } },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uFilm; uniform sampler2D uCorners; uniform vec2 uTexel; uniform float uTurn;
        vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
          vec3 c = texture2D(uFilm, vUv).rgb;
          float ao = 0.0;
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) ao += texture2D(uCorners, vUv + (vec2(float(x), float(y)) - 1.5) * uTexel).r;
          ao /= 16.0;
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
    // Beyond one and a half the eye gains little here and the GPU loses much.
    const r = Math.min(ratio, 1.5);
    this.renderer.setPixelRatio(r);
    this.renderer.setSize(this.width, this.height, false);
    const w = Math.floor(this.width * r);
    const h = Math.floor(this.height * r);
    this.film?.depthTexture?.dispose();
    this.film?.dispose();
    this.corners?.dispose();
    this.film = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(w, h, UnsignedIntType), generateMipmaps: false });
    this.corners = new WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { format: RedFormat, type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
    this.camera.aspect = this.width / this.height;
  }

  /** Points the camera. `shift` moves the middle of the picture, in CSS pixels, into the part no panel covers. */
  aim(pose: Pose, shiftX: number, shiftY: number): void {
    const e = eyeOf(pose);
    this.camera.position.set(e.x, e.y, e.z);
    this.camera.up.set(0, 1, 0);
    if (pose.slant > 80) this.camera.up.set(Math.sin((pose.heading * Math.PI) / 180), 0, -Math.cos((pose.heading * Math.PI) / 180));
    this.camera.lookAt(this.target.set(pose.at.x, 0, pose.at.z));
    this.camera.near = Math.max(0.6, pose.distance * 0.06);
    this.camera.far = 24000 + pose.distance * 3;
    if (shiftX !== 0 || shiftY !== 0) this.camera.setViewOffset(this.width, this.height, -shiftX, -shiftY, this.width, this.height);
    else if (this.camera.view) this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.pixel.value = (2 * Math.tan((LENS * Math.PI) / 360)) / this.height;
    const u = this.light.uniforms;
    (u.uEye?.value as Vector3).copy(this.camera.position);
    const sun = u.uSun?.value as Vector3;
    const a = (pose.heading * Math.PI) / 180;
    const wide = Math.max(1, this.camera.aspect / 1.6);
    const d = Math.min(pose.distance, 9000);
    this.shadows[0].fit(pose.at.x + Math.sin(a) * d * 0.08, pose.at.z - Math.cos(a) * d * 0.08, d * 0.56 * wide, sun, u.uShadowFrom0?.value as Matrix4);
    this.shadows[1].fit(pose.at.x + Math.sin(a) * d * 1.3, pose.at.z - Math.cos(a) * d * 1.3, d * 2.2 * wide, sun, u.uShadowFrom1?.value as Matrix4);
    (u.uShadowTexel?.value as Vector2).set(this.shadows[0].texel, this.shadows[1].texel);
  }

  /** Draws one frame. */
  draw(): void {
    const { film, corners, renderer } = this;
    if (!film || !corners) return;
    renderer.info.reset();
    for (const i of [0, 1] as const) {
      const s = this.shadows[i];
      renderer.setRenderTarget(s.target);
      renderer.clear(true, true, false);
      renderer.render(this.shades[i], s.camera);
    }
    renderer.setRenderTarget(film);
    renderer.render(this.scene, this.camera);

    const c = this.cornerPass.uniforms;
    (c.uDepth as { value: Texture | null }).value = film.depthTexture;
    (c.uBack?.value as Matrix4).copy(this.camera.projectionMatrixInverse);
    (c.uRange?.value as Vector2).set(this.camera.near, this.camera.far);
    const t = Math.tan((LENS * Math.PI) / 360);
    (c.uScale?.value as Vector2).set(0.5 / (t * this.camera.aspect), 0.5 / t);
    (c.uTexel?.value as Vector2).set(1 / film.width, 1 / film.height);
    this.screen.material = this.cornerPass;
    renderer.setRenderTarget(corners);
    renderer.render(this.flat, this.flatCamera);

    const p = this.printPass.uniforms;
    (p.uFilm as { value: Texture | null }).value = film.texture;
    (p.uCorners as { value: Texture | null }).value = corners.texture;
    (p.uTexel?.value as Vector2).set(1 / corners.width, 1 / corners.height);
    this.screen.material = this.printPass;
    renderer.setRenderTarget(null);
    renderer.render(this.flat, this.flatCamera);
    this.cost.calls = renderer.info.render.calls;
    this.cost.triangles = renderer.info.render.triangles;
  }

  dispose(): void {
    this.film?.depthTexture?.dispose();
    this.film?.dispose();
    this.corners?.dispose();
    for (const s of this.shadows) s.dispose();
    this.screen.geometry.dispose();
    this.cornerPass.dispose();
    this.printPass.dispose();
    this.light.dispose();
    this.renderer.dispose();
  }
}
