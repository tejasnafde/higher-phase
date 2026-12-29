// Draws the icon: the loaded train of the title page climbing the sheet, one
// wagon let go behind it. Same inks as src/ui/colours.ts.
// Usage: node icon.mjs (needs rsvg-convert; the pictures it makes are committed)
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const NIGHT = '#11161c';
const RED = '#a3121a';
const CHALK = '#e6e5dc';
const RAIL = '#59616a';

const sleepers = Array.from({ length: 16 }, (_, i) => `<rect x="${-760 + i * 100}" y="4" width="34" height="96" fill="#333c44"/>`).join('');
/** The picture on a field of 1024 by 1024. */
const picture = `
  <rect width="1024" height="1024" fill="${NIGHT}"/>
  <g transform="translate(540 640) rotate(-42)">
    ${sleepers}
    <rect x="-900" y="0" width="1900" height="20" fill="${RAIL}"/>
    <rect x="-900" y="66" width="1900" height="20" fill="${RAIL}"/>
    <rect x="-640" y="-226" width="200" height="206" fill="${RED}"/>
    <rect x="-330" y="-226" width="270" height="206" fill="${RED}"/>
    <path d="M-36 -20 V-316 H150 V-226 H330 L430 -20 Z" fill="${CHALK}"/>
  </g>`;

// Windows shows the whole square. A Mac icon is a rounded tile with air round it.
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${picture}</svg>`;
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <clipPath id="tile"><rect x="100" y="100" width="824" height="824" rx="185"/></clipPath>
  <g clip-path="url(#tile)"><g transform="translate(100 100) scale(${824 / 1024})">${picture}</g></g></svg>`;

mkdirSync(new URL('icons', import.meta.url), { recursive: true });
for (const [name, svg] of [['icon-win', square], ['icon-mac', tile]]) {
  execFileSync('rsvg-convert', ['-w', '1024', '-h', '1024', '-o', new URL(`icons/${name}.png`, import.meta.url).pathname], { input: svg });
}
