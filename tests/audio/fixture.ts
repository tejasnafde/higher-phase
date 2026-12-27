import type { SimEvent } from '../../src/shared/events';
import { id } from '../../src/shared/ids';
import { SITE } from '../../src/shared/scenarios/corridor';

export { corridor, GOOD, REGION, SEAT, SERVICE, SITE } from '../../src/shared/scenarios/corridor';
export const KIT_USE: SimEvent = { type: 'kitMoved', kit: id(0), site: SITE.kitchen, status: 'inUse' };
