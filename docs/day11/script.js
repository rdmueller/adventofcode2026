// Day 11 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 11` regenerates only that segment's audio.

export const meta = {
  day: 11,
  title: { de: 'Tag 11 · Der Spiegelzähler', en: 'Day 11 · The Mirror Counter' },
  puzzleUrl: 'https://adventofcode.com/2026/day/11',
};

/**
 * Own examples (all checked in solutions/day11/solve.test.js).
 *   program: four lines; op 'add' means acc = acc + x, op 'sub' means acc = x - acc,
 *            cond [cmp, y] runs the line only if acc cmp y.
 *   run: start 20 gives 20 → 27 → 23 → 23 → 77 (line 3 is skipped).
 *   fold: starts 1 and 35 both end at 96 — line 2 mirrors 42 onto 8.
 *   ends: counts per end value inside the window: 71–79 once, 80–90 twice, 91–94 never, 95+ twice.
 *   real: numbers from my real input (no input in the repo, only numbers).
 */
export const data = {
  program: [
    { op: 'add', x: 7, cond: null },
    { op: 'sub', x: 50, cond: ['>', 20] },
    { op: 'add', x: -4, cond: ['<', 10] },
    { op: 'sub', x: 100, cond: null },
  ],
  run: [20, 27, 23, 23, 77],
  fold: [
    [1, 8, 8, 4, 96],
    [35, 42, 8, 4, 96],
  ],
  ends: [[71, 79, 1], [80, 90, 2], [95, Infinity, 2]],
  window: [-10, 110],
  real: {
    lines: 187,
    guarded: 84,
    piecesAtLine70: 2257664,
    maxSegments: 122,
    finalSegments: 39,
    largestConstant: '1.3 · 10¹⁴',
    seconds: 0.1,
  },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 11 · Der Spiegelzähler</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 11 · The Mirror Counter</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag elf. Ein winziger Rechner mit nur einer einzigen Speicherzelle und nur zwei Befehlen. Vorwärts ist das in einer Minute programmiert. Rückwärts gefragt wird daraus eine Rechnung mit Billionen von Antworten, und die darf ich nicht einzeln aufzählen.',
      en: 'Day eleven. A tiny computer with just one single memory cell and just two commands. Forwards, it takes a minute to program. Asked backwards, it turns into a calculation with trillions of answers, and I must not list them one by one.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Aufgabe</h2><code>acc = acc + 7<br>acc = 50 − acc   wenn acc &gt; 20<br>acc = acc − 4    wenn acc &lt; 10<br>acc = 100 − acc</code>',
      en: '<h2>The task</h2><code>acc = acc + 7<br>acc = 50 − acc   if acc &gt; 20<br>acc = acc − 4    if acc &lt; 10<br>acc = 100 − acc</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Die Aufgabe in meinen Worten: Ein Programm arbeitet auf einer Zahl, dem Akku. Jede Zeile zählt entweder etwas dazu, oder sie zieht den Akku von einer festen Zahl ab. Manche Zeilen tragen eine Bedingung und laufen nur, wenn der Akku kleiner oder größer als eine Grenze ist. Alles läuft genau einmal von oben nach unten. Mit zwanzig als Start: plus sieben gibt siebenundzwanzig. Das ist mehr als zwanzig, also fünfzig minus siebenundzwanzig, dreiundzwanzig. Die dritte Zeile greift nicht. Zum Schluss hundert minus dreiundzwanzig, siebenundsiebzig. Teil eins will genau so ein Ergebnis für einen Startwert.',
      en: 'The task in my own words: a program works on one number, the accumulator. Each line either adds something, or it subtracts the accumulator from a fixed number. Some lines carry a condition and only run if the accumulator is below or above a limit. Everything runs exactly once, from top to bottom. Starting with twenty: plus seven gives twenty-seven. That is more than twenty, so fifty minus twenty-seven, twenty-three. The third line does not apply. Finally a hundred minus twenty-three, seventy-seven. Part one wants exactly such a result for one start value.',
    },
  },
  {
    id: 'mirror',
    scene: 'mirror',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Abziehen ist Spiegeln</h2><code>acc = 50 − acc: Spiegel bei 25<br>nur Bedingungen falten zusammen</code>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Subtracting is mirroring</h2><code>acc = 50 − acc: mirror at 25<br>only conditions fold values together</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Fünfzig minus Akku ist ein Spiegel. Er klappt den Zahlenstrahl um die Mitte bei fünfundzwanzig. Verschieben und Spiegeln verlieren nichts, man kann sie immer rückgängig machen. Erst die Bedingungen falten. Hier starten eins und fünfunddreißig. Nach der ersten Zeile stehen sie bei acht und zweiundvierzig. Nur die zweiundvierzig ist größer als zwanzig und wird auf die acht gespiegelt. Ab da laufen beide gemeinsam und landen bei sechsundneunzig. Rückwärts hat die sechsundneunzig also zwei Herkünfte.',
      en: 'First lesson: fifty minus the accumulator is a mirror. It flips the number line around its middle at twenty-five. Shifting and mirroring lose nothing, they can always be undone. Only the conditions fold. Here one and thirty-five start. After the first line they stand at eight and forty-two. Only the forty-two is above twenty and gets mirrored onto the eight. From there both walk together and land on ninety-six. Backwards, ninety-six therefore has two origins.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Rückwärts zählen</h2><code>Wie viele Startwerte enden beim Ziel?<br>alle ganzen Zahlen, auch negative</code>',
      en: '<div class="kicker">Part 2</div><h2>Counting backwards</h2><code>How many start values end at the target?<br>all integers, negative ones too</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Teil zwei dreht die Frage um. Jetzt steht das Ergebnis fest, und gesucht sind alle Startwerte, die dort ankommen. Erlaubt ist jede ganze Zahl, auch negative. Ausprobieren scheidet aus, es gibt unendlich viele Kandidaten. Und weil jede Bedingung zwei Wege zusammenführen kann, hat ein Ziel oft viele Herkünfte.',
      en: 'Part two turns the question around. Now the result is fixed, and we want every start value that arrives there. Any integer is allowed, negative ones too. Trying them out is impossible, there are infinitely many candidates. And because every condition can merge two paths, a target often has many origins.',
    },
  },
  {
    id: 'doubling',
    scene: 'doubling',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Stücke verdoppeln sich</h2><code>jede Bedingung schneidet jedes Stück<br>84 Bedingungen → bis zu 2⁸⁴ Stücke</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Pieces keep doubling</h2><code>every condition cuts every piece<br>84 conditions → up to 2⁸⁴ pieces</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre, meine falsche Fährte. Mein erster Gedanke: Ich verfolge Stücke des Zahlenstrahls. Jedes Stück ist ein Bereich von Startwerten, der sich gemeinsam bewegt. Eine Bedingung schneidet ein Stück in zwei Teile, einer wird verschoben, der andere bleibt. Auf meinem echten Programm waren es nach siebzig von hundertsiebenundachtzig Zeilen schon über zwei Millionen Stücke, und es wurden rasch mehr. Rückwärts Punkt für Punkt geht es auch nicht: Das Ergebnis selbst sind rund hundertfünfundfünfzig Billionen Startwerte.',
      en: 'Second lesson, my false trail. My first thought: I follow pieces of the number line. Each piece is a range of start values that moves as one. A condition cuts a piece into two parts, one gets moved, the other stays. On my real program there were already over two million pieces after seventy of one hundred eighty-seven lines, and growing fast. Going backwards point by point fails too: the result itself is about one hundred fifty-five trillion start values.',
    },
  },
  {
    id: 'count',
    scene: 'count',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Zählen statt merken</h2><code>pro Akku-Wert: wie viele Starts?<br>schneiden · verschieben · addieren</code>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Count, don't remember</h2><code>per accumulator value: how many starts?<br>cut · move · add</code>`,
    },
    overlayAt: 0.08,
    text: {
      de: 'Dritte Lehre, der Durchbruch. Woher ein Wert kommt, ist dem Programm egal. Was ab jetzt passiert, hängt nur vom aktuellen Akku ab. Also merke ich mir nicht, welche Starts wo stehen, sondern nur, wie viele. Diese Zählung ist stückweise konstant, eine Treppe aus wenigen Stufen. Jede Zeile schneidet die Treppe an ihrer Grenze, verschiebt oder spiegelt eine Seite und addiert beide Hälften wieder. Gleich hohe Nachbarn verschmelzen. Am Ende meines Beispiels: von einundsiebzig bis neunundsiebzig je ein Start, bis neunzig je zwei, dann eine Lücke, ab fünfundneunzig wieder zwei. Die Antwort liest man einfach an der Treppe ab.',
      en: 'Third lesson, the breakthrough. The program does not care where a value came from. What happens next depends only on the current accumulator. So I do not remember which starts stand where, only how many. This count is constant piece by piece, a staircase of a few steps. Each line cuts the staircase at its limit, shifts or mirrors one side, and adds both halves back together. Neighbours of equal height merge. At the end of my example: from seventy-one to seventy-nine one start each, up to ninety two each, then a gap, from ninety-five on two again. The answer is simply read off the staircase.',
    },
  },
  {
    id: 'traps',
    scene: 'traps',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Kleine Fallen</h2><code>„&lt; 10“ heißt „≤ 9“<br>Spiegeln dreht die Reihenfolge um<br>unendlich → ±10⁶⁰, alles in BigInt</code>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>Small traps</h2><code>“&lt; 10” means “≤ 9”<br>mirroring reverses the order<br>infinity → ±10⁶⁰, everything in BigInt</code>`,
    },
    overlayAt: 0.08,
    text: {
      de: 'Vierte Lehre, die kleinen Fallen. Die Grenzen sind streng: Kleiner als zehn heißt bis neun, die zehn bleibt stehen. Beim Spiegeln kehrt sich die Reihenfolge der Stufen um, sonst ist die Liste nicht mehr sortiert. Für unendlich nehme ich zehn hoch sechzig, weit jenseits jeder Verschiebung im Programm. Und die Zahlen im echten Programm reichen bis hundertdreißig Billionen. Gewöhnliche Gleitkommazahlen wären noch exakt gewesen, mit etwa Faktor siebzig Reserve. Mit BigInt muss ich darüber nicht nachdenken.',
      en: 'Fourth lesson, the small traps. The limits are strict: less than ten means up to nine, the ten stays where it is. Mirroring reverses the order of the steps, otherwise the list is no longer sorted. For infinity I use ten to the sixtieth, far beyond any shift in the program. And the numbers in the real program reach a hundred thirty trillion. Ordinary floating point numbers would still have been exact, with a margin of about seventy. With BigInt I do not have to think about it.',
    },
  },
  {
    id: 'real',
    scene: 'real',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>Das echte Programm</h2><div class="eq">2.257.664 → 122</div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>The real program</h2><div class="eq">2,257,664 → 122</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Die echten Zahlen: hundertsiebenundachtzig Zeilen, vierundachtzig davon mit Bedingung. Statt über zwei Millionen Stücken hat die Treppe nie mehr als hundertzweiundzwanzig Stufen, am Ende neununddreißig. Das dauert eine Zehntelsekunde. Und eine hübsche Kleinigkeit: Das gesuchte Ziel ist genau der Wert mit den meisten Herkünften.',
      en: 'The real numbers: one hundred eighty-seven lines, eighty-four of them with a condition. Instead of over two million pieces, the staircase never has more than one hundred twenty-two steps, and thirty-nine at the end. That takes a tenth of a second. And a nice detail: the target we are looking for is exactly the value with the most origins.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 11 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 11 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag elf. Die Lehre des Tages: Wenn die Zukunft nur vom jetzigen Zustand abhängt, muss ich die Vergangenheit nicht mitschleppen. Es reicht zu zählen, wie viele Wege in jedem Zustand angekommen sind. Bis morgen!',
      en: 'Two stars for day eleven. The lesson of the day: when the future depends only on the present state, I do not have to drag the past along. It is enough to count how many paths have arrived in each state. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
