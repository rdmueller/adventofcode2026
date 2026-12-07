// Own example data (same as in the film). The puzzle's example stays local: see solutions/examples.test.js.
// UC-1: find the coordinates of the target place from a note of place descriptions.
//   BR-1 a place may be described more than once; all descriptions must agree.
//   BR-2 a description may be used backwards (solve for the place it refers to).
//   BR-3 descriptions the target does not need may be incomplete or circular.
// UC-2: find the place marked X, which only follows from several descriptions at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, resolve, locate, part1, solveSystem, part2 } from './solve.js';

// The film's treasure note. KEY is the target.
//   MILL is known; OAK hangs off MILL; HILL is never described itself, but WELL
//   is described twice, and the second description pins HILL backwards.
const NOTE = `KEY is between OAK and WELL
OAK is +40,-20 from MILL
WELL is between MILL and HILL
WELL is +100,-40 from MILL
STONE is +5,+5 from FOG
FOG is -5,-5 from STONE
MILL is at 100,200`;

test('UC-1 parse reads all three kinds of description, duplicates included (BR-1)', () => {
  const c = parse(NOTE);
  assert.equal(c.length, 7);
  assert.deepEqual(c[0], { kind: 'between', p: 'KEY', a: 'OAK', b: 'WELL' });
  assert.deepEqual(c[1], { kind: 'offset', p: 'OAK', dx: 40n, dy: -20n, from: 'MILL' });
  assert.deepEqual(c[6], { kind: 'at', p: 'MILL', x: 100n, y: 200n });
});

test('UC-1 parse accepts signed zero offsets like -0,+0', () => {
  assert.deepEqual(parse('B is -0,+0 from A')[0], { kind: 'offset', p: 'B', dx: 0n, dy: 0n, from: 'A' });
});

test('UC-1 parse rejects unreadable lines', () => {
  assert.throws(() => parse('A is near B'), /cannot read line/);
});

test('UC-1 locate resolves forward descriptions', () => {
  const c = parse(NOTE);
  assert.deepEqual(locate(c, 'MILL'), [100n, 200n]);
  assert.deepEqual(locate(c, 'OAK'), [140n, 180n]);
  assert.deepEqual(locate(c, 'WELL'), [200n, 160n]);
  assert.deepEqual(locate(c, 'KEY'), [170n, 170n]);
});

test('UC-1 BR-2 a midpoint pins an endpoint backwards: B = 2M - A', () => {
  assert.deepEqual(locate(parse(NOTE), 'HILL'), [300n, 120n]);
});

test('UC-1 BR-2 an offset works backwards: Q = P - (dx, dy)', () => {
  assert.equal(part1('A is +3,-4 from SHOVEL\nA is at 10,10'), '7,14');
});

test('UC-1 BR-3 a circular decoy pair stays unknown and does no harm', () => {
  const pos = resolve(parse(NOTE));
  assert.equal(pos.has('STONE'), false);
  assert.equal(pos.has('FOG'), false);
  assert.equal(part1(NOTE.replaceAll('KEY', 'SHOVEL')), '170,170');
});

test('UC-1 BR-1 descriptions that disagree are reported', () => {
  assert.throws(() => part1('SHOVEL is at 1,1\nSHOVEL is +1,+0 from A\nA is at 0,0\nA is at 9,9'), /contradiction/);
});

test('UC-1 an undeterminable target is reported', () => {
  assert.throws(() => part1('SHOVEL is between A and B\nA is at 0,0'), /cannot determine "SHOVEL"/);
});

test('UC-1 negative coordinates work', () => {
  assert.equal(part1('A is at -10,-4\nSHOVEL is -6,+0 from A'), '-16,-4');
});

test('UC-1 midpoints stay exact when halves appear', () => {
  const c = parse('A is at 0,0\nB is at 1,3\nC is between A and B\nD is between B and C');
  assert.deepEqual(locate(c, 'C'), [1n, 3n, 1]); // (1/2, 3/2)
  assert.deepEqual(locate(c, 'D'), [3n, 9n, 2]); // (3/4, 9/4)
  assert.equal(part1('A is at 0,0\nB is at 1,3\nSHOVEL is between A and B'), '1/2,3/2');
});

test('UC-1 long chains need no recursion', () => {
  const lines = ['P0 is at 0,0'];
  for (let i = 1; i <= 20000; i++) lines.push(`P${i} is +1,-1 from P${i - 1}`);
  lines.push('SHOVEL is between P20000 and P0');
  assert.equal(part1(lines.reverse().join('\n')), '10000,-10000');
});

