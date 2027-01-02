// Finds what stands in the folders, so that nobody has to enter a new file in a list. A file is known by its name.
import type { Kind } from './kind';
import { marksNear, type Landmark } from './landmark';
import type { Place, Wood } from './place';

const named = <T>(files: Record<string, { default: T }>): Readonly<Record<string, T>> => Object.fromEntries(Object.entries(files).map(([path, m]) => [path.replace(/^.*\/|\.ts$/g, ''), m.default]).sort(([a], [b]) => ((a as string) < (b as string) ? -1 : 1)));
export const KINDS = named(import.meta.glob<{ default: Kind<any> }>('./kinds/*.ts', { eager: true }));
export const TREES = named(import.meta.glob<{ default: Kind<any> }>('./trees/*.ts', { eager: true }));
export const LANDMARKS = named(import.meta.glob<{ default: Landmark }>('./landmarks/*.ts', { eager: true }));
export const WOODS = named(import.meta.glob<{ default: Wood }>('./woods/*.ts', { eager: true }));
/** The places, each with the landmarks that stand in it. */
export const PLACES: Readonly<Record<string, Place>> = Object.fromEntries(Object.entries(named(import.meta.glob<{ default: Place }>('./places/*.ts', { eager: true }))).map(([id, p]) => [id, { ...p, marks: [...(p.marks ?? []), ...marksNear(LANDMARKS, p.at, (p.sketch.half ?? 9000) / 1000)] }]));
