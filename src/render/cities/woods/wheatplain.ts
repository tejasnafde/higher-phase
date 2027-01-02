import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';

/** The plain between the Sutlej and the Aravalli: wheat, rice and mustard to the edge of sight, poplar and eucalyptus in blocks, shisham and kikar along the canals. */
const wood: Wood = {
  name: 'wheatplain', says: 'Wheat, rice and mustard; poplar and eucalyptus in blocks, shisham and kikar on the canals', thick: 42,
  trees: [of(broad, 4, { form: 'slim', w: [4, 5.5], high: [13, 20], bark: '#cfc4ae', leaf: ['#7c9160', '#6f8a52'] }), of(broad, 3, { w: [6, 10], high: [8, 12], leaf: ['#657f3e', '#5b7438'] }), of(broad, 2, { form: 'umbrella', w: [5, 8], high: [5, 8], leaf: '#7f8a4c' }), of(bush, 2, { high: [1.2, 2.6], leaf: '#838a50' })],
  ground: ['#94994f', '#bca676'], rock: '#a08a70', fields: 0.97, crops: ['#a9b452', '#93ab4c', '#c9b866', '#bfae5c', '#88a44a', '#d2bb48', '#b79f6e'],
};
export default wood;
