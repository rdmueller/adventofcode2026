// Day 7 — follow a note of place descriptions to one target place.
//
// The note looks like a list of definitions, but it is a system of constraints:
// a place may be described several times, some descriptions point at places
// that are never described themselves, and decoys may even form cycles. So we
// do not "evaluate definitions"; we propagate knowledge.
//
// Three kinds of constraint, each solvable for ANY single unknown:
//   at       P = (x, y)
//   offset   P = Q + (dx, dy)      ->  Q = P - (dx, dy)
//   between  M = (A + B) / 2       ->  A = 2M - B,  B = 2M - A
// Seed a queue with the absolute places. Whenever a place becomes known, look
// at every constraint it appears in; if exactly one place there is still
// unknown, solve for it and enqueue it. If none is unknown, check consistency.
// Each constraint is looked at a constant number of times: O(lines).
//
// Midpoints can produce halves, so points stay exact: BigInt numerators over a
// common power of two, (x / 2^k, y / 2^k).
//
// Part 2 asks for a place that propagation never reaches: it hides behind
// descriptions that only fit together (e.g. M = (A + B) / 2 and A = B + d, two
// unknowns, two equations, but no equation with a single unknown). So we stop
// propagating and solve the linear system: each description is one equation
// per axis (both axes share the coefficients), and Gauss–Jordan elimination
// with exact fractions finds every place the system pins down. A place is
// determined iff it is a pivot whose row has no free variable left.

const NUM = String.raw`([+-]?\d+)`;
const AT = new RegExp(String.raw`^(\w+) is at ${NUM},${NUM}$`);
const OFFSET = new RegExp(String.raw`^(\w+) is ${NUM},${NUM} from (\w+)$`);
const BETWEEN = /^(\w+) is between (\w+) and (\w+)$/;

/** Text -> list of constraints. */
export const parse = (input) => {
  // BigInt: exact at any size, and '-0' simply becomes 0n.
  const n = (s) => BigInt(s);
  const out = [];
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    if ((m = line.match(AT))) out.push({ kind: 'at', p: m[1], x: n(m[2]), y: n(m[3]) });
    else if ((m = line.match(OFFSET))) out.push({ kind: 'offset', p: m[1], dx: n(m[2]), dy: n(m[3]), from: m[4] });
    else if ((m = line.match(BETWEEN))) out.push({ kind: 'between', p: m[1], a: m[2], b: m[3] });
    else throw new Error(`cannot read line "${line}"`);
  }
  return out;
};

const places = (c) => (c.kind === 'at' ? [c.p] : c.kind === 'offset' ? [c.p, c.from] : [c.p, c.a, c.b]);

// --- exact points { x, y, k } = (x / 2^k, y / 2^k) ---
const point = (x, y, k = 0) => {
  while (k > 0 && x % 2n === 0n && y % 2n === 0n) [x, y, k] = [x / 2n, y / 2n, k - 1];
  return { x, y, k };
};
const lift = (p, k) => [p.x << BigInt(k - p.k), p.y << BigInt(k - p.k)];
const add = (p, q, f = 1n) => {
  const k = Math.max(p.k, q.k);
  const [px, py] = lift(p, k);
  const [qx, qy] = lift(q, k);
  return point(px + f * qx, py + f * qy, k);
};
const offset = (c) => point(c.dx, c.dy);
const half = (p) => point(p.x, p.y, p.k + 1);
const same = (p, q) => p.x === q.x && p.y === q.y && p.k === q.k;

/** A constraint as a linear equation: sum(coef * place) = rhs (coefs are small BigInts). */
const terms = (c) =>
  c.kind === 'at' ? { terms: [[c.p, 1n]], rhs: point(c.x, c.y) }
  : c.kind === 'offset' ? { terms: [[c.p, 1n], [c.from, -1n]], rhs: offset(c) }
  : { terms: [[c.p, 2n], [c.a, -1n], [c.b, -1n]], rhs: point(0n, 0n) };

const times = (p, n) => point(p.x * n, p.y * n, p.k);

/**
 * Solves a constraint for `unknown`, given every other place of it in `pos`. A name may occur
 * more than once ("M is between M and A"), so its coefficients add up: k·u = rhs − Σ others.
 * Returns undefined when the coefficients cancel (k = 0): the line says nothing about `unknown`.
 * With `unknown` = null it returns the residual Σ − rhs (for the consistency check).
 */
const solveFor = (c, unknown, pos) => {
  const { terms: ts, rhs } = terms(c);
  let k = 0n;
  let rest = times(rhs, -1n);
  for (const [name, coef] of ts) {
    if (name === unknown) k += coef;
    else rest = add(rest, times(pos.get(name), coef));
  }
  if (unknown === null) return rest;
  if (k === 0n) return undefined;
  // k·u + rest = 0  ->  u = −rest / k, with k in {±1, ±2}
  const u = times(rest, k < 0n ? 1n : -1n);
  return k === 2n || k === -2n ? half(u) : u;
};

