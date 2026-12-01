// Day 1 — find the most common crate IDs.
// Runs in Node (tests, solutions/run.js) and in the browser ("Solve it yourself" on the day page).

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

/** The k most frequent IDs; ties broken by smaller ID first (deterministic). */
export const mostCommon = (counts, k) =>
  [...counts.entries()]
    .sort(([idA, a], [idB, b]) => b - a || idA - idB)
    .slice(0, k)
    .map(([id]) => id);

export const part1 = (input) =>
  mostCommon(countIds(parse(input)), 3).reduce((product, id) => product * id, 1);
