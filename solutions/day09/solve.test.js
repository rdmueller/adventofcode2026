// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: restore a grid of wire pieces and total their cost.
//   BR-1 every open tile holds a piece that links exactly two of its four neighbours (| - F 7 L J).
//   BR-2 a link must be returned: if A links to B, B links back to A. Walls and the edge accept no link.
//   BR-3 a blank tile is known once only one piece fits; given pieces are known.
//   BR-5 (part 2) all open tiles form one single closed loop; it must be the only one.
//   BR-4 cost = base (| 2, - 3, F 5, 7 7, L 11, J 13) × (1 + row + 1000 · column), summed over known tiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, deduce, render, factor, part1, loops, cost, part2 } from './solve.js';

// The film's board: two walls, one given corner.
const BOARD = `......
L..#..
......
....#.
......
`;

test('UC-1 parse reads rows of tiles', () => {
  assert.deepEqual(parse('.#\nF.\n'), [['.', '#'], ['F', '.']]);
});

test('UC-1 BR-4 position factor grows 1 per row and 1000 per column', () => {
  assert.equal(factor(0, 0), 1);
  assert.equal(factor(4, 0), 5);
  assert.equal(factor(0, 2), 2001);
  assert.equal(factor(3, 7), 7004);
});

test('UC-1 BR-1/BR-2 corners of a blank grid have only one choice', () => {
  assert.equal(render(deduce(parse('..\n..'))), 'F7\nLJ');
});

test('UC-1 BR-2 known neighbours force the pieces between them', () => {
  assert.equal(render(deduce(parse('...\n...'))), 'F-7\nL-J');
});

test('UC-1 BR-3 two fitting pieces leave the tile blank', () => {
  // Top row: (- -) or (7 F) both fit between F and 7.
  assert.equal(render(deduce(parse('....\n....\n....\n....'))).split('\n')[0], 'F..7');
});

test('UC-1 BR-2 a wall blocks links', () => {
  assert.equal(render(deduce(parse('..#..\n..#..'))), 'F7#F7\nLJ#LJ');
});

test('UC-1 BR-3 a tile where nothing fits stays blank and costs nothing', () => {
  // A single row: the ends would need a second link through the edge.
  assert.equal(render(deduce(parse('...'))), '...');
  assert.equal(part1('...'), 0);
});

test('UC-1 BR-4 cost of the 2x2 ring', () => {
  // F 5·1 + 7 7·1001 + L 11·2 + J 13·1002
  assert.equal(part1('..\n..'), 5 + 7007 + 22 + 13026);
});

test('UC-1 BR-3 given pieces count and are not changed', () => {
  // A given | in a corner fits nothing, but it is known and costs 2·1.
  assert.equal(part1('|#\n##'), 2);
});

test('UC-1 BR-3 the film board: part 1 knows the rim, twelve tiles stay open', () => {
  const known = render(deduce(parse(BOARD)));
  assert.equal(known, 'F..--7\nL..#FJ\nF..7L7\n|...#|\nL...-J');
  assert.equal([...known].filter((ch) => ch === '.').length, 12);
  assert.equal(part1(BOARD), 328317);
});

test('UC-2 BR-5 a blank 4x4 board has six loops', () => {
  assert.equal(loops(parse('....\n....\n....\n....'), 10).length, 6);
});

test('UC-2 BR-5 a loop may not close early', () => {
  // Two separate 2x2 rings are no single loop.
  assert.deepEqual(loops(parse('..#..\n..#..')), []);
  assert.throws(() => part2('..#..\n..#..'), /no single loop/);
});

test('UC-2 BR-5 more than one loop is an error', () => {
  assert.throws(() => part2('....\n....\n....\n....'), /more than one/);
});

test('UC-2 BR-5 the film board: without the given corner nine loops fit, with it one', () => {
  assert.equal(loops(parse(BOARD.replace('L', '.')), 20).length, 9);
  const [only, ...rest] = loops(parse(BOARD));
  assert.equal(rest.length, 0);
  assert.equal(only.map((r) => r.join('')).join('\n'), 'F----7\nL-7#FJ\nF7L7L7\n|L-J#|\nL----J');
});

test('UC-2 BR-4 cost of the whole loop', () => {
  assert.equal(cost([['F', '7'], ['L', 'J']]), 5 + 7007 + 22 + 13026);
  assert.equal(part2(BOARD), 457550);
});

test('UC-2 a given piece that points into a wall fits no loop', () => {
  assert.deepEqual(loops(parse('-.\n..')), []);
});

// --- the film's data (docs/day09/script.js) must match the solution ---
test('film data: board, part 1 result, costs and the nine loops', async () => {
  const { data } = await import('../../docs/day09/script.js');
  const board = data.board.join('\n');
  assert.equal(board, BOARD.trim());
  assert.equal(render(deduce(parse(board))), data.known.join('\n'));
  assert.equal(part1(board), data.cost1);
  assert.equal(part2(board), data.cost2);
  const nine = loops(parse(board.replace('L', '.')), 20).map((g) => g.map((r) => r.join('')));
  assert.deepEqual(nine.sort(), [...data.loops].sort());
  assert.deepEqual(loops(parse(board))[0].map((r) => r.join('')), data.loops[0]);
  assert.equal(render(deduce(parse(data.deadend.join('\n')))), data.deadend.join('\n'));
});

test('film data: the loop order walks the loop, the early pair are neighbours', async () => {
  const { data } = await import('../../docs/day09/script.js');
  const w = data.board[0].length;
  const open = data.board.join('').split('').filter((ch) => ch !== '#').length;
  assert.equal(new Set(data.order).size, open);
  const adj = (a, b) => Math.abs(Math.floor(a / w) - Math.floor(b / w)) + Math.abs((a % w) - (b % w)) === 1;
  data.order.forEach((x, i) => assert.ok(adj(x, data.order[(i + 1) % data.order.length])));
  const [i, j] = data.early;
  assert.ok(adj(data.order[i], data.order[j]) && j - i > 1);
});
