// What differs from game to game on the grain line: rain on the stacks, heat on
// the wheat, the monsoon, water on the single line and winter fog.
//
// The auditor lists weather among the causes of grain trains that were not
// sent (docs/research/09, section 1, T1). How often each thing comes and how
// much it does are invented, here and in every `source` below.
import { fx } from '../fixed';
import type { ConditionDef } from '../scenario';
import { GOOD, PROCESS, STOCK, STRETCH } from './grain-line-ids';

const step = (key: string, name: string, weight: number, ...effects: ConditionDef['steps'][number]['effects']): ConditionDef['steps'][number] => ({ key, name, weight: fx(weight), effects });

export const grainLineConditions: ConditionDef[] = [
  {
    key: 'harvestRain', name: 'Rain at the harvest', season: [1], firstRound: 1, known: 'opening',
    steps: [
      step('dry', 'Dry weather', 0.4),
      step('showers', 'Showers', 0.35, { kind: 'loss', process: PROCESS.plinthLoss, more: fx(1) }, { kind: 'slowsLoading', process: PROCESS.loadByHand, to: fx(0.75), while: PROCESS.plinthLoss }),
      step('heavy', 'Days of heavy rain', 0.25, { kind: 'loss', process: PROCESS.plinthLoss, more: fx(3) }, { kind: 'slowsLoading', process: PROCESS.loadByHand, to: fx(0.5), while: PROCESS.plinthLoss }),
    ],
    prepare: [
      'Build a covered store beside the mandi. Grain under a roof is not spoiled, and can be loaded in the rain.',
      'Finish the railhead. Its silo loads in any weather.',
      'Send more in the winter, so that the Harbour has grain for a round in store.',
    ],
    repair: 'Send what was held back in the next round, by the relief train if the grain train is full.',
    source: 'Invented. docs/research/09, T1, gives weather as one cause of trains that did not leave, without a figure.',
  },
  {
    key: 'monsoon', name: 'The monsoon', season: [2], firstRound: 1, known: 'close',
    steps: [
      step('good', 'Good rains', 0.3, { kind: 'draw', process: PROCESS.paddy, stock: STOCK.groundwater, times: fx(0.7) }),
      step('ordinary', 'Ordinary rains', 0.4),
      step('weak', 'Late and weak rains', 0.3,
        { kind: 'yield', process: PROCESS.paddy, good: GOOD.grain, times: fx(0.8) }, { kind: 'yield', process: PROCESS.otherCrop, good: GOOD.grain, times: fx(0.9) },
        { kind: 'draw', process: PROCESS.paddy, stock: STOCK.groundwater, times: fx(1.4) }, { kind: 'draw', process: PROCESS.otherCrop, stock: STOCK.groundwater, times: fx(1.5) },
        { kind: 'recharge', stock: STOCK.groundwater, times: fx(0.4) }),
    ],
    prepare: [
      'Plant maize and pulses, or half of each. They need far less pumped water, and weak rains take less of them.',
      'Keep more of the wheat in store. Rice and maize are not harvested before the autumn.',
      'Build a lined watercourse and recharge wells before the rains.',
    ],
    repair: 'Send less in the autumn or use the store, and plant no rice next summer. The wells fill again in a better year.',
    source: 'Invented. The usual fall of the water table is from docs/research/09, section 7; how it differs between years, and what weak rains take from a crop, is not in the brief.',
  },
  {
    key: 'waterOnTheLine', name: 'Water on the single line', season: [2], firstRound: 1, known: 'opening',
    steps: [
      step('dry', 'The line stays open', 0.45),
      step('slow', 'Water over the rails until midday', 0.3, { kind: 'closes', stretch: STRETCH.ambalaSaharanpur, from: 0, until: 440 }),
      step('washout', 'A bank washed out', 0.25, { kind: 'damages', stretch: STRETCH.ambalaSaharanpur, slots: fx(2) }),
    ],
    prepare: [
      'Send more in the spring, so that the Harbour has grain for a round in store.',
      'Keep a quarter load of steel in the yard for the track crews.',
      'Have the relief train ready by Bathinda. The older line is clear of the water.',
    ],
    repair: 'Send track crews to the bank at once. Until they finish, the grain goes by Bathinda.',
    source: 'Invented, as is the place. The brief has no figures for closures of this line.',
  },
  {
    key: 'winterFog', name: 'Winter fog', season: [4], firstRound: 1, known: 'opening',
    steps: [
      step('clear', 'Clear mornings', 0.4),
      step('morning', 'Fog until mid-morning', 0.3, { kind: 'closes', stretch: STRETCH.ludhianaAmbala, from: 0, until: 260 }),
      step('thick', 'Fog that does not lift until the afternoon', 0.3, { kind: 'closes', stretch: STRETCH.ludhianaAmbala, from: 0, until: 440 }),
    ],
    prepare: [
      'Send more in the autumn, so that the Harbour can wait for a late train.',
      'Agree with the Junction that the grain train goes by Bathinda when the main line is shut.',
    ],
    repair: 'What came late reaches the Harbour a round later. Send no more than the line can carry.',
    source: 'Invented. The brief has no figures for fog on this line.',
  },
  {
    key: 'springHeat', name: 'Heat as the grain fills', season: [1], firstRound: 1, known: 'opening',
    steps: [
      step('mild', 'A mild spring', 0.5),
      step('warm', 'A warm March', 0.3, { kind: 'yield', process: PROCESS.harvestWheat, good: GOOD.grain, times: fx(0.95) }),
      // 13% down in Punjab in the spring of 2022: 4,868 to 4,216 kg a hectare (docs/research/09, D2).
      step('hot', 'A hot March', 0.2, { kind: 'yield', process: PROCESS.harvestWheat, good: GOOD.grain, times: fx(0.87) }),
    ],
    prepare: [
      'Send more in the winter, so that the Harbour has grain for a round in store.',
      'Keep a load of the autumn crop in store at home.',
    ],
    repair: 'Plant rice, or half of each crop, this summer to make up the grain. The relief train can carry it in the autumn.',
    source: 'Invented, but for the hot March: docs/research/09, D2, gives a fall of 13% in Punjab\'s wheat in the spring of 2022. How often it comes and the step between are not in the brief.',
  },
];
