import { expect, it } from 'vitest';
import { createNet } from '../../src/net';
import { corridor, SEAT } from '../../src/shared/scenarios/corridor';
import { simApi } from '../../src/sim';
import { rowOf } from '../../src/ui/saves';

it('shows a solo delegation without a comma for the missing player name', () => {
  const net = createNet(simApi.createSim, () => corridor);
  const session = net.playOffline({ scenario: corridor, seat: SEAT.plain, seed: 1, line: null });
  const save = session.save('Year one');
  session.dispose();
  expect(rowOf(save, () => corridor).seats).toBe('The Plain');
});
