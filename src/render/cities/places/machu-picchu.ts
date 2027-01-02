import { of } from '../kind';
import bungalow from '../kinds/bungalow';
import { place } from '../place';
import { ribbon } from '../streets/more';
import broad from '../trees/broad';
import alpine from '../woods/alpine';

/** One spot, not a town: the ridge of Machu Picchu over the bend of the Urubamba. */
export default place({
  id: 'machu-picchu', name: 'Machu Picchu', region: 'peru-andes', speaks: false, at: [-72.5452, -13.1634],
  inks: { wall: ['#c9b48c', '#b9a07a'], roof: ['#9a5a40', '#8a6a48'], trim: ['#d9cdb0'], accent: ['#5f7f6a'] }, age: [0.3, 0.8], grid: { turn: 0, crooked: 0.5, main: 8, minor: 6, every: 3 },
  quarters: [{ name: 'hamlet', share: 1, where: [0, 1], ground: '#7f9450', streets: ribbon({ lane: 5, deep: 12, gap: [6, 20] }), mix: [of(bungalow, 1, { w: [7, 10], d: [6, 8] })], plants: [of(broad, 1, { w: [5, 8], high: [7, 11] })], green: 40 }],
  wood: { ...alpine, name: 'cloud forest', trees: [of(broad, 4, { w: [6, 10], high: [8, 14], leaf: ['#4f7038', '#5d7d3e', '#466634'] }), of(broad, 1, { form: 'slim', w: [4, 6], high: [9, 14], leaf: '#6b8a45' })], thick: 120, ground: ['#62803f', '#7f8f4f'], rock: '#8a8478', fields: 0, snow: 4200 },
  work: { estate: of(bungalow, 1), kitchen: of(bungalow, 1), school: of(bungalow, 1) },
  sketch: {
    rivers: [{ line: [[-72.515, -13.180], [-72.530, -13.172], [-72.540, -13.176], [-72.553, -13.176], [-72.562, -13.168], [-72.560, -13.158], [-72.550, -13.149], [-72.541, -13.150], [-72.534, -13.158], [-72.527, -13.153], [-72.520, -13.140]], wide: 50 }],
    // The ridge, the young peak to the north and the old one to the south, and the wall of mountains round it.
    hills: [[-72.5452, -13.1634, 330, 700], [-72.5470, -13.1568, 420, 430], [-72.5440, -13.1740, 620, 900], [-72.5300, -13.1400, 1100, 2100], [-72.5750, -13.1550, 1000, 1900], [-72.5150, -13.1650, 1000, 1700], [-72.5700, -13.1850, 1250, 2000], [-72.5250, -13.1950, 1300, 2200], [-72.5500, -13.1250, 1300, 2300]],
    half: 5000, town: 0.001, street: [-72.5452, -13.1634, 0], hill: [-72.5456, -13.1625, 620, 345, 24],
  },
  air: '#d3dadb',
});
