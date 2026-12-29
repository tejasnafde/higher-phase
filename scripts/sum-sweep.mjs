// Adds up the parts of a seed sweep (.github/workflows/sweep.yml): games won on seeds 1 to 30 and 31 to 60.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2];
const rows = new Map();
for (const dir of readdirSync(root).sort((a, b) => a.match(/(\d+)-\d+$/)[1] - b.match(/(\d+)-\d+$/)[1])) {
  const set = Number(dir.match(/(\d+)-\d+$/)[1]) <= 30 ? 0 : 1;
  for (const line of readFileSync(join(root, dir, 'part.txt'), 'utf8').split('\n')) {
    const who = line.match(/^SWEEP (.+): (\d+) of (\d+) won; lost ?(.*)$/);
    const crop = line.match(/^SWEEP (.+): won (\d+) of (\d+), best (.+), missed ([\d.]+), water ([\d.]+)$/);
    const m = who ?? crop;
    if (!m) continue;
    const row = rows.get(m[1]) ?? [0, 1].map(() => ({ won: 0, of: 0, lost: [], best: 0, missed: 0, water: 0 }));
    rows.set(m[1], row);
    const x = row[set];
    x.won += Number(m[2]); x.of += Number(m[3]);
    if (who) x.lost.push(...m[4].split(' ').filter(Boolean));
    else { x.best += Number(m[4]) || 0; x.missed += m[5] * m[3]; x.water += m[6] * m[3]; x.crop = true; }
  }
}
if (rows.size === 0) { console.log('No results.'); process.exit(1); }
const cell = (x) => `${x.won} of ${x.of}${x.crop ? `; best ${x.best}; missed ${(x.missed / x.of).toFixed(1)}; water ${(x.water / x.of).toFixed(2)} m` : x.lost.length ? ` (lost ${x.lost.join(' ')})` : ''}`;
console.log('| Who | Seeds 1 to 30 | Seeds 31 to 60 |\n|---|---|---|');
for (const [name, [a, b]] of rows) console.log(`| ${name} | ${cell(a)} | ${cell(b)} |`);
