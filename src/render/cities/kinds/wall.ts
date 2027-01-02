import { kind } from '../kind';

/** A length of wall or fence round a plot. It is pulled to the length it needs. */
export default kind({
  name: 'wall', says: 'A wall, a fence of boards or of rails, round a plot', size: 'hut',
  base: { w: 10, d: 0.2, high: 1.8, of: 'wall' as 'wall' | 'boards' | 'brick' | 'rail' | 'hedge', cap: false },
  make(m, p) {
    if (p.of === 'boards') m.paint('trim', 'planks');
    else if (p.of === 'brick') m.paint('#9c5a41', 'brick');
    else if (p.of === 'rail') m.paint('#4a4a46', 'rail');
    else if (p.of === 'hedge') m.paint('#4f6334', 'leaf');
    else m.paint('wall', 'plaster');
    const t = p.of === 'hedge' ? 0.5 : p.d / 2;
    m.box(-p.w / 2, 0, -t, p.w / 2, p.high, t, 'dew');
    if (p.cap && m.near) m.paint('roof', 'tile').gable(0, p.high, 0, p.w, p.d, 0.25, 0.25);
  },
});
