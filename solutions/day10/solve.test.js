// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: bring every robot of a walled region into a shelter of its own, with as few single steps as possible.
//   BR-1 a step moves one robot one tile up, down, left or right; walls (#) are never entered.
//   BR-2 every robot ends in a different shelter.
//   BR-3 two robots never share a tile — this never costs an extra step (robots are interchangeable).
//   BR-5 (part 2) broadcast: one instruction moves all robots of a region; a robot facing a wall stays put.
//   BR-6 (part 2) done when all robots sit in shelters at the same moment; a robot in a shelter still obeys.
//   BR-4 the answer multiplies the minimum of every region (regions are separated by blank lines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, distances, assign, regionCost, part1, chamber, broadcastCost, part2 } from './solve.js';

// The film's broadcast example: two chambers, one instruction stream.
// Alone: 3 + 6 steps. In lockstep: 13, e.g. RRRLLDRRURDRD.
const FILM2 = `###########
#@..#@....#
#.#S#.###.#
#...#...#S#
###########`;

// The film's corridor: greedy "nearest shelter first" pays 9 when the left robot picks first, the best pairing pays 5.
const CORRIDOR = `##########
#S..@.S.@#
##########`;

// The film's two-region map: 5 × 6 = 30.
const MAP = `${CORRIDOR}

#######
#@.#.S#
#.##..#
#..S#@#
#######`;

test('UC-1 parse splits regions at blank lines and finds robots and shelters', () => {
  const regions = parse(MAP);
  assert.equal(regions.length, 2);
  assert.deepEqual(regions[0].robots, [[1, 4], [1, 8]]);
  assert.deepEqual(regions[0].shelters, [[1, 1], [1, 6]]);
});

test('UC-1 BR-1 distances follow paths around walls', () => {
  const { grid } = parse('#####\n#@#S#\n#...#\n#####')[0];
  const d = distances(grid, [1, 1]);
  assert.equal(d.get('1,3'), 4);
  assert.equal(d.get('1,2'), undefined); // a wall is never reached
});

test('UC-1 BR-2 assignment finds the cheapest pairing, not the greedy one', () => {
  assert.equal(assign([[3, 1], [7, 2]]), 5);
  assert.equal(assign([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), 5);
});

test('UC-1 BR-2 the corridor costs 5, not the greedy 9', () => {
  assert.equal(regionCost(parse(CORRIDOR)[0]), 5);
});

test('UC-1 BR-3 robots in a row: the pairing sum already counts no waiting (role-swap argument, not simulated)', () => {
  // #@@SS#: the front robot takes the far shelter, the back robot the near one: 2 + 2.
  assert.equal(regionCost(parse('######\n#@@SS#\n######')[0]), 4);
});

test('UC-1 BR-2 a robot with no reachable shelter is an error', () => {
  assert.throws(() => regionCost(parse('#####\n#@#S#\n#####')[0]), /no shelter/);
});

test('UC-1 a region without robots is an error', () => {
  const empty = parse('#####\n#..S#\n#####')[0];
  assert.throws(() => regionCost(empty), /no robots/);
  assert.throws(() => broadcastCost(empty), /no robots/);
});

test('UC-1 assign handles fewer robots than shelters', () => {
  assert.equal(assign([[5, 1, 9]]), 1);
  assert.equal(assign([[4, 2, 8], [3, 7, 1]]), 3);
});

test('UC-1 BR-4 part 1 multiplies the regions', () => {
  assert.equal(regionCost(parse(MAP)[1]), 6);
  assert.equal(part1(MAP), 30);
});

test('UC-1 BR-5 chamber: a robot facing a wall stays on its tile', () => {
  const { next, toShelter } = chamber(parse('#####\n#@.S#\n#####')[0].grid, [1, 1]);
  assert.deepEqual(next[0], [0, 0, 0, 1]); // up, down, left blocked; right moves on
  assert.deepEqual(toShelter, [2, 1, 0]);
});

test('UC-1 BR-5 a wall lets a robot wait for free', () => {
  // R R: the left robot walks two tiles, the right one is home after one and leans on its wall.
  assert.equal(broadcastCost(parse('########\n#@.S#@S#\n########')[0]), 2);
});

test('UC-1 BR-6 a robot in a shelter must not be pushed out by the last instruction', () => {
  // Left robot needs R R and ends against its wall; right robot needs L and has no wall behind
  // its shelter. Any last move that brings one home pushes the other away: unsolvable.
  assert.throws(() => broadcastCost(parse('#########\n#@.S#.S@#\n#########')[0]), /never/);
});

test('UC-1 BR-5 robots sharing a chamber are rejected in broadcast mode', () => {
  assert.throws(() => broadcastCost(parse('######\n#@@SS#\n######')[0]), /share a chamber/);
});

test('UC-1 BR-5/BR-6 A* agrees with plain breadth-first search', () => {
  for (const region of [parse(MAP)[1], ...parse(`${FILM2}\n\n#####\n#@.S#\n#####`)]) assert.equal(broadcastCost(region), bfs(region));
});

test('UC-1 BR-4 part 2 multiplies the broadcast minimum of every region', () => {
  assert.equal(part2(FILM2), 13);
  assert.equal(part2(`${FILM2}\n\n#####\n#@.S#\n#####`), 26);
});


// Reference: plain breadth-first search over all joint positions (only for tiny maps).
function bfs({ grid, robots }) {
  const chambers = robots.map((r) => chamber(grid, r));
  let frontier = [robots.map(() => 0)];
  const seen = new Set([frontier[0].join(',')]);
  for (let steps = 0; frontier.length; steps++) {
    if (frontier.some((s) => s.every((p, i) => chambers[i].toShelter[p] === 0))) return steps;
    const next = [];
    for (const s of frontier)
      for (let d = 0; d < 4; d++) {
        const t = s.map((p, i) => chambers[i].next[p][d]);
        const key = t.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(t);
      }
    frontier = next;
  }
  return null;
}

// --- the film's data (docs/day10/script.js) must match the solution ---
test('film data: maps and numbers match the solution', async () => {
  const { data } = await import('../../docs/day10/script.js');
  const wall = (row) => `${'#'.repeat(row.length)}\n${row}\n${'#'.repeat(row.length)}`;
  assert.equal(data.region.join('\n'), MAP.split('\n\n')[1]);
  assert.equal(wall(data.corridor), CORRIDOR);
  assert.equal(regionCost(parse(wall(data.queue))[0]), 4);
  assert.equal(data.broadcast.join('\n'), FILM2);
  assert.throws(() => broadcastCost(parse(wall(data.stuck))[0]), /never/);
  // Walks are shortest and legal.
  const region = parse(MAP)[1];
  for (const w of data.walks) {
    const d = distances(region.grid, w[0]);
    const [r, c] = w.at(-1);
    assert.equal(region.grid[r][c], 'S');
    assert.equal(d.get(`${r},${c}`), w.length - 1);
  }
  // Replaying the instructions gives the listed states and ends with both robots in shelters.
  const grid = data.broadcast.map((row) => [...row]);
  const step = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  let pos = data.states[0];
  [...data.moves].forEach((m, i) => {
    pos = pos.map(([r, c]) => (grid[r + step[m][0]][c + step[m][1]] === '#' ? [r, c] : [r + step[m][0], c + step[m][1]]));
    assert.deepEqual(pos, data.states[i + 1]);
  });
  assert.ok(pos.every(([r, c]) => grid[r][c] === 'S'));
  assert.equal(data.moves.length, broadcastCost(parse(FILM2)[0]));
  assert.equal(data.real.tiles ** 12 > 5.8e14, true);
});
