// Day 3 — count grid-aligned squares whose four corners are all marked ('#').
//
// Idea: every square has a top edge — two marks in the same row, d columns apart.
// For each such pair, look d rows further down: are both columns marked there too?
// Each square has exactly one top edge, so nothing is counted twice.
// Cost: O(Σ k_row²) pair checks, each O(1) via a Set per row.

/** Map text -> marked columns per row (array of sorted column lists). */
export const parse = (input) =>
  input
    .trimEnd()
    .split('\n')
    .map((line, r) =>
      [...line.trimEnd()].flatMap((ch, c) => {
        if (ch === '#') return [c];
        if (ch === '.') return [];
        throw new Error(`row ${r + 1}, column ${c + 1}: "${ch}" is neither "#" nor "."`);
      }),
    );

/** Number of squares with all four corners marked. */
export const countSquares = (rows) => {
  const sets = rows.map((cols) => new Set(cols));
  let count = 0;
  rows.forEach((cols, r) => {
    for (let i = 0; i < cols.length; i++) {
      for (let j = i + 1; j < cols.length; j++) {
        const below = sets[r + cols[j] - cols[i]];
        if (below?.has(cols[i]) && below.has(cols[j])) count++;
      }
    }
  });
  return count;
};

export const part1 = (input) => countSquares(parse(input));

/**
 * Squares at any rotation. Every square has two diagonals; a diagonal fixes the square:
 * centre m = (a + b) / 2, half-diagonal h = (b - a) / 2, other corners m ± h rotated by 90°.
 * In doubled coordinates: corner = (ax + bx ∓ (by - ay), ay + by ± (bx - ax)) / 2 —
 * odd numerators mean the corners fall between grid points, so skip.
 * Each square is met through both diagonals: divide by 2. O(n²) pairs for n marks.
 */
export const countAllSquares = (rows) => {
  const sets = rows.map((cols) => new Set(cols));
  const marked = (x, y) => sets[y]?.has(x) ?? false;
  const points = rows.flatMap((cols, y) => cols.map((x) => [x, y]));
  let count = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    for (let j = i + 1; j < points.length; j++) {
      const [bx, by] = points[j];
      const sx = ax + bx - (by - ay);
      const sy = ay + by + (bx - ax);
      if (sx % 2 || sy % 2) continue; // both numerators share parity with ax+bx+by-ay ... check each
      const tx = ax + bx + (by - ay);
      const ty = ay + by - (bx - ax);
      if (marked(sx / 2, sy / 2) && marked(tx / 2, ty / 2)) count++;
    }
  }
  return count / 2;
};

export const part2 = (input) => countAllSquares(parse(input));
