// The one line about a new version of the packaged game.
import { expect, test } from 'vitest';
import { UPDATE } from '../../src/ui/words';
import { Player } from './player';

test('the title page says when a new version is ready, and a controller reaches the line', () => {
  const p = new Player(null, null, null, 'title', { update: UPDATE.reload });
  expect(p.text).toContain('A new version is ready. Restart to play it.');
  p.press('update');
  expect(p.effects).toEqual([{ type: 'update' }]);
});

test('it says nothing in a browser, nor on any other page', () => {
  expect(new Player(null, null, null, 'title').page.foci.some((f) => f.id === 'update')).toBe(false);
  expect(new Player(null, null, null, 'settings', { update: UPDATE.reload }).text).not.toContain('new version');
});
