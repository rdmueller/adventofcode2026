// Day 1: Dusty Shed — find the most common container IDs.

/** One ID per line; blank lines are ignored. */
export const parse = (input) =>
  input.split('\n').map((l) => l.trim()).filter(Boolean).map(Number);

/** Frequency table: ID -> number of occurrences. */
export const countIds = (ids) => {
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};

/** The k most frequent IDs; ties broken by smaller ID first (deterministic). */
export const mostCommon = (counts, k) =>
  [...counts.entries()]
    .sort(([idA, a], [idB, b]) => b - a || idA - idB)
    .slice(0, k)
    .map(([id]) => id);

export const part1 = (input) =>
  mostCommon(countIds(parse(input)), 3).reduce((product, id) => product * id, 1);
