// The one place that knows which maker stands behind a key. A model made in
// Blender takes a key over here, at the same footprint, front to the south and
// one unit to a metre; nothing else has to know.
import { builtModel } from './models/built';
import { HOUSES, houseModel, YARDS, type HouseName, type YardName } from './models/village';
import { LANDMARKS, type LandmarkName } from './models/landmarks';
import { MACHINES, type MachineName } from './models/machines';
import { MANDI, type MandiName } from './models/mandi';
import { CREW, type CrewName } from './models/moving';
import { PEOPLE, type PersonName } from './models/people';
import { lightsOf, madeOf, type PieceKey } from './models/pieces';
import { PORT, type PortName } from './models/port';
import { RAIL, type RailName } from './models/rail';
import { SITES, type SiteName } from './models/site';
import { TREES, type TreeName } from './models/trees';
import { WORKS, type WorksName } from './models/works';
import type { Model } from './scatter';

export type ModelKey = `house.${HouseName}` | `yard.${YardName}` | `mark.${LandmarkName}` | `machine.${MachineName}` | `mandi.${MandiName}` | `person.${PersonName}` | `tree.${TreeName}` | `rail.${RailName}` | `works.${WorksName}` | `port.${PortName}` | `build.${string}` | `site.${SiteName}` | PieceKey | `lit.${PieceKey}` | `crew.${CrewName}`;

const made = new Map<ModelKey, Model>();
/** The model of a key, made once however many districts it stands in. */
export function modelOf(key: ModelKey): Model {
  let model = made.get(key);
  if (!model) { model = make(key); made.set(key, model); }
  return model;
}
function make(key: ModelKey): Model {
  const [family, name] = key.split('.') as [string, string];
  if (family === 'build') return builtModel(key.slice(6));
  if (family === 'lit') return lightsOf(key.slice(4) as PieceKey);
  switch (family) {
    case 'house': return houseModel(name as HouseName);
    case 'yard': return YARDS[name as YardName]();
    case 'mark': return LANDMARKS[name as LandmarkName]();
    case 'machine': return MACHINES[name as MachineName]();
    case 'mandi': return MANDI[name as MandiName]();
    case 'person': return PEOPLE[name as PersonName]();
    case 'rail': return RAIL[name as RailName]();
    case 'crew': return CREW[name as CrewName]();
    case 'power': case 'home': case 'civic': case 'heavy': case 'move': return madeOf(key as PieceKey);
    case 'site': return SITES[name as SiteName]();
    case 'works': return WORKS[name as WorksName]();
    case 'port': return PORT[name as PortName]();
    default: return TREES[name as TreeName]();
  }
}
export { HOUSES };
