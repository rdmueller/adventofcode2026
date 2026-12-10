// Day 10 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 10` regenerates only that segment's audio.

export const meta = {
  day: 10,
  title: { de: 'Tag 10 · Ein Befehl für alle', en: 'Day 10 · One Command for All' },
  puzzleUrl: 'https://adventofcode.com/2026/day/10',
};

/**
 * Own examples (all checked in solutions/day10/solve.test.js).
 *   map: two regions; region 2 costs 4 + 2 = 6, the corridor 5, so part 1 gives 5 × 6 = 30.
 *   walks: the shortest walks in region 2 as [row, column] lists.
 *   corridor: greedy "nearest shelter first" pays 2 + 7 = 9, the best pairing 3 + 2 = 5.
 *   queue: two robots in a row swap roles: 2 + 2 = 4, nobody waits.
 *   broadcast: alone 3 + 6 steps, in lockstep 13 with the instructions in `moves`;
 *              states[i] = positions of both robots after instruction i (states[0] = start).
 *   stuck: a one-row map that can never be finished in lockstep.
 *   real: counts from my real input (no input in the repo, only numbers).
 */
export const data = {
  region: ['#######', '#@.#.S#', '#.##..#', '#..S#@#', '#######'],
  walks: [
    [[1, 1], [2, 1], [3, 1], [3, 2], [3, 3]],
    [[3, 5], [2, 5], [1, 5]],
  ],
  corridor: '#S..@.S.@#',
  queue: '#@@SS#',
  broadcast: ['###########', '#@..#@....#', '#.#S#.###.#', '#...#...#S#', '###########'],
  moves: 'RRRLLDRRURDRD',
  states: [
    [[1, 1], [1, 5]], [[1, 2], [1, 6]], [[1, 3], [1, 7]], [[1, 3], [1, 8]], [[1, 2], [1, 7]], [[1, 1], [1, 6]],
    [[2, 1], [1, 6]], [[2, 1], [1, 7]], [[2, 1], [1, 8]], [[1, 1], [1, 8]], [[1, 2], [1, 9]], [[1, 2], [2, 9]],
    [[1, 3], [2, 9]], [[2, 3], [3, 9]],
  ],
  stuck: '#@.S#.S@#',
  real: {
    robots: [4, 12, 5, 3, 2],
    broadcast: [37, 27, 30, 76, 533],
    tiles: 17,
    bfsStates: 7744147,
    astarStates: 90681,
  },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 10 · Ein Befehl für alle</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 10 · One Command for All</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag zehn. Kleine Roboter in verwinkelten Kammern, und jeder soll in einen Unterstand. Erst darf ich jeden einzeln steuern. Dann bekommen alle denselben Befehl, gleichzeitig. Das klingt nach einer kleinen Änderung, macht aber aus einer Rechnung eine Suche.',
      en: 'Day ten. Small robots in winding chambers, and each one has to reach a shelter. First I may steer every robot on its own. Then all of them get the same command, at the same time. That sounds like a small change, but it turns a calculation into a search.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Aufgabe</h2><code>ein Befehl = ein Roboter, ein Feld<br>jeder in seinen eigenen Unterstand</code>',
      en: '<h2>The task</h2><code>one command = one robot, one tile<br>each into a shelter of its own</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Die Aufgabe in meinen Worten: Eine Karte zeigt Wände, Wege, Roboter und Unterstände. Ein Befehl schiebt einen Roboter ein Feld weit nach oben, unten, links oder rechts, nie in eine Wand. Gesucht ist die kleinste Zahl von Befehlen, bis jeder Roboter in einem eigenen Unterstand steht. Hier braucht der linke Roboter vier Schritte, der rechte zwei, zusammen sechs. Eine Datei enthält mehrere solche Karten, und ihre Ergebnisse werden multipliziert.',
      en: 'The task in my own words: a map shows walls, paths, robots and shelters. A command pushes one robot one tile up, down, left or right, never into a wall. We want the smallest number of commands until every robot stands in a shelter of its own. Here the left robot needs four steps and the right one two, six in total. A file holds several such maps, and their results are multiplied.',
    },
  },
  {
    id: 'bfs',
    scene: 'bfs',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Kürzeste Wege als Welle</h2><code>Breitensuche: Feld für Feld<br>O(Roboter · Felder)</code>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Shortest walks as a wave</h2><code>breadth-first search: tile by tile<br>O(robots · tiles)</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Solange ich jeden Roboter einzeln steuere, ist die Summe einfach die Summe der einzelnen Wege. Den kürzesten Weg liefert eine Breitensuche. Sie breitet sich vom Roboter aus wie eine Welle, jedes Feld bekommt seine Entfernung. So kenne ich für jeden Roboter den Abstand zu jedem Unterstand, in linearer Zeit pro Roboter.',
      en: 'First lesson: as long as I steer every robot on its own, the total is simply the sum of the single walks. A breadth-first search gives the shortest walk. It spreads from the robot like a wave, and every tile gets its distance. So I know the distance from every robot to every shelter, in linear time per robot.',
    },
  },
  {
    id: 'greedy',
    scene: 'greedy',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Gierig ist zu teuer</h2><code>nächster Unterstand zuerst: 2 + 7 = 9<br>beste Zuordnung: 3 + 2 = 5</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Greedy costs too much</h2><code>nearest shelter first: 2 + 7 = 9<br>best pairing: 3 + 2 = 5</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre, die erste Falle: Jeder Roboter nimmt einfach den nächsten freien Unterstand? In diesem Gang schnappt sich der linke Roboter den Unterstand rechts von ihm, zwei Schritte. Dem rechten bleibt nur der weite Weg, sieben Schritte, macht neun. Schickt man den linken nach links, kostet das drei und zwei, also fünf. Wer welchen Unterstand bekommt, ist ein Zuordnungsproblem. Die Ungarische Methode löst es exakt, in kubischer Zeit.',
      en: 'Second lesson, the first trap: every robot just takes the nearest free shelter? In this corridor the left robot grabs the shelter to its right, two steps. The right one is left with the long way, seven steps, making nine. Send the left one to the left instead, and it costs three plus two, so five. Who gets which shelter is an assignment problem. The Hungarian method solves it exactly, in cubic time.',
    },
  },
  {
    id: 'queue',
    scene: 'queue',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Stau kostet nichts</h2><code>Roboter sind austauschbar:<br>Rollen tauschen statt warten</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>A jam costs nothing</h2><code>robots are interchangeable:<br>swap roles instead of waiting</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Zwei Roboter dürfen nie auf demselben Feld stehen. Muss ich das in die Rechnung einbauen? Nein. Stehen zwei hintereinander im Gang, geht einfach der vordere zum fernen Unterstand und der hintere zum nahen. Die Roboter sind austauschbar. Wann immer einer gegen einen anderen laufen würde, tauschen die beiden ihre restlichen Wege, und die Summe bleibt gleich. Zwei plus zwei, niemand wartet.',
      en: 'Third lesson: two robots may never stand on the same tile. Do I have to build that into the calculation? No. If two stand in a row in the corridor, the front one simply walks to the far shelter and the back one to the near one. The robots are interchangeable. Whenever one would bump into another, the two swap their remaining walks, and the total stays the same. Two plus two, nobody waits.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Alle im Gleichschritt</h2><code>ein Befehl → alle Roboter<br>Wand im Weg → stehen bleiben</code>',
      en: '<div class="kicker">Part 2</div><h2>All in lockstep</h2><code>one command → every robot<br>wall in the way → stay put</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Teil zwei: Jetzt geht jeder Befehl an alle Roboter einer Karte. Wer gegen eine Wand liefe, bleibt einfach stehen. Allein bräuchte der linke Roboter hier drei Schritte, der rechte sechs. Im Gleichschritt sind es dreizehn. Die Wände werden zum Werkzeug: Der eine Roboter lehnt an einer Wand und wartet, während der andere läuft. Und ein Unterstand ist kein Parkplatz. Wer drinsteht und sich bewegen kann, geht wieder hinaus.',
      en: 'Part two: now every command goes to all robots of a map. Whoever would walk into a wall simply stays put. Alone, the left robot here would need three steps and the right one six. In lockstep it takes thirteen. The walls become a tool: one robot leans against a wall and waits while the other one walks. And a shelter is no parking spot. A robot inside that is able to move walks right out again.',
    },
  },
  {
    id: 'stuck',
    scene: 'stuck',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Manche Karten gehen nie auf</h2><code>der letzte Befehl schiebt<br>immer einen wieder hinaus</code>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Some maps never work out</h2><code>the last command always<br>pushes one back out</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre, meine falsche Fährte: Mein erstes Beispiel für den Film war ein einziger Gang mit zwei Kammern. Links muss ein Roboter nach rechts, rechts einer nach links. Mein Code fand keine Lösung, und ich hielt das zuerst für einen Fehler. Doch es stimmt: Der Befehl, der den einen heimbringt, schiebt den anderen hinaus, denn hinter seinem Unterstand ist keine Wand. Seitdem prüft ein Test genau diesen Fall.',
      en: 'Fourth lesson, my false trail: my first example for the film was a single corridor with two chambers. On the left a robot has to go right, on the right one has to go left. My code found no solution, and at first I took that for a bug. But it is correct: the command that brings one robot home pushes the other one out, because there is no wall behind its shelter. Since then a test checks exactly this case.',
    },
  },
  {
    id: 'astar',
    scene: 'astar',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>A* statt blinder Suche</h2><code>Schätzung = größter Einzelabstand<br>schätzt nie zu hoch</code>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>A* instead of a blind search</h2><code>estimate = largest single distance<br>never too high</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Fünfte Lehre: Jetzt ist ein Zustand die Lage aller Roboter zugleich. Auf meiner echten Karte stehen zwölf Roboter in Kammern mit je siebzehn Feldern. Siebzehn hoch zwölf, das sind fast sechshundert Billionen Zustände. Meine erste, blinde Breitensuche hatte über siebeneinhalb Millionen gesammelt und war noch lange nicht am Ziel. Die Rettung ist A stern. Ein Befehl bewegt jeden Roboter höchstens ein Feld, also braucht es mindestens so viele Befehle, wie der fernste Roboter noch Schritte hat. Diese Schätzung ist nie zu hoch, und sie lenkt die Suche. Statt Millionen genügen gut neunzigtausend Zustände.',
      en: 'Fifth lesson: now a state is the position of all robots at once. On my real map, twelve robots stand in chambers of seventeen tiles each. Seventeen to the power of twelve, that is almost six hundred trillion states. My first, blind breadth-first search had collected over seven and a half million and was far from done. The rescue is A star. One command moves every robot by at most one tile, so it takes at least as many commands as the farthest robot still has steps. This estimate is never too high, and it steers the search. Instead of millions, just over ninety thousand states suffice.',
    },
  },
  {
    id: 'real',
    scene: 'real',
    overlay: {
      de: `<div class="kicker">${learned.de} · 6</div><h2>Die echten Karten</h2><div class="eq">37 · 27 · 30 · 76 · 533</div>`,
      en: `<div class="kicker">${learned.en} · 6</div><h2>The real maps</h2><div class="eq">37 · 27 · 30 · 76 · 533</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Die echten Zahlen: fünf Karten mit vier, zwölf, fünf, drei und zwei Robotern. Im Gleichschritt brauchen sie siebenunddreißig, siebenundzwanzig, dreißig, sechsundsiebzig und fünfhundertdreiunddreißig Befehle. Die längste Strecke hat ausgerechnet die Karte mit nur zwei Robotern, denn ihre Labyrinthe sind riesig. Alles zusammen dauert gut eine halbe Sekunde.',
      en: 'The real numbers: five maps with four, twelve, five, three and two robots. In lockstep they need thirty-seven, twenty-seven, thirty, seventy-six and five hundred thirty-three commands. The longest run belongs, of all things, to the map with only two robots, because its mazes are huge. All of it takes just over half a second.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 10 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 10 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag zehn. Die Lehre des Tages: Wenn Dinge unabhängig sind, darf man sie einzeln rechnen. Sobald sie im Gleichschritt gehen, muss man sie gemeinsam denken, und dann hilft eine gute Schätzung mehr als rohe Kraft. Bis morgen!',
      en: 'Two stars for day ten. The lesson of the day: when things are independent, you may compute them one by one. Once they move in lockstep, you have to think of them together, and then a good estimate helps more than brute force. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
