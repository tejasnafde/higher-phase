import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The woods of Japan and the mild wet coasts of East Asia: dark cedar in rows on the hill, oak and maple, bamboo at the foot, rice in the flat. */
const wood: Wood = {
  name: 'warmwood', says: 'Mild and wet: dark cedar on the hills, oak and maple, rice in the flat', thick: 150,
  trees: [of(fir, 4, { w: [3.5, 5], high: [14, 22], stem: 0.15, leaf: ['#3c5636', '#46603a'], bark: '#6b4a38' }), of(broad, 5, { w: [7, 11], high: [9, 14], leaf: ['#5a7840', '#6b8746', '#4c6a38'] }), of(broad, 1, { w: [5, 7], high: [6, 9], leaf: '#a86a3c' }), of(bush, 1, { high: [3, 5], leaf: '#8da24f' })],
  ground: ['#6f8548', '#8a8a52'], rock: '#7d776c', fields: 0.6, crops: ['#9db05a', '#aab860', '#8aa250', '#b9b46a', '#7f9448'],
};
export default wood;
