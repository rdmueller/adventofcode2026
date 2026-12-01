// Usage: npm run solve -- <day> [part]
// Reads inputs/dayNN.txt (gitignored), runs docs/dayNN/solve.js and prints the answers.
// The solution lives in docs/ so the website can run the very same code in the browser.
import { readFile } from 'node:fs/promises';

const [day, part] = process.argv.slice(2);
if (!day) {
  console.error('Usage: npm run solve -- <day> [part]');
  process.exit(1);
}
const dd = String(day).padStart(2, '0');
const solution = await import(`../docs/day${dd}/solve.js`);
const input = await readFile(new URL(`../inputs/day${dd}.txt`, import.meta.url), 'utf8');

for (const p of part ? [part] : ['1', '2']) {
  const fn = solution[`part${p}`];
  if (fn) console.log(`Day ${dd} part ${p}:`, fn(input));
}
