import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The hills over the Sea of Japan: low crooked Mongolian oak to the top, lime and maple in the folds, Korean pine where no axe came. */
const wood: Wood = {
  name: 'oakhills', says: 'Hills by a cold sea: low crooked oak to the top, maple in the folds, Korean pine', thick: 190,
  trees: [of(broad, 7, { w: [5, 8], high: [6, 11], stem: 0.22, leaf: ['#56743a', '#4c6a36', '#64803f'] }), of(broad, 2, { w: [5, 8], high: [9, 14], leaf: ['#6f8b45', '#7f9648'] }), of(fir, 1, { w: [5, 7], high: [15, 22], leaf: '#3a5436' }), of(bush, 1, { high: [1, 2], leaf: '#67803f' })],
  ground: ['#64803f', '#82884f'], rock: '#847c70', fields: 0.05, crops: ['#8fa256', '#a9a865'],
};
export default wood;
