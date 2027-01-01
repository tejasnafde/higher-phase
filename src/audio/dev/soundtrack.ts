// The owner's page for choosing the sound of the game: dev/soundtrack.html. Each piece
// is worked out when it is first asked for, and then kept.
import { PIECES } from '../sketches';
import { RATE, render, type Take } from '../sketches/render';
import type { Piece } from '../sketches/write';

/** Sixteen-bit WAV, so that the browser's own player can wind it back and forth. */
function wav(buffer: AudioBuffer): Blob {
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const word = (at: number, text: string): void => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  view.setUint32(4, 36 + left.length * 4, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, left[i]! * 32767, true);
    view.setInt16(46 + i * 4, right[i]! * 32767, true);
  }
  return new Blob([view], { type: 'audio/wav' });
}

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', name = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (name) e.className = name;
  return e;
};

const DIRECTIONS = { A: 'Steel and string', B: 'The club band', C: 'The workshop and the choir' } as const;
let stopOther: (() => void) | null = null;

function card(piece: Piece): HTMLElement {
  const root = make('article', '', 'piece');
  root.id = piece.id;
  const player = new Audio();
  const button = make('button', 'Play');
  const wind = make('input');
  Object.assign(wind, { type: 'range', min: '0', max: String(piece.seconds), step: '0.1', value: '0', disabled: true });
  wind.setAttribute('aria-label', `Place in ${piece.title}`);
  const time = make('output', clock(piece.seconds));
  const line = make('div', '', 'line');
  line.append(button, wind, time);
  button.setAttribute('aria-label', `Play ${piece.title}`);

  let ready: Promise<void> | null = null;
  let wanted = false;
  const show = (text: string): void => {
    button.textContent = text;
    button.setAttribute('aria-label', `${text} ${piece.title}`);
  };
  const stop = (): void => {
    wanted = false;
    player.pause();
    if (ready && player.src) show('Play');
  };
  button.onclick = async () => {
    if (!player.paused || wanted) return stop();
    if (stopOther !== stop) stopOther?.();
    stopOther = stop;
    wanted = true;
    try {
      ready ??= render(piece, (share) => { if (!player.src) show(`Making ${Math.round(share * 100)}%`); }).then((t) => {
        player.src = URL.createObjectURL(wav(t.buffer));
        wind.disabled = false;
      });
      await ready;
      if (!wanted) return show('Play');
      await player.play();
      show('Pause');
    } catch (error) {
      ready = null;
      wanted = false;
      show('Play');
      line.after(make('p', `It did not work: ${error instanceof Error ? error.message : String(error)}`, 'wrong'));
    }
  };
  player.ontimeupdate = () => {
    wind.value = String(player.currentTime);
    time.textContent = `${clock(player.currentTime)} of ${clock(piece.seconds)}`;
  };
  player.onended = stop;
  wind.oninput = () => { player.currentTime = Number(wind.value); };

  const more = make('details');
  const list = make('ul');
  for (const v of Object.keys(piece.voices).filter((id) => piece.hits.some((h) => h.voice === id))) list.append(make('li', piece.voices[v]!.heard));
  more.append(make('summary', 'Who plays'), list);
  root.append(make('h3', `${piece.direction}. ${DIRECTIONS[piece.direction]}`), line, make('p', piece.about));
  if (piece.opens !== null) root.append(make('p', `The missing note arrives at ${clock(piece.opens)}.`, 'dim'));
  root.append(more);
  return root;
}

for (const part of ['theme', 'round'] as const) document.getElementById(part)!.append(...PIECES.filter((p) => p.part === part).map(card));

// For scripts: renders a piece and hands back the samples as base64.
Object.assign(window, {
  sketches: PIECES.map((p) => ({ id: p.id, seconds: p.seconds, voices: Object.keys(p.voices), notes: p.hits.length })),
  async sketch(id: string, only?: string[]): Promise<Omit<Take, 'buffer'> & { wav: string }> {
    const { buffer, ...rest } = await render(PIECES.find((p) => p.id === id)!, () => {}, only);
    const bytes = new Uint8Array(await wav(buffer).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { ...rest, wav: btoa(text) };
  },
});
