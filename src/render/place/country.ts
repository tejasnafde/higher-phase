// The country round the four places, painted once from the map of the whole Earth that is in this repo: land and rivers,
// how dry it is, the great towns, and the light on the hills.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, Texture, UnsignedByteType } from 'three';
import { SHAPES, stepsOfLat, stepsOfLon } from '../planet/planet';
import cities from '../planet/cities.json';
import reliefUrl from '../planet/relief.webp';
import { MIDDLE } from './frame';
import landUrl from './country-land.webp';
import lightUrl from './country-light.webp';

/** West, north, degrees across, degrees down. */
export const WINDOW = [MIDDLE.lon - 22, MIDDLE.lat + 20, 44, 40] as const;
/** The same of the two finer sheets that assets/map/country.py makes. */
export const NEAR = [60, 36, 30, 21] as const;
const N = 1024;

/** What the land is and the light on its hills, from the same pictures taken from space as the cells of the places. */
export async function readCountry(): Promise<{ land: Texture; light: Texture }> {
  const [land, light] = await Promise.all([landUrl, lightUrl].map(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const t = new Texture(image);
    t.flipY = false; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }));
  return { land: land!, light: light! };
}

export async function paintCountry(): Promise<DataTexture> {
  const sheet = (): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = N; c.height = N; return c.getContext('2d', { willReadFrequently: true })!; };
  const [west, north, wide, deep] = WINDOW, x0 = stepsOfLon(west), y0 = stepsOfLat(north), kx = N / (stepsOfLon(west + wide) - x0), ky = N / (y0 - stepsOfLat(north - deep));
  const { vertices: v, triangles: t, riverStarts, riverPoints } = SHAPES;
  const land = sheet(), towns = sheet(), hills = sheet();
  land.fillStyle = '#000'; land.fillRect(0, 0, N, N);
  land.beginPath();
  for (let i = 0; i < t.length; i += 3) {
    const at = [0, 1, 2].map((k) => { const c = t[i + k]!; return [(v[c * 2]! - x0) * kx, (y0 - v[c * 2 + 1]!) * ky] as const; }), [a, b, c] = at as [readonly [number, number], readonly [number, number], readonly [number, number]];
    if (Math.max(a[0], b[0], c[0]) < 0 || Math.min(a[0], b[0], c[0]) > N || Math.max(a[1], b[1], c[1]) < 0 || Math.min(a[1], b[1], c[1]) > N) continue;
    land.moveTo(...a); land.lineTo(...b); land.lineTo(...c); land.closePath();
  }
  land.fillStyle = '#fff'; land.strokeStyle = '#fff'; land.lineWidth = 0.7; land.fill(); land.stroke();
  for (let i = 0; i + 1 < riverStarts.length; i += 1) {
    const from = riverStarts[i]!, to = riverStarts[i + 1]!;
    land.beginPath();
    for (let k = from; k < to; k += 1) land.lineTo((riverPoints[k * 2]! - x0) * kx, (y0 - riverPoints[k * 2 + 1]!) * ky);
    land.strokeStyle = 'rgba(0,0,0,.62)'; land.lineWidth = 1.5; land.stroke();
  }
  towns.fillStyle = '#000'; towns.fillRect(0, 0, N, N);
  towns.globalCompositeOperation = 'lighter';
  for (const [, lon, lat, millions] of cities as [string, number, number, number][]) {
    const x = (stepsOfLon(lon) - x0) * kx, y = (y0 - stepsOfLat(lat)) * ky, r = 2.2 + Math.sqrt(millions) * 1.9;
    if (x < -40 || y < -40 || x > N + 40 || y > N + 40) continue;
    const g = towns.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#999'); g.addColorStop(1, '#000');
    towns.fillStyle = g; towns.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const relief = new Image();
  relief.src = reliefUrl;
  await relief.decode();
  const sx = relief.width / 360, sy = relief.height / 180;
  hills.imageSmoothingQuality = 'high';
  hills.drawImage(relief, (west + 180) * sx, (90 - north) * sy, wide * sx, deep * sy, 0, 0, N, N);
  const [a, b, c] = [land, towns, hills].map((s) => s.getImageData(0, 0, N, N).data) as [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < out.length; i += 4) { out[i] = a[i]!; out[i + 1] = c[i + 2]!; out[i + 2] = b[i]!; out[i + 3] = c[i + 1]!; }
  const texture = new DataTexture(out, N, N, RGBAFormat, UnsignedByteType);
  texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true;
  return texture;
}