// --- UC-2 ---
// LANTERN is the midpoint of GATE and TOWER, and GATE sits +4,+2 from TOWER.
// No single description has just one unknown, so propagation is stuck; together
// they give TOWER = LANTERN - (2,1) = (8,9) and GATE = (12,11).
const RING = `LANTERN is between GATE and TOWER
GATE is +4,+2 from TOWER
LANTERN is at 10,10
X is -8,+0 from GATE`;

test('UC-2 propagation alone cannot place a pair that only fits together', () => {
  assert.equal(resolve(parse(RING)).has('TOWER'), false);
});

test('UC-2 solveSystem places it by solving the equations together', () => {
  const pos = solveSystem(parse(RING));
  assert.deepEqual(pos.get('TOWER'), ['8', '9']);
  assert.deepEqual(pos.get('GATE'), ['12', '11']);
  assert.equal(part2(RING), '4,11');
});

test('UC-2 solveSystem agrees with propagation where both work', () => {
  const pos = solveSystem(parse(NOTE));
  assert.deepEqual(pos.get('KEY'), ['170', '170']);
  assert.deepEqual(pos.get('HILL'), ['300', '120']);
  assert.equal(pos.has('STONE'), false);
});

test('UC-2 thirds and other fractions stay exact', () => {
  // M is the midpoint of P and Q, Q is the midpoint of M and R  ->  M = (2P + R) / 3.
  const t = 'M is between P and Q\nQ is between M and R\nP is at 0,0\nR is at 1,2\nX is +0,+0 from M';
  assert.equal(part2(t), '1/3,2/3');
});

test('UC-2 contradicting descriptions are reported', () => {
  assert.throws(() => solveSystem(parse('A is at 0,0\nB is +1,+1 from A\nB is at 5,5')), /contradiction/);
});

test('UC-2 an undeterminable X is reported', () => {
  assert.throws(() => part2('X is between A and B\nA is at 0,0'), /cannot determine "X"/);
});

// --- the film's data (docs/day07/script.js) must match the solution ---
test('UC-1 film note: rounds and positions as narrated', async () => {
  const { data } = await import('../../docs/day07/script.js');
  const c = parse(data.note.join('\n'));
  const pos = resolve(c);
  for (const [name, { at }] of Object.entries(data.places)) assert.deepEqual(locate(c, name), at.map(BigInt), name);
  for (const name of data.decoys) assert.equal(pos.has(name), false, name);
  // Order of discovery = rounds: everything of round r comes before round r + 1.
  const order = [...pos.keys()];
  const rounds = order.map((n) => data.places[n].round);
  assert.deepEqual(rounds, [...rounds].sort((a, b) => a - b));
});

test('UC-2 film ring and thirds as narrated', async () => {
  const { data } = await import('../../docs/day07/script.js');
  const ring = parse(data.ring.join('\n'));
  assert.equal(resolve(ring).has('CHEST'), false);
  const pos = solveSystem(ring);
  for (const [name, at] of Object.entries(data.ringPlaces)) assert.deepEqual(pos.get(name), at.map(String), name);
  assert.equal(part2(data.ring.join('\n').replaceAll('CHEST', 'X')), data.ringPlaces.CHEST.join(','));
  assert.deepEqual(solveSystem(parse(data.thirds.join('\n'))).get('M'), data.thirdsAnswer);
});

// --- edge cases from the review ---
test('UC-1 a midpoint of a place with itself pins it: A = M', () => {
  assert.equal(part1('M is at 3,4\nM is between SHOVEL and SHOVEL'), '3,4');
});

test('UC-2 a midpoint of a place with itself works in the system too', () => {
  assert.equal(part2('M is at 3,4\nM is between X and X'), '3,4');
});

test('UC-2 a contradiction in y alone is reported', () => {
  assert.throws(() => solveSystem(parse('A is at 0,0\nB is +1,+1 from A\nB is at 1,2')), /contradiction/);
});

test('UC-1 numbers beyond 2^53 stay exact', () => {
  assert.equal(part1('A is at 1,1\nSHOVEL is +9007199254740993,+0 from A'), '9007199254740994,1');
});

test('UC-1 a place on both sides of a midpoint: M between M and A means M = A', () => {
  assert.equal(part1('A is at 5,-2\nSHOVEL is between SHOVEL and A'), '5,-2');
  assert.equal(part2('A is at 5,-2\nX is between X and A'), '5,-2');
});

test('UC-1 a place offset from itself says nothing new (or contradicts)', () => {
  assert.equal(part1('SHOVEL is +0,+0 from SHOVEL\nSHOVEL is at 1,1'), '1,1');
  assert.throws(() => part1('SHOVEL is at 1,1\nSHOVEL is +1,+0 from SHOVEL'), /contradiction/);
  assert.throws(() => part1('SHOVEL is +0,+0 from SHOVEL'), /cannot determine/);
});
