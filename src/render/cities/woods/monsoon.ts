import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import palm from '../trees/palm';

/** The woods of the Western Ghats and their feet: green in the rain, brown and open by April. */
const wood: Wood = {
  name: 'monsoon', says: 'Monsoon wood: full crowns, palms at the foot of the hill, dry grass between',
  trees: [of(broad, 5, { w: [7, 13], high: [9, 16], leaf: ['#5c7438', '#6f8240', '#4f6a35', '#8a8a48'] }), of(broad, 1, { form: 'umbrella', w: [13, 18], high: [11, 15], leaf: '#587036' }), of(palm, 1, { high: [9, 15] }), of(bush, 2, { high: [1.4, 3] })],
  thick: 95, ground: ['#7f8a4c', '#b3a06a'], rock: '#7b6757', fields: 0.5, crops: ['#8fa052', '#a3ab60', '#c9b184', '#b99f6e', '#6f8b4a', '#d0b878'],
};
export default wood;
