// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC: find the light in the exact middle of a tangled square grid of lights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, peel, part1, layout, orient, part2 } from './solve.js';

// The film's 5×5 grid. Row by row:
//   12 40  7 33 21
//    5 18 26  9 44
//   30  2 50 15 11
//    8 41  3 27 19
//   36 14 22  6 48
const GRID = [
  [12, 40, 7, 33, 21],
  [5, 18, 26, 9, 44],
  [30, 2, 50, 15, 11],
  [8, 41, 3, 27, 19],
  [36, 14, 22, 6, 48],
];

/** Builds a scrambled wiring list: each wire appears once, on a random side, lines shuffled. */
const manual = (grid, seed = 1) => {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out = new Map();
  const add = (a, b) => {
    const [from, to] = rnd() < 0.5 ? [a, b] : [b, a];
    if (!out.has(from)) out.set(from, []);
    out.get(from).push(to);
  };
  const n = grid.length;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (c + 1 < n) add(grid[r][c], grid[r][c + 1]);
      if (r + 1 < n) add(grid[r][c], grid[r + 1][c]);
    }
  const lines = [...out].map(([k, v]) => `${k}-${v.join(',')}`);
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [lines[i], lines[j]] = [lines[j], lines[i]];
  }
  return lines.join('\n') + '\n';
};

test('parse makes wires undirected and merges repeated lights', () => {
  const g = parse('4-7,9\n9-4\n7-2\n');
  assert.deepEqual([...g.get(4)].sort(), [7, 9]);
  assert.deepEqual([...g.get(7)].sort(), [2, 4]);
  assert.deepEqual([...g.get(9)], [4]);
  assert.deepEqual([...g.get(2)], [7]);
});

test('parse tolerates blank lines and CRLF', () => {
  const g = parse('1-2\r\n\r\n2-3\r\n');
  assert.deepEqual([...g.get(2)].sort(), [1, 3]);
});

test('3×3 grid: the middle has four wires', () => {
  // 10 11 12 / 13 14 15 / 16 17 18
  const text = '10-11,13\n11-12,14\n12-15\n13-14,16\n14-15,17\n15-18\n16-17\n17-18\n';
  assert.equal(part1(text), 14);
});

test('film grid 5×5: peeling removes 16 border lights, then 8, then leaves 50', () => {
  const layers = peel(parse(manual(GRID)));
  assert.deepEqual(layers.map((l) => l.length), [16, 8, 1]);
  assert.deepEqual(layers[1].sort((a, b) => a - b), [2, 3, 9, 15, 18, 26, 27, 41]);
  assert.deepEqual(layers[2], [50]);
});

test('film grid: answer does not depend on how the manual is scrambled', () => {
  for (const seed of [1, 2, 3, 42, 99]) assert.equal(part1(manual(GRID, seed)), 50);
});

test('1×1 grid: a single light with no wires is its own middle', () => {
  assert.equal(part1('77-\n'), 77);
});

test('larger grid 9×9 with random IDs', () => {
  const ids = Array.from({ length: 81 }, (_, i) => 1000 - 7 * i);
  const grid = Array.from({ length: 9 }, (_, r) => ids.slice(9 * r, 9 * r + 9));
  assert.equal(part1(manual(grid, 7)), grid[4][4]);
});

test('even side length has no single middle', () => {
  assert.throws(() => part1('1-2,3\n4-2,3\n'), /no single middle/);
});

const manhattan = ([a, b], [c, d]) => Math.abs(a - c) + Math.abs(b - d);

test('layout: wired lights are exactly one step apart and every cell is used once', () => {
  const g = parse(manual(GRID, 5));
  const pos = layout(g);
  for (const [id, ns] of g) for (const nb of ns) assert.equal(manhattan(pos.get(id), pos.get(nb)), 1);
  const cells = new Set([...pos.values()].map((p) => p.join(',')));
  assert.equal(cells.size, 25);
  for (const [x, y] of pos.values()) assert.ok(x >= 0 && x < 5 && y >= 0 && y < 5);
  assert.deepEqual(pos.get(50), [2, 2]);
});

test('orient: identity anchors reproduce the grid as drawn', () => {
  const pos = layout(parse(manual(GRID, 3)));
  const place = orient(pos, { 12: [0, 0], 40: [1, 0], 5: [0, 1] });
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) assert.deepEqual(place(pos.get(GRID[r][c])), [c, r]);
});

test('orient: collinear anchors leave two mirror images and are rejected', () => {
  const pos = layout(parse(manual(GRID)));
  assert.throws(() => orient(pos, { 12: [0, 0], 40: [1, 0], 7: [2, 0] }), /fit 2 orientations/);
});

test('orient: impossible anchors are rejected', () => {
  const pos = layout(parse(manual(GRID)));
  assert.throws(() => orient(pos, { 12: [0, 0], 40: [5, 0], 5: [0, 1] }), /fit 0 orientations/);
});

// The film's part-2 example: mirrored grid, 12 at (20,20), 40 at (20,19), 5 at (19,20).
const FILM_PARAMS = { anchors: { 12: [20, 20], 40: [20, 19], 5: [19, 20] }, target: 19 };

test('film grid part 2: light 19 lands at 17,16', () => {
  assert.equal(part2(manual(GRID, 11), FILM_PARAMS), '17,16');
  assert.equal(part2(manual(GRID, 11), { ...FILM_PARAMS, target: 50 }), '18,18');
  assert.equal(part2(manual(GRID, 11), { ...FILM_PARAMS, target: 48 }), '16,16');
});

test('part 2 result does not depend on the scramble', () => {
  for (const seed of [1, 2, 3, 42, 99]) assert.equal(part2(manual(GRID, seed), FILM_PARAMS), '17,16');
});

test('part 2 without parameters explains what is missing', () => {
  assert.throws(() => part2(manual(GRID)), /needs \{ anchors, target \}/);
});

test('orient accepts anchors as an ordered list, same result as an object', () => {
  const list = { anchors: [[12, [20, 20]], [40, [20, 19]], [5, [19, 20]]], target: 19 };
  assert.equal(part2(manual(GRID, 4), list), '17,16');
});

test('bad input gets clear errors', () => {
  assert.throws(() => part1(''), /empty wiring list/);
  assert.throws(() => parse('1-x\n'), /bad light id "x"/);
  assert.throws(() => orient(layout(parse(manual(GRID))), []), /no anchors/);
  assert.throws(() => layout(parse('1-2\n2-3\n3-4\n')), /expected 4 corners/);
});
