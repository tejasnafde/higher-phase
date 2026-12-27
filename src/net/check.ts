// Small checks for data that came from a peer, a server or a file. Each one
// looks at a value of any shape, never throws, and is typed against the
// contract: a field added to a type in src/shared fails to compile here until
// it has a check of its own.

/** Says whether a value has the shape T. */
export type Check<T> = (v: unknown) => v is T;

/** One check for every field of T, apart from the fields in Skip. */
export type Fields<T, Skip extends PropertyKey = never> = { [K in Exclude<keyof T, Skip>]-?: Check<T[K]> };

const MAX_TEXT = 2000;
const MAX_LIST = 500;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A whole number from 0: an id, a round, a turn, a count. */
export const count = <T extends number>(v: unknown): v is T => Number.isSafeInteger(v) && (v as number) >= 0;
/** A whole number, negative too: a fixed-point amount. */
export const whole = <T extends number>(v: unknown): v is T => Number.isSafeInteger(v);
// Written out, not built from the ones below: only a generic function can stand for every kind of id.
/** A whole number from 0, or null. */
export const countOrNull = <T extends number>(v: unknown): v is T | null => v === null || count(v);
/** A list of whole numbers from 0. */
export const counts = <T extends number>(v: unknown): v is T[] => Array.isArray(v) && v.length <= MAX_LIST && v.every((n) => count(n));
/** Exactly two whole numbers from 0. */
export const twoCounts = <T extends number>(v: unknown): v is [T, T] => counts(v) && v.length === 2;
/** A list of whole numbers, negative too. */
export const wholes = <T extends number>(v: unknown): v is T[] => Array.isArray(v) && v.length <= MAX_LIST && v.every((n) => whole(n));
export const flag: Check<boolean> = (v): v is boolean => typeof v === 'boolean';
export const text: Check<string> = (v): v is string => typeof v === 'string' && v.length <= MAX_TEXT;
/** Text with its own limit. */
export const textUpTo = (max: number): Check<string> => (v): v is string => typeof v === 'string' && v.length <= max;
/** Null, or what the check allows. */
export const orNull = <T>(check: Check<T>): Check<T | null> => (v): v is T | null => v === null || check(v);
/** Missing, or what the check allows. */
export const optional = <T>(check: Check<T>): Check<T | undefined> => (v): v is T | undefined => v === undefined || check(v);
/** A list, 500 long at most unless told otherwise. */
export const list = <T>(check: Check<T>, max = MAX_LIST): Check<T[]> => (v): v is T[] =>
  Array.isArray(v) && v.length <= max && v.every(check);
/** One of a set of words. The table makes the compiler ask for every word of T. */
export const word = <T extends string>(table: Record<T, true>): Check<T> => (v): v is T => typeof v === 'string' && Object.hasOwn(table, v);
/** One of two shapes that carry no tag. */
export const either = <A, B>(a: Check<A>, b: Check<B>): Check<A | B> => (v): v is A | B => a(v) || b(v);

function holds(v: Record<string, unknown>, fields: object): boolean {
  for (const [key, check] of Object.entries(fields)) if (!(check as Check<unknown>)(v[key])) return false;
  return true;
}

/** An object with these fields. */
export const obj = <T extends object>(fields: Fields<T>): Check<T> => (v): v is T => isRecord(v) && holds(v, fields);

/** A union told apart by a tag such as `kind` or `type`, with the other fields of every variant. */
export const tagged = <T extends Record<Tag, string>, Tag extends string>(
  tag: Tag, table: { [K in T[Tag]]: Fields<Extract<T, Record<Tag, K>>, Tag> },
): Check<T> => (v): v is T => {
  if (!isRecord(v)) return false;
  const name = v[tag];
  return typeof name === 'string' && Object.hasOwn(table, name) && holds(v, table[name as T[Tag]]);
};
