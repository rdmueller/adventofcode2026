// Day 10 — park every robot in a shelter of its own, with as few steps as possible.
//
// Steps of different robots don't interfere in cost: the total is the sum of
// each robot's own walk. So the job splits in two:
//   1. Breadth-first search from every robot gives its shortest walk to every
//      shelter (O(robots · tiles)).
//   2. Pick the pairing robot → shelter with the smallest sum: the assignment
//      problem, solved by the Hungarian algorithm in O(n² · m).
// "Each robot takes its nearest free shelter" is a trap: it can cost more.
// Robots blocking each other never cost extra: robots are interchangeable, so
// when one would bump into another, the two simply swap their remaining jobs.

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/** Text -> regions { grid, robots, shelters }, split at blank lines. */
export const parse = (input) =>
  input
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').map((l) => l.trimEnd()).filter((l) => l.length))
    .filter((rows) => rows.length)
    .map((rows) => {
      const grid = rows.map((r) => [...r]);
      const robots = [];
      const shelters = [];
      grid.forEach((row, r) =>
        row.forEach((ch, c) => {
          if (ch === '@') robots.push([r, c]);
          else if (ch === 'S') shelters.push([r, c]);
          else if (ch !== '.' && ch !== '#') throw new Error(`unknown tile "${ch}"`);
        }),
      );
      return { grid, robots, shelters };
    });

/** Shortest number of steps from start to every reachable tile: Map "r,c" -> steps. */
export const distances = (grid, [r0, c0]) => {
  const dist = new Map([[`${r0},${c0}`, 0]]);
  const queue = [[r0, c0]];
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    const d = dist.get(`${r},${c}`);
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      const ch = grid[nr]?.[nc];
      if (ch === undefined || ch === '#' || dist.has(`${nr},${nc}`)) continue;
      dist.set(`${nr},${nc}`, d + 1);
      queue.push([nr, nc]);
    }
  }
  return dist;
};

/**
 * Hungarian algorithm (potentials, shortest augmenting paths).
 * cost: n rows (robots) × m columns (shelters), n ≤ m. Returns the minimum total.
 */
export const assign = (cost) => {
  const n = cost.length;
  const m = n ? cost[0].length : 0;
  if (n > m) throw new Error('more robots than shelters');
  const INF = Infinity;
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0); // p[j] = row matched to column j (1-based, 0 = free)
  const way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(INF);
    const used = new Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF;
      let j1 = -1;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      if (j1 === -1 || delta === INF) throw new Error('no shelter left for a robot');
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  let total = 0;
  for (let j = 1; j <= m; j++) if (p[j]) total += cost[p[j] - 1][j - 1];
  return total;
};

/** Minimum steps to park every robot of one region. */
export const regionCost = ({ grid, robots, shelters }) => {
  if (!robots.length) throw new Error('region has no robots');
  const cost = robots.map((robot) => {
    const dist = distances(grid, robot);
    return shelters.map(([r, c]) => dist.get(`${r},${c}`) ?? Infinity);
  });
  return assign(cost);
};

export const part1 = (input) => parse(input).reduce((product, region) => product * regionCost(region), 1);

// Part 2 — broadcast: every instruction goes to all robots of a region at
// once; a robot facing a wall stays put. The state is now the tuple of all
// positions, and the product of the chamber sizes is astronomical (12 robots
// with 17 tiles each: 17¹² ≈ 6·10¹⁴). Plain breadth-first search drowns.
// A* saves it: one instruction moves every robot by at most one tile, so the
// largest remaining single distance to a shelter is a lower bound that never
// overestimates and drops by at most 1 per step (consistent). It steers the
// search straight towards states where the slowest robot makes progress.

/** One robot's world: its reachable tiles, the move table, and the distance to the nearest shelter. */
export const chamber = (grid, start) => {
  const keys = [...distances(grid, start).keys()]; // keys[0] is the start tile
  const index = new Map(keys.map((k, i) => [k, i]));
  const cells = keys.map((k) => k.split(',').map(Number));
  const next = cells.map(([r, c], i) => DIRS.map(([dr, dc]) => index.get(`${r + dr},${c + dc}`) ?? i));
  const toShelter = keys.map(() => Infinity);
  for (const [r, c] of cells.filter(([r, c]) => grid[r][c] === 'S')) {
    const dist = distances(grid, [r, c]);
    keys.forEach((k, i) => (toShelter[i] = Math.min(toShelter[i], dist.get(k))));
  }
  return { cells, next, toShelter };
};

/** Fewest broadcast instructions until every robot of the region sits in a shelter. */
export const broadcastCost = ({ grid, robots }) => {
  if (!robots.length) throw new Error('region has no robots');
  const chambers = robots.map((robot) => chamber(grid, robot));
  for (const [i, ch] of chambers.entries()) {
    if (ch.toShelter[0] === Infinity) throw new Error(`robot ${i} can reach no shelter`);
    const tiles = new Set(ch.cells.map((c) => c.join(',')));
    if (robots.some((r, j) => j !== i && tiles.has(r.join(','))))
      throw new Error('robots share a chamber: broadcast collisions are not modelled');
  }
  const h = (state) => Math.max(...state.map((p, i) => chambers[i].toShelter[p]));
  const start = robots.map(() => 0);
  const best = new Map([[start.join(','), 0]]);
  const buckets = []; // buckets[f] = states with g + h = f
  const push = (f, s) => (buckets[f] ??= []).push(s);
  push(h(start), start);
  for (let f = 0; f < buckets.length; f++) {
    const bucket = buckets[f];
    while (bucket?.length) {
      const state = bucket.pop();
      const g = best.get(state.join(','));
      const rest = h(state);
      if (g + rest !== f) continue; // a cheaper way to this state was found later
      if (rest === 0) return g;
      for (let d = 0; d < 4; d++) {
        const next = state.map((p, i) => chambers[i].next[p][d]);
        const key = next.join(',');
        const old = best.get(key);
        if (old === undefined || old > g + 1) {
          best.set(key, g + 1);
          push(g + 1 + h(next), next);
        }
      }
    }
  }
  throw new Error('robots can never be in their shelters at the same time');
};

export const part2 = (input) => parse(input).reduce((product, region) => product * broadcastCost(region), 1);
