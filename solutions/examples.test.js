// Checks each day against the puzzle's own example, if it exists locally.
// inputs/dayNN.example.json = { "input": "...", "part1": ..., "part2": ..., "params"?: {...}, "more": [{ "input", "part1"?, "part2"? }] }
// ("more" is optional, for puzzles with several examples) — gitignored,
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
  const solution = await import(`./day${dd}/solve.js`);
  for (const [i, ex] of [example, ...(example.more ?? [])].entries()) {
    for (const part of ['part1', 'part2']) {
      if (ex[part] === undefined) continue;
      test(`day ${dd} ${part} matches puzzle example #${i + 1}`, () => {
        assert.equal(solution[part](ex.input, ex.params), ex[part]);
      });
    }
  }
}
