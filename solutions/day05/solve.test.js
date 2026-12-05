// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC: sum every value a dial can show after at most N key presses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, press, reachable, part1, part2 } from './solve.js';

test('parse reads all six key kinds', () => {
  assert.deepEqual(parse('[3] [*4] [/5] [2->7] [oct] [bksp]\n'), [
    { kind: 'append', a: '3' },
    { kind: 'mul', a: 4n },
    { kind: 'div', a: 5n },
    { kind: 'swap', a: '2', b: '7' },
    { kind: 'oct' },
    { kind: 'bksp' },
  ]);
});

test('parse rejects unknown keys', () => {
  assert.throws(() => parse('[3] [sqrt]'), /unknown key "\[sqrt\]"/);
});

const k = (s) => parse(s)[0];

test('append replaces a lone 0 and otherwise adds digits', () => {
  assert.equal(press(0n, k('[3]')), 3n);
  assert.equal(press(3n, k('[3]')), 33n);
  assert.equal(press(12n, k('[45]')), 1245n);
});

test('multiply and floor-divide', () => {
  assert.equal(press(0n, k('[*7]')), 0n);
  assert.equal(press(12n, k('[*7]')), 84n);
  assert.equal(press(50n, k('[/6]')), 8n);
});

test('swap replaces every occurrence and drops leading zeros', () => {
  assert.equal(press(212n, k('[2->5]')), 515n);
  assert.equal(press(0n, k('[0->4]')), 4n);
  assert.equal(press(13n, k('[1->0]')), 3n);
  assert.equal(press(11n, k('[1->0]')), 0n);
});

test('oct writes the value in base 8 and reads the digits back as decimal', () => {
  assert.equal(press(64n, k('[oct]')), 100n);
  assert.equal(press(7n, k('[oct]')), 7n);
});

test('bksp drops the last digit and stops at 0', () => {
  assert.equal(press(47n, k('[bksp]')), 4n);
  assert.equal(press(4n, k('[bksp]')), 0n);
  assert.equal(press(0n, k('[bksp]')), 0n);
});

test('reachable collects values for 0, 1, 2 presses without duplicates', () => {
  const keys = parse('[2] [*3] [bksp]');
  assert.deepEqual([...reachable(keys, 0)], [0n]);
  assert.deepEqual([...reachable(keys, 1)].sort((x, y) => Number(x - y)), [0n, 2n]);
  assert.deepEqual([...reachable(keys, 2)].sort((x, y) => Number(x - y)), [0n, 2n, 6n, 22n]);
});

test('part1 sums all distinct values within three presses', () => {
  // 0 | 2 | 6, 22 | 18, 62, 66, 222  -> 398
  assert.equal(part1('[2] [*3] [bksp]'), '398');
});

test('a key that would overflow the display does nothing', () => {
  const keys = parse('[5] [*3]');
  // 0 | 5 | 55, 15 | 555, 165, 155, 45 | then only values <= 999 stay
  const values = reachable(keys, Infinity, 999n);
  assert.ok([...values].every((v) => v <= 999n));
  assert.ok(values.has(555n) && values.has(495n) && !values.has(1665n));
});

test('reachable with no press limit stops when no new value appears', () => {
  // [2] [bksp] on a two-digit display: 0, 2, 22 — then 222 overflows
  assert.deepEqual([...reachable(parse('[2] [bksp]'), Infinity, 99n)].sort(), [0n, 2n, 22n]);
});

test('part2 sums everything a four-digit display can reach', () => {
  // [5] [/2] [bksp]: 5, 55, 555, 5555, then halving and chopping
  assert.equal(part2('[5] [/2] [bksp]'), String(sumOf(reachable(parse('[5] [/2] [bksp]'), Infinity, 9999n))));
  assert.equal(part2('[3]'), '3702'); // 0 + 3 + 33 + 333 + 3333
});

const sumOf = (s) => [...s].reduce((a, b) => a + b, 0n);

// The film's numbers come from here, so they cannot drift from the solution.
test('film examples: every key example and trap gives the shown result', async () => {
  const { data } = await import('../../docs/day05/script.js');
  for (const { key, from, to } of [...data.keys, ...data.traps]) {
    assert.equal(press(BigInt(from), parse(key)[0]), BigInt(to), `${from} ${key}`);
  }
});

test('film part 2: two-digit display reaches 31 values (sum 1059), four digits 3063 (sum 10549322)', () => {
  const keys = parse('[2] [*3] [bksp]');
  const two = reachable(keys, Infinity, 99n);
  const four = reachable(keys, Infinity, 9999n);
  assert.deepEqual([two.size, sumOf(two)], [31, 1059n]);
  assert.deepEqual([four.size, sumOf(four)], [3063, 10549322n]);
});
