// A schematic lists room types. Each type has a template (an n×n grid of room names, used when the
// room nests further) and a layout (an n×n grid of walls '#' and floor '.', used at the bottom level).
// Every layout has exactly one door in each outer wall.
//
// Nesting depth d: a block of depth 0 is the room's layout; a block of depth d > 0 is the n×n grid of
// blocks of depth d-1 named by its template. The hall is the root's block of depth expansions + 1.
//
// Key idea: a block is summarised by its transit doors — the doors on its outer edge that lead,
// through the inside of the block, to at least one other edge door — plus the shortest distances
// between them. A door that leads nowhere else can never shorten a path (you would walk in and back
// out the same way). The summary of depth d is built from the n×n child summaries of depth d-1 with
// Dijkstra; offsets along an edge grow with n^d, so distances stay exact as plain Numbers up to 2^53.

const SIDES = ['N', 'E', 'S', 'W'];
const OPPOSITE = { N: 'S', S: 'N', E: 'W', W: 'E' };

export function parse(text) {
  text = text.replace(/\r/g, '');
  const rooms = new Map();
  const re = /Room "(.)":\s*\n\s*\n((?:[^\n]+\n)+)\s*\n((?:[^\n]+(?:\n|$))+)/g;
  for (const m of text.matchAll(re)) {
    const template = m[2].trim().split('\n').map((l) => l.trim());
    const layout = m[3].trim().split('\n').map((l) => l.trim());
    rooms.set(m[1], { name: m[1], template, layout });
  }
  if (!rooms.size) throw new Error('no rooms found');
  const n = rooms.values().next().value.layout.length;
  for (const r of rooms.values()) {
    for (const grid of [r.template, r.layout]) {
      if (grid.length !== n || grid.some((row) => row.length !== n)) throw new Error(`room ${r.name}: not ${n}×${n}`);
    }
    for (const row of r.template) for (const ch of row) if (!rooms.has(ch)) throw new Error(`room ${r.name}: unknown room ${ch}`);
  }
  return { n, rooms };
}

// Doors of one layout: { side, offset, cell:[row,col] } for the single floor cell in each outer wall.
export function doorsOf(layout) {
  const n = layout.length;
  const edge = {
    N: (i) => [0, i],
    S: (i) => [n - 1, i],
    W: (i) => [i, 0],
    E: (i) => [i, n - 1],
  };
  for (const [r, c] of [[0, 0], [0, n - 1], [n - 1, 0], [n - 1, n - 1]]) {
    if (layout[r][c] !== '#') throw new Error('corners must be walls');
  }
  return SIDES.map((side) => {
    const offs = [];
    for (let i = 1; i < n - 1; i++) {
      const [r, c] = edge[side](i);
      if (layout[r][c] === '.') offs.push(i);
    }
    if (offs.length !== 1) throw new Error(`side ${side} needs exactly one door, found ${offs.length}`);
    return { side, offset: offs[0], cell: edge[side](offs[0]) };
  });
}

function bfs(layout, [sr, sc]) {
  const n = layout.length;
  const dist = layout.map((row) => Array(row.length).fill(Infinity));
  dist[sr][sc] = 0;
  const queue = [[sr, sc]];
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n && layout[rr][cc] === '.' && dist[rr][cc] === Infinity) {
        dist[rr][cc] = dist[r][c] + 1;
        queue.push([rr, cc]);
      }
    }
  }
  return dist;
}

// Summary = { size, doors: [{ side, offset }], dist: number[][] } with only transit doors kept.
function keepTransit(doors, dist) {
  const keep = doors.map((_, i) => dist[i].some((d, j) => j !== i && d < Infinity));
  const idx = doors.map((_, i) => i).filter((i) => keep[i]);
  return { doors: idx.map((i) => doors[i]), dist: idx.map((i) => idx.map((j) => dist[i][j])) };
}

export function layoutSummary(layout) {
  const doors = doorsOf(layout);
  const dist = doors.map((a) => {
    const d = bfs(layout, a.cell);
    return doors.map((b) => d[b.cell[0]][b.cell[1]]);
  });
  return { size: layout.length, ...keepTransit(doors.map(({ side, offset }) => ({ side, offset })), dist) };
}

