import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import palm from '../trees/palm';

/** Savanna: tall grass that turns to straw, and flat crowns that stand far from each other. */
const wood: Wood = {
  name: 'savanna', says: 'Savanna: grass that turns to straw, flat crowns far apart', thick: 22,
  trees: [of(broad, 4, { form: 'umbrella', w: [9, 14], high: [6, 9], stem: 0.55, leaf: ['#7a8446', '#868c4c'], bark: '#6b5540' }), of(broad, 1, { w: [6, 9], high: [7, 11], leaf: '#667a3c' }), of(palm, 1, { high: [9, 14], lean: 0.03, fan: true, droop: 0.3, leaf: '#75834a' }), of(bush, 3, { high: [0.9, 2], leaf: ['#8a8a50', '#9a9154'] })],
  ground: ['#98994f', '#c2a765'], rock: '#8c6a4c', fields: 0.35, crops: ['#b99a5e', '#a9a256', '#c7aa6a', '#9c7a50'],
};
export default wood;
