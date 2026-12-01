// Checks each day against the puzzle's own example, if it exists locally.
// inputs/dayNN.example.json = { "input": "...", "part1": ..., "part2": ... } — gitignored,
// because puzzle examples are part of the puzzle text (AoC FAQ).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const dir = new URL('../inputs/', import.meta.url);
const files = (await readdir(dir).catch(() => [])).filter((f) => /^day\d\d\.example\.json$/.test(f));

if (!files.length) test('puzzle examples (local only)', { skip: 'no inputs/dayNN.example.json' }, () => {});

for (const file of files) {
  const dd = file.slice(3, 5);
  const example = JSON.parse(await readFile(new URL(file, dir), 'utf8'));
  const solution = await import(`../docs/day${dd}/solve.js`);
  for (const part of ['part1', 'part2']) {
    if (example[part] === undefined) continue;
    test(`day ${dd} ${part} matches the puzzle example`, () => {
      assert.equal(solution[part](example.input), example[part]);
    });
  }
}
