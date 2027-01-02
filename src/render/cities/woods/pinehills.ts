import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The low hills of the north of Korea: red pine and young plantings, and every flat piece of ground under rice and maize. */
const wood: Wood = {
  name: 'pinehills', says: 'Low hills with red pine and young plantings; rice and maize on all that is flat', thick: 95,
  trees: [of(fir, 5, { head: 'cloud', stem: 0.35, w: [4.5, 6.5], high: [7, 12], leaf: ['#4d6a3d', '#587544'], bark: '#a0613f' }), of(broad, 2, { w: [5, 7], high: [7, 11], leaf: ['#6f8d45', '#7d9a4c'] }), of(fir, 1, { w: [3.5, 4.5], high: [9, 13], leaf: '#5f7a42' }), of(bush, 1, { leaf: '#718b46' })],
  ground: ['#7c9450', '#a29a68'], rock: '#a08a6c', fields: 0.9, crops: ['#93ad52', '#a6b85a', '#86a24c', '#b9ae64', '#9fb557'],
};
export default wood;
