import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The steppe of Mongolia: grass to the sky, larch on the slopes that look north. */
const wood: Wood = {
  name: 'steppe', says: 'Steppe: dry grass, larch where the snow stays longest', thick: 60,
  trees: [of(fir, 6, { w: [4, 6], high: [11, 18], stem: 0.16, leaf: ['#5d6f3c', '#6b7a41', '#4c6239'] }), of(broad, 1, { form: 'slim', w: [3.5, 5], high: [7, 11], bark: '#d9d4c6', leaf: '#8c9a4c' }), of(bush, 1, { high: [0.7, 1.4], leaf: '#8f8d58' })],
  ground: ['#a3a06a', '#bba877'], rock: '#8a7d6d',
};
export default wood;
