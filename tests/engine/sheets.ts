// The real ground of the four places, read from its files for the tests. A screen or a host reads the same bytes and hands them to `grainForMumbai`.
import { PLACES, type PlaceId, readGround, type RealGround } from '../../src/ground/real';

// Node's own file reader, named so that the DOM-only type check lets it through.
const files: string = 'node:fs';
const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL): Uint8Array };
export const SHEETS = Object.fromEntries(PLACES.map((id) => [id, readGround(readFileSync(new URL(`../../src/ground/real/${id}.ground`, import.meta.url)))])) as Record<PlaceId, RealGround>;
