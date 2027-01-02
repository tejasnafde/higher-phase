import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import palm from '../trees/palm';

/** Rain forest: a closed roof of crowns with single giants over it, oil palms and maize where people cleared it. */
const wood: Wood = {
  name: 'rainforest', says: 'Rain forest: a closed roof of crowns, giants above it, oil palms at its edge', thick: 150,
  trees: [of(broad, 6, { w: [8, 14], high: [13, 20], leaf: ['#4a6b34', '#57783a', '#3f5f32', '#688545'], stem: 0.35 }), of(broad, 1, { form: 'umbrella', w: [15, 22], high: [26, 36], stem: 0.6, leaf: '#55753a', bark: '#9a8d78' }), of(palm, 2, { high: [8, 13], lean: 0.05, leaves: 11, leaf: '#4f7036' }), of(bush, 1, { high: [2, 4], leaf: '#56753a' })],
  ground: ['#6a7d3e', '#8b7a4c'], rock: '#7b5f48', fields: 0.25, crops: ['#7f9a48', '#8fa24f', '#a07a52', '#6f8c42'],
};
export default wood;
