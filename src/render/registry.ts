// The one place that knows which maker stands behind a key. A model made in
// Blender takes a key over here, at the same footprint, front to the south and
// one unit to a metre; nothing else has to know.
import { HOUSES, houseModel, YARDS, type HouseName, type YardName } from './models/village';
import { LANDMARKS, type LandmarkName } from './models/landmarks';
import { MACHINES, type MachineName } from './models/machines';
import { MANDI, type MandiName } from './models/mandi';
import { PEOPLE, type PersonName } from './models/people';
import { TREES, type TreeName } from './models/trees';
import type { Model } from './scatter';

export type ModelKey = `house.${HouseName}` | `yard.${YardName}` | `mark.${LandmarkName}` | `machine.${MachineName}` | `mandi.${MandiName}` | `person.${PersonName}` | `tree.${TreeName}`;

/** Makes the model of a key. */
export function modelOf(key: ModelKey): Model {
  const [family, name] = key.split('.') as [string, string];
  switch (family) {
    case 'house': return houseModel(name as HouseName);
    case 'yard': return YARDS[name as YardName]();
    case 'mark': return LANDMARKS[name as LandmarkName]();
    case 'machine': return MACHINES[name as MachineName]();
    case 'mandi': return MANDI[name as MandiName]();
    case 'person': return PEOPLE[name as PersonName]();
    default: return TREES[name as TreeName]();
  }
}
export { HOUSES };
