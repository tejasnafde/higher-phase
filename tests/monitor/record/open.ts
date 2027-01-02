// Opens the sim a recording was made with. Another engine brings a file like this one, and the reader stays as it is.
import { type Head } from '../../../src/monitor/record/format';
import { findOffered } from '../../../src/offered';
import { createSim } from '../../../src/sim/clock';

export const open = (head: Head) => {
  const scenario = findOffered(head.scenario.key);
  if (!scenario || scenario.version !== head.scenario.version) throw new Error(`scenario ${head.scenario.key} ${head.scenario.version} is not here`);
  return createSim({ ...scenario, seats: scenario.seats.map((s) => ({ ...s, openingLine: head.seats.find((x) => x.seat === s.id)?.line as never ?? s.openingLine })) }, head.seed);
};
