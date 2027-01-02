// Finds what stands in the folders, so that nobody has to enter a new file in a list. A file is known by its name.
import type { Kind } from './kind';
import type { Place, Wood } from './place';

const named = <T>(files: Record<string, { default: T }>): Readonly<Record<string, T>> => Object.fromEntries(Object.entries(files).map(([path, m]) => [path.replace(/^.*\/|\.ts$/g, ''), m.default]).sort(([a], [b]) => ((a as string) < (b as string) ? -1 : 1)));
export const KINDS = named(import.meta.glob<{ default: Kind<any> }>('./kinds/*.ts', { eager: true }));
export const TREES = named(import.meta.glob<{ default: Kind<any> }>('./trees/*.ts', { eager: true }));
export const LANDMARKS = named(import.meta.glob<{ default: Kind<any> }>('./landmarks/*.ts', { eager: true }));
export const WOODS = named(import.meta.glob<{ default: Wood }>('./woods/*.ts', { eager: true }));
export const PLACES = named(import.meta.glob<{ default: Place }>('./places/*.ts', { eager: true }));
