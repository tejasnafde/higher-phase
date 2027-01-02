import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import fir from '../trees/fir';

/** The plain of the north of China: winter wheat and maize to the edge of sight, poplars in rows along each road and ditch. */
const wood: Wood = {
  name: 'plainfields', says: 'A plain of wheat and maize, with poplars in rows', thick: 32,
  trees: [of(broad, 7, { form: 'slim', w: [3.5, 5], high: [12, 18], bark: '#b9b4a2', leaf: ['#6f8a48', '#7d974f'] }), of(broad, 2, { w: [6, 9], high: [8, 12], leaf: '#66813f' }), of(fir, 1, { w: [3, 4], high: [7, 11], leaf: '#445f40' })],
  ground: ['#9a9a62', '#b3a476'], rock: '#9a8f7c', fields: 0.95, crops: ['#a8b060', '#c4b573', '#90a655', '#b5a268', '#cdbd80', '#87a052'],
};
export default wood;
