// Day 8 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 8` regenerates only that segment's audio.

export const meta = {
  day: 8,
  title: { de: 'Tag 8 · Das wachsende Wort', en: 'Day 8 · The Growing Word' },
  puzzleUrl: 'https://adventofcode.com/2026/day/8',
};

/**
 * Own example (checked in solutions/day08/solve.test.js, "film" tests).
 *   seed xyz, word from letter 6, 5 letters long.
 *   steps: xyz -> +x -> +zy -> +zxz -> +zyzx ; word = yzxzz
 *   back:  letter 13 is a copy of letter 4, which is a copy of letter 1.
 *   far:   letter 10^14 + 6 hops back in 8 steps to letter 1; far word = xzxzy.
 *   real:  numbers from my real input (no input in the repo, only counts).
 */
export const data = {
  seed: 'xyz',
  start: 6,
  length: 5,
  steps: ['xyzx', 'xyzxzy', 'xyzxzyzxz', 'xyzxzyzxzzyzx'],
  word: 'yzxzz',
  backFrom: 13,
  back: [13, 4, 1],
  farTrail: [100000000000006, 26534449, 12094, 311, 42, 15, 8, 4, 1],
  farWord: 'xzxzy',
  real: { steps1: 58, letters1: 1719, steps2: 14142136, maxHops: 6 },
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 8 · Das wachsende Wort</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 8 · The Growing Word</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag acht. Aus ein paar Buchstaben wächst eine lange Kette, Schritt für Schritt nach einer einfachen Regel. Irgendwo in dieser Kette steckt ein geheimes Wort. Die Frage des Tages: Welche Buchstaben stehen an einer bestimmten Stelle?',
      en: 'Day eight. A few letters grow into a long chain, step by step, by one simple rule. Somewhere in this chain hides a secret word. The question of the day: which letters stand at a certain position?',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Regel</h2><code>Schritt N: N Buchstaben ab Stelle N<br>rückwärts hinten anhängen</code>',
      en: '<h2>The rule</h2><code>step N: N letters from position N,<br>appended in reverse</code>',
    },
    overlayAt: 0.08,
    text: {
      de: 'Die Aufgabe in meinen Worten: In Schritt N nehme ich die N Buchstaben, die an Stelle N beginnen, und hänge sie rückwärts hinten an. Mein Beispiel startet mit x, y, z. Schritt eins hängt x an. Schritt zwei liest y z und hängt z y an. Nach vier Schritten sind es dreizehn Buchstaben. Gesucht sind fünf Buchstaben ab Stelle sechs: y, z, x, z, z.',
      en: 'The task in my own words: in step N, I take the N letters that start at position N and append them in reverse. My example starts with x, y, z. Step one appends x. Step two reads y z and appends z y. After four steps there are thirteen letters. I need five letters from position six: y, z, x, z, z.',
    },
  },
  {
    id: 'growth',
    scene: 'growth',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Die Kette wächst quadratisch</h2><div class="eq">Länge = Saat + N·(N+1)/2</div>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>The chain grows quadratically</h2><div class="eq">length = seed + N·(N+1)/2</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Erste Lehre: Schritt eins hängt einen Buchstaben an, Schritt zwei zwei, Schritt N genau N. Die Länge wächst also mit dem Quadrat der Schritte. Für Teil eins brauchte mein echtes Rätsel nur achtundfünfzig Schritte, dann war die Kette tausendsiebenhundertneunzehn Buchstaben lang. Das simuliere ich einfach.',
      en: 'First lesson: step one appends one letter, step two two, step N exactly N. So the length grows with the square of the steps. For part one my real puzzle needed only fifty-eight steps, and the chain was one thousand seven hundred and nineteen letters long. I simply simulate that.',
    },
  },
  {
    id: 'traps',
    scene: 'traps',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Zählen ist schwer</h2><code>Stelle 1 = Index 0<br>q → qq → ?</code>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Counting is hard</h2><code>position 1 = index 0<br>q → qq → ?</code>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Zweite Lehre, die Fallen beim Zählen. Die Stellen zählen ab eins, JavaScript ab null. Jeder Schritt liest nur die Kette von vorher. Mit nur einem Startbuchstaben scheitert schon Schritt zwei, weil Stelle drei noch fehlt. Und meine eigene falsche Fährte: In einem Test von Hand habe ich mich verzählt. Ich dachte, nach drei Schritten seien es zehn Buchstaben. Es waren neun.',
      en: 'Second lesson, the counting traps. Positions count from one, JavaScript from zero. Each step reads only the chain from before. With a single starting letter, step two already fails, because position three does not exist yet. And my own false trail: in a hand-written test I miscounted. I thought there were ten letters after three steps. There were nine.',
    },
  },
  {
    id: 'part2',
    scene: 'part2',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Hundert Billionen Stellen weiter</h2><div class="eq">Start + 10<sup>14</sup></div>',
      en: '<div class="kicker">Part 2</div><h2>A hundred trillion positions further</h2><div class="eq">start + 10<sup>14</sup></div>',
    },
    overlayAt: 0.1,
    text: {
      de: 'Teil zwei: Das Wort beginnt hundert Billionen Stellen weiter hinten. Dafür bräuchte ich über vierzehn Millionen Schritte und eine Kette von hundert Terabyte. Simulieren geht nicht mehr.',
      en: 'Part two: the word starts a hundred trillion positions further back. That would take over fourteen million steps and a chain of a hundred terabytes. Simulation is out.',
    },
  },
  {
    id: 'back',
    scene: 'back',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Jeder Buchstabe ist eine Kopie</h2><div class="eq">Stelle p → 2·n − k</div>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Every letter is a copy</h2><div class="eq">position p → 2·n − k</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Dritte Lehre: Ich brauche die Kette gar nicht. Jeder angehängte Buchstabe ist die Kopie eines früheren. Steht er in Schritt n an Platz k der neuen Buchstaben, dann stammt er von Stelle zwei n minus k. Im Beispiel: Stelle dreizehn ist der vierte neue Buchstabe aus Schritt vier, also eine Kopie von Stelle vier. Die stammt aus Schritt eins, von Stelle eins. Dort steht das x der Saat.',
      en: 'Third lesson: I do not need the chain at all. Every appended letter is a copy of an earlier one. If it is the k-th new letter of step n, it comes from position two n minus k. In the example: position thirteen is the fourth new letter of step four, so a copy of position four. That one comes from step one, from position one. There stands the x of the seed.',
    },
  },
  {
    id: 'hops',
    scene: 'hops',
    overlay: {
      de: `<div class="kicker">${learned.de} · 4</div><h2>Wenige Sprünge zurück</h2><div class="eq">p → ≈ 2·√(2p)</div>`,
      en: `<div class="kicker">${learned.en} · 4</div><h2>A few hops back</h2><div class="eq">p → ≈ 2·√(2p)</div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Vierte Lehre: Jeder Sprung zurück zieht ungefähr die Wurzel. Von hundert Billionen und sechs geht es auf sechsundzwanzig Millionen, dann auf zwölftausend, dreihundertelf, zweiundvierzig, fünfzehn, acht, vier und eins. Acht Sprünge. In meinem echten Rätsel reichten für jeden der sechzehn Buchstaben höchstens sechs Sprünge. Kein Speicher, keine Wartezeit.',
      en: 'Fourth lesson: every hop back roughly takes the square root. From a hundred trillion and six it goes to twenty-six million, then to twelve thousand, three hundred eleven, forty-two, fifteen, eight, four and one. Eight hops. In my real puzzle each of the sixteen letters needed at most six hops. No memory, no waiting.',
    },
  },
  {
    id: 'numbers',
    scene: 'numbers',
    overlay: {
      de: `<div class="kicker">${learned.de} · 5</div><h2>Große Zahlen, genau gerechnet</h2><div class="eq">10<sup>14</sup> &lt; 2<sup>53</sup> ≈ 9·10<sup>15</sup></div>`,
      en: `<div class="kicker">${learned.en} · 5</div><h2>Big numbers, exact</h2><div class="eq">10<sup>14</sup> &lt; 2<sup>53</sup> ≈ 9·10<sup>15</sup></div>`,
    },
    overlayAt: 0.1,
    text: {
      de: 'Fünfte Lehre: Hundert Billionen passen noch exakt in eine JavaScript-Zahl, die Grenze liegt bei rund neun Billiarden. Mein Code prüft das und bricht sonst ab. Den Schritt zu einer Stelle schätze ich mit der Wurzel und korrigiere dann um eins nach oben oder unten, denn eine Wurzel mit Kommazahlen kann knapp danebenliegen.',
      en: 'Fifth lesson: a hundred trillion still fits exactly into a JavaScript number; the limit is around nine quadrillion. My code checks this and stops otherwise. I estimate the step for a position with the square root and then correct it by one up or down, because a floating point square root can be slightly off.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 8 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 8 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag acht. Die Lehre des Tages: Wenn etwas nur aus Kopien besteht, muss man es nicht bauen. Man folgt der Spur zurück zum Original. Bis morgen!',
      en: 'Two stars for day eight. The lesson of the day: if something consists only of copies, you do not have to build it. You follow the trail back to the original. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
