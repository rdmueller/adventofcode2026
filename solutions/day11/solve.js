// One-register program: each line either adds X or mirrors the register (acc = X - acc),
// optionally guarded by a strict comparison. BigInt keeps large values exact.
const LINE = /^acc = (?:acc \+ (-?\d+)|(-?\d+) - acc)(?: if acc ([<>]) (-?\d+))?$/;

export function parse(text) {
  return text
    .trim()
    .split('\n')
    .map((raw) => {
      const line = raw.trim();
      const m = LINE.exec(line);
      if (!m) throw new Error(`cannot parse: ${line}`);
      const [, add, sub, cmp, y] = m;
      return {
        op: add !== undefined ? 'add' : 'sub',
        x: BigInt(add ?? sub),
        cond: cmp ? { cmp, y: BigInt(y) } : null,
      };
    });
}

export const holds = (cond, acc) => !cond || (cond.cmp === '<' ? acc < cond.y : acc > cond.y);

export const step = ({ op, x }, acc) => (op === 'add' ? acc + x : x - acc);

export function run(program, acc) {
  for (const ins of program) if (holds(ins.cond, acc)) acc = step(ins, acc);
  return acc;
}

export function part1(text, params) {
  return String(run(parse(text), BigInt(params?.start ?? 2026)));
}

// Part 2: instead of following one value, follow how many start values currently sit on each
// register value. That count is piecewise constant, so a sorted list of [lo, hi, count] segments
// describes it. Each guarded line cuts the list at Y, moves one side (shift or mirror) and adds
// both sides back together. The integers are modelled as [-FAR, FAR]; FAR dwarfs any shift.
// Near ±FAR the counts are artefacts of the cut-off; targets must stay far inside (|target| << FAR).
const FAR = 10n ** 60n;

function cut(segs, cond) {
  if (!cond) return [segs, []];
  const yes = [];
  const no = [];
  // "acc < Y" ⇔ acc ≤ Y-1;  "acc > Y" ⇔ acc ≥ Y+1
  const lt = cond.cmp === '<';
  const edge = lt ? cond.y - 1n : cond.y + 1n;
  for (const [lo, hi, n] of segs) {
    const [aLo, aHi] = lt ? [lo, hi < edge ? hi : edge] : [lo > edge ? lo : edge, hi];
    if (aLo <= aHi) yes.push([aLo, aHi, n]);
    if (lt) {
      if (hi > edge) no.push([lo > edge ? lo : edge + 1n, hi, n]);
    } else if (lo < edge) no.push([lo, hi < edge ? hi : edge - 1n, n]);
  }
  return [yes, no];
}

function move(segs, { op, x }) {
  if (op === 'add') return segs.map(([lo, hi, n]) => [lo + x, hi + x, n]);
  return segs.map(([lo, hi, n]) => [x - hi, x - lo, n]).reverse();
}

// add two sorted segment lists (sweep over all breakpoints), then merge equal neighbours
function add(a, b) {
  const events = [];
  for (const [lo, hi, n] of [...a, ...b]) events.push([lo, n], [hi + 1n, -n]);
  events.sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0));
  const out = [];
  let level = 0n;
  for (let i = 0; i < events.length; i++) {
    level += events[i][1];
    const from = events[i][0];
    if (i + 1 < events.length && events[i + 1][0] === from) continue;
    const to = i + 1 < events.length ? events[i + 1][0] - 1n : null;
    if (level === 0n || to === null || to < from) continue;
    const last = out[out.length - 1];
    if (last && last[2] === level && last[1] + 1n === from) last[1] = to;
    else out.push([from, to, level]);
  }
  return out;
}

export function preimages(program) {
  let segs = [[-FAR, FAR, 1n]];
  for (const ins of program) {
    const [yes, no] = cut(segs, ins.cond);
    segs = add(move(yes, ins), no);
  }
  return segs;
}

export function countAt(segs, v) {
  for (const [lo, hi, n] of segs) if (lo <= v && v <= hi) return n;
  return 0n;
}

export function part2(text, params) {
  const target = BigInt(params?.target ?? 2026);
  if (target > FAR / 2n || target < -FAR / 2n) throw new Error('target too close to the modelled infinity');
  return String(countAt(preimages(parse(text)), target));
}
