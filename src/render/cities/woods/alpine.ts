import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import fir from '../trees/fir';

/** High mountains: spruce to the tree line, meadow over it, bare rock, and snow that stays. */
const wood: Wood = {
  name: 'alpine', says: 'High mountains: spruce to the tree line, meadow, rock, snow that stays', thick: 140, snow: 620,
  trees: [of(fir, 8, { w: [4, 6], high: [13, 23], stem: 0.05, leaf: ['#3a5236', '#445c3a'] }), of(fir, 2, { w: [4, 6], high: [11, 17], stem: 0.15, leaf: '#7f8c48' }), of(broad, 1, { w: [6, 9], high: [8, 12], leaf: '#6c8643' })],
  ground: ['#7f9450', '#94985a'], rock: '#8b8780', fields: 0.25, crops: ['#8fa653', '#9db05c', '#b6b26a'],
};
export default wood;