/** Propagates every constraint; returns Map(name -> exact point) of all places that are determined. */
export const resolve = (constraints) => {
  const touching = new Map();
  for (const c of constraints)
    for (const p of new Set(places(c))) {
      if (!touching.has(p)) touching.set(p, []);
      touching.get(p).push(c);
    }
  const pos = new Map();
  const queue = [];
  const learn = (name, value, why) => {
    if (pos.has(name)) {
      if (!same(pos.get(name), value)) throw new Error(`contradiction at "${name}" (${why})`);
      return;
    }
    pos.set(name, value);
    queue.push(name);
  };
  const tryConstraint = (c) => {
    const unknown = [...new Set(places(c))].filter((p) => !pos.has(p));
    if (unknown.length === 1) {
      const value = solveFor(c, unknown[0], pos);
      if (value) learn(unknown[0], value, c.kind);
    } else if (unknown.length === 0) {
      const r = solveFor(c, null, pos);
      if (r.x !== 0n || r.y !== 0n) throw new Error(`contradiction at "${c.p}" (${c.kind})`);
    }
  };
  for (const c of constraints) if (c.kind === 'at') tryConstraint(c);
  for (let i = 0; i < queue.length; i++) for (const c of touching.get(queue[i])) tryConstraint(c);
  return pos;
};

/** Exact position of `target`: [x, y] for whole numbers, else [xNum, yNum, k] meaning num / 2^k. */
export const locate = (constraints, target) => {
  const p = resolve(constraints).get(target);
  if (!p) throw new Error(`cannot determine "${target}"`);
  return p.k === 0 ? [p.x, p.y] : [p.x, p.y, p.k];
};

// --- exact fractions [num, den] with den > 0, always reduced ---
const gcd = (a, b) => {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) [a, b] = [b, a % b];
  return a;
};
const frac = (n, d = 1n) => {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1n;
  return [n / g, d / g];
};
const ZERO = frac(0n);
const fadd = (a, b) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const fsub = (a, b) => fadd(a, [-b[0], b[1]]);
const fmul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);
const fdiv = (a, b) => frac(a[0] * b[1], a[1] * b[0]);
const fshow = ([n, d]) => (d === 1n ? String(n) : `${n}/${d}`);

/** One equation per description: sum(coef * place) = rhs, for x and y alike. */
const equation = (c) => {
  const coef = new Map();
  const put = (name, k) => {
    const v = fadd(coef.get(name) ?? ZERO, frac(k));
    if (v[0] === 0n) coef.delete(name);
    else coef.set(name, v);
  };
  if (c.kind === 'at') {
    put(c.p, 1n);
    return { coef, x: frac(c.x), y: frac(c.y) };
  }
  if (c.kind === 'offset') {
    put(c.p, 1n); // P - Q = d
    put(c.from, -1n);
    return { coef, x: frac(c.dx), y: frac(c.dy) };
  }
  put(c.p, 2n); // 2M - A - B = 0
  put(c.a, -1n);
  put(c.b, -1n);
  return { coef, x: ZERO, y: ZERO };
};

/** row -= f * pivotRow, where f is row's coefficient of `name`. */
const eliminate = (row, name, pivotRow) => {
  const f = row.coef.get(name);
  if (!f) return;
  for (const [n, v] of pivotRow.coef) {
    const w = fsub(row.coef.get(n) ?? ZERO, fmul(f, v));
    if (w[0] === 0n) row.coef.delete(n);
    else row.coef.set(n, w);
  }
  row.x = fsub(row.x, fmul(f, pivotRow.x));
  row.y = fsub(row.y, fmul(f, pivotRow.y));
};

/** Gauss–Jordan over all descriptions; returns Map(name -> [x, y] as "n" or "n/d") of determined places. */
export const solveSystem = (constraints) => {
  const pivots = new Map(); // name -> row with coefficient 1 at name, no other pivot names
  for (const c of constraints) {
    const row = equation(c);
    for (const [name, pivotRow] of pivots) eliminate(row, name, pivotRow);
    if (row.coef.size === 0) {
      if (row.x[0] !== 0n || row.y[0] !== 0n) throw new Error(`contradiction (${c.kind} of "${c.p}")`);
      continue;
    }
    const [name, f] = row.coef.entries().next().value;
    for (const [n, v] of row.coef) row.coef.set(n, fdiv(v, f));
    row.x = fdiv(row.x, f);
    row.y = fdiv(row.y, f);
    for (const pivotRow of pivots.values()) eliminate(pivotRow, name, row);
    pivots.set(name, row);
  }
  const pos = new Map();
  for (const [name, row] of pivots) if (row.coef.size === 1) pos.set(name, [fshow(row.x), fshow(row.y)]);
  return pos;
};

const show = (num, k) => fshow(frac(num, 1n << BigInt(k)));

export const part1 = (input) => {
  const [x, y, k = 0] = locate(parse(input), 'SHOVEL');
  return `${show(x, k)},${show(y, k)}`;
};

export const part2 = (input) => {
  const p = solveSystem(parse(input)).get('X');
  if (!p) throw new Error('cannot determine "X"');
  return p.join(',');
};
