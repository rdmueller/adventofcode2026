// Day 3 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 3` regenerates only that segment's audio.

export const meta = {
  day: 3,
  title: { de: 'Tag 3 · Das Laternenfeld', en: 'Day 3 · The Lantern Field' },
  puzzleUrl: 'https://adventofcode.com/2026/day/3',
};

/**
 * Own example: a 6 × 6 field, 16 lit lanterns ('#').
 * Part 1 (edges parallel to the field): 3 squares.
 * Part 2 (any rotation): 7 squares — the 3 above plus 4 tilted ones.
 * Squares are listed corner by corner, [x, y] with x = column, y = row.
 */
export const data = {
  field: ['#..#..', '.##...', '.##.#.', '##.#.#', '#.#.#.', '.##...'],
  axis: [
    [[0, 0], [3, 0], [3, 3], [0, 3]],
    [[1, 1], [2, 1], [2, 2], [1, 2]],
    [[2, 2], [4, 2], [4, 4], [2, 4]],
  ],
  tilted: [
    [[1, 2], [3, 3], [2, 5], [0, 4]],
    [[2, 2], [3, 3], [2, 4], [1, 3]],
    [[4, 2], [5, 3], [4, 4], [3, 3]],
    [[1, 3], [2, 4], [1, 5], [0, 4]],
  ],
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 3 · Das Laternenfeld</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 3 · The Lantern Field</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag drei. Eine Wiese bei Nacht, darauf Laternen in einem strengen Raster aus Reihen und Spalten. Manche leuchten, die meisten sind dunkel. Und irgendwo in diesem Muster verstecken sich Quadrate.',
      en: 'Day three. A meadow at night, with lanterns standing in a strict grid of rows and columns. Some are lit, most are dark. And somewhere in this pattern, squares are hiding.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Frage</h2><p>Wie oft sitzen vier leuchtende Laternen genau auf den Ecken eines Quadrats?</p>',
      en: '<h2>The question</h2><p>How often do four lit lanterns sit exactly on the corners of a square?</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Die Aufgabe in meinen Worten: Zähle alle Quadrate, deren vier Ecken auf leuchtenden Laternen liegen. Im ersten Teil laufen die Seiten parallel zu den Reihen und Spalten. Mein eigenes Feld hat sechs mal sechs Plätze und sechzehn leuchtende Laternen. Hier ist schon eins: ein großes Quadrat mit Seitenlänge drei.',
      en: 'The task in my own words: count every square whose four corners sit on lit lanterns. In the first part, the sides run parallel to the rows and columns. My own field has six by six spots and sixteen lit lanterns. Here is one already: a big square with side length three.',
    },
  },
  {
    id: 'naive',
    scene: 'naive',
    overlay: {
      de: '<div class="kicker">Falsche Fährte</div><h2>Alle Vierergruppen prüfen</h2><div class="eq">n⁴ / 24</div><p>16 Laternen: 1820 Gruppen. Über tausend Laternen: mehr als hundert Milliarden.</p>',
      en: '<div class="kicker">False trail</div><h2>Checking every group of four</h2><div class="eq">n⁴ / 24</div><p>16 lanterns: 1820 groups. Over a thousand lanterns: more than a hundred billion.</p>',
    },
    overlayAt: 0.12,
    text: {
      de: 'Der erste Gedanke: Ich nehme jede Gruppe aus vier Laternen und prüfe, ob sie ein Quadrat bilden. Bei meinen sechzehn Laternen geht das noch. Mein echtes Rätselfeld hat aber über tausend leuchtende Laternen. Dann wären es mehr als hundert Milliarden Gruppen. Das ist die falsche Fährte.',
      en: 'The first idea: take every group of four lanterns and check whether they form a square. With my sixteen lanterns that still works. But my real puzzle field has over a thousand lit lanterns. That would be more than a hundred billion groups. This is the false trail.',
    },
  },
  {
    id: 'edge',
    scene: 'edge',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Jedes Quadrat hat genau eine obere Kante</h2><p>Zwei Laternen in einer Reihe, Abstand d: Leuchten beide Plätze d Reihen tiefer?</p><div class="eq">Teil 1: 3</div>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Every square has exactly one top edge</h2><p>Two lanterns in one row, distance d: are both spots d rows further down lit?</p><div class="eq">Part 1: 3</div>`,
    },
    overlayAt: 0.08,
    text: {
      de: 'Was ich gelernt habe, erstens: Ein Quadrat ist schon durch seine obere Kante festgelegt. Also nehme ich nur Paare von Laternen in derselben Reihe. Ist ihr Abstand d, schaue ich genau d Reihen tiefer nach, ob dort beide Plätze leuchten. Weil jedes Quadrat genau eine obere Kante hat, zähle ich nichts doppelt. In meinem Feld finde ich so drei Quadrate.',
      en: 'What I learned, first: a square is already fixed by its top edge. So I only take pairs of lanterns in the same row. If they are d apart, I look exactly d rows further down to see whether both spots there are lit. Because every square has exactly one top edge, nothing is counted twice. In my field, that finds three squares.',
    },
  },
  {
    id: 'rotate',
    scene: 'rotate',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Quadrate dürfen schief stehen</h2><div class="eq">3 + 4 = 7</div>',
      en: '<div class="kicker">Part 2</div><h2>Squares may be tilted</h2><div class="eq">3 + 4 = 7</div>',
    },
    overlayAt: 0.3,
    text: {
      de: 'Teil zwei: Die Quadrate müssen nicht mehr gerade stehen, sie dürfen beliebig gedreht sein. Plötzlich tauchen neue auf: kleine Rauten und ein schräges Quadrat, dessen Seite zwei Plätze nach rechts und einen nach unten geht. In meinem Feld sind es jetzt sieben statt drei.',
      en: 'Part two: the squares no longer have to stand straight, they may be rotated any way. Suddenly new ones appear: small diamonds, and a slanted square whose side goes two spots right and one down. In my field there are now seven instead of three.',
    },
  },
  {
    id: 'diagonal',
    scene: 'diagonal',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Eine Diagonale legt das Quadrat fest</h2><code>Mitte ± (Halbdiagonale um 90° gedreht)</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>One diagonal fixes the square</h2><code>centre ± (half-diagonal turned by 90°)</code>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Zweitens: Die obere Kante hilft jetzt nicht mehr. Aber jedes Paar von Laternen kann die Diagonale eines Quadrats sein. Von der Mitte aus drehe ich die halbe Diagonale um neunzig Grad, einmal nach links und einmal nach rechts. Dort liegen die beiden anderen Ecken. Leuchten sie, habe ich ein Quadrat. Das sind knapp eine Million Paare statt hundert Milliarden Gruppen.',
      en: 'Second: the top edge no longer helps. But every pair of lanterns can be the diagonal of a square. From the centre, I turn half of the diagonal by ninety degrees, once to the left and once to the right. That is where the other two corners are. If they are lit, I have a square. That is just under a million pairs instead of a hundred billion groups.',
    },
  },
  {
    id: 'parity',
    scene: 'parity',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Ecken zwischen den Laternen</h2><code>x = (ax + bx − (by − ay)) / 2</code><p>Ungerader Zähler: Die Ecke liegt zwischen zwei Plätzen – überspringen.</p>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Corners between the lanterns</h2><code>x = (ax + bx − (by − ay)) / 2</code><p>Odd numerator: the corner falls between two spots – skip it.</p>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Drittens, eine Falle: Die Mitte einer Diagonale kann zwischen den Laternen liegen. Dann landen auch die gedrehten Ecken auf halben Plätzen, wo gar keine Laterne steht. Ich rechne deshalb mit doppelten Koordinaten und teile erst am Ende durch zwei. Ist der Zähler ungerade, überspringe ich das Paar. So bleibt alles ganzzahlig, ohne Rundungsfehler.',
      en: 'Third, a trap: the centre of a diagonal can lie between the lanterns. Then the turned corners also land on half spots where no lantern stands. So I calculate with doubled coordinates and only divide by two at the end. If the numerator is odd, I skip the pair. That keeps everything in whole numbers, with no rounding errors.',
    },
  },
  {
    id: 'twice',
    scene: 'twice',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Zwei Diagonalen, ein Quadrat</h2><div class="eq">Treffer ÷ 2</div>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Two diagonals, one square</h2><div class="eq">hits ÷ 2</div>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Viertens: Jedes Quadrat hat zwei Diagonalen. Meine Suche findet es also zweimal, einmal über jede. Darum teile ich die Zahl der Treffer am Ende durch zwei. Im ersten Teil war das nicht nötig, denn dort gibt es pro Quadrat nur eine obere Kante.',
      en: 'Fourth: every square has two diagonals. So my search finds it twice, once through each. That is why I divide the number of hits by two at the end. In the first part this was not needed, because there each square has only one top edge.',
    },
  },
  {
    id: 'boxes',
    scene: 'boxes',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>In jedem Rahmen der Größe s stecken s Quadrate</h2><div class="eq">volles 4×4-Feld: 9·1 + 4·2 + 1·3 = 20</div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>Every frame of size s holds s squares</h2><div class="eq">full 4×4 field: 9·1 + 4·2 + 1·3 = 20</div>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Fünftens, mein Test: Jedes schiefe Quadrat passt genau in einen geraden Rahmen. Ein Rahmen mit Seitenlänge drei enthält drei Quadrate: das gerade und zwei gedrehte. Für ein Feld, in dem alle Laternen leuchten, kann ich die Antwort deshalb von Hand ausrechnen. Bei vier mal vier sind es zwanzig. Genau das prüft einer meiner Tests.',
      en: 'Fifth, my test: every tilted square fits exactly into a straight frame. A frame with side length three holds three squares: the straight one and two turned ones. So for a field where every lantern is lit, I can work out the answer by hand. For four by four it is twenty. That is exactly what one of my tests checks.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 3 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 3 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag drei. Bis morgen!',
      en: 'Two stars for day three. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
