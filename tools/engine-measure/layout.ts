// Checks src/engine/layout.ts and prints sizes and the matrix for docs/ENGINE.md; with `doc` it prints docs/ENGINE-TABLES.md.
import { check, document, matrix, SENDS, SYSTEMS, total } from '../../src/engine/layout.ts'
export { cellsOf, check, READS, SENDS, TABLES, WORDS as words } from '../../src/engine/layout.ts'
if (process.argv[1]?.endsWith('layout.ts')) {
  const bad = check(); if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
  const { grid, none, links } = matrix(), n = Object.keys(SYSTEMS).length
  if (process.argv[2] === 'doc') process.stdout.write(document())
  else console.log(`layout is sound\n${total()}\n\n${grid}\n${links} of ${n * (n - 1)} one-way links; no link either way: ${none.length}: ${none.join(' ')}\n${SENDS.length} messages`)
}
