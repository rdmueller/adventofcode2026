import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, countIds, mostCommon, part1 } from './solve.js';

// Own example data (same as in the film).
const example = [42, 17, 42, 88, 17, 42, 5, 88, 17, 42, 63, 88, 17, 42, 5].join('\n');

test('parse reads one ID per line and ignores blank lines', () => {
  assert.deepEqual(parse('1\n22\n\n333\n'), [1, 22, 333]);
});

test('countIds counts how often each ID occurs', () => {
  const counts = countIds(parse(example));
  assert.equal(counts.get(42), 5);
  assert.equal(counts.get(17), 4);
  assert.equal(counts.get(88), 3);
  assert.equal(counts.get(5), 2);
  assert.equal(counts.get(63), 1);
});

test('mostCommon returns the three most frequent IDs', () => {
  assert.deepEqual(mostCommon(countIds(parse(example)), 3), [42, 17, 88]);
});

test('part 1: own example product is 42 × 17 × 88', () => {
  assert.equal(part1(example), 62832);
});
