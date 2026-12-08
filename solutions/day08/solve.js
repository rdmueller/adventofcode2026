// Day 8 — grow a string from a seed and read a secret word out of it.
//
// Step N takes the N letters that start at letter N (1-based) and appends
// them in reverse. After N steps the string has seed + N(N+1)/2 letters, so a
// word ending at position P needs only about sqrt(2P) steps: simulate.
// Step N reads letters N..2N-1, which must already exist; with a one-letter
// seed step 2 would need letter 3 before it exists.

/** Text -> { seed, start, length }. */
export const parse = (input) => {
  const get = (key) => {
    const m = input.match(new RegExp(`${key}:\\s*(\\S+)`));
    if (!m) throw new Error(`missing "${key}"`);
    return m[1];
  };
  const int = (key) => {
    const n = Number(get(key));
    if (!Number.isSafeInteger(n) || n < 1) throw new Error(`"${key}" must be a positive integer`);
    return n;
  };
  return { seed: get('Seed'), start: int('Password start'), length: int('Password length') };
};

/** Grow the seed step by step until it has at least minLength letters. */
export const extend = (seed, minLength) => {
  let s = seed;
  for (let n = 1; s.length < minLength; n++) {
    if (2 * n - 1 > s.length) throw new Error(`seed too short for step ${n}`);
    s += [...s.slice(n - 1, 2 * n - 1)].reverse().join('');
  }
  return s;
};

export const part1 = (input) => {
  const { seed, start, length } = parse(input);
  const end = start - 1 + length;
  return extend(seed, end).slice(start - 1, end);
};

// Part 2: the word starts 10^14 letters further on. Building the string would
// take ~10^14 bytes, but we never need it: a letter appended in step n at
// offset k (1..n) is a copy of letter 2n - k. That letter lies below 2n, while
// the string after n - 1 steps already has ~n²/2 letters. So following a
// letter back shrinks its position from p to about 2·sqrt(2p): from 10^14 to
// ~3·10^7, ~1.5·10^4, ~350, ~50 ... a handful of hops, no memory.

export const OFFSET = 100_000_000_000_000;

/** Letters after n steps. */
const lengthAfter = (seedLength, n) => seedLength + (n * (n + 1)) / 2;

/** Positions a letter is copied from, from p back to its seed letter (p first). */
export const trail = (seed, p) => {
  if (!Number.isSafeInteger(p)) throw new Error(`position ${p} is not a safe integer`);
  if (p < 1) throw new Error(`position ${p} must be at least 1`);
  // Step n reads letters n..2n-1. Two seed letters suffice for every step.
  if (seed.length < 2 && p > seed.length + 1) throw new Error('seed too short for step 2');
  const hops = [p];
  while (p > seed.length) {
    // Smallest n with lengthAfter(n) >= p: estimate with sqrt, then correct
    // (the float sqrt may be off by one either way).
    let n = Math.max(1, Math.floor(Math.sqrt(2 * (p - seed.length))));
    while (lengthAfter(seed.length, n) < p) n++;
    while (n > 1 && lengthAfter(seed.length, n - 1) >= p) n--;
    const k = p - lengthAfter(seed.length, n - 1);
    p = 2 * n - k;
    hops.push(p);
  }
  return hops;
};

/** The letter at 1-based position p of the endlessly grown string. */
export const letterAt = (seed, p) => seed[trail(seed, p).at(-1) - 1];

export const part2 = (input) => {
  const { seed, start, length } = parse(input);
  let word = '';
  for (let i = 0; i < length; i++) word += letterAt(seed, start + OFFSET + i);
  return word;
};
