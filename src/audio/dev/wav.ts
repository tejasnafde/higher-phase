/** Sixteen-bit WAV, so that the browser's own player can wind it back and forth. */
export function wav(buffer: AudioBuffer, gain = 1): Blob {
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const word = (at: number, text: string): void => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  const sample = (v: number): number => Math.max(-1, Math.min(1, v * gain)) * 32767;
  word(0, 'RIFF');
  view.setUint32(4, 36 + left.length * 4, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, sample(left[i]!), true);
    view.setInt16(46 + i * 4, sample(right[i]!), true);
  }
  return new Blob([view], { type: 'audio/wav' });
}
