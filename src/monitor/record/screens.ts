// What the player did on the screens, read off the page from outside: the interface names every control in `data-f` and every
// screen and panel in `key`. Only those names are kept, and why a press was refused. What is typed is never looked at.
import type { Intent } from '../../shared/input';
import type { Entry } from './format';

const PAUSE_MS = 15_000;
const LOOK_MS = 200;
/** Moves of a hand that say nothing by themselves. */
const QUIET: ReadonlySet<Intent['type']> = new Set(['pointerMove', 'pointerUp', 'pan', 'radialAim', 'snapCursor', 'navigate']);

/** A name of ours, and nothing that somebody could have written. */
const plain = (s: string | null | undefined): string | null => (s && /^[\w:.\-]{1,60}$/.test(s) ? s : null);

export class Screens {
  private place = '';
  private since = 0;
  private looked = -Infinity;
  private touched = 0;
  private pressed = '';
  private refused = false;
  constructor(private readonly root: HTMLElement, private readonly write: (e: Entry) => void, private readonly clean: (text: string) => string) {}

  begin(now: number): void { this.place = this.find(); this.since = this.touched = now; }

  private find(): string {
    const ui = this.root.querySelector('.ui');
    const screen = plain(ui?.querySelector(':scope > section[key]')?.getAttribute('key')) ?? 'map';
    const over = ui?.querySelector(':scope > .leaf');
    return over ? `${screen}/${plain(over.querySelector('[key]')?.getAttribute('key')) ?? 'panel'}` : screen;
  }
  private control(el: Element | null | undefined): { name: string; off: boolean } {
    const c = el?.closest('[data-f]');
    return { name: plain(c?.getAttribute('data-f')) ?? (c ? 'control' : el?.closest('.leaf, .head, .foot, .sheet') ? 'paper' : 'ground'), off: c?.getAttribute('aria-disabled') === 'true' };
  }

  /** Before the interface sees them. */
  intents(list: readonly Intent[], now: number): void {
    for (const i of list) {
      if (i.type === 'pointerMove' || i.type === 'pan') { if (i.type === 'pan' && (i.x || i.y || i.turn || i.zoom)) this.touch(now); continue; }
      this.touch(now);
      if (QUIET.has(i.type)) continue;
      const on = i.type === 'pointerDown' ? this.control(document.elementFromPoint(i.at.x, i.at.y))
        : i.type === 'confirm' || i.type === 'adjust' || i.type === 'inspect' ? this.control([...this.root.querySelectorAll('.cell.on')].at(-1)) : { name: '', off: false };
      const more = i.type === 'sheet' ? i.number : i.type === 'page' || i.type === 'changeScale' || i.type === 'speed' ? i.by : i.type === 'adjust' ? i.steps : '';
      this.pressed = [i.type === 'pointerDown' && i.button === 'primary' ? 'click' : i.type, more, on.name].filter((x) => x !== '').join(' ');
      this.write(['press', now, this.pressed]);
      this.refused ||= on.off;
    }
  }
  /** The interface made its sound for no. */
  no(): void { this.refused = true; }

  /** After the interface has drawn. */
  look(now: number): void {
    if (this.refused) {
      this.refused = false;
      // The line at the foot of the map, or the one over a screen. The keys beside it are not part of it.
      const why = this.root.querySelector('.say > p, p.word[role=status]')?.textContent ?? '';
      this.write(['refused', now, this.pressed, this.clean(why).slice(0, 200)]);
    }
    if (now - this.looked < LOOK_MS) return;
    this.looked = now;
    const place = this.find();
    if (place === this.place) return;
    this.leave(now);
    this.place = place;
    this.since = now;
  }
  /** The screen that is open when the recording ends was seen too. */
  leave(now: number): void { this.write(['screen', now, this.place, now - this.since]); }
  private touch(now: number): void {
    if (now - this.touched >= PAUSE_MS) this.write(['pause', now, now - this.touched]);
    this.touched = now;
  }
}
