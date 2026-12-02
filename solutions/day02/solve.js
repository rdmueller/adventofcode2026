// Day 2 — a robot hops along an endless, repeating row of six colours.
// Each instruction names a colour; the robot moves to the next marker of that colour.

// The six colours in path order: red, orange, yellow, green, blue, violet.
export const COLOURS = ['r', 'o', 'y', 'g', 'b', 'v'];
const CYCLE = COLOURS.length;

/** Program letters -> colour indices (0..5); whitespace is ignored. */
export const parse = (input) =>
  [...input.replace(/\s+/g, '')].map((ch, i) => {
    const c = COLOURS.indexOf(ch);
    if (c < 0) throw new Error(`position ${i + 1}: "${ch}" is not a colour`);
    return c;
  });

/** Distance from a marker of colour `from` to the next marker of colour `to` (1..6). */
export const step = (from, to) => ((to - from - 1 + CYCLE) % CYCLE) + 1;

/** Total distance travelled, starting on red. */
export const part1 = (input) => travel(parse(input));

/**
 * Greedy reordering: before every move pick the remaining colour that sends the robot furthest.
 * Furthest means the own colour (6), then the one just behind it (5), and so on backwards.
 * With only six colours, counting letters is enough: O(n · 6) instead of sorting at every step.
 */
export const greedyOrder = (program) => {
  const left = Array(CYCLE).fill(0);
  for (const c of program) left[c]++;
  const order = [];
  let at = 0;
  while (order.length < program.length) {
    let pick = at;
    for (let back = 0; back < CYCLE; back++) {
      pick = (at - back + CYCLE) % CYCLE;
      if (left[pick]) break;
    }
    left[pick]--;
    order.push(pick);
    at = pick;
  }
  return order;
};

/** Total distance of a list of colour indices, starting on red. */
const travel = (program) => {
  let at = 0;
  let total = 0;
  for (const c of program) {
    total += step(at, c);
    at = c;
  }
  return total;
};

export const part2 = (input) => travel(greedyOrder(parse(input)));