// Small binary heap for Dijkstra.
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

// Combine an n×n grid of child summaries (all of equal size) into the parent's summary.
export function combine(children) {
  const n = children.length;
  const s = children[0][0].size;
  // Global node ids: one per transit door of each child.
  const base = [];
  let count = 0;
  for (let r = 0; r < n; r++) {
    base.push([]);
    for (let c = 0; c < n; c++) {
      base[r].push(count);
      count += children[r][c].doors.length;
    }
  }
  const adj = Array.from({ length: count }, () => []);
  const lookup = new Map(); // "r,c,side,offset" -> node id
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const ch = children[r][c];
      ch.doors.forEach((d, i) => {
        lookup.set(`${r},${c},${d.side},${d.offset}`, base[r][c] + i);
        ch.dist[i].forEach((w, j) => {
          if (j !== i && w < Infinity) adj[base[r][c] + i].push([base[r][c] + j, w]);
        });
      });
    }
  }
  // One step through each pair of facing doors of neighbouring children.
  const step = { E: [0, 1], S: [1, 0] };
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      children[r][c].doors.forEach((d, i) => {
        if (!step[d.side]) return;
        const rr = r + step[d.side][0];
        const cc = c + step[d.side][1];
        if (rr >= n || cc >= n) return;
        const other = lookup.get(`${rr},${cc},${OPPOSITE[d.side]},${d.offset}`);
        if (other === undefined) return;
        adj[base[r][c] + i].push([other, 1]);
        adj[other].push([base[r][c] + i, 1]);
      });
    }
  }
  // Edge doors of the parent: child doors facing outward on the outer ring.
  const outer = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      children[r][c].doors.forEach((d, i) => {
        const along = d.side === 'N' || d.side === 'S' ? c : r;
        const out = (d.side === 'N' && r === 0) || (d.side === 'S' && r === n - 1)
          || (d.side === 'W' && c === 0) || (d.side === 'E' && c === n - 1);
        if (out) outer.push({ node: base[r][c] + i, door: { side: d.side, offset: along * s + d.offset } });
      });
    }
  }
  const dist = outer.map(({ node }) => {
    const best = new Float64Array(count).fill(Infinity);
    best[node] = 0;
    const heap = new Heap();
    heap.push([0, node]);
    while (heap.size) {
      const [d, u] = heap.pop();
      if (d > best[u]) continue;
      for (const [v, w] of adj[u]) {
        if (d + w < best[v]) {
          best[v] = d + w;
          heap.push([d + w, v]);
        }
      }
    }
    return outer.map((o) => best[o.node]);
  });
  return { size: n * s, ...keepTransit(outer.map((o) => o.door), dist) };
}

export function summarise({ n, rooms }, name, depth, memo = new Map()) {
  const key = `${name}:${depth}`;
  if (memo.has(key)) return memo.get(key);
  const room = rooms.get(name);
  const result = depth === 0
    ? layoutSummary(room.layout)
    : combine(room.template.map((row) => [...row].map((ch) => summarise({ n, rooms }, ch, depth - 1, memo))));
  memo.set(key, result);
  return result;
}

// Fewest steps from any floor cell in the leftmost column to any floor cell in the rightmost column.
export function crossing(summary) {
  let best = Infinity;
  summary.doors.forEach((a, i) => {
    if (a.side !== 'W') return;
    summary.doors.forEach((b, j) => {
      if (b.side === 'E') best = Math.min(best, summary.dist[i][j]);
    });
  });
  return best;
}

export function part1(text, params) {
  const schematic = parse(text);
  const root = params?.root ?? 'T';
  if (!schematic.rooms.has(root)) throw new Error(`unknown root ${root}`);
  const expansions = params?.expansions ?? 8;
  const steps = crossing(summarise(schematic, root, expansions + 1));
  if (steps === Infinity) return 'no path';
  if (!Number.isSafeInteger(steps)) throw new Error('distance exceeds 2^53');
  return String(steps);
}
