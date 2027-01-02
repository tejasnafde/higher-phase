import { of } from '../kind';
import type { Wood } from '../place';
import broad from '../trees/broad';
import bush from '../trees/bush';
import fir from '../trees/fir';

/** Slopes that generations cut in steps, each held by its wall of stone or mud: the Andes, Yunnan, Luzon, Nepal, Ethiopia. */
const wood: Wood = {
  name: 'terraces', says: 'Slopes cut in steps by generations, a few trees on the walls, wood above', thick: 34, steps: 9,
  trees: [of(broad, 3, { w: [5, 8], high: [6, 10], leaf: ['#5f7a3e', '#708744'] }), of(fir, 2, { w: [3.5, 5], high: [9, 15], leaf: '#48603c' }), of(bush, 3, { high: [1, 2.4], leaf: '#71803f' })],
  ground: ['#8a9f4c', '#b0a05c'], rock: '#8a7660', fields: 0.4, crops: ['#8fa84c', '#a9b258', '#c4b366', '#7b9645'],
};
export default wood;
