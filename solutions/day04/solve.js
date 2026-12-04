// Day 4 — shortest repeating instruction list for barcodes with unreadable (?) cells.
//
// A list of length p works iff every residue class i mod p holds at most one
// distinct known colour (the "?" cells may take any colour). Try p = 1, 2, … and
// stop at the first that fits; p = n always fits. Cost: O(n²) per barcode — fine,
// because barcodes are short. (The classic prefix-function trick for periods does
// not apply: with wildcards, "matches" is no longer transitive.)

const COLOURS = new Set('roygbv?');

/** Text -> list of barcodes (strings over r o y g b v ?). */
export const parse = (input) =>
  input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      [...line].forEach((ch, j) => {
        if (!COLOURS.has(ch)) throw new Error(`line ${i + 1}, position ${j + 1}: "${ch}" is not a colour or "?"`);
      });
      return line;
    });

/** Does a repeating list of length p reproduce every known colour of the barcode? */
export const fits = (code, p) => {
  const slot = new Array(p).fill('?');
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '?') continue;
    const k = i % p;
    if (slot[k] === '?') slot[k] = ch;
    else if (slot[k] !== ch) return false;
  }
  return true;
};

/** Smallest p ≥ 1 that fits. */
export const shortestPeriod = (code) => {
  for (let p = 1; p < code.length; p++) if (fits(code, p)) return p;
  return Math.max(code.length, 1);
};

export const part1 = (input) => parse(input).reduce((sum, code) => sum + shortestPeriod(code), 0);

/** Part 2: all lines form one long barcode. */
export const part2 = (input) => shortestPeriod(parse(input).join(''));
