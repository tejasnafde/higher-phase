import { describe, expect, it } from 'vitest';
import doc from '../../docs/ENGINE-TABLES.md?raw';
import design from '../../docs/ENGINE.md?raw';
import { check, document, fieldsOf, matrix, PLAY, SENDS, SIZE, type Table, TABLES, WORDS } from '../../src/engine/layout';

describe('the layout', () => {
  it('is sound', () => expect(check()).toEqual([]));
  it('is what docs/ENGINE-TABLES.md prints, and ENGINE.md gives its size and its matrix', () => {
    expect(doc).toBe(document());
    expect(design).toContain(`${TABLES.length} tables, ${WORDS.toLocaleString('en')} whole numbers`);
    expect(design).toContain(matrix().grid.trimEnd());
  });
  const with_ = (fields: string): Table[] => TABLES.map((t) => (t[0] === 'rig' ? [t[0], t[1], t[2], t[3], fields] : t));
  it('refuses a field whose most does not fit its width, or that has none', () => {
    expect(check(with_('practice <= 2147483647'))).toEqual([]);
    expect(check(with_('practice <= 2147483648'))).toEqual(['rig, practice: 2147483648 does not fit']);
    expect(check(with_('practice 2w <= 1e16'))).toEqual(['rig, practice: 10000000000000000 does not fit']);
    expect(check(with_('practice'))).toEqual(['rig, practice: no physical maximum']);
  });
  it('refuses a word to somebody who has already been worked', () => {
    expect(check(TABLES, [...SENDS, ['U', 'C', 'word', 'late']])).toEqual(['U to C, late: C has already been worked']);
    expect(check(TABLES, [...SENDS, ['N', 'Z', 'post', 'early']])).toEqual(['evidence is a fact and comes as a word']);
  });
  it('lets a field fall below nought only where it says so', () => {
    const sky = fieldsOf(TABLES.find((t) => t[0] === 'sky')!);
    expect(sky[1]).toEqual({ name: 'net of this year', many: 1, wide: 2, least: -8e15, most: 8e15 });
    expect(sky[2]!.least).toBe(0);
  });
  it('has room for every case: a region opens at most one a round and closes it within twelve', () => {
    expect(SIZE.R * 12).toBeLessThanOrEqual(TABLES.find((t) => t[0] === 'case')![2]);
  });
  it('hashes again what an act or a tick of each system can write', () => {
    for (const [, to, cls] of SENDS) if (cls === 'act' || cls === 'tick') expect(TABLES.some((t) => t[1] === to && PLAY.includes(t[0])), to).toBe(true);
  });
});
