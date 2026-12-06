// Usage: npm run solve -- <day> [part]
// Reads inputs/dayNN.txt (+ optional inputs/dayNN.params.json, both gitignored), runs solutions/dayNN/solve.js and prints the answers.
import { readFile } from 'node:fs/promises';

const [day, part] = process.argv.slice(2);
if (!day) {
  console.error('Usage: npm run solve -- <day> [part]');
  process.exit(1);
}
const dd = String(day).padStart(2, '0');
const solution = await import(`./day${dd}/solve.js`);
const input = await readFile(new URL(`../inputs/day${dd}.txt`, import.meta.url), 'utf8');
// Optional per-user puzzle parameters that are not part of the input file (gitignored too).
const params = JSON.parse(
  await readFile(new URL(`../inputs/day${dd}.params.json`, import.meta.url), 'utf8').catch(() => 'null'),
);

for (const p of part ? [part] : ['1', '2']) {
  const fn = solution[`part${p}`];
  if (fn) console.log(`Day ${dd} part ${p}:`, fn(input, params ?? undefined));
}
