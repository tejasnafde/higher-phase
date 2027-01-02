import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** The mixed wood of the Russian plain: birch and aspen in the light, spruce behind them, lime and oak on good ground. */
const wood: Wood = {
  name: 'mixedwood', says: 'The Russian plain: birch and aspen, dark spruce behind, lime and oak on good ground', thick: 150,
  trees: [of(broad, 5, { form: 'slim', w: [4, 6], high: [13, 20], bark: '#dedace', leaf: ['#7f9a4c', '#8ba352'] }), of(fir, 4, { w: [4.5, 6.5], high: [15, 24], stem: 0.05, leaf: ['#354c32', '#3e5537'], bark: '#5a4636' }), of(broad, 3, { w: [7, 10], high: [12, 18], leaf: ['#5f7c3c', '#6b8743'] }), of(bush, 1, { high: [1, 2.4], leaf: '#6f8642' })],
  ground: ['#7f9050', '#98985e'], rock: '#9a8f78', fields: 0.45, crops: ['#b9b066', '#94a656', '#c9ba74', '#7f9a4e', '#a08f68'],
};
export default wood;
