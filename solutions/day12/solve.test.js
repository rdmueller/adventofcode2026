// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: find the fewest steps across a nested hall, from the left edge to the right edge.
//   BR-1 a room's layout has exactly one door in each outer wall.
//   BR-2 nesting: depth 0 is the layout; depth d is the template grid of depth d-1 blocks.
//        The hall is the root at depth expansions + 1.
//   BR-3 steps go up, down, left, right over floor cells; start on any floor cell of the leftmost
//        column, end on any floor cell of the rightmost column.
//   BR-4 a block is summarised by its transit doors and their distances; the result must match a
//        plain BFS over the fully drawn map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, doorsOf, layoutSummary, summarise, crossing, part1 } from './solve.js';

export const FILM = `Room "T":

xxvxx
xTTTx
hTxTh
xTTTx
xxvxx

##.##
#...#
..#..
#...#
##.##


Room "h":

xxxxx
xxxxx
hhhhh
xxxxx
xxxxx

##.##
#####
.....
#####
##.##


Room "v":

xxvxx
xxvxx
xxvxx
xxvxx
xxvxx

##.##
##.##
.#.#.
##.##
##.##


Room "x":

xxxxx
xxxxx
xxxxx
xxxxx
xxxxx

##.##
#####
.###.
#####
##.##
`;

// Reference: draw the whole map and run a BFS (only feasible for small depths).
function draw({ rooms }, root, depth) {
  let names = [root];
  for (let i = 0; i < depth; i++) {
    const next = [];
    for (const row of names) {
      const t = [...row].map((ch) => rooms.get(ch).template);
      for (let r = 0; r < t[0].length; r++) next.push(t.map((g) => g[r]).join(''));
    }
    names = next;
  }
  const cells = [];
  for (const row of names) {
    const l = [...row].map((ch) => rooms.get(ch).layout);
    for (let r = 0; r < l[0].length; r++) cells.push(l.map((g) => g[r]).join(''));
  }
  return cells;
}

function bfsAcross(cells) {
  const h = cells.length;
  const w = cells[0].length;
  const dist = cells.map((row) => Array(w).fill(-1));
  const queue = [];
  for (let r = 0; r < h; r++) if (cells[r][0] === '.') { dist[r][0] = 0; queue.push([r, 0]); }
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    if (c === w - 1) return dist[r][c];
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < h && cc >= 0 && cc < w && cells[rr][cc] === '.' && dist[rr][cc] < 0) {
        dist[rr][cc] = dist[r][c] + 1;
        queue.push([rr, cc]);
      }
    }
  }
  return Infinity;
}

test('UC-1: parse reads four 5×5 rooms', () => {
  const { n, rooms } = parse(FILM);
  assert.equal(n, 5);
  assert.deepEqual([...rooms.keys()], ['T', 'h', 'v', 'x']);
  assert.equal(rooms.get('T').template[2], 'hTxTh');
  assert.equal(rooms.get('v').layout[2], '.#.#.');
});

test('UC-1 BR-1: doors sit in the outer walls, exactly one per side', () => {
  assert.deepEqual(doorsOf(parse(FILM).rooms.get('T').layout).map((d) => [d.side, d.offset]), [
    ['N', 2], ['E', 2], ['S', 2], ['W', 2],
  ]);
  assert.throws(() => doorsOf(['#####', '#...#', '#.#..', '#...#', '##.##']), /exactly one door/);
});

test('UC-1 BR-4: a corridor room keeps only the two doors that lead somewhere', () => {
  const s = layoutSummary(parse(FILM).rooms.get('h').layout);
  assert.deepEqual(s.doors.map((d) => d.side), ['E', 'W']);
  assert.deepEqual(s.dist, [[0, 4], [4, 0]]);
});

test('UC-1 BR-4: a room whose doors are all dead ends has an empty summary', () => {
  assert.deepEqual(layoutSummary(parse(FILM).rooms.get('x').layout).doors, []);
  assert.deepEqual(layoutSummary(['##.##', '##.##', '.###.', '#####', '##.##']).doors, []);
});

test('UC-1 BR-3: the root layout alone (depth 0) is crossed in 6 steps', () => {
  assert.equal(crossing(summarise(parse(FILM), 'T', 0)), 6);
});

