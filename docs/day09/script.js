// Day 9 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 9` regenerates only that segment's audio.

export const meta = {
  day: 9,
  title: { de: 'Tag 9 · Die geflickte Schleife', en: 'Day 9 · The Mended Loop' },
  puzzleUrl: 'https://adventofcode.com/2026/day/9',
};

/**
 * Own example (checked in solutions/day09/solve.test.js, "film board" tests).
 *   board: 5 rows, 6 columns, two walls, one given corner at row 1, column 0.
 *   known: what part 1 deduces (12 tiles stay open), wave = round in which a tile became known.
 *   cost1 / cost2: part 1 and part 2 totals of the board.
 *   loops: all nine single loops when the given corner is removed; loops[0] is the one with it.
 *   order: the loop as a list of cells (row * 6 + column), starting top left.
 *   early: indices into order — the chain order[15..20] has neighbouring ends.
 *   deadend: a tiny board where nothing fits; part 1 empties every tile.
 *   real: numbers from my real input (no input in the repo, only counts).
 */
export const data = {
  board: ['......', 'L..#..', '......', '....#.', '......'],
  known: ['F..--7', 'L..#FJ', 'F..7L7', '|...#|', 'L...-J'],
  wave: ['1..121', '0..034', '1..765', '2...01', '1...11'],
  cost1: 328317,
  cost2: 457550,
  loops: [
    ['F----7', 'L-7#FJ', 'F7L7L7', '|L-J#|', 'L----J'],
    ['F----7', '|F7#FJ', 'LJL7L7', 'F--J#|', 'L----J'],
    ['F----7', '|F7#FJ', '||L7L7', '|L7|#|', 'L-JL-J'],
    ['F----7', '|F7#FJ', '||L7L7', '||FJ#|', 'LJL--J'],
    ['F7F--7', '|LJ#FJ', 'L--7L7', 'F--J#|', 'L----J'],
    ['F7F--7', '|LJ#FJ', 'L7F7L7', 'FJ||#|', 'L-JL-J'],
    ['F7F--7', '|LJ#FJ', '|F-7L7', '|L7|#|', 'L-JL-J'],
    ['F7F--7', '|LJ#FJ', '|F-7L7', '||FJ#|', 'LJL--J'],
    ['F7F--7', '|||#FJ', '||L7L7', '|L-J#|', 'L----J'],
  ],
  order: [0, 1, 2, 3, 4, 5, 11, 10, 16, 17, 23, 29, 28, 27, 26, 25, 24, 18, 12, 13, 19, 20, 21, 15, 14, 8, 7, 6],
  early: [15, 20],
  deadend: ['.#.', '...'],
  real: { size: 140, deduced: 11497, open: 1739, guesses: 24 },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 9 · Die geflickte Schleife</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 9 · The Mended Loop</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag neun. Ein Brett voller Drahtstücke, viele davon kaputt. Jedes heile Feld trägt ein Stück, das zwei Nachbarn verbindet. Die Frage des Tages: Welche Stücke gehören in die Lücken, und was kostet das ganze Brett?',
      en: 'Day nine. A board full of wire pieces, many of them broken. Every intact tile carries a piece that links two neighbours. The question of the day: which pieces belong in the gaps, and what does the whole board cost?',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Regel</h2><code>jedes Stück: genau zwei Seiten<br>jede Verbindung braucht einen Partner</code>',
      en: '<h2>The rule</h2><code>every piece: exactly two sides<br>every link needs a partner</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Die Aufgabe in meinen Worten: Es gibt sechs Stücke, zwei Geraden und vier Ecken. Jedes verbindet genau zwei Seiten. Eine Verbindung braucht einen Partner: Zeigt ein Feld nach rechts, muss sein rechter Nachbar nach links zeigen. Wände und Rand nehmen nichts an. Mein Brett hat fünf Zeilen, sechs Spalten, zwei Wände und nur ein vorgegebenes Stück, eine Ecke links.',
      en: 'The task in my own words: there are six pieces, two straights and four corners. Each links exactly two sides. A link needs a partner: if a tile points right, its right neighbour must point left. Walls and the border accept nothing. My board has five rows, six columns, two walls and just one given piece, a corner on the left.',
    },
  },
  {
    id: 'waves',
    scene: 'waves',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Wissen breitet sich aus</h2><code>passt nicht mehr → streichen<br>→ Nachbarn neu prüfen</code>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Knowledge spreads</h2><code>no longer fits → strike out<br>→ re-check the neighbours</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Jedes Feld führt eine Liste der Stücke, die noch passen. Ein Stück fliegt raus, sobald ein Nachbar eine seiner Seiten nicht beantworten kann. Dann prüfen die Nachbarn neu, wie eine Welle. Die Ecken sind sofort klar, dann wandert das Wissen am Rand entlang. Nach sieben Wellen ändert sich nichts mehr, zwölf Felder bleiben offen. Jedes Feld wird nur neu geprüft, wenn ein Nachbar schrumpft. Das kostet linear viel Zeit in der Größe des Bretts.',
      en: 'First lesson: every tile keeps a list of the pieces that still fit. A piece drops out as soon as a neighbour cannot answer one of its sides. Then the neighbours check again, like a wave. The corners are clear at once, then the knowledge travels along the rim. After seven waves nothing changes any more, and twelve tiles stay open. A tile is only re-checked when a neighbour shrinks. That takes time linear in the size of the board.',
    },
  },
  {
    id: 'cost',
    scene: 'cost',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Die Lage bestimmt den Preis</h2><code>Faktor = 1 + Zeile<br>+ 1000 · Spalte</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Position sets the price</h2><code>factor = 1 + row<br>+ 1000 · column</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre, die Kosten. Jedes Stück hat einen Grundpreis, Ecken sind teurer als Geraden. Den nehme ich mal einen Lagefaktor: eins, plus eins pro Zeile, plus tausend pro Spalte. Die Falle: Zeile und Spalte nicht vertauschen, sonst stimmt jede Zahl ein bisschen und das Ergebnis gar nicht. Offene Felder kosten nichts. Mein Brett kommt so auf gut dreihundertachtundzwanzigtausend.',
      en: 'Second lesson, the cost. Every piece has a base price; corners cost more than straights. I multiply it by a position factor: one, plus one per row, plus a thousand per column. The trap: do not swap row and column, or every number looks plausible and the result is wrong. Open tiles cost nothing. My board comes to just over three hundred twenty-eight thousand.',
    },
  },
  {
    id: 'deadend',
    scene: 'deadend',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Auch Widersprüche breiten sich aus</h2><code>leere Liste → Nachbarn werden leer</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Contradictions spread too</h2><code>empty list → neighbours go empty</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre, meine falsche Fährte: Für einen Test baute ich ein winziges Brett mit einer Wand oben in der Mitte und erwartete ein paar feste Ecken. Doch in beiden oberen Ecken passt gar kein Stück: Rand oben, Rand außen, Wand innen. Diese Listen werden leer, und die Leere steckt die Felder darunter an, bis keines mehr etwas weiß. Ein Widerspruch breitet sich genauso aus wie Wissen. In Teil zwei wird genau das nützlich.',
      en: 'Third lesson, my false trail: for a test I built a tiny board with a wall at the top in the middle and expected a few fixed corners. But in both top corners no piece fits at all: border above, border outside, wall inside. Those lists go empty, and the emptiness infects the tiles below until none of them knows anything. A contradiction spreads just like knowledge. In part two, exactly that becomes useful.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Eine einzige Schleife</h2><code>alle Felder, ein geschlossener Kreis</code>',
      en: '<div class="kicker">Part 2</div><h2>One single loop</h2><code>every tile, one closed circuit</code>',
    },
    overlayAt: 0.1,
    text: {
      de: 'Teil zwei: Die Maschine läuft nur, wenn alle Stücke zusammen eine einzige geschlossene Schleife bilden. Ohne die vorgegebene Ecke passen auf mein Brett neun verschiedene Schleifen. Mit ihr bleibt genau eine. Erst das Ganze entscheidet, was Teil eins offen lassen musste.',
      en: 'Part two: the machine only runs if all pieces together form one single closed loop. Without the given corner, nine different loops fit my board. With it, exactly one remains. Only the whole decides what part one had to leave open.',
    },
  },
  {
    id: 'search',
    scene: 'search',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Suchen auf den Verbindungen</h2><code>2 an → Rest aus<br>nur noch genug offen → an<br>Schleife zu früh → aus</code>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Search on the links</h2><code>2 on → rest off<br>just enough open → on<br>loop too early → off</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre: Für Teil zwei suche ich, aber auf den Verbindungen statt auf den Stücken. Jede Verbindung ist offen, an oder aus. Nach jeder Entscheidung laufen drei Regeln: Hat ein Feld zwei Verbindungen, sind die übrigen aus. Sind nur noch so viele offen, wie es braucht, sind sie an. Und keine Verbindung darf eine Schleife zu früh schließen. Dafür kennt jedes Kettenende sein anderes Ende. Hier liegen beide Enden einer Kette nebeneinander, also ist diese Verbindung verboten.',
      en: 'Fourth lesson: for part two I search, but on the links instead of the pieces. Every link is open, on or off. After each decision three rules run: if a tile has two links, the others are off. If only as many are open as it still needs, they are on. And no link may close a loop too early. For that, every chain end knows its other end. Here both ends of a chain lie side by side, so this link is forbidden.',
    },
  },
  {
    id: 'real',
    scene: 'real',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>Erst schließen, dann raten</h2><div class="eq">24 Mal geraten, 0 Umwege</div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>Deduce first, then guess</h2><div class="eq">24 guesses, 0 detours</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Fünfte Lehre, die echten Zahlen: Mein Brett hat hundertvierzig mal hundertvierzig Felder. Teil eins findet über elftausend fehlende Stücke allein durch Schlussfolgern, eintausendsiebenhundertneununddreißig bleiben offen. Die Suche rät dann vierundzwanzig Mal, und jedes falsche Raten scheitert sofort an den Regeln. Zur Sicherheit sucht mein Code nach einer zweiten Lösung. Es gibt keine. Alles zusammen dauert eine Fünftelsekunde.',
      en: 'Fifth lesson, the real numbers: my board has a hundred forty by a hundred forty tiles. Part one finds over eleven thousand missing pieces by deduction alone; one thousand seven hundred thirty-nine stay open. The search then guesses twenty-four times, and every wrong guess fails at once against the rules. To be safe, my code looks for a second solution. There is none. All of it takes a fifth of a second.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 9 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 9 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag neun. Die Lehre des Tages: Erst festhalten, was sicher ist, und nur dort raten, wo es nötig ist. Ein Widerspruch ist dabei keine Panne, sondern ein Wegweiser. Bis morgen!',
      en: 'Two stars for day nine. The lesson of the day: first pin down what is certain, and guess only where you must. A contradiction is not a breakdown but a signpost. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
