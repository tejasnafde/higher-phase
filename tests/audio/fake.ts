// Just enough of an AudioContext to run the audio in Node. It makes no sound; it
// writes down what was started and when.

class FakeParam {
  value = 0;
  setValueAtTime = (): this => this;
  linearRampToValueAtTime = (): this => this;
  exponentialRampToValueAtTime = (): this => this;
  setTargetAtTime = (): this => this;
  cancelScheduledValues = (): this => this;
}

class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  Q = new FakeParam();
  type = '';
  pan = new FakeParam();
  playbackRate = new FakeParam();
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  buffer: unknown = null;
  curve: unknown = null;
  loop = false;
  normalize = true;
  onended: (() => void) | null = null;
  constructor(private readonly ctx: FakeContext) {}
  connect = <T>(to: T): T => to;
  disconnect(): void {}
  start(when = 0): void {
    this.ctx.started.push({ when, now: this.ctx.currentTime });
  }
  stop(): void {}
}

export class FakeContext {
  currentTime = 0;
  sampleRate = 44100;
  state: AudioContextState = 'suspended';
  destination = {};
  readonly started: { when: number; now: number }[] = [];
  advance(dt: number): void {
    this.currentTime += dt;
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { length, sampleRate, duration: length / sampleRate, getChannelData: (c: number) => data[c] };
  }
  private node = (): FakeNode => new FakeNode(this);
  createGain = this.node;
  createStereoPanner = this.node;
  createBufferSource = this.node;
  createWaveShaper = this.node;
  createDynamicsCompressor = this.node;
  createConvolver = this.node;
  createBiquadFilter = this.node;
}
