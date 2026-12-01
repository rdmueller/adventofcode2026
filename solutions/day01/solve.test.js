import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, countIds, mostCommon, part1 } from './solve.js';

const example = `57
57
55
57
76
78
57
45
43
78
43
76
43
78
57
45
57
76
43
43
76
`;

test('parse reads one ID per line and ignores blank lines', () => {
  assert.deepEqual(parse('1\n22\n\n333\n'), [1, 22, 333]);
});

test('countIds counts how often each ID occurs', () => {
  const counts = countIds(parse(example));
  assert.equal(counts.get(57), 6);
  assert.equal(counts.get(43), 5);
  assert.equal(counts.get(76), 4);
  assert.equal(counts.get(78), 3);
  assert.equal(counts.get(55), 1);
});

test('mostCommon returns the three most frequent IDs', () => {
  assert.deepEqual(mostCommon(countIds(parse(example)), 3), [57, 43, 76]);
});

test('part 1: example product is 186276', () => {
  assert.equal(part1(example), 186276);
});
