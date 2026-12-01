// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, countIds, mostCommon, leastCommon, part1, part2 } from './solve.js';

const example = [42, 17, 42, 88, 17, 42, 5, 88, 17, 42, 63, 88, 17, 42, 5].join('\n');

test('parse reads one ID per line and ignores blank lines', () => {
  assert.deepEqual(parse('1\n22\n\n333\n'), [1, 22, 333]);
});

test('parse rejects lines that are not whole numbers, naming the line', () => {
  assert.throws(() => parse('12\nabc\n7'), /line 2: "abc"/);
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

test('mostCommon breaks ties by the smaller ID (puzzle leaves this open)', () => {
  assert.deepEqual(mostCommon(countIds(parse(`${example}\n5`)), 3), [42, 17, 5]);
});

test('part 1: own example product is 42 × 17 × 88', () => {
  assert.equal(part1(example), 62832);
});

test('leastCommon returns the three rarest IDs', () => {
  assert.deepEqual(leastCommon(countIds(parse(example)), 3), [63, 5, 88]);
});

test('leastCommon breaks ties by the smaller ID (puzzle leaves this open)', () => {
  assert.deepEqual(leastCommon(countIds(parse(`${example}\n7\n7\n7`)), 3), [63, 5, 7]);
});

test('part 2: own example product is 63 × 5 × 88', () => {
  assert.equal(part2(example), 27720);
});
