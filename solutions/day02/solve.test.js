// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, step, greedyOrder, part1, part2 } from './solve.js';

test('parse reads colour letters and ignores whitespace', () => {
  assert.deepEqual(parse('ry\ng \n'), [0, 2, 3]);
});

test('parse rejects unknown letters, naming the position', () => {
  assert.throws(() => parse('rx'), /position 2: "x"/);
});

test('step to the colour directly ahead costs 1', () => {
  assert.equal(step(0, 1), 1);
});

test('step to the own colour costs a full lap of 6', () => {
  assert.equal(step(3, 3), 6);
});

test('step wraps around the end of the cycle', () => {
  assert.equal(step(5, 0), 1); // violet -> red
  assert.equal(step(4, 2), 4); // blue -> yellow
});

test('part 1: own example "gyrrv" travels 3 + 5 + 4 + 6 + 5 = 23', () => {
  assert.equal(part1('gyrrv'), 23);
});

test('part 1: empty program travels 0', () => {
  assert.equal(part1(''), 0);
});

test('greedyOrder stays on the current colour while it lasts, then steps back around the cycle', () => {
  // start red: r, r (6 each), then v, b, g (5 each)
  assert.deepEqual(greedyOrder(parse('gbrvr')), parse('rrvbg'));
});

test('greedyOrder from red with no red left picks violet first', () => {
  assert.deepEqual(greedyOrder(parse('ov')), parse('vo'));
});

test('part 2: own example "gbrvr" rearranged to "rrvbg" travels 6 + 6 + 5 + 5 + 5 = 27', () => {
  assert.equal(part2('gbrvr'), 27);
});

test('part 2 is never shorter than part 1 (same letters, best order)', () => {
  const program = 'oyygbvrrgo';
  assert.ok(part2(program) >= part1(program));
});
