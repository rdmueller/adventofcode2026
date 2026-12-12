// Day 12 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 12` regenerates only that segment's audio.

export const meta = {
  day: 12,
  title: { de: 'Tag 12 · Die Matroschka-Halle', en: 'Day 12 · The Nesting Hall' },
  puzzleUrl: 'https://adventofcode.com/2026/day/12',
};

/**
 * Own example (checked in solutions/day12/solve.test.js).
 *   rooms: four 5×5 room types. template = names used when the room nests further,
 *          layout = walls '#' and floor '.' at the bottom level.
 *   T: a ring of rooms around a blocked centre; h: corridor west–east; v: corridor north–south; x: dead.
 *   dists[d]: fewest steps across the root T at nesting depth d (d = 0 is the bare layout).
 *            Every value is 5 · previous + 6.
 *   wild: transit doors of the root per depth in my first, unstructured own example (memory ran out at depth 6);
 *         depths 0–4 checked in solutions/day12/solve.test.js (WILD), depth 5 measured once.
 *   real: numbers from my real input (no input in the repo, only numbers).
 */
export const data = {
  rooms: {
    T: {
      template: ['xxvxx', 'xTTTx', 'hTxTh', 'xTTTx', 'xxvxx'],
      layout: ['##.##', '#...#', '..#..', '#...#', '##.##'],
    },
    h: {
      template: ['xxxxx', 'xxxxx', 'hhhhh', 'xxxxx', 'xxxxx'],
      layout: ['##.##', '#####', '.....', '#####', '##.##'],
    },
    v: {
      template: ['xxvxx', 'xxvxx', 'xxvxx', 'xxvxx', 'xxvxx'],
      layout: ['##.##', '##.##', '.#.#.', '##.##', '##.##'],
    },
    x: {
      template: ['xxxxx', 'xxxxx', 'xxxxx', 'xxxxx', 'xxxxx'],
      layout: ['##.##', '#####', '.###.', '#####', '##.##'],
    },
  },
  dists: [6, 36, 186, 936, 4686, 23436, 117186, 585936, 2929686, 14648436],
  wild: [4, 9, 65, 283, 1409, 6947],
  real: {
    types: 36,
    n: 19,
    depth: 9,
    summaries: 325,
    maxDoors: 4,
    seconds: 0.2,
    perColumn: 162,
  },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 12 · Die Matroschka-Halle</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 12 · The Nesting Hall</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag zwölf, der letzte Tag. Eine Halle, in der jeder Raum aus kleineren Räumen besteht, und die wieder aus noch kleineren. Ich soll sie auf dem kürzesten Weg durchqueren. Nur: Die echte Halle ist breiter als sechs Billionen Felder.',
      en: 'Day twelve, the last day. A hall in which every room is made of smaller rooms, and those of even smaller ones. I have to cross it on the shortest path. The catch: the real hall is wider than six trillion cells.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Aufgabe</h2><code>Raum = Namensraster + Grundriss<br>eine Tür mitten in jeder Wand<br>kürzester Weg: linker Rand → rechter Rand</code>',
      en: '<h2>The task</h2><code>room = grid of names + floor plan<br>one door in the middle of each wall<br>shortest path: left edge → right edge</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Die Aufgabe in meinen Worten: Jeder Raumtyp hat zwei Seiten. Ein Raster aus Namen, falls er weiter verschachtelt wird, und einen Grundriss aus Wänden und Boden, wenn Schluss ist. Jede Außenwand hat genau eine Tür. Mein Beispielraum T sieht als Grundriss aus wie ein Ring: Von der linken Tür zur rechten geht es nicht geradeaus, sondern außen herum, in sechs Schritten. Gefragt ist der kürzeste Weg vom linken Rand der ganzen Halle zum rechten, nur in vier Richtungen.',
      en: 'The task in my own words: every room type has two sides. A grid of names, in case it nests further, and a floor plan of walls and floor, when it stops. Every outer wall has exactly one door. As a floor plan, my example room T looks like a ring: from the left door to the right one there is no straight line, you walk around, in six steps. We want the shortest path from the left edge of the whole hall to the right edge, moving in four directions only.',
    },
  },
  {
    id: 'nest',
    scene: 'nest',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Zeichnen geht nicht</h2><code>jede Ebene: Breite × 5<br>echt: 19¹⁰ ≈ 6 · 10¹² Felder breit</code>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Drawing is out</h2><code>every level: width × 5<br>real: 19¹⁰ ≈ 6 · 10¹² cells wide</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Die Halle lässt sich nicht zeichnen. Jede Verschachtelung ersetzt jeden Namen durch ein ganzes Raster. In meinem Beispiel wird die Breite pro Ebene fünfmal so groß: fünf, fünfundzwanzig, hundertfünfundzwanzig Felder. Im echten Rätsel sind es neunzehn mal neunzehn Räume und zehn Ebenen. Das ergibt eine Breite von neunzehn hoch zehn, rund sechs Billionen Felder. Eine Breitensuche über alle Felder kommt nie an.',
      en: 'First lesson: the hall cannot be drawn. Every nesting step replaces every name with a whole grid. In my example, the width grows five times per level: five, twenty-five, one hundred twenty-five cells. In the real puzzle the rooms are nineteen by nineteen, with ten levels. That gives a width of nineteen to the tenth, about six trillion cells. A breadth-first search over all cells never finishes.',
    },
  },
  {
    id: 'summary',
    scene: 'summary',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Ein Block ist nur seine Türen</h2><code>innen egal, außen zählen Abstände<br>Tür W → Tür O: 36 Schritte</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>A block is just its doors</h2><code>inside doesn't matter, distances do<br>door W → door E: 36 steps</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre, der Kern des Tages. Wer einen Block durchquert, betritt ihn durch eine Tür am Rand und verlässt ihn durch eine andere. Was innen passiert, zählt nur als Abstand. Also fasse ich jeden Block zusammen: seine Randtüren und die kürzesten Wege zwischen ihnen. Hier der Raum T, einmal verschachtelt, fünfundzwanzig mal fünfundzwanzig Felder. Von West nach Ost sind es sechsunddreißig Schritte. Danach ist der Block nur noch ein Quadrat mit vier Türen und ein paar Zahlen.',
      en: 'Second lesson, the core of the day. Whoever crosses a block enters through a door on its edge and leaves through another. What happens inside only counts as a distance. So I summarise every block: its edge doors and the shortest paths between them. Here is room T, nested once, twenty-five by twenty-five cells. From west to east it takes thirty-six steps. After that, the block is just a square with four doors and a few numbers.',
    },
  },
  {
    id: 'stack',
    scene: 'stack',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Zusammenfassungen stapeln</h2><code>25 Kinder-Zusammenfassungen + Dijkstra<br>= Zusammenfassung der nächsten Ebene</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Stacking summaries</h2><code>25 child summaries + Dijkstra<br>= summary of the next level</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Zusammenfassungen lassen sich stapeln. Ein Block der nächsten Ebene besteht aus fünfundzwanzig Kindern. Ich lege ihre Türen als Knoten in einen kleinen Graphen. Innerhalb eines Kindes gelten seine Abstände, zwischen zwei Nachbarn kostet der Schritt durch die Tür eins. Dijkstra liefert die Abstände zwischen den äußeren Türen, und das ist schon die neue Zusammenfassung. Jeder Typ und jede Ebene wird nur einmal berechnet. In meinem Beispiel: sechs, sechsunddreißig, hundertsechsundachtzig, immer fünfmal das Vorige plus sechs.',
      en: 'Third lesson: summaries can be stacked. A block on the next level consists of twenty-five children. I put their doors as nodes into a small graph. Inside a child, its distances apply; between two neighbours, the step through the door costs one. Dijkstra gives the distances between the outer doors, and that already is the new summary. Every type and every level is computed only once. In my example: six, thirty-six, one hundred eighty-six, always five times the previous plus six.',
    },
  },
  {
    id: 'doors',
    scene: 'doors',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Sackgassen-Türen weglassen</h2><code>nur Türen, die zu einer anderen Tür führen<br>mein erstes Beispiel: 4 → 9 → 65 → … → 6.947</code>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Drop dead-end doors</h2><code>only doors that lead to another door<br>my first example: 4 → 9 → 65 → … → 6,947</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre, und meine falsche Fährte. Ein Block hat am Rand viele Türen, eine pro Raum. Behalten muss ich nur Durchgangstüren, die innen zu einer anderen Randtür führen. Durch eine Sackgassen-Tür geht man nur hinein und wieder heraus. Mein erstes eigenes Beispiel war wild gemischt. Dort wuchsen die Durchgangstüren pro Ebene etwa auf das Fünffache, bis knapp siebentausend, und auf Ebene sechs war der Speicher voll. Im echten Rätsel dagegen hat jeder Block höchstens vier Durchgangstüren, und alle liegen genau in der Mitte der Wände. Ein Block benimmt sich wie ein einzelner Raum. Erst diese Prüfung der Eingabe hat gezeigt, dass der Ansatz trägt.',
      en: 'Fourth lesson, and my false trail. A block has many doors on its edge, one per room. I only need to keep transit doors, which lead inside to another edge door. Through a dead-end door you only walk in and back out. My first own example was wildly mixed. There, the transit doors grew about fivefold per level, up to almost seven thousand, and at level six memory was full. In the real puzzle, however, every block has at most four transit doors, and all of them sit exactly in the middle of the walls. A block behaves like a single room. Only this check of the input showed that the approach holds.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Der letzte Stern</h2><code>keine neue Rechnung<br>nur mit allen 23 Sternen davor</code>',
      en: '<div class="kicker">Part 2</div><h2>The last star</h2><code>no new calculation<br>only with all 23 stars before it</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Teil zwei ist am letzten Tag eine Belohnung. Es gibt nichts mehr zu rechnen. Den Stern bekommt, wer alle dreiundzwanzig Sterne davor schon gesammelt hat. Die hatten wir. Ein Klick, und die Halle ist beliefert.',
      en: 'On the last day, part two is a reward. There is nothing left to compute. You get the star if you have already collected all twenty-three stars before it. We had them. One click, and the hall is supplied.',
    },
  },
  {
    id: 'real',
    scene: 'real',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>Die echte Halle</h2><div class="eq">6 · 10¹² → 325</div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>The real hall</h2><div class="eq">6 · 10¹² → 325</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Die echten Zahlen: sechsunddreißig Raumtypen, neunzehn mal neunzehn, zehn Ebenen. Gebraucht werden nur dreihundertfünfundzwanzig Zusammenfassungen, jede mit höchstens vier Türen. Das dauert eine Fünftelsekunde. Der Weg ist knapp eine Billiarde Schritte lang, etwa hundertzweiundsechzig Schritte pro Spalte. Das passt noch neunmal in eine exakte Gleitkommazahl.',
      en: 'The real numbers: thirty-six room types, nineteen by nineteen, ten levels. Only three hundred twenty-five summaries are needed, each with at most four doors. That takes a fifth of a second. The path is almost a quadrillion steps long, about one hundred sixty-two steps per column. That still fits nine times into an exact floating point number.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 12 ⭐⭐</h1><p>Alle 24 Sterne gesammelt.</p>',
      en: '<h1>Day 12 ⭐⭐</h1><p>All 24 stars collected.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag zwölf, und damit alle vierundzwanzig. Die Lehre des Tages: Wenn ein Ganzes aus Kopien seiner Teile besteht, fasse jedes Teil nur durch seine Schnittstelle zusammen. Und prüfe vorher an der Eingabe, ob diese Schnittstelle klein bleibt. Danke fürs Zuschauen, das war das Rätselkino zweitausendsechsundzwanzig.',
      en: 'Two stars for day twelve, and with them all twenty-four. The lesson of the day: when a whole is made of copies of its parts, summarise each part only by its interface. And check on the input first whether that interface stays small. Thanks for watching, this was Puzzle Cinema twenty twenty-six.',
    },
  },
];

export default { meta, data, segments };
