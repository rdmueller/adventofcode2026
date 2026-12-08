// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: read a secret word out of a string that grows from a short seed.
//   BR-1 step N copies the N letters that start at letter N (1-based), reversed, to the end.
//   BR-2 each step reads only the string as it was before that step.
//   BR-3 the word starts at a 1-based position and has a given length.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, extend, part1, letterAt, trail, part2, OFFSET } from './solve.js';

const NOTE = `Seed: xyz
Password start: 6
Password length: 5
`;

test('UC-1 parse reads seed, start and length', () => {
  assert.deepEqual(parse(NOTE), { seed: 'xyz', start: 6, length: 5 });
});

test('UC-1 parse rejects a start or length that is not a positive integer', () => {
  assert.throws(() => parse('Seed: xyz\nPassword start: six\nPassword length: 5'), /positive integer/);
  assert.throws(() => parse('Seed: xyz\nPassword start: 6\nPassword length: 0'), /positive integer/);
});

test('UC-1 BR-1 the first four steps by hand', () => {
  // xyz -> +x -> +zy -> +zxz -> +zyzx
  assert.equal(extend('xyz', 4), 'xyzx');
  assert.equal(extend('xyz', 5), 'xyzxzy');
  assert.equal(extend('xyz', 7), 'xyzxzyzxz');
  assert.equal(extend('xyz', 10), 'xyzxzyzxzzyzx');
});

test('UC-1 extend stops as soon as the string is long enough', () => {
  assert.equal(extend('xyz', 3), 'xyz');
  assert.equal(extend('xyz', 6), 'xyzxzy');
});

test('UC-1 BR-3 the word is read 1-based', () => {
  // xyzxzyzxzzyzx, letters 6..10
  assert.equal(part1(NOTE), 'yzxzz');
});

test('UC-1 BR-2 a one-letter seed cannot feed step 2', () => {
  assert.throws(() => extend('q', 10), /too short/);
});

// UC-2: the word starts 10^14 letters further on. Too far to build the string.
//   BR-4 a letter appended in step N is a copy of an earlier letter: follow it back.

test('UC-2 BR-4 letterAt agrees with the built string on every position', () => {
  const s = extend('xyz', 20000);
  for (let p = 1; p <= s.length; p++) assert.equal(letterAt('xyz', p), s[p - 1], `position ${p}`);
});

test('UC-2 BR-4 letterAt agrees with the built string for the smallest seed (two letters)', () => {
  const s = extend('ab', 20000);
  for (let p = 1; p <= s.length; p++) assert.equal(letterAt('ab', p), s[p - 1], `position ${p}`);
});

test('UC-2 BR-4 by hand: letter 13 -> letter 4 -> letter 1', () => {
  // xyzxzyzxz has 9 letters. Step 4 appends letters 10..13 = letters 7,6,5,4.
  // Letter 13 is the 4th appended (n = 4, k = 4) -> letter 2n - k = 4.
  // Letter 4 was appended by step 1 (n = 1, k = 1) -> letter 1, the seed's 'x'.
  assert.equal(letterAt('xyz', 13), 'x');
  assert.equal(letterAt('xyz', 4), 'x');
  assert.equal(letterAt('xyz', 12), 'z'); // k = 3 -> letter 5
});

test('UC-2 part2 shifts the start by 10^14', () => {
  assert.equal(OFFSET, 100000000000000);
  const { seed } = parse(NOTE);
  const want = [0, 1, 2, 3, 4].map((i) => letterAt(seed, OFFSET + 6 + i)).join('');
  assert.equal(part2(NOTE), want);
  assert.match(want, /^[xyz]{5}$/);
});

test('UC-2 letterAt refuses positions beyond safe integers and seeds below two letters', () => {
  assert.throws(() => letterAt('xyz', 2 ** 53), /safe/);
  assert.throws(() => letterAt('q', 5), /too short/);
  assert.throws(() => letterAt('xyz', 0), /position/);
});

test('UC-2 BR-4 trail lists every hop back to the seed', () => {
  assert.deepEqual(trail('xyz', 13), [13, 4, 1]);
  assert.deepEqual(trail('xyz', 2), [2]);
});

// --- the film's data (docs/day08/script.js) must match the solution ---
test('UC-1 film example as narrated', async () => {
  const { data } = await import('../../docs/day08/script.js');
  const note = `Seed: ${data.seed}\nPassword start: ${data.start}\nPassword length: ${data.length}`;
  let s = data.seed;
  for (const [i, step] of data.steps.entries()) {
    s = extend(data.seed, s.length + i + 1);
    assert.equal(s, step, `after step ${i + 1}`);
  }
  assert.equal(part1(note), data.word);
});

test('UC-2 film trail and far word as narrated', async () => {
  const { data } = await import('../../docs/day08/script.js');
  assert.deepEqual(trail(data.seed, data.backFrom), data.back);
  assert.deepEqual(trail(data.seed, OFFSET + data.start), data.farTrail);
  const note = `Seed: ${data.seed}\nPassword start: ${data.start}\nPassword length: ${data.length}`;
  assert.equal(part2(note), data.farWord);
});
