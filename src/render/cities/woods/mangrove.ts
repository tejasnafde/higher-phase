import { of } from '../kind';
import type { Wood } from '../place';
import bush from '../trees/bush';
import palm from '../trees/palm';

/** Mangrove: low crowns shoulder to shoulder on their roots, from the mud of the creek to the salt pans. */
const wood: Wood = {
  name: 'mangrove', says: 'Mangrove: low crowns on their roots, from the creek to the salt flat', thick: 260,
  trees: [of(bush, 9, { roots: true, w: [4, 7], high: [3.5, 7], leaf: ['#4f6b3c', '#5b7542', '#466238'] }), of(palm, 1, { high: [5, 8], lean: 0.05, leaves: 9, leaf: '#5f7a40' })],
  ground: ['#6b6b4a', '#85795a'], rock: '#6f6454',
};
export default wood;
