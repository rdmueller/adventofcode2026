// Day 1 — find the most common crate IDs.
// Part 1 multiplies the three most common IDs, part 2 the three rarest.

/** One ID per line; blank lines are ignored, anything else but a whole number is an error. */
export const parse = (input) =>
  input.split('\n').flatMap((raw, i) => {
    const line = raw.trim();
    if (!line) return [];
    if (!/^\d+$/.test(line)) throw new Error(`line ${i + 1}: "${line}" is not an ID`);
    return [Number(line)];
  });

/** Frequency table: ID -> number of occurrences. */
export const countIds = (ids) => {
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};

/** IDs ordered by count (ascending or descending); ties broken by smaller ID first. */
const rank = (counts, direction) =>
  [...counts.entries()]
    .sort(([idA, a], [idB, b]) => direction * (a - b) || idA - idB)
    .map(([id]) => id);

/** The k most frequent IDs. */
export const mostCommon = (counts, k) => rank(counts, -1).slice(0, k);

/** The k least frequent IDs. */
export const leastCommon = (counts, k) => rank(counts, 1).slice(0, k);

const product = (ids) => ids.reduce((acc, id) => acc * id, 1);

export const part1 = (input) => product(mostCommon(countIds(parse(input)), 3));

export const part2 = (input) => product(leastCommon(countIds(parse(input)), 3));
