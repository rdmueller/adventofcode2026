// Day 6 — the light in the middle of a tangled square grid.
//
// The wiring list hides the layout, but the degrees give it away: in an n×n
// grid, border lights have 2 or 3 wires, inner lights 4. So peel the grid like
// an onion: remove every light with fewer than 4 wires (in the current graph),
// update the neighbours' counts, repeat. Each round strips one ring; for odd n
// the last round leaves exactly one light — the middle. O(V + E), no layout
// reconstruction, no all-pairs distances.
//
// Part 2 needs the layout after all. Two breadth-first searches suffice: from a
// corner A (at 0,0) and from a neighbouring corner C (at n-1,0). Grid distance is
// Manhattan distance, so for every light dA = x + y and dC = (n-1-x) + y, hence
// x = (dA - dC + n - 1) / 2 and y = (dA + dC - (n - 1)) / 2. That layout is right
// up to one of the 8 symmetries of the square; three anchor lights with known
// target coordinates pick the one symmetry (plus shift) that fits.

const toId = (text) => {
  const id = Number(text.trim());
  if (!Number.isInteger(id) || text.trim() === '') throw new Error(`bad light id "${text}"`);
  return id;
};

/** Text -> Map(id -> Set of neighbour ids), wires undirected. */
export const parse = (input) => {
  const g = new Map();
  const node = (id) => {
    if (!g.has(id)) g.set(id, new Set());
    return g.get(id);
  };
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const [left, right = ''] = line.split('-');
    const a = toId(left);
    node(a);
    for (const t of right.split(',')) {
      if (!t.trim()) continue;
      const b = toId(t);
      node(a).add(b);
      node(b).add(a);
    }
  }
  return g;
};

/** Onion peeling: returns the rings, outermost first. */
export const peel = (graph) => {
  const deg = new Map([...graph].map(([id, ns]) => [id, ns.size]));
  const gone = new Set();
  const layers = [];
  let ring = [...graph.keys()].filter((id) => deg.get(id) < 4);
  while (ring.length) {
    layers.push(ring);
    for (const id of ring) gone.add(id);
    const touched = new Set();
    for (const id of ring)
      for (const nb of graph.get(id))
        if (!gone.has(nb)) {
          deg.set(nb, deg.get(nb) - 1);
          touched.add(nb);
        }
    ring = [...touched].filter((id) => deg.get(id) < 4);
  }
  if (gone.size !== graph.size) throw new Error('not a square grid');
  return layers;
};

export const part1 = (input) => {
  const graph = parse(input);
  if (!graph.size) throw new Error('empty wiring list');
  const layers = peel(graph);
  const last = layers.at(-1);
  if (last.length !== 1) throw new Error(`no single middle (last ring has ${last.length} lights)`);
  return last[0];
};

/** Breadth-first distances from `start` to every light. */
export const distances = (graph, start) => {
  const d = new Map([[start, 0]]);
  const queue = [start];
  for (const id of queue)
    for (const nb of graph.get(id))
      if (!d.has(nb)) {
        d.set(nb, d.get(id) + 1);
        queue.push(nb);
      }
  return d;
};

/** Map(id -> [x, y]) in some orientation, from two corner BFS runs. */
export const layout = (graph) => {
  const n = Math.round(Math.sqrt(graph.size));
  if (n * n !== graph.size) throw new Error('not a square grid');
  const pos = new Map();
  if (n === 1) {
    pos.set([...graph.keys()][0], [0, 0]);
    return pos;
  }
  const corners = [...graph].filter(([, ns]) => ns.size === 2).map(([id]) => id);
  if (corners.length !== 4) throw new Error(`expected 4 corners, found ${corners.length}`);
  const dA = distances(graph, corners[0]);
  const c = corners.find((id) => dA.get(id) === n - 1);
  const dC = distances(graph, c);
  for (const id of graph.keys()) {
    const a = dA.get(id);
    const b = dC.get(id);
    const x = (a - b + n - 1) / 2;
    const y = (a + b - (n - 1)) / 2;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= n || y >= n)
      throw new Error('not a square grid');
    pos.set(id, [x, y]);
  }
  return pos;
};

/** The 8 symmetries of the square as 2×2 matrices [a, b, c, d]: (x, y) -> (ax + by, cx + dy). */
export const SYMMETRIES = [
  [1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0],
  [-1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, -1, -1, 0],
];

const apply = ([a, b, c, d], [x, y]) => [a * x + b * y, c * x + d * y];

/** Finds the symmetry + shift that sends every anchor's light to its target coordinates.
 *  anchors: { id: [x, y] } or [[id, [x, y]], …]. */
export const orient = (pos, anchors) => {
  const list = Array.isArray(anchors) ? anchors : Object.entries(anchors);
  if (!list.length) throw new Error('no anchors');
  const pairs = list.map(([id, xy]) => {
    if (!pos.has(Number(id))) throw new Error(`anchor light ${id} not in grid`);
    return [pos.get(Number(id)), xy];
  });
  const fits = [];
  for (const m of SYMMETRIES) {
    const [p0, q0] = pairs[0];
    const r0 = apply(m, p0);
    const shift = [q0[0] - r0[0], q0[1] - r0[1]];
    const ok = pairs.every(([p, q]) => {
      const r = apply(m, p);
      return r[0] + shift[0] === q[0] && r[1] + shift[1] === q[1];
    });
    if (ok) fits.push((p) => {
      const r = apply(m, p);
      return [r[0] + shift[0], r[1] + shift[1]];
    });
  }
  if (fits.length !== 1) throw new Error(`anchors fit ${fits.length} orientations, need exactly 1`);
  return fits[0];
};

export const part2 = (input, { anchors, target } = {}) => {
  if (!anchors || target === undefined) throw new Error('part 2 needs { anchors, target }');
  const pos = layout(parse(input));
  if (!pos.has(Number(target))) throw new Error(`target light ${target} not in grid`);
  return orient(pos, anchors)(pos.get(Number(target))).join(',');
};
