/** A small generator of whole numbers for the made-up worlds. */
export function dice(seed: number): (n: number) => number {
  let x = seed * 2654435761 >>> 0;
  return (n) => { x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0; const y = Math.imul(x ^ (x >>> 12), 0x297a2d39); return ((y ^ (y >>> 15)) >>> 0) % n; };
}
