import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The woods round the northern seas: pine on bare granite, spruce in the hollows, birch where light comes in. */
const wood: Wood = {
  name: 'pine', says: 'Northern wood: pine on bare rock, spruce in the hollows, birch at the edge', thick: 130,
  trees: [of(fir, 4, { head: 'cloud', stem: 0.45, w: [5, 7], high: [14, 21], leaf: ['#4f6540', '#5a6f45'], bark: '#a5673f' }), of(fir, 4, { w: [4, 6], high: [12, 21], stem: 0.06, leaf: ['#364d33', '#3f5638'], bark: '#5a4636' }), of(broad, 3, { form: 'slim', w: [4, 6], high: [10, 16], bark: '#dedace', leaf: ['#7f9a4c', '#8fa556'] }), of(bush, 1, { high: [0.8, 1.6], leaf: '#66783f' })],
  ground: ['#7c8a52', '#8f8d5e'], rock: '#8f8a86', fields: 0.2, crops: ['#9aa65a', '#b9ab6a', '#7f9650', '#c9b673'],
};
export default wood;
