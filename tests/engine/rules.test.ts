// The rules of ENGINE.md section 7, "Determinism", read off the source. What a pattern cannot see (a Map walked in a rule) is for the reader.
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('../../src/engine/*.ts', { query: '?raw', import: 'default', eager: true });
const tests = import.meta.glob<string>('./*.ts', { query: '?raw', import: 'default', eager: true });
/** Code alone: no comments, and no text between quotes. */
const code = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'(?:\\.|[^'\\\n])*'/g, "''").replace(/\/\/.*$/gm, '');

/** Divisions that do not stand straight inside a Math.floor. Whole BigInts divide to whole numbers, and toFixed only prints. */
function divisions(source: string): string[] {
  const out: string[] = [], open: boolean[] = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '(') open.push(source.slice(0, i).endsWith('Math.floor') || (open.at(-1) === true && !/\w$/.test(source.slice(0, i))));
    else if (source[i] === ')') open.pop();
    else if (source.slice(i, i + 3) === ' / ' && open.at(-1) !== true) {
      const line = source.slice(source.lastIndexOf('\n', i) + 1, source.indexOf('\n', i)).trim();
      if (!/BigInt|toFixed/.test(line)) out.push(line);
    }
  }
  return out;
}

describe('the source of the engine', () => {
  it('is read', () => expect(Object.keys(sources).length).toBeGreaterThan(12));
  it('has no chance, clock, page or timer of its own', () => {
    for (const [file, source] of Object.entries(sources)) expect(code(source).match(/Math\.random|\bDate\b|performance\.|setTimeout|setInterval|\bdocument\.|\bwindow\b|Math\.(sin|cos|tan|exp|log|pow|sqrt)\b|toLocaleString\((?!'')|localeCompare/g), file).toBeNull();
  });
  it('divides only inside Math.floor', () => {
    expect(divisions('a = b / c; d = Math.floor((e + 1) / f);\n')).toEqual(['a = b / c; d = Math.floor((e + 1) / f);']);
    for (const [file, source] of Object.entries(sources)) expect(divisions(code(source)), file).toEqual([]);
  });
  it('imports from its own folder and src/shared only', () => {
    for (const [file, source] of Object.entries(sources)) for (const [, from] of source.matchAll(/from '([^']+)'/g)) expect(from, file).toMatch(/^\.\/[a-z]+$|^\.\.\/shared\/[a-z]+$/);
  });
  it('has no long dash, here or in its tests', () => {
    for (const [file, source] of Object.entries({ ...sources, ...tests })) expect(source.includes('\u2014'), file).toBe(false);
  });
});
