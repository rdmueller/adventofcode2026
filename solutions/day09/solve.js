// Day 9 — restore wire pieces on a grid and add up what they cost.
//
// Every open tile holds one of six pieces, each linking two of four sides.
// A link needs a partner: if a tile links right, its right neighbour links
// left. Walls and the border take no link. So each tile keeps a set of pieces
// that still fit; a piece drops out when a neighbour can no longer answer one
// of its sides (or insists on a side the piece lacks). Dropping a piece may
// change what the tile can offer its neighbours, so they are checked again —
// a worklist until nothing changes (arc consistency). Tiles left with exactly
// one piece are known. Each tile is re-checked only when a neighbour shrinks,
// and a set can shrink at most six times: O(rows · columns).

/** Sides: up, right, down, left — as bits 1, 2, 4, 8. */
const DIRS = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
const opposite = (d) => (d + 2) % 4;

/** Piece -> bit mask of the sides it links. */
export const PIECES = { '|': 1 | 4, '-': 2 | 8, F: 2 | 4, 7: 4 | 8, L: 1 | 2, J: 1 | 8 };
export const BASE = { '|': 2, '-': 3, F: 5, 7: 7, L: 11, J: 13 };
const ALL = Object.keys(PIECES);

/** Text -> grid of characters (rows of equal length). */
export const parse = (input) => {
  const rows = input.split('\n').map((line) => line.trimEnd()).filter((line) => line.length).map((line) => [...line]);
  if (rows.some((r) => r.length !== rows[0].length)) throw new Error('rows differ in length');
  for (const ch of rows.flat()) {
    if (ch !== '.' && ch !== '#' && !(ch in PIECES)) throw new Error(`unknown tile "${ch}"`);
  }
  return rows;
};

export const factor = (row, col) => 1 + row + 1000 * col;

/** Grid -> grid of candidate sets (null for walls). */
export const deduce = (grid) => {
  const h = grid.length;
  const w = h ? grid[0].length : 0;
  const cand = grid.map((row) => row.map((ch) => (ch === '#' ? null : ch === '.' ? [...ALL] : [ch])));
  const at = (r, c) => (r >= 0 && r < h && c >= 0 && c < w ? cand[r][c] : null);

  // Can this tile link (true) / not link (false) towards side d?
  const offers = (set, d, linked) => (set ? set.some((p) => !!(PIECES[p] & (1 << d)) === linked) : !linked);

  const queue = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (cand[r][c]) queue.push([r, c]);
  while (queue.length) {
    const [r, c] = queue.pop();
    const set = cand[r][c];
    if (grid[r][c] !== '.') continue; // given pieces stay as they are
    const keep = set.filter((p) =>
      DIRS.every(([dr, dc], d) => offers(at(r + dr, c + dc), opposite(d), !!(PIECES[p] & (1 << d)))),
    );
    if (keep.length === set.length) continue;
    cand[r][c] = keep;
    for (const [dr, dc] of DIRS) if (at(r + dr, c + dc)) queue.push([r + dr, c + dc]);
  }
  return cand;
};

/** Candidate grid -> text: walls '#', known pieces, otherwise '.'. */
export const render = (cand) =>
  cand.map((row) => row.map((set) => (set === null ? '#' : set.length === 1 ? set[0] : '.')).join('')).join('\n');

export const part1 = (input) => {
  let total = 0;
  deduce(parse(input)).forEach((row, r) =>
    row.forEach((set, c) => {
      if (set?.length === 1) total += BASE[set[0]] * factor(r, c);
    }),
  );
  return total;
};

// Part 2: every open tile must lie on one single closed loop. Local reasoning
// stalls (part 1 leaves tiles open), so we search — but on links, not pieces:
// each link between two neighbouring tiles is unknown, on or off. Rules that
// propagate after every decision:
//   - a tile with two links on: its other links are off;
//   - a tile that can reach two links only by using all its unknown ones: on;
//   - a link that would close a loop is off — unless that loop is the last
//     link of all (then it covers every tile).
// The third rule needs to know which chain ends belong together: every chain
// end stores the other end, joining two chains updates just the two outer
// ends. When nothing propagates, try "on" for one link at a chain end, and
// "off" if that fails (depth-first, copying the small typed arrays per step).

/** Grid -> { h, w, open, nbr } with nbr[cell*4+d] = [edge, other cell] or null. */
const linkGraph = (grid) => {
  const h = grid.length;
  const w = h ? grid[0].length : 0;
  const isOpen = (r, c) => r >= 0 && r < h && c >= 0 && c < w && grid[r][c] !== '#';
  const nbr = new Array(h * w * 4).fill(null);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!isOpen(r, c)) continue;
      DIRS.forEach(([dr, dc], d) => {
        if (!isOpen(r + dr, c + dc)) return;
        // Right/down links get their own index; left/up reuse the neighbour's.
        const edge = d === 1 ? 2 * (r * w + c) : d === 2 ? 2 * (r * w + c) + 1 : d === 3 ? 2 * (r * w + c - 1) : 2 * ((r - 1) * w + c) + 1;
        nbr[(r * w + c) * 4 + d] = [edge, (r + dr) * w + c + dc];
      });
    }
  }
  return { h, w, nbr, isOpen };
};

