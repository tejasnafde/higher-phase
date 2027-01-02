// The live figures on F9, for us and not for players. It reads what a report holds, twice a second, and only while it is
// open. It has a clock of its own, so it goes on when the game's loop has stopped.
import type { Figures } from './index';
import type { Summary } from './figures';
import './panel.css';

interface Shown { figures: Figures; faults: readonly { where: string; message: string; times: number }[]; splits: readonly { turn: number }[]; heapMB: number | null; card: boolean }
type Row = [name: string, mean: string, p95: string, worst: string];

const number = (n: number): string => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : n >= 100 ? String(Math.round(n)) : n.toFixed(1));
const row = (name: string, s: Summary | null): Row | null => s && [name, number(s.mean), number(s.p95), number(s.worst)];
const first = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export function createPanel(read: () => Shown): { toggle(): void } {
  const el = document.createElement('aside');
  el.className = 'monitor';
  let timer: ReturnType<typeof setInterval> | undefined;

  function add(tag: string, text: string, to: HTMLElement, kind = ''): void {
    const x = document.createElement(tag);
    x.textContent = text;
    if (kind) x.className = kind;
    to.append(x);
  }
  function part(title: string, rows: (Row | null)[]): void {
    const there = rows.filter((r) => r !== null);
    if (there.length === 0) return;
    const table = document.createElement('table');
    for (const [i, cells] of [[title, 'mean', '95th', 'worst'], ...there].entries()) {
      const tr = document.createElement('tr');
      for (const c of cells) add(i === 0 ? 'th' : 'td', c, tr);
      table.append(tr);
    }
    el.append(table);
  }
  function draw(): void {
    const { figures: f, faults, splits, heapMB, card } = read();
    el.replaceChildren();
    part('Frame, ms', [...f.frames.map((l) => row(first(l.name), l)), row('Graphics card', f.card), row('Long tasks', f.longTasks)]);
    part('Picture', [row('Draw calls', f.drawCalls), row('Triangles', f.triangles)]);
    part('There and back, ms', f.roundTrips.map((l) => row(first(l.name), l)));
    part('In the worker, ms', f.worker.map((l) => row(first(l.name), l)));
    part('Peers', f.peers.flatMap((p) => {
      const who = p.seat === null ? 'Watching' : `Seat ${p.seat}`;
      return [row(`${who}, delay ms`, p.delayMs), row(`${who}, turns behind`, p.behindTurns)];
    }));
    if (!card) add('p', 'No graphics card time here', el);
    if (heapMB !== null) add('p', `Page memory ${Math.round(heapMB)} MB`, el);
    if (splits.length > 0) add('p', `Worlds differed ${splits.length} times, first after turn ${splits[0]!.turn}`, el, 'bad');
    for (const x of faults.slice(-2)) add('p', `Error in the ${x.where}, ${x.times} times: ${x.message.slice(0, 90)}`, el, 'bad');
    add('p', 'F8 saves a report. F9 closes this.', el, 'foot');
  }
  return {
    toggle() {
      clearInterval(timer);
      if (el.isConnected) { el.remove(); return; }
      document.body.append(el);
      draw();
      timer = setInterval(draw, 500);
    },
  };
}
