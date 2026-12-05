// Day 5 — every value a dial with odd keys can show after at most N presses.
//
// Breadth-first search over values: layer d holds the values first seen after
// d presses. A value already seen is never expanded again, because the keys do
// not care how the dial got there. Values grow fast (append, multiply), so all
// arithmetic uses BigInt.
//
// Part 2 caps the display (a key that would overflow does nothing) and drops the
// press limit. Then the state space is finite — at most 10 000 values — and the
// same search simply runs until a layer adds nothing new: O(values · keys).

const KEY = /^\[(?:(\d+)|\*(\d+)|\/(\d+)|(\d+)->(\d+)|(oct)|(bksp))\]$/;

/** Text -> list of keys. */
export const parse = (input) =>
  input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const m = KEY.exec(tok);
      if (!m) throw new Error(`unknown key "${tok}"`);
      if (m[1] !== undefined) return { kind: 'append', a: m[1] };
      if (m[2] !== undefined) return { kind: 'mul', a: BigInt(m[2]) };
      if (m[3] !== undefined) return { kind: 'div', a: BigInt(m[3]) };
      if (m[4] !== undefined) return { kind: 'swap', a: m[4], b: m[5] };
      if (m[6]) return { kind: 'oct' };
      return { kind: 'bksp' };
    });

/** Value shown after pressing one key. */
export const press = (v, key) => {
  switch (key.kind) {
    case 'append':
      return BigInt(v === 0n ? key.a : v.toString() + key.a);
    case 'mul':
      return v * key.a;
    case 'div':
      return v / key.a;
    case 'swap':
      return BigInt(v.toString().replaceAll(key.a, key.b));
    case 'oct':
      return BigInt(v.toString(8));
    case 'bksp':
      return v < 10n ? 0n : v / 10n;
    default:
      throw new Error(`unknown key kind ${key.kind}`);
  }
};

/** Set of all values reachable with at most `presses` key presses, starting at 0.
 *  A key whose result would exceed `max` leaves the value unchanged. */
export const reachable = (keys, presses = Infinity, max = Infinity) => {
  const seen = new Set([0n]);
  let layer = [0n];
  for (let d = 0; d < presses && layer.length; d++) {
    const next = [];
    for (const v of layer)
      for (const key of keys) {
        const w = press(v, key);
        if (w > max) continue;
        if (!seen.has(w)) {
          seen.add(w);
          next.push(w);
        }
      }
    layer = next;
  }
  return seen;
};

const sum = (values) => [...values].reduce((s, v) => s + v, 0n);

export const part1 = (input) => sum(reachable(parse(input), 3)).toString();

export const part2 = (input) => sum(reachable(parse(input), Infinity, 9999n)).toString();