/** All complete single-loop fillings, up to `limit`. Each is a grid of pieces. */
export const loops = (grid, limit = 2) => {
  const { h, w, nbr, isOpen } = linkGraph(grid);
  const cells = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (isOpen(r, c)) cells.push(r * w + c);
  const total = cells.length;
  if (total === 0) return [];

  const start = {
    link: new Int8Array(2 * h * w), // 0 unknown, 1 on, -1 off
    deg: new Int8Array(h * w),
    unk: new Int8Array(h * w),
    end: new Int32Array(h * w),
    on: 0,
  };
  for (const x of cells) {
    start.end[x] = x;
    for (let d = 0; d < 4; d++) if (nbr[x * 4 + d]) start.unk[x]++;
  }

  const clone = (s) => ({ link: s.link.slice(), deg: s.deg.slice(), unk: s.unk.slice(), end: s.end.slice(), on: s.on });

  // Set link (x, side d) and propagate. Returns false on a contradiction.
  const propagate = (s, todo) => {
    const set = (x, d, val) => {
      const [e, y] = nbr[x * 4 + d];
      if (s.link[e]) return s.link[e] === val;
      s.link[e] = val;
      s.unk[x]--;
      s.unk[y]--;
      if (val === 1) {
        s.deg[x]++;
        s.deg[y]++;
        s.on++;
        const ex = s.end[x];
        const ey = s.end[y];
        if (ex === y && s.on !== total) return false; // closes a loop too early
        s.end[ex] = ey;
        s.end[ey] = ex;
        queue.push(ex, ey);
      }
      queue.push(x, y);
      return true;
    };
    const queue = [];
    for (const [x, d, val] of todo) if (!set(x, d, val)) return false;
    while (queue.length) {
      const x = queue.pop();
      const { deg, unk } = s;
      if (deg[x] > 2 || deg[x] + unk[x] < 2) return false;
      if (unk[x] && (deg[x] === 2 || deg[x] + unk[x] === 2)) {
        const val = deg[x] === 2 ? -1 : 1;
        for (let d = 0; d < 4; d++) {
          const n = nbr[x * 4 + d];
          if (n && !s.link[n[0]] && !set(x, d, val)) return false;
        }
      }
      if (deg[x] === 1 && s.on + 1 !== total) {
        // The other end of this chain: is it next door, with the link still open?
        const y = s.end[x];
        for (let d = 0; d < 4; d++) {
          const n = nbr[x * 4 + d];
          if (n && n[1] === y && !s.link[n[0]] && !set(x, d, -1)) return false;
        }
      }
    }
    return true;
  };

  const toGrid = (s) =>
    grid.map((row, r) =>
      row.map((ch, c) => {
        if (ch === '#') return '#';
        const x = r * w + c;
        let mask = 0;
        for (let d = 0; d < 4; d++) {
          const n = nbr[x * 4 + d];
          if (n && s.link[n[0]] === 1) mask |= 1 << d;
        }
        return ALL.find((p) => PIECES[p] === mask);
      }),
    );

  // Given pieces fix all four sides of their tile.
  const givens = [];
  for (const x of cells) {
    const ch = grid[Math.floor(x / w)][x % w];
    if (ch === '.') continue;
    for (let d = 0; d < 4; d++) {
      const wants = PIECES[ch] & (1 << d);
      if (!nbr[x * 4 + d]) {
        if (wants) return []; // a given piece points into a wall
      } else givens.push([x, d, wants ? 1 : -1]);
    }
  }
  if (!propagate(start, givens)) return [];

  const found = [];
  const search = (s) => {
    if (found.length >= limit) return;
    // Branch at a chain end with the fewest open links; else any open link.
    let best = -1;
    let bestScore = Infinity;
    for (const x of cells) {
      if (!s.unk[x]) continue;
      const score = (s.deg[x] === 1 ? 0 : 10) + s.unk[x];
      if (score < bestScore) [best, bestScore] = [x, score];
    }
    if (best < 0) {
      if (s.on === total) found.push(toGrid(s));
      return;
    }
    const d = [0, 1, 2, 3].find((k) => nbr[best * 4 + k] && !s.link[nbr[best * 4 + k][0]]);
    for (const val of [1, -1]) {
      const next = clone(s);
      if (propagate(next, [[best, d, val]])) search(next);
    }
  };
  search(start);
  return found;
};

/** Sum of base × factor over every piece of a filled grid. */
export const cost = (pieces) =>
  pieces.reduce((sum, row, r) => row.reduce((acc, p, c) => acc + (p in BASE ? BASE[p] * factor(r, c) : 0), sum), 0);

export const part2 = (input) => {
  const found = loops(parse(input), 2);
  if (found.length === 0) throw new Error('no single loop fits');
  if (found.length > 1) throw new Error('more than one loop fits');
  return cost(found[0]);
};
