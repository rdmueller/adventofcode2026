// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC: count grid-aligned squares whose four corners are all marked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, part1, part2 } from './solve.js';

test('parse returns marked cells per row as column lists', () => {
  assert.deepEqual(parse('.#.\n#.#\n'), [[1], [0, 2]]);
});

test('parse rejects unknown characters, naming row and column', () => {
  assert.throws(() => parse('..\n.x'), /row 2, column 2: "x"/);
});

test('an empty field has no squares', () => {
  assert.equal(part1('...\n...\n...'), 0);
});

test('a tight 2x2 block is one square', () => {
  assert.equal(part1('##\n##'), 1);
});

test('a rectangle that is not square does not count', () => {
  assert.equal(part1('#..#\n#..#'), 0);
});

test('a diamond (tilted square) does not count', () => {
  assert.equal(part1('.#.\n#.#\n.#.'), 0);
});

test('three corners are not enough', () => {
  assert.equal(part1('#.#\n...\n#..'), 0);
});

test('a full 4x4 field holds 9 + 4 + 1 = 14 squares', () => {
  assert.equal(part1('####\n####\n####\n####'), 14);
});

test('a full 6x6 field holds 25 + 16 + 9 + 4 + 1 = 55 squares', () => {
  assert.equal(part1(Array(6).fill('######').join('\n')), 55);
});

// Part 2: squares at any rotation.
test('part 2: the diamond counts now', () => {
  assert.equal(part2('.#.\n#.#\n.#.'), 1);
});

test('part 2: a square tilted with side (2, 1) is found', () => {
  assert.equal(part2('..#.\n#...\n...#\n.#..'), 1);
});

test('part 2: a rectangle still does not count, even tilted', () => {
  assert.equal(part2('#..#\n#..#'), 0);
  assert.equal(part2('.#..\n#...\n...#\n..#.'), 0);
});

test('part 2: diagonals with odd sum (half-grid corners) are skipped', () => {
  assert.equal(part2('#..\n...\n.##\n#..'), 0); // diagonal (0,0)-(1,2): centre (0.5, 1), other corners not on grid points
});

test('part 2: a full 4x4 field holds 9·1 + 4·2 + 1·3 = 20 squares', () => {
  assert.equal(part2('####\n####\n####\n####'), 20);
});

test('part 2: a full 6x6 field holds 25 + 32 + 27 + 16 + 5 = 105 squares', () => {
  assert.equal(part2(Array(6).fill('######').join('\n')), 105);
});

test('part 2 never finds fewer squares than part 1', () => {
  const field = '##..#\n.#.#.\n#.##.\n..#.#\n#.#..';
  assert.ok(part2(field) >= part1(field));
});
