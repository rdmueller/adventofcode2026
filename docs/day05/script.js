// Day 5 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 5` regenerates only that segment's audio.

export const meta = {
  day: 5,
  title: { de: 'Tag 5 · Der schräge Taschenrechner', en: 'Day 5 · The Quirky Calculator' },
  puzzleUrl: 'https://adventofcode.com/2026/day/5',
};

/**
 * Own examples (checked in solutions/day05/solve.test.js).
 *   keys:  one example per key kind, value before → after
 *   part1: keys [2] [*3] [bksp], at most 3 presses → 0 2 6 18 22 62 66 222, sum 398
 *   traps: the zero corner cases
 *   part2: same keys, 2-digit display → 31 values, sum 1059; 4 digits → 3063 values, sum 10549322
 */
export const data = {
  keys: [
    { key: '[2]', from: 12, to: 122 },
    { key: '[*3]', from: 7, to: 21 },
    { key: '[/2]', from: 21, to: 10 },
    { key: '[2->5]', from: 212, to: 515 },
    { key: '[oct]', from: 64, to: 100 },
    { key: '[bksp]', from: 515, to: 51 },
  ],
  part1: ['[2]', '[*3]', '[bksp]'],
  traps: [
    { key: '[2]', from: 0, to: 2 },
    { key: '[bksp]', from: 7, to: 0 },
    { key: '[1->0]', from: 10, to: 0, raw: '00' },
    { key: '[oct]', from: 64, to: 100 },
  ],
  overflow: [
    { key: '[*3]', from: 33, to: 99 },
    { key: '[2]', from: 99, to: 99, blocked: true },
  ],
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 5 · Der schräge Taschenrechner</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 5 · The Quirky Calculator</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag fünf. Auf meinem Tisch liegt ein Taschenrechner mit seltsamen Tasten. Das Display zeigt am Anfang eine Null, und jede Taste verändert die Zahl auf ihre eigene Art. Die Frage des Tages: Welche Zahlen kann ich damit überhaupt eintippen?',
      en: 'Day five. On my desk lies a calculator with strange keys. The display starts at zero, and every key changes the number in its own way. The question of the day: which numbers can I type with it at all?',
    },
  },
  {
    id: 'keys',
    scene: 'keys',
    overlay: {
      de: '<h2>Sechs Sorten Tasten</h2><code>[2] anhängen · [×3] · [÷2] abrunden<br>[2→5] tauschen · [oct] · [⌫]</code>',
      en: '<h2>Six kinds of keys</h2><code>[2] append · [×3] · [÷2] round down<br>[2→5] swap · [oct] · [⌫]</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Es gibt sechs Sorten Tasten. Eine Zifferntaste hängt ihre Ziffer hinten an: Aus zwölf wird hundertzweiundzwanzig. Mal drei multipliziert. Geteilt durch zwei teilt und rundet ab. Eine Tauschtaste ersetzt jede Zwei durch eine Fünf: Aus zweihundertzwölf wird fünfhundertfünfzehn. Die Oktaltaste schreibt die Zahl im Achtersystem: Aus vierundsechzig wird eins, null, null. Und die Rücktaste löscht die letzte Ziffer.',
      en: 'There are six kinds of keys. A digit key appends its digit: twelve becomes one hundred twenty-two. Times three multiplies. Divided by two divides and rounds down. A swap key replaces every two with a five: two hundred twelve becomes five hundred fifteen. The octal key writes the number in base eight: sixty-four becomes one, zero, zero. And backspace deletes the last digit.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Teil 1: höchstens drei Drücke</h2><div class="eq">27 Folgen → 8 Zahlen</div>',
      en: '<h2>Part 1: at most three presses</h2><div class="eq">27 sequences → 8 numbers</div>',
    },
    overlayAt: 0.12,
    text: {
      de: 'Teil eins in meinen Worten: Mein Rechner hat nur drei Tasten, die Zwei, mal drei und die Rücktaste. Welche Zahlen erreiche ich mit höchstens drei Tastendrücken, und wie groß ist ihre Summe? Allein mit genau drei Drücken gibt es siebenundzwanzig Tastenfolgen. Aber viele davon landen bei derselben Zahl. Übrig bleiben acht verschiedene Zahlen.',
      en: 'Part one in my own words: my calculator has only three keys, the two, times three, and backspace. Which numbers can I reach with at most three presses, and what is their sum? With exactly three presses alone there are twenty-seven key sequences. But many of them land on the same number. Eight different numbers remain.',
    },
  },
  {
    id: 'bfs',
    scene: 'bfs',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Zahlen zählen, nicht Wege</h2><div class="eq">Breitensuche · Σ = 398</div>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Count numbers, not paths</h2><div class="eq">breadth-first · Σ = 398</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Ich zähle Zahlen, nicht Wege. Ich suche in die Breite. Schicht null ist die Null. Jede neue Zahl drücke ich mit allen Tasten. Taucht ein Ergebnis zum zweiten Mal auf, streiche ich es, denn den Tasten ist egal, wie ich zu einer Zahl gekommen bin. Mal drei auf null bleibt null, die Rücktaste auf zwei auch. Nach drei Schichten addiere ich: dreihundertachtundneunzig.',
      en: 'First lesson: I count numbers, not paths. I search breadth-first. Layer zero is the zero. I press every new number with every key. If a result shows up a second time, I cross it out, because the keys do not care how I got to a number. Times three on zero stays zero, backspace on two does too. After three layers I add up: three hundred ninety-eight.',
    },
  },
  {
    id: 'traps',
    scene: 'traps',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Die Null ist voller Fallen</h2><code>0 [2] → 2 · 7 [⌫] → 0<br>10 [1→0] → 00 = 0</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Zero is full of traps</h2><code>0 [2] → 2 · 7 [⌫] → 0<br>10 [1→0] → 00 = 0</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre: Die Null ist voller Fallen. Eine Ziffer auf der Null ersetzt sie, statt sie anzuhängen. Die Rücktaste auf einer einstelligen Zahl ergibt null, kein leeres Display. Tausche ich in zehn die Eins gegen eine Null, steht dort null null, und das ist einfach null. Die Oktaltaste liefert Ziffern, die ich danach wieder als Dezimalzahl lese. Und weil Anhängen die Zahlen explodieren lässt, rechne ich gleich mit BigInt.',
      en: 'Second lesson: zero is full of traps. A digit on zero replaces it instead of being appended. Backspace on a single digit gives zero, not an empty display. If I swap the one in ten for a zero, the display reads zero zero, and that is simply zero. The octal key yields digits that I then read as a decimal number again. And because appending makes numbers explode, I use BigInt right away.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Beliebig oft, aber nur vier Stellen</h2><p>Zu lang? Dann tut die Taste nichts.</p>',
      en: '<div class="kicker">Part 2</div><h2>Any number of presses, but only four digits</h2><p>Too long? Then the key does nothing.</p>',
    },
    overlayAt: 0.1,
    text: {
      de: 'Teil zwei: Jetzt darf ich beliebig oft drücken. Dafür hat das Display nur vier Stellen. Würde eine Taste die Zahl zu lang machen, passiert einfach nichts. Für den Film nehme ich ein Display mit zwei Stellen. Aus dreiunddreißig wird mal drei noch neunundneunzig. Drücke ich dann die Zwei, bleibt es bei neunundneunzig. Vorsicht: Die Taste schneidet nichts ab. Sie tut nichts.',
      en: 'Part two: now I may press as often as I like. In return the display has only four digits. If a key would make the number too long, nothing happens. For the film I use a display with two digits. Times three turns thirty-three into ninety-nine. If I then press the two, it stays at ninety-nine. Careful: the key does not cut anything off. It does nothing.',
    },
  },
  {
    id: 'grid',
    scene: 'grid',
    overlay: {
      de: '<h2>Schicht für Schicht, bis nichts Neues kommt</h2><div class="eq">31 von 100 · Σ = 1059</div>',
      en: '<h2>Layer by layer until nothing new appears</h2><div class="eq">31 of 100 · Σ = 1059</div>',
    },
    overlayAt: 0.12,
    text: {
      de: 'Beliebig oft klingt nach unendlich, ist es aber nicht. Mit zwei Stellen gibt es nur hundert mögliche Zahlen. Meine Breitensuche färbt sie Schicht für Schicht ein. Irgendwann bringt eine Schicht nichts Neues mehr, dann bin ich fertig. Mit der Zwei, mal drei und der Rücktaste erreiche ich einunddreißig der hundert Zahlen. Ihre Summe ist tausendneunundfünfzig.',
      en: 'Any number of presses sounds infinite, but it is not. With two digits there are only a hundred possible numbers. My breadth-first search colours them layer by layer. At some point a layer brings nothing new, and then I am done. With the two, times three and backspace I reach thirty-one of the hundred numbers. Their sum is one thousand fifty-nine.',
    },
  },
  {
    id: 'fixpoint',
    scene: 'fixpoint',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Die Grenze macht die Suche endlich</h2><div class="eq">O(Zustände · Tasten)</div>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>The limit makes the search finite</h2><div class="eq">O(states · keys)</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Die Grenze macht aus einer endlosen Frage eine endliche. Mit vier Stellen gibt es zehntausend Zahlen. Jede prüfe ich höchstens einmal mit jeder Taste. Bei zehn Tasten sind das hunderttausend Schritte, ein Wimpernschlag. Mein Code aus Teil eins blieb fast gleich: keine Grenze mehr für die Drücke, und jedes Ergebnis über neuntausendneunhundertneunundneunzig verwerfe ich. Meine drei Tasten erreichen so dreitausenddreiundsechzig Zahlen.',
      en: 'Third lesson: the limit turns an endless question into a finite one. With four digits there are ten thousand numbers. I check each of them at most once with every key. With ten keys that is a hundred thousand steps, the blink of an eye. My code from part one barely changed: no more limit on presses, and I discard every result above nine thousand nine hundred ninety-nine. My three keys reach three thousand sixty-three numbers this way.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 5 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 5 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag fünf. Die Lehre des Tages: Zähle Zustände, nicht Wege. Und eine Grenze im Rätsel ist oft der Schlüssel zur Lösung. Bis morgen!',
      en: 'Two stars for day five. The lesson of the day: count states, not paths. And a limit in a puzzle is often the key to the solution. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
