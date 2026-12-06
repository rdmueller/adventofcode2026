// Day 6 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 6` regenerates only that segment's audio.

export const meta = {
  day: 6,
  title: { de: 'Tag 6 · Das verknotete Lichternetz', en: 'Day 6 · The Knotted Light Net' },
  puzzleUrl: 'https://adventofcode.com/2026/day/6',
};

/**
 * Own example (checked in solutions/day06/solve.test.js).
 *   grid:    the true 5×5 net, row by row (the wiring list hides this)
 *   peeling: rings of 16, 8 and 1 lamps → middle 50
 *   layout:  corner A = 12, neighbouring corner C = 21; lamp 19: dA 7, dC 3 → x 4, y 3
 *   anchors: 12 → 20,20 · 40 → 20,19 · 5 → 19,20 → lamp 19 lands at 17,16
 *   mirror:  anchors 12, 40, 7 all in one row fit two mirror images
 */
export const data = {
  grid: [
    [12, 40, 7, 33, 21],
    [5, 18, 26, 9, 44],
    [30, 2, 50, 15, 11],
    [8, 41, 3, 27, 19],
    [36, 14, 22, 6, 48],
  ],
  cornerA: 12,
  cornerC: 21,
  probe: 19,
  // Arrays, not objects: object keys that look like numbers are sorted, and the order matters
  // in the film (the first anchor is the one shifted into place).
  anchors: [[12, [20, 20]], [40, [20, 19]], [5, [19, 20]]],
  target: 19,
  answer: [17, 16],
  mirror: [[12, [20, 20]], [40, [20, 19]], [7, [20, 18]]],
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 6 · Das verknotete Lichternetz</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 6 · The Knotted Light Net</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag sechs. Vor mir liegt ein Netz aus Lampen. Eigentlich ist es ein ordentliches Quadrat, jede Lampe mit ihren Nachbarn links, rechts, oben und unten verdrahtet. Aber geliefert wird es als wirrer Knäuel. Die Frage des Tages: Welche Lampe sitzt genau in der Mitte?',
      en: 'Day six. In front of me lies a net of lamps. Really it is a tidy square, every lamp wired to its neighbours left, right, above and below. But it arrives as a tangled ball. The question of the day: which lamp sits exactly in the middle?',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Nur eine Verdrahtungsliste</h2><code>12-40,5<br>40-7,18<br>…<br>50-15,3</code>',
      en: '<h2>Only a wiring list</h2><code>12-40,5<br>40-7,18<br>…<br>50-15,3</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Teil eins in meinen Worten: Ich bekomme nur eine Liste. Jede Zeile nennt eine Lampe und dahinter einige Lampen, mit denen sie verbunden ist. Ein Draht steht nur einmal in der Liste, mal bei der einen, mal bei der anderen Lampe. Für den Film nehme ich ein Netz aus fünf mal fünf Lampen mit fünfundzwanzig Nummern und vierzig Drähten. Wo die Lampen liegen, verrät die Liste nicht.',
      en: 'Part one in my own words: all I get is a list. Each line names a lamp, followed by some lamps it is connected to. A wire appears only once in the list, sometimes with one lamp, sometimes with the other. For the film I use a net of five by five lamps with twenty-five numbers and forty wires. The list does not say where the lamps are.',
    },
  },
  {
    id: 'degrees',
    scene: 'degrees',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Die Drähte verraten den Platz</h2><div class="eq">Ecke 2 · Rand 3 · innen 4</div>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>The wires give away the place</h2><div class="eq">corner 2 · edge 3 · inside 4</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Ich muss das Netz gar nicht entwirren. Es reicht, die Drähte jeder Lampe zu zählen. Eine Ecke hat zwei Drähte, eine Lampe am Rand drei, eine Lampe innen vier. Im Knäuel sehe ich also sofort, wer außen sitzt: vier Ecken, zwölf Randlampen und neun innere Lampen.',
      en: 'First lesson: I do not have to untangle the net at all. It is enough to count the wires of every lamp. A corner has two wires, a lamp on the edge three, a lamp inside four. So even in the tangle I see at once who sits on the outside: four corners, twelve edge lamps and nine inner lamps.',
    },
  },
  {
    id: 'peel',
    scene: 'peel',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Schälen wie eine Zwiebel</h2><div class="eq">16 → 8 → 1 · O(V + E)</div>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Peel it like an onion</h2><div class="eq">16 → 8 → 1 · O(V + E)</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre: Ich schäle das Netz wie eine Zwiebel. Alle Lampen mit weniger als vier Drähten fliegen raus, das sind sechzehn. Dann zähle ich neu, denn die Nachbarn haben dabei Drähte verloren. Jetzt hat der nächste Ring nur noch zwei oder drei. Wieder raus, diesmal acht. Übrig bleibt eine einzige Lampe: die Fünfzig. Jede Lampe und jeder Draht wird dabei nur einmal angefasst. In meinem echten Netz mit einundvierzig mal einundvierzig Lampen sind es zwanzig Ringe.',
      en: 'Second lesson: I peel the net like an onion. All lamps with fewer than four wires are thrown out, sixteen of them. Then I count again, because their neighbours lost wires in the process. Now the next ring has only two or three left. Out again, eight this time. A single lamp remains: the fifty. Every lamp and every wire is touched only once. In my real net of forty-one by forty-one lamps there are twenty rings.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Ausgelegt – aber wie herum?</h2><p>Drei Lampen haben feste Plätze.</p>',
      en: '<div class="kicker">Part 2</div><h2>Laid out – but which way round?</h2><p>Three lamps have fixed places.</p>',
    },
    overlayAt: 0.1,
    text: {
      de: 'Teil zwei: Jetzt soll das Netz wirklich ausgelegt werden, Lampe neben Lampe, jeder Schritt eine Einheit. Doch ein Quadrat kann man drehen und spiegeln. Darum bekommen drei Lampen feste Koordinaten. Gesucht ist der Platz einer bestimmten anderen Lampe.',
      en: 'Part two: now the net is to be laid out for real, lamp next to lamp, each step one unit. But a square can be rotated and mirrored. That is why three lamps get fixed coordinates. Wanted is the place of one particular other lamp.',
    },
  },
  {
    id: 'layout',
    scene: 'layout',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Zwei Breitensuchen legen das Netz aus</h2><code>x = (dA − dC + n − 1) / 2<br>y = (dA + dC − (n − 1)) / 2</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Two breadth-first searches lay out the net</h2><code>x = (dA − dC + n − 1) / 2<br>y = (dA + dC − (n − 1)) / 2</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Zwei Breitensuchen genügen. Ich lege die Ecke zwölf auf null, null. Die erste Suche zählt für jede Lampe die Schritte bis zur Zwölf. Die zweite zählt die Schritte bis zur benachbarten Ecke einundzwanzig. Im Gitter ist der Weg genau x plus y lang, zur anderen Ecke vier minus x plus y. Daraus folgen x und y. Lampe neunzehn ist sieben Schritte von der Zwölf entfernt und drei von der Einundzwanzig. Also x gleich vier und y gleich drei.',
      en: 'Third lesson: two breadth-first searches are enough. I put corner twelve at zero, zero. The first search counts for every lamp the steps to twelve. The second counts the steps to the neighbouring corner twenty-one. In the grid the path is exactly x plus y long, and to the other corner four minus x plus y. That gives x and y. Lamp nineteen is seven steps from twelve and three from twenty-one. So x is four and y is three.',
    },
  },
  {
    id: 'orient',
    scene: 'orient',
    overlay: {
      de: '<h2>Acht Lagen, eine passt</h2><div class="eq">19 → 17,16</div>',
      en: '<h2>Eight positions, one fits</h2><div class="eq">19 → 17,16</div>',
    },
    overlayAt: 0.12,
    text: {
      de: 'Mein ausgelegtes Netz stimmt bis auf Drehen und Spiegeln. Ein Quadrat hat genau acht solche Lagen: vier Drehungen, jede auch gespiegelt. Ich probiere alle acht. Die Zwölf schiebe ich jedes Mal auf zwanzig, zwanzig und prüfe, ob die Vierzig und die Fünf dann auf ihren Plätzen landen. Genau eine Lage passt. In ihr liegt Lampe neunzehn bei siebzehn, sechzehn.',
      en: 'My laid-out net is right except for rotating and mirroring. A square has exactly eight such positions: four rotations, each one also mirrored. I try all eight. Each time I shift twelve onto twenty, twenty and check whether forty and five then land on their places. Exactly one position fits. In it, lamp nineteen lies at seventeen, sixteen.',
    },
  },
  {
    id: 'traps',
    scene: 'traps',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Fallen und falsche Fährten</h2><p>Drei Anker in einer Reihe: zwei Lagen passen.</p>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Traps and false trails</h2><p>Three anchors in a row: two positions fit.</p>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre, die Fallen. Liegen alle drei Anker in einer Reihe, passen zwei Lagen, das Netz und sein Spiegelbild. Mein Code prüft das und meldet es, statt zu raten. Bei gerader Seitenlänge gibt es keine einzelne Mitte. Und meine erste Idee war eine falsche Fährte: von jeder Lampe aus suchen und die nehmen, deren weiteste Lampe am nächsten liegt. Das stimmt, kostet aber quadratisch viel Zeit. Ich nutze es nur noch als Gegenprobe: Von meiner Mitte aus ist die weiteste Lampe genau vierzig Schritte entfernt.',
      en: 'Fourth lesson, the traps. If all three anchors lie in one row, two positions fit, the net and its mirror image. My code checks this and reports it instead of guessing. With an even side length there is no single middle. And my first idea was a false trail: search from every lamp and take the one whose farthest lamp is nearest. That is correct, but it costs quadratic time. I only use it as a cross-check now: from my middle the farthest lamp is exactly forty steps away.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 6 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 6 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag sechs. Die Lehre des Tages: Oft muss man ein Knäuel gar nicht entwirren. Zählen und Abstände messen verraten genug. Bis morgen!',
      en: 'Two stars for day six. The lesson of the day: often you do not need to untangle a knot at all. Counting and measuring distances reveal enough. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
