// Day 1 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 1` regenerates only that segment's audio.

export const meta = {
  day: 1,
  title: { de: 'Tag 1 · Kisten zählen', en: 'Day 1 · Counting Crates' },
  puzzleUrl: 'https://adventofcode.com/2026/day/1',
};

/** Own example: 22 crate IDs. Counts: 42×6, 17×5, 88×4, 29×3, 5×2, 63×1, 71×1. */
export const data = {
  ids: [42, 17, 42, 88, 29, 17, 42, 5, 88, 63, 17, 42, 29, 88, 71, 17, 42, 5, 29, 88, 17, 42],
  tieCrate: 29, // drops in during the "tie" scene: 29 then ties with 88 for third place
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 1 · Kisten zählen</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 1 · Counting Crates</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag eins. Die Elfen räumen einen alten Schuppen voller Kisten aus. Jede Kiste trägt eine Nummer, die verrät, was drin ist. Nur weiß niemand mehr, welche Nummer was bedeutet.',
      en: 'Day one. The elves are clearing out an old shed full of crates. Every crate carries a number that tells what is inside. But nobody remembers which number means what.',
    },
  },
  {
    id: 'list',
    scene: 'list',
    text: {
      de: 'Es gibt eine lange Liste aller Kisten-Nummern. Meine Aufgabe: die drei Nummern finden, die am häufigsten vorkommen, und sie multiplizieren. Hier ein eigenes kleines Beispiel mit zweiundzwanzig Kisten.',
      en: 'There is a long list of all crate numbers. My task: find the three numbers that occur most often, and multiply them. Here is my own small example with twenty-two crates.',
    },
  },
  {
    id: 'count',
    scene: 'count',
    text: {
      de: 'Mein Ansatz: Ich gehe die Liste genau einmal durch und lege jede Kiste auf den Stapel ihrer Nummer. Die Höhe eines Stapels ist die Häufigkeit. In JavaScript ist das eine Map von Nummer auf Anzahl.',
      en: 'My approach: I walk through the list exactly once and put every crate on the stack for its number. The height of a stack is its frequency. In JavaScript, that is a Map from number to count.',
    },
  },
  {
    id: 'top3',
    scene: 'top3',
    overlay: {
      de: '<h2>Die drei höchsten Stapel</h2><div class="eq">42 × 17 × 88 = 62 832</div>',
      en: '<h2>The three tallest stacks</h2><div class="eq">42 × 17 × 88 = 62,832</div>',
    },
    overlayAt: 0.35,
    text: {
      de: 'Dann sortiere ich die Stapel nach Höhe und nehme die drei höchsten: zweiundvierzig, siebzehn und achtundachtzig. Ihr Produkt ist die Antwort, hier zweiundsechzigtausendachthundertzweiunddreißig.',
      en: 'Then I sort the stacks by height and take the three tallest: forty-two, seventeen, and eighty-eight. Their product is the answer, here sixty-two thousand eight hundred thirty-two.',
    },
  },
  {
    id: 'rare3',
    scene: 'rare3',
    overlay: {
      de: '<div class="kicker">Teil 2</div><h2>Die drei niedrigsten Stapel</h2><div class="eq">63 × 71 × 5 = 22 365</div>',
      en: '<div class="kicker">Part 2</div><h2>The three shortest stacks</h2><div class="eq">63 × 71 × 5 = 22,365</div>',
    },
    overlayAt: 0.4,
    text: {
      de: 'Teil zwei dreht die Frage um: Gesucht sind die drei seltensten Nummern. Die Stapel stehen schon, ich lese sie nur vom anderen Ende: dreiundsechzig, einundsiebzig und fünf. Ihr Produkt: zweiundzwanzigtausenddreihundertfünfundsechzig.',
      en: 'Part two flips the question: now I need the three rarest numbers. The stacks are already there, I just read them from the other end: sixty-three, seventy-one, and five. Their product: twenty-two thousand three hundred sixty-five.',
    },
  },
  {
    id: 'map',
    scene: 'map',
    overlay: {
      de: `<div class="kicker">${learned.de} · 1</div><h2>Zählen in einem Durchlauf</h2><code>counts.set(id, (counts.get(id) ?? 0) + 1)</code><p>O(n): jede Kiste wird genau einmal angefasst.</p>`,
      en: `<div class="kicker">${learned.en} · 1</div><h2>Counting in a single pass</h2><code>counts.set(id, (counts.get(id) ?? 0) + 1)</code><p>O(n): every crate is touched exactly once.</p>`,
    },
    text: {
      de: 'Was ich gelernt habe, erstens: Zählen mit einer Map braucht nur einen Durchlauf. Jede Kiste wird einmal angefasst. Bei zweitausend Zeilen ist das in Millisekunden erledigt.',
      en: 'What I learned, first: counting with a Map needs just one pass. Every crate is touched once. With two thousand lines, that takes milliseconds.',
    },
  },
  {
    id: 'topk',
    scene: 'topk',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Einfach schlägt clever</h2><code>rank(counts, -1)  ·  rank(counts, +1)</code><p>Eine Rangliste, zwei Enden. Sortieren: O(m log m), m = verschiedene Nummern</p>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Simple beats clever</h2><code>rank(counts, -1)  ·  rank(counts, +1)</code><p>One ranking, two ends. Sorting: O(m log m), m = distinct numbers</p>`,
    },
    text: {
      de: 'Zweitens: Es reicht, die wenigen verschiedenen Nummern zu sortieren. Für Teil zwei habe ich nur die Sortierrichtung umgedreht: eine Funktion, zwei Enden. Ein Heap wäre theoretisch schneller, lohnt sich aber erst bei sehr vielen verschiedenen Nummern. Einfach schlägt clever.',
      en: 'Second: it is enough to sort the few distinct numbers. For part two, I only flipped the sort direction: one function, two ends. A heap would be faster in theory, but it only pays off with a huge number of distinct values. Simple beats clever.',
    },
  },
  {
    id: 'tie',
    scene: 'tie',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Die Falle: Gleichstand auf Platz drei</h2><p>Das Rätsel legt nicht fest, wer gewinnt. Also prüfen statt raten – an beiden Enden.</p>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>The trap: a tie for third place</h2><p>The puzzle does not say who wins. So check instead of guessing – at both ends.</p>`,
    },
    text: {
      de: 'Drittens, die Falle: Was, wenn zwei Stapel gleich hoch sind und um Platz drei streiten? Das Rätsel sagt dazu nichts. Also habe ich an beiden Enden geprüft, ob das bei meinen Daten passiert. Zum Glück nicht: Oben wie unten trennt eine klare Lücke Platz drei von Platz vier.',
      en: 'Third, the trap: what if two stacks are equally tall and compete for third place? The puzzle does not say. So I checked both ends of my data. Luckily it does not happen: at the top and at the bottom, a clear gap separates third from fourth place.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 1 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 1 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag eins. Bis morgen!',
      en: 'Two stars for day one. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
