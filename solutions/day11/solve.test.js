// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: run a one-register program on a start value and report the final register value.
//   BR-1 "acc = acc + X" adds X; "acc = X - acc" mirrors the register around X/2.
//   BR-2 an optional "if acc < Y" / "if acc > Y" runs the line only when the condition holds (strict).
//   BR-3 lines run once, top to bottom; no jumps.
//   BR-4 values can exceed 2^53, so arithmetic is exact (BigInt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, run, part1, preimages, countAt, part2 } from './solve.js';

const FILM = `acc = acc + 7
acc = 50 - acc if acc > 20
acc = acc + -4 if acc < 10
acc = 100 - acc`;

test('UC-1 BR-1: parse reads both instruction kinds and optional conditions', () => {
  assert.deepEqual(parse('acc = acc + -3\nacc = 93 - acc if acc < 5'), [
    { op: 'add', x: -3n, cond: null },
    { op: 'sub', x: 93n, cond: { cmp: '<', y: 5n } },
  ]);
});

test('UC-1 BR-1: add and mirror', () => {
  assert.equal(run(parse('acc = acc + 5'), 10n), 15n);
  assert.equal(run(parse('acc = 30 - acc'), 10n), 20n);
});

test('UC-1 BR-2: conditions are strict', () => {
  const prog = parse('acc = acc + 1 if acc < 3');
  assert.equal(run(prog, 2n), 3n);
  assert.equal(run(prog, 3n), 3n);
  const gt = parse('acc = acc + 1 if acc > 3');
  assert.equal(run(gt, 3n), 3n);
  assert.equal(run(gt, 4n), 5n);
});

test('UC-1 BR-3: film program, start 20 vs 21', () => {
  // 20 → 27 → 23 (mirror, 27 > 20) → 23 → 77
  assert.equal(run(parse(FILM), 20n), 77n);
  // 1 → 8 → 8 → 4 → 96
  assert.equal(run(parse(FILM), 1n), 96n);
});

test('UC-1 BR-4: exact beyond 2^53', () => {
  assert.equal(run(parse('acc = acc + 9007199254740993'), 1n), 9007199254740994n);
});

test('UC-1: part1 starts at the given item number (default 2026)', () => {
  assert.equal(part1(FILM, { start: 20 }), '77');
  assert.equal(part1('acc = acc + 1'), '2027');
});

// UC-2 (part 2): count every integer start value that ends at the target (default 2026).
//   BR-5 start values are all integers, negative ones included.
//   BR-6 the answer is finite: a line either keeps a value or moves it by a bijection, so each
//        end value has at most 2^(guarded lines) start values.

// brute force over a window that is wide enough for small programs
const brute = (prog, target, lo = -500n, hi = 500n) => {
  let n = 0n;
  for (let a = lo; a <= hi; a++) if (run(prog, a) === target) n++;
  return n;
};

test('UC-2 BR-6: no guard means exactly one start value', () => {
  assert.equal(part2('acc = acc + 1\nacc = 10 - acc', { target: 3 }), '1');
});

test('UC-2 BR-6: a guarded mirror can fold two values onto one', () => {
  // values above 5 are mirrored around 5: 7 -> 3, and 3 stays 3
  const prog = parse('acc = 10 - acc if acc > 5');
  assert.equal(part2('acc = 10 - acc if acc > 5', { target: 3 }), '2');
  assert.equal(brute(prog, 3n), 2n);
  // 5 itself: only 5 (the mirror of 5 is 5, but 5 is not > 5)
  assert.equal(part2('acc = 10 - acc if acc > 5', { target: 5 }), '1');
  // nothing lands above 5
  assert.equal(part2('acc = 10 - acc if acc > 5', { target: 8 }), '0');
});

test('UC-2: film program matches brute force for every target in a window', () => {
  const prog = parse(FILM);
  const counts = preimages(prog);
  for (let t = -40n; t <= 140n; t++) assert.equal(countAt(counts, t), brute(prog, t), `target ${t}`);
});

test('UC-2: random small programs match brute force', () => {
  let seed = 11;
  const rnd = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  for (let k = 0; k < 40; k++) {
    const lines = [];
    for (let i = 0; i < 6; i++) {
      const x = rnd(60) - 20;
      const body = rnd(2) ? `acc = acc + ${x}` : `acc = ${x} - acc`;
      lines.push(rnd(3) ? `${body} if acc ${rnd(2) ? '<' : '>'} ${rnd(40) - 15}` : body);
    }
    const prog = parse(lines.join('\n'));
    const counts = preimages(prog);
    for (let t = -30n; t <= 30n; t++) assert.equal(countAt(counts, t), brute(prog, t, -400n, 400n), `${lines} @${t}`);
  }
});

test('UC-2: film program — counts per end value, as shown in the film', () => {
  // 96 is reached from 1 (1→8→8→4→96) and from 35 (35→42→8→4→96)
  assert.equal(run(parse(FILM), 35n), 96n);
  assert.equal(part2(FILM, { target: 96 }), '2');
  assert.equal(part2(FILM, { target: 77 }), '1');
  assert.equal(part2(FILM, { target: 92 }), '0');
  // inside the window -50..150: 71–79 once, 80–90 twice, 91–94 never, from 95 on twice
  const window = preimages(parse(FILM))
    .filter(([lo, hi]) => hi >= -50n && lo <= 150n)
    .map(([lo, hi, n]) => [lo < -50n ? -50n : lo, hi > 150n ? 150n : hi, n]);
  assert.deepEqual(window, [[71n, 79n, 1n], [80n, 90n, 2n], [95n, 150n, 2n]]);
});

test('UC-2 BR-4 BR-5: counting stays exact beyond 2^53, negative starts included', () => {
  // values above 5 are mirrored around 5·10^16: 10^17 - 3 lands on 3, and 3 stays 3
  assert.equal(part2('acc = 100000000000000000 - acc if acc > 5', { target: 3 }), '2');
  assert.equal(part2('acc = 100000000000000000 - acc if acc > 5', { target: 99999999999999999 }), '0');
  // -9007199254740995 + 10 = -9007199254740985; only start -9007199254740995 gets there
  assert.equal(part2('acc = acc + 10', { target: -9007199254740985 }), '1');
});
