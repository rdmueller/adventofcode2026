// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC: find the shortest repeating pattern that reproduces each partly unreadable ribbon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, shortestPeriod, part1, part2 } from './solve.js';

test('parse returns one string per line and ignores blank trailing lines', () => {
  assert.deepEqual(parse('rg\n?b\n\n'), ['rg', '?b']);
});

test('parse rejects characters outside the six colours and "?"', () => {
  assert.throws(() => parse('rg\nrx'), /line 2, position 2: "x"/);
});

test('a single colour repeats with period 1', () => {
  assert.equal(shortestPeriod('ggggg'), 1);
});

test('a fully unreadable ribbon needs one instruction', () => {
  assert.equal(shortestPeriod('????'), 1);
});

test('a clean repeat is found even when the tail is cut off', () => {
  assert.equal(shortestPeriod('yobyoby'), 3);
});

test('no repeat at all: the whole ribbon is the pattern', () => {
  assert.equal(shortestPeriod('rgby'), 4);
});

test('a wildcard lets a shorter period fit', () => {
  // every known cell is v → period 1
  assert.equal(shortestPeriod('v?v?v'), 1);
  // period 2 puts o and g in the same slot; period 3 fits
  assert.equal(shortestPeriod('o?g?o'), 3);
});

test('wildcards are not transitive: two different colours far apart still clash', () => {
  // period 2: slot 0 holds r, ?, b → clash
  assert.equal(shortestPeriod('r???b'), 3);
});

test('a period may be longer than half the ribbon', () => {
  assert.equal(shortestPeriod('rgr?g'), 3);
  assert.equal(shortestPeriod('rgbrr'), 4);
});

test('part1 sums the shortest periods over all ribbons', () => {
  assert.equal(part1('ggggg\nrgby\nyobyoby\n'), 1 + 4 + 3);
});

// UC part 2: the lines are pieces of ONE ribbon — glue them together first.
test('part2 glues all lines into one ribbon before searching', () => {
  // separately 1 + 1; glued, every shorter period mixes g and b in one slot
  assert.equal(part2('ggg\nbbb\n'), 6);
  assert.equal(part2('rg\nbr\ngb\n'), 3);
});

test('part2 handles a long ribbon with wildcards quickly', () => {
  const pattern = 'roygbvrgb';
  const ribbon = Array.from({ length: 20000 }, (_, i) => (i % 7 === 0 ? '?' : pattern[i % pattern.length])).join('');
  const lines = ribbon.match(/.{1,6}/g).join('\n');
  assert.equal(part2(lines), pattern.length);
});
