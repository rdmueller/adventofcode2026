// Day 7 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 7` regenerates only that segment's audio.

export const meta = {
  day: 7,
  title: { de: 'Tag 7 · Der Zettel voller Hinweise', en: 'Day 7 · The Note Full of Clues' },
  puzzleUrl: 'https://adventofcode.com/2026/day/7',
};

/**
 * Own examples (checked in solutions/day07/solve.test.js, "film data" tests).
 *   note:  KEY is wanted. MILL is known; OAK and WELL hang off MILL; HILL is never
 *          described, WELL twice, and STONE/FOG only describe each other.
 *          Propagation rounds: MILL → OAK, WELL → KEY, HILL.  KEY = 170,170, HILL = 300,120.
 *   ring:  CHEST is wanted. No line has exactly one unknown, so propagation is stuck.
 *          Solved together: TOWER = 8,9 · GATE = 12,11 · CHEST = 4,11.
 *   thirds: M = (2P + R) / 3 = 1/3, 2/3.
 *   real:  numbers from my real note (no input in the repo, only counts).
 */
export const data = {
  note: [
    'KEY is between OAK and WELL',
    'OAK is +40,-20 from MILL',
    'WELL is between MILL and HILL',
    'WELL is +100,-40 from MILL',
    'STONE is +5,+5 from FOG',
    'FOG is -5,-5 from STONE',
    'MILL is at 100,200',
  ],
  // Place -> [x, y] once known; round = propagation round in which it becomes known.
  places: {
    MILL: { at: [100, 200], round: 0 },
    OAK: { at: [140, 180], round: 1 },
    WELL: { at: [200, 160], round: 1 },
    KEY: { at: [170, 170], round: 2 },
    HILL: { at: [300, 120], round: 2 },
  },
  decoys: ['STONE', 'FOG'],
  ring: [
    'LANTERN is between GATE and TOWER',
    'GATE is +4,+2 from TOWER',
    'LANTERN is at 10,10',
    'CHEST is -8,+0 from GATE',
  ],
  ringPlaces: { LANTERN: [10, 10], TOWER: [8, 9], GATE: [12, 11], CHEST: [4, 11] },
  thirds: [
    'M is between P and Q',
    'Q is between M and R',
    'P is at 0,0',
    'R is at 1,2',
  ],
  thirdsAnswer: ['1/3', '2/3'],
  real: { lines: 824, names: 936, described: 633, twice: 184, never: 303, propagated: 311, system: 598 },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 7 · Der Zettel voller Hinweise</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 7 · The Note Full of Clues</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag sieben. Ich halte einen Zettel voller Hinweise in der Hand. Jeder Hinweis beschreibt, wo ein Ort auf einer Karte liegt. Die meisten Hinweise sind Ballast. Die Frage des Tages: Wo genau liegt ein ganz bestimmter Ort?',
      en: 'Day seven. I am holding a note full of clues. Every clue describes where a place lies on a map. Most clues are ballast. The question of the day: where exactly is one particular place?',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Drei Arten von Hinweisen</h2><code>MILL is at 100,200<br>OAK is +40,-20 from MILL<br>WELL is between MILL and HILL</code>',
      en: '<h2>Three kinds of clues</h2><code>MILL is at 100,200<br>OAK is +40,-20 from MILL<br>WELL is between MILL and HILL</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Teil eins in meinen Worten: Ein Hinweis nennt entweder feste Koordinaten. Oder er sagt, wie weit ein Ort von einem anderen entfernt ist, etwa vierzig nach rechts und zwanzig nach unten. Oder er sagt, dass ein Ort genau in der Mitte zwischen zwei anderen liegt. Auf meinem Film-Zettel stehen sieben Zeilen. Gesucht ist der Ort KEY.',
      en: 'Part one in my own words: a clue either gives fixed coordinates. Or it says how far one place is from another, say forty to the right and twenty down. Or it says that a place lies exactly halfway between two others. My film note has seven lines. The place I am looking for is KEY.',
    },
  },
  {
    id: 'trap',
    scene: 'trap',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Kein Lexikon, sondern ein Netz</h2><code>2× WELL<br>HILL: keine Zeile<br>STONE ↔ FOG</code>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Not a dictionary but a web</h2><code>2× WELL<br>HILL: no line<br>STONE ↔ FOG</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre, und meine erste falsche Fährte: Ich habe den Zettel wie ein Lexikon gelesen, ein Ort, eine Definition, und rückwärts vom Ziel aus aufgelöst. Mein Parser brach sofort ab: Ein Ort stand doppelt da. Im echten Zettel sind es hundertvierundachtzig Orte mit mehreren Beschreibungen. Dreihundertdrei Orte haben gar keine eigene Zeile. Und manche Hinweise beschreiben sich nur gegenseitig im Kreis.',
      en: 'First lesson, and my first false trail: I read the note like a dictionary, one place, one definition, and resolved backwards from the target. My parser stopped at once: a place was listed twice. In the real note, one hundred and eighty-four places have more than one description. Three hundred and three places have no line of their own. And some clues only describe each other in a circle.',
    },
  },
  {
    id: 'propagate',
    scene: 'propagate',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Wissen ausbreiten, auch rückwärts</h2><code>Q = P − (dx,dy)<br>B = 2·M − A</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Spread knowledge, backwards too</h2><code>Q = P − (dx,dy)<br>B = 2·M − A</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre: Jeder Hinweis ist eine Gleichung, und die lässt sich nach jedem Ort umstellen. Ich starte bei den bekannten Orten, hier nur MILL. Hat ein Hinweis genau einen unbekannten Ort, rechne ich ihn aus. Runde eins: OAK und WELL. Runde zwei: KEY liegt in der Mitte von OAK und WELL, bei hundertsiebzig, hundertsiebzig. Und rückwärts gerechnet: HILL ist zweimal WELL minus MILL. STONE und FOG bleiben im Nebel, und das schadet nicht.',
      en: 'Second lesson: every clue is an equation, and it can be solved for any of its places. I start at the known places, here only MILL. If a clue has exactly one unknown place, I compute it. Round one: OAK and WELL. Round two: KEY lies halfway between OAK and WELL, at one hundred seventy, one hundred seventy. And computed backwards: HILL is twice WELL minus MILL. STONE and FOG stay in the fog, and that does no harm.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Ein Ort, den keine Welle erreicht</h2><p>Kein Hinweis hat nur eine Unbekannte.</p>',
      en: '<div class="kicker">Part 2</div><h2>A place no wave reaches</h2><p>No clue has just one unknown.</p>',
    },
    overlayAt: 0.1,
    text: {
      de: 'Teil zwei: Jetzt wird ein zweiter Ort gesucht. Meine Ausbreitung findet ihn nicht. In meinem kleinen Beispiel heißt er CHEST. LANTERN ist bekannt und liegt in der Mitte zwischen GATE und TOWER. GATE liegt vier rechts und zwei über TOWER. Jede dieser Zeilen hat zwei Unbekannte. Die Welle bleibt stecken.',
      en: 'Part two: now a second place is wanted. My propagation does not find it. In my small example it is called CHEST. LANTERN is known and lies halfway between GATE and TOWER. GATE lies four to the right of TOWER and two above it. Each of these lines has two unknowns. The wave gets stuck.',
    },
  },
  {
    id: 'system',
    scene: 'system',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Gleichungen gemeinsam lösen</h2><code>G + T = 2·L<br>G − T = (4,2)<br>⇒ T = L − (2,1)</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Solve the equations together</h2><code>G + T = 2·L<br>G − T = (4,2)<br>⇒ T = L − (2,1)</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Zusammen sind die Zeilen eindeutig. GATE plus TOWER ist zweimal LANTERN. GATE minus TOWER ist vier, zwei. Ziehe ich das ab, liegt TOWER bei acht, neun und GATE bei zwölf, elf. Damit liegt CHEST bei vier, elf. Im Code mache ich das allgemein mit dem Gauß-Jordan-Verfahren: eine Gleichung pro Zeile, für x und y dieselben Koeffizienten, mit exakten Brüchen.',
      en: 'Third lesson: together the lines are unambiguous. GATE plus TOWER is twice LANTERN. GATE minus TOWER is four, two. Subtracting gives TOWER at eight, nine and GATE at twelve, eleven. So CHEST lies at four, eleven. In code I do this in general with Gauss-Jordan elimination: one equation per line, the same coefficients for x and y, with exact fractions.',
    },
  },
  {
    id: 'numbers',
    scene: 'numbers',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Was die beiden Verfahren schaffen</h2><div class="eq">311 → 598 von 936</div>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>What each method achieves</h2><div class="eq">311 → 598 of 936</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre, mit Zahlen aus meinem echten Zettel: achthundertvierundzwanzig Zeilen nennen neunhundertsechsunddreißig Orte. Die Ausbreitung bestimmt dreihundertelf davon, genug für Teil eins. Das Gleichungssystem bestimmt fünfhundertachtundneunzig, darunter das Ziel von Teil zwei. Der Rest bleibt offen, weil die Hinweise ihn nicht festlegen. Beides läuft in Sekundenbruchteilen.',
      en: 'Fourth lesson, with numbers from my real note: eight hundred and twenty-four lines name nine hundred and thirty-six places. Propagation determines three hundred and eleven of them, enough for part one. The system of equations determines five hundred and ninety-eight, including the target of part two. The rest stays open because the clues do not pin it down. Both run in a fraction of a second.',
    },
  },
  {
    id: 'traps',
    scene: 'traps',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>Fallen</h2><div class="eq">M = (2·P + R) / 3</div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>Traps</h2><div class="eq">M = (2·P + R) / 3</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Fünfte Lehre, die Fallen. Eine Mitte kann halbe Koordinaten liefern, ein Gleichungssystem sogar Drittel. Hier liegt M bei einem Drittel, zwei Drittel. Darum rechne ich mit exakten Brüchen statt mit Kommazahlen. Wo zwei Beschreibungen einander widersprechen, meldet mein Code das, statt eine davon zu glauben. Und ein Offset von minus null ist einfach null.',
      en: 'Fifth lesson, the traps. A midpoint can produce half coordinates, a system of equations even thirds. Here M lies at one third, two thirds. That is why I calculate with exact fractions instead of floating point numbers. Where two descriptions contradict each other, my code reports it instead of believing one of them. And an offset of minus zero is simply zero.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 7 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 7 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag sieben. Die Lehre des Tages: Wer eine Liste von Definitionen erwartet, stolpert. Wer Gleichungen sieht, kommt ans Ziel. Bis morgen!',
      en: 'Two stars for day seven. The lesson of the day: if you expect a list of definitions, you stumble. If you see equations, you reach the goal. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
