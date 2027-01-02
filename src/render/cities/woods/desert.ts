import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import palm from '../trees/palm';

/** Desert, with a green strip where a river or a well gives water: dates, clover and maize to the edge, then sand at once. */
const wood: Wood = {
  name: 'desert', says: 'Desert: sand and bare rock, dates and bright fields where there is water', thick: 9,
  trees: [of(palm, 4, { high: [9, 15], lean: 0.04, droop: 0.35, leaves: 11, leaf: ['#6f7f4c', '#7c8552'], bark: '#7a6449', thick: 0.34, w: [6, 7.5] }), of(broad, 1, { w: [5, 8], high: [5, 8], leaf: '#6f7d46' }), of(bush, 2, { high: [0.6, 1.4], leaf: '#8f8a5c' })],
  ground: ['#cdb284', '#d6bd90'], rock: '#b0946a', fields: 0.22, crops: ['#6f8f45', '#7f9c4c', '#8aa353', '#5f7f40', '#b3a468'],
};
export default wood;
