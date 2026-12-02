// Day 2 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 2` regenerates only that segment's audio.

export const meta = {
  day: 2,
  title: { de: 'Tag 2 · Der Farbhüpfer', en: 'Day 2 · The Colour Hopper' },
  puzzleUrl: 'https://adventofcode.com/2026/day/2',
};

/**
 * Own example: program "gyrrv".
 * Part 1 (as written): 3 + 5 + 4 + 6 + 5 = 23.
 * Part 2 (greedy order "rrvgy"): 6 + 6 + 5 + 4 + 5 = 26.
 */
export const data = {
  colours: ['r', 'o', 'y', 'g', 'b', 'v'], // path order
  program: 'gyrrv',
  greedy: 'rrvgy',
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 2 · Der Farbhüpfer</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 2 · The Colour Hopper</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag zwei. Ein kleiner Roboter steht am Anfang eines endlosen Weges aus Trittsteinen. Die Steine wiederholen immer dieselben sechs Farben: Rot, Orange, Gelb, Grün, Blau, Violett, und dann wieder von vorn.',
      en: 'Day two. A little robot stands at the start of an endless path of stepping stones. The stones repeat the same six colours over and over: red, orange, yellow, green, blue, violet, and then back to red.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Mein Beispiel-Programm</h2><div class="eq">g y r r v</div>',
      en: '<h2>My example program</h2><div class="eq">g y r r v</div>',
    },
    overlayAt: 0.3,
    text: {
      de: 'Der Roboter bekommt ein Programm, eine Folge von Farb-Buchstaben. Bei jedem Buchstaben hüpft er zum nächsten Stein dieser Farbe. Er startet auf Rot. Die Frage: Wie weit kommt er insgesamt? Mein eigenes Beispiel heißt g, y, r, r, v.',
      en: 'The robot gets a program, a sequence of colour letters. For each letter it hops to the next stone of that colour. It starts on red. The question: how far does it travel in total? My own example is g, y, r, r, v.',
    },
  },
  {
    id: 'run1',
    scene: 'run1',
    overlay: {
      de: '<h2>Teil 1</h2><div class="eq">3 + 5 + 4 + 6 + 5 = 23</div>',
      en: '<h2>Part 1</h2><div class="eq">3 + 5 + 4 + 6 + 5 = 23</div>',
    },
    overlayAt: 0.82,
    text: {
      de: 'Von Rot nach Grün sind es drei Steine. Von Grün zum nächsten Gelb fünf, denn Gelb liegt schon hinter ihm. Dann vier bis Rot. Und jetzt Rot auf Rot: Der Stein unter ihm zählt nicht, also eine ganze Runde, sechs. Zum Schluss fünf bis Violett. Zusammen dreiundzwanzig.',
      en: 'From red to green is three stones. From green to the next yellow is five, because yellow already lies behind it. Then four to red. And now red to red: the stone it stands on does not count, so a full lap, six. Finally five to violet. Twenty-three in total.',
    },
  },
  {
    id: 'ring',
    scene: 'ring',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Der Weg ist eigentlich ein Kreis</h2><code>step = ((to − from − 1 + 6) % 6) + 1</code><p>Ergebnis immer 1 bis 6, nie 0.</p>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>The path is really a circle</h2><code>step = ((to − from − 1 + 6) % 6) + 1</code><p>The result is always 1 to 6, never 0.</p>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Was ich gelernt habe, erstens: Der endlose Weg ist in Wahrheit ein Kreis mit sechs Feldern. Einen Hüpfer rechnet man modulo sechs. Die Falle steckt in der gleichen Farbe: Modulo ergäbe null, richtig ist sechs. Darum erst minus eins, dann modulo, dann plus eins. Und weil der Rest in JavaScript negativ werden kann, addiere ich vorher noch sechs.',
      en: 'What I learned, first: the endless path is really a circle with six fields. One hop is arithmetic modulo six. The trap is the same colour: modulo would give zero, but the right answer is six. So first subtract one, then take the remainder, then add one. And since the remainder in JavaScript can be negative, I add six first.',
    },
  },
  {
    id: 'rule2',
    scene: 'rule2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Immer den weitesten Hüpfer zuerst</h2><div class="eq">g y r r v → r r v g y</div>',
      en: '<div class="kicker">Part 2</div><h2>Always the longest hop first</h2><div class="eq">g y r r v → r r v g y</div>',
    },
    overlayAt: 0.2,
    text: {
      de: 'Teil zwei: Der Weg ist zu kurz. Neue Buchstaben gibt es nicht, aber man darf die vorhandenen umsortieren. Die Regel: Vor jedem Hüpfer nimmt der Roboter den Buchstaben, der ihn am weitesten trägt. Aus g, y, r, r, v wird so r, r, v, g, y.',
      en: 'Part two: the path is too short. There are no new letters, but the existing ones may be rearranged. The rule: before every hop the robot takes the letter that carries it furthest. So g, y, r, r, v becomes r, r, v, g, y.',
    },
  },
  {
    id: 'run2',
    scene: 'run2',
    overlay: {
      de: '<h2>Teil 2</h2><div class="eq">6 + 6 + 5 + 4 + 5 = 26</div>',
      en: '<h2>Part 2</h2><div class="eq">6 + 6 + 5 + 4 + 5 = 26</div>',
    },
    overlayAt: 0.82,
    text: {
      de: 'Auf der zweiten Bahn hüpft er neu los. Zweimal Rot, je sechs. Kein Rot mehr, also Violett, fünf. Dann Grün, vier, und Gelb, fünf. Sechsundzwanzig statt dreiundzwanzig, mit genau denselben Buchstaben.',
      en: 'On the second lane it starts again. Red twice, six each. No red left, so violet, five. Then green, four, and yellow, five. Twenty-six instead of twenty-three, with exactly the same letters.',
    },
  },
  {
    id: 'backwards',
    scene: 'backwards',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>„Am weitesten“ heißt: rückwärts im Kreis</h2><p>Eigene Farbe 6, die davor 5, dann 4, 3, 2, 1.</p>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>“Furthest” means: backwards around the circle</h2><p>Own colour 6, the one before it 5, then 4, 3, 2, 1.</p>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweitens: Die Regel klingt nach Suchen, ist aber eine feste Reihenfolge. Am weitesten trägt immer die eigene Farbe, sechs. Danach die Farbe direkt davor, fünf, und so weiter rückwärts um den Kreis. Der Roboter bleibt also auf seiner Farbe, bis sie aufgebraucht ist, und rutscht dann rückwärts zur nächsten Farbe, die noch übrig ist.',
      en: 'Second: the rule sounds like a search, but it is a fixed order. The own colour always carries furthest, six. Next comes the colour just before it, five, and so on backwards around the circle. So the robot stays on its colour until it runs out, then slides backwards to the next colour that is still left.',
    },
  },
  {
    id: 'buckets',
    scene: 'buckets',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Sechs Zähler statt Sortieren</h2><code>left = [r, o, y, g, b, v]</code><p>Jeder Schritt prüft höchstens sechs Zähler: O(n · 6) = O(n).</p>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Six counters instead of sorting</h2><code>left = [r, o, y, g, b, v]</code><p>Each step checks at most six counters: O(n · 6) = O(n).</p>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Drittens: Die Reihenfolge der Buchstaben ist egal, nur ihre Anzahl zählt. Also brauche ich keine Liste, die ich ständig durchsuche, sondern sechs Zähler. Für jeden Hüpfer prüfe ich höchstens sechs Zähler und ziehe eins ab. Das ist linear, auch für ein Programm mit tausend Buchstaben.',
      en: 'Third: the order of the letters does not matter, only how many there are of each. So I do not need a list that I search again and again, just six counters. For every hop I check at most six counters and subtract one. That is linear, even for a program with a thousand letters.',
    },
  },
  {
    id: 'trap',
    scene: 'trap',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Die falsche Fährte: optimieren</h2><p>Gefragt war die Gier-Regel, nicht die beste aller Reihenfolgen.</p>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>The false trail: optimising</h2><p>The task asked for the greedy rule, not the best of all orders.</p>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Viertens, die falsche Fährte: Das Wort umsortieren lockt dazu, alle möglichen Reihenfolgen durchzuprobieren und die längste zu suchen. Bei tausend Buchstaben wären das unvorstellbar viele. Verlangt war aber etwas anderes: genau diese gierige Regel, Schritt für Schritt. Erst genau lesen, dann rechnen.',
      en: 'Fourth, the false trail: the word rearrange tempts you to try every possible order and look for the longest one. With a thousand letters, that would be an unimaginable number. But the task asked for something else: exactly this greedy rule, step by step. Read carefully first, then compute.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 2 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 2 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag zwei. Bis morgen!',
      en: 'Two stars for day two. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
