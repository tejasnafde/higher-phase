// How long the graphics card works at a picture, through EXT_disjoint_timer_query_webgl2. One picture in 32 is asked
// about, and the answer comes some frames later. This is the dear part of the monitor, so only test versions have it. Where there is no such extension, nothing is asked and nothing said.
import type { Ring } from './figures';

const EVERY = 32;
const AT_ONCE = 4;

export class Card {
  name = 'unknown';
  /** Whether the time can be had here. */
  timed = false;
  private gl: WebGL2RenderingContext | null = null;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
  private readonly free: WebGLQuery[] = [];
  private readonly asked: WebGLQuery[] = [];
  private running: WebGLQuery | null = null;
  private frames = 0;

  constructor(private readonly ring: Ring) {}

  /** Only once the game has made the context: whoever asks first decides what kind it is. */
  open(canvas: HTMLCanvasElement): void {
    const gl = (this.gl = canvas.getContext('webgl2'));
    this.free.length = this.asked.length = 0;
    this.running = null;
    if (!gl) return;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext;
    this.timed = this.ext !== null;
    if (this.ext) for (let i = 0; i < AT_ONCE; i++) this.free.push(gl.createQuery()!);
  }
  lost(): void { this.ext = null; this.running = null; }

  begin(): void {
    if (!this.ext || !this.gl) return;
    this.frames += 1;
    if (this.frames % EVERY !== 0) return;
    this.hear(this.gl, this.ext);
    this.running = this.free.pop() ?? null;
    if (this.running) this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.running);
  }
  /** `drew` is false when the map left this frame out: then there is nothing to time. */
  end(drew: boolean): void {
    if (!this.running || !this.ext || !this.gl) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    (drew ? this.asked : this.free).push(this.running);
    this.running = null;
  }
  private hear(gl: WebGL2RenderingContext, ext: NonNullable<typeof this.ext>): void {
    const first = this.asked[0];
    if (!first || !gl.getQueryParameter(first, gl.QUERY_RESULT_AVAILABLE)) return;
    // The card was interrupted, for example by a change of its clock: the figure means nothing.
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.ring.add(Number(gl.getQueryParameter(first, gl.QUERY_RESULT)) / 1e6);
    this.asked.shift();
    this.free.push(first);
  }
}
