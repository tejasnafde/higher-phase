// The picture of the real country round the line (globe/region.png, made by
// assets/map/region.py): red is the way to the coast, green how the hills lie to
// the light, blue how dry or wet the land is. All that draws a coast reads it
// here, so there is one coast.
import { DataTexture } from 'three';

/** The north-west corner of the sheet and the length of its side, in metres of the folded map. The same as in region.py. */
export const SHEET = { x: -32000, z: -32000, side: 64000 } as const;
/** Metres from the coast at which the picture of the coast ends. */
export const REACH = 2500;

/** For every shader that asks where the coast is: metres to it, on land above nought. */
export const REGION_GLSL = /* glsl */ `
uniform sampler2D uRegion;
vec2 onSheet(vec2 at) { return (at - vec2(${SHEET.x.toFixed(1)}, ${SHEET.z.toFixed(1)})) / ${SHEET.side.toFixed(1)}; }
float shoreAt(vec2 at) { return (textureLod(uRegion, onSheet(at), 0.0).r - 0.5) * ${(REACH * 2).toFixed(1)}; }`;

/** Before the picture is here all is land, flat and neither wet nor dry. */
export function noRegion(): DataTexture { const t = new DataTexture(new Uint8Array([255, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; }
