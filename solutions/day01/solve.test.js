// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, countIds, mostCommon, leastCommon, part1, part2 } from './solve.js';

// Counts: 42×6, 17×5, 88×4, 29×3, 5×2, 63×1, 71×1 — no tie at either boundary.
const example = [42, 17, 42, 88, 29, 17, 42, 5, 88, 63, 17, 42, 29, 88, 71, 17, 42, 5, 29, 88, 17, 42].join('\n');

test('parse reads one ID per line and ignores blank lines', () => {
  assert.deepEqual(parse('1\n22\n\n333\n'), [1, 22, 333]);
});

test('parse rejects lines that are not whole numbers, naming the line', () => {
  assert.throws(() => parse('12\nabc\n7'), /line 2: "abc"/);
});

test('countIds counts how often each ID occurs', () => {
  const counts = countIds(parse(example));
  assert.equal(counts.get(42), 6);
  assert.equal(counts.get(17), 5);
  assert.equal(counts.get(88), 4);
  assert.equal(counts.get(29), 3);
  assert.equal(counts.get(5), 2);
  assert.equal(counts.get(63), 1);
  assert.equal(counts.get(71), 1);
});

test('mostCommon returns the three most frequent IDs', () => {
  assert.deepEqual(mostCommon(countIds(parse(example)), 3), [42, 17, 88]);
});

test('mostCommon breaks ties by the smaller ID (puzzle leaves this open)', () => {
  assert.deepEqual(mostCommon(countIds(parse(`${example}\n29`)), 3), [42, 17, 29]);
});

test('part 1: own example product is 42 × 17 × 88', () => {
  assert.equal(part1(example), 62832);
});

test('leastCommon returns the three rarest IDs', () => {
  assert.deepEqual(leastCommon(countIds(parse(example)), 3), [63, 71, 5]);
});

test('leastCommon breaks ties by the smaller ID (puzzle leaves this open)', () => {
  assert.deepEqual(leastCommon(countIds(parse(`${example}\n3\n3`)), 3), [63, 71, 3]);
});

test('part 2: own example product is 63 × 71 × 5', () => {
  assert.equal(part2(example), 22365);
});