test('UC-1 BR-2 BR-4: summaries match a BFS over the drawn map for depths 1 to 3', () => {
  const sch = parse(FILM);
  for (const depth of [1, 2, 3]) {
    assert.equal(crossing(summarise(sch, 'T', depth)), bfsAcross(draw(sch, 'T', depth)), `depth ${depth}`);
  }
});

// Asymmetric 4×4 rooms: doors off-centre, mixed templates (catches swapped rows/columns or offsets).
const ODD = `Room "A":

ABcA
cAAB
BcAc
AABA

#.##
...#
#...
##.#


Room "B":

BAAc
AcBA
cABB
BBAA

##.#
....
#..#
#.##


Room "c":

cBAA
AAcB
BcAA
cAcB

#.##
#...
...#
#.##
`;

test('UC-1 BR-1 BR-2 BR-4: asymmetric rooms with off-centre doors match the BFS for depths 0 to 2', () => {
  const sch = parse(ODD);
  for (const root of ['A', 'B', 'c']) {
    for (const depth of [0, 1, 2]) {
      assert.equal(crossing(summarise(sch, root, depth)), bfsAcross(draw(sch, root, depth)), `${root} depth ${depth}`);
    }
  }
});

test('UC-1: input checks — CRLF, unknown root, floor in a corner', () => {
  assert.equal(part1(FILM.replace(/\n/g, '\r\n'), { expansions: 1 }), '186');
  assert.throws(() => part1(FILM, { root: 'Q' }), /unknown root/);
  assert.throws(() => doorsOf(['.#.##', '#...#', '..#..', '#...#', '##.##']), /corners/);
});

// My first own example, without structure: transit doors grow about ×5 per level (film: "wild").
const WILD = `Room "T":\n\nTabab\naTbba\nbbTab\nabaTb\nbabaT\n\n##.##\n#...#\n..#..\n#...#\n##.##\n\n\nRoom "a":\n\naaTaa\nabbba\nTbabb\nabbba\naaTaa\n\n##.##\n#####\n.....\n#####\n##.##\n\n\nRoom "b":\n\nbTbTb\nTaaaT\nbTbTb\nTaaaT\nbTbTb\n\n##.##\n#..##\n..#..\n##..#\n##.##\n`;

test('UC-1 BR-4: the film\'s door counts of my first, unstructured example (depths 0 to 4)', async () => {
  const { data } = await import('../../docs/day12/script.js');
  const sch = parse(WILD);
  const memo = new Map();
  for (let depth = 0; depth <= 4; depth++) {
    assert.equal(summarise(sch, 'T', depth, memo).doors.length, data.wild[depth], `depth ${depth}`);
  }
});

test('UC-1: film numbers — 0, 1 and 2 expansions', () => {
  assert.equal(part1(FILM, { expansions: 0 }), '36');
  assert.equal(part1(FILM, { expansions: 1 }), '186');
  assert.equal(part1(FILM, { expansions: 2 }), '936');
});

test('UC-1: the default is eight expansions (depth 9, 5^10 cells wide)', () => {
  assert.equal(part1(FILM), '14648436');
  assert.ok(14648436 > 5 ** 10, 'at least one step per column');
});

test('UC-1 BR-4: every block of the film keeps one transit door in the middle of each side', () => {
  const s = summarise(parse(FILM), 'T', 4);
  assert.deepEqual(s.doors.map((d) => d.side).sort(), ['E', 'N', 'S', 'W']);
  assert.ok(s.doors.every((d) => d.offset === (5 ** 5 - 1) / 2));
});

test('UC-1: no path is reported as such', () => {
  const blocked = FILM.replace('xxvxx\nxTTTx\nhTxTh\nxTTTx\nxxvxx', 'xxxxx\nxxxxx\nxxxxx\nxxxxx\nxxxxx');
  assert.notEqual(blocked, FILM);
  assert.equal(part1(blocked, { expansions: 0 }), 'no path');
});

test('UC-1: the film script uses exactly these rooms and distances', async () => {
  const { data } = await import('../../docs/day12/script.js');
  const { rooms } = parse(FILM);
  for (const [name, room] of Object.entries(data.rooms)) {
    assert.deepEqual(room.template, rooms.get(name).template, name);
    assert.deepEqual(room.layout, rooms.get(name).layout, name);
  }
  const memo = new Map();
  data.dists.forEach((d, depth) => {
    assert.equal(crossing(summarise(parse(FILM), 'T', depth, memo)), d, `depth ${depth}`);
    if (depth) assert.equal(d, 5 * data.dists[depth - 1] + 6);
  });
});
