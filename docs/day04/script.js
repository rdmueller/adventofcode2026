// Day 4 film script. Own words and own example data — the puzzle text stays on adventofcode.com.
// Changing a text here and running `node tools/tts.mjs 4` regenerates only that segment's audio.

export const meta = {
  day: 4,
  title: { de: 'Tag 4 · Das Perlenband', en: 'Day 4 · The Bead Chain' },
  puzzleUrl: 'https://adventofcode.com/2026/day/4',
};

/**
 * Own examples. Letters are bead colours, '?' is a clouded bead (colour unknown).
 *   clean:  'gbrgbrg' → loop of 3 (gbr), the tail is simply cut off
 *   wild:   'o?g?o'   → loop of 3; a loop of 2 would put o and g in the same compartment
 *   trap:   'r?b'     → loop of 3; neighbour checks wrongly accept a loop of 1
 *   glue:   'rg', 'br', 'gb' → 2 + 2 + 2 = 6 separately, glued 'rgbrgb' → 3
 */
export const data = {
  clean: 'gbrgbrg',
  wild: 'o?g?o',
  trap: 'r?b',
  glue: ['rg', 'br', 'gb'],
};

const learned = { de: 'Was ich gelernt habe', en: 'What I learned' };

export const segments = [
  {
    id: 'intro',
    scene: 'intro',
    overlay: {
      de: '<div class="kicker">Rätselkino</div><h1>Tag 4 · Das Perlenband</h1>',
      en: '<div class="kicker">Puzzle Cinema</div><h1>Day 4 · The Bead Chain</h1>',
    },
    overlayAt: 0.02,
    overlayPlain: true,
    text: {
      de: 'Tag vier. Eine Maschine fädelt Perlenketten. Sie bekommt eine kurze Schleife aus farbigen Perlen und wiederholt diese Schleife immer wieder, bis die Kette lang genug ist. Leider sind manche Perlen der alten Ketten trüb geworden. Ihre Farbe kann niemand mehr erkennen.',
      en: 'Day four. A machine strings bead chains. It gets a short loop of coloured beads and repeats that loop over and over until the chain is long enough. Sadly, some beads on the old chains have turned cloudy. Nobody can tell their colour any more.',
    },
  },
  {
    id: 'task',
    scene: 'task',
    overlay: {
      de: '<h2>Die Frage</h2><p>Wie kurz darf die Schleife sein, damit jede erkennbare Perle wieder an ihrer Stelle landet?</p><div class="eq">g b r g b r g → g b r = 3</div>',
      en: '<h2>The question</h2><p>How short can the loop be so that every visible bead lands in its place again?</p><div class="eq">g b r g b r g → g b r = 3</div>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Die Aufgabe in meinen Worten: Jede Perle der Schleife kostet Geld. Finde also für jede Kette die kürzeste Schleife, die sie nachbaut. Meine erste Kette lautet grün, blau, rot, grün, blau, rot, grün. Die Schleife grün, blau, rot reicht: drei Perlen. Was über das Ende hinausragt, schneidet die Maschine einfach ab.',
      en: 'The task in my own words: every bead in the loop costs money. So for each chain, find the shortest loop that rebuilds it. My first chain reads green, blue, red, green, blue, red, green. The loop green, blue, red is enough: three beads. Whatever sticks out past the end, the machine simply cuts off.',
    },
  },
  {
    id: 'wild',
    scene: 'wild',
    overlay: {
      de: '<h2>Trübe Perlen sind Joker</h2><div class="eq">o ? g ? o → 3</div><p>Schleife 2: o und g müssten ins selbe Fach.</p>',
      en: '<h2>Cloudy beads are jokers</h2><div class="eq">o ? g ? o → 3</div><p>Loop of 2: o and g would need the same slot.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Eine trübe Perle ist ein Joker: Dort darf die Maschine jede Farbe setzen. Meine zweite Kette ist orange, trüb, grün, trüb, orange. Eine Schleife aus zwei Perlen scheitert, denn orange und grün würden auf denselben Platz der Schleife fallen. Mit drei Perlen passt es.',
      en: 'A cloudy bead is a joker: the machine may put any colour there. My second chain is orange, cloudy, green, cloudy, orange. A loop of two beads fails, because orange and green would fall onto the same place in the loop. With three beads it fits.',
    },
  },
  {
    id: 'trap',
    scene: 'trap',
    overlay: {
      de: `<div class="kicker">Falsche Fährte · ${learned.de} 1</div><h2>„Passt zu“ ist nicht transitiv</h2><div class="eq">r ≈ ? ≈ b, aber r ≠ b</div>`,
      en: `<div class="kicker">False trail · ${learned.en} 1</div><h2>“Fits” is not transitive</h2><div class="eq">r ≈ ? ≈ b, but r ≠ b</div>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Meine falsche Fährte: Für Perioden in Texten gibt es einen klassischen Trick. Man vergleicht die Kette mit sich selbst, um p Plätze verschoben. Bei rot, trüb, blau sagt der Vergleich: Rot passt zur trüben Perle, die trübe Perle passt zu Blau, also reicht eine Schleife aus einer Perle. Falsch! Der Joker verbindet nichts. Rot und Blau landen trotzdem im selben Fach.',
      en: 'My false trail: there is a classic trick for periods in text. You compare the chain with itself, shifted by p places. For red, cloudy, blue the comparison says: red fits the cloudy bead, the cloudy bead fits blue, so a loop of one bead is enough. Wrong! The joker connects nothing. Red and blue still land in the same slot.',
    },
  },
  {
    id: 'slots',
    scene: 'slots',
    overlay: {
      de: `<div class="kicker">${learned.de} · 2</div><h2>Fächer statt Nachbarn</h2><code>Perle i → Fach i mod p</code><p>Jedes Fach darf nur eine Farbe sehen.</p>`,
      en: `<div class="kicker">${learned.en} · 2</div><h2>Slots instead of neighbours</h2><code>bead i → slot i mod p</code><p>Each slot may see only one colour.</p>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Zweitens, die Lösung: Ich stelle mir die Schleife als p Fächer vor. Perle Nummer i fällt in Fach i modulo p. Das erste Fach merkt sich die erste erkennbare Farbe, die hineinfällt. Kommt später eine andere Farbe, ist p zu kurz. Ich probiere p gleich eins, zwei, drei und so weiter. Die erste Länge ohne Konflikt ist die Antwort. Spätestens die ganze Kette passt immer.',
      en: 'Second, the solution: I picture the loop as p slots. Bead number i falls into slot i modulo p. Each slot remembers the first visible colour that drops into it. If a different colour comes later, p is too short. I try p equals one, two, three and so on. The first length without a conflict is the answer. At the latest, the whole chain always fits.',
    },
  },
  {
    id: 'cost',
    scene: 'cost',
    overlay: {
      de: `<div class="kicker">${learned.de} · 3</div><h2>Quadratisch, aber früh fertig</h2><div class="eq">O(n²) schlimmstenfalls</div><p>Ein Konflikt beendet den Versuch sofort.</p>`,
      en: `<div class="kicker">${learned.en} · 3</div><h2>Quadratic, but done early</h2><div class="eq">O(n²) at worst</div><p>One conflict ends the attempt at once.</p>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Drittens, der Aufwand: Für jede Länge p laufe ich höchstens einmal über die Kette. Im schlimmsten Fall ist das quadratisch. In der Praxis bricht fast jeder Versuch nach wenigen Perlen ab, weil zwei Farben im selben Fach kollidieren. Die Ketten im ersten Teil sind kurz, das kostet also nichts.',
      en: 'Third, the cost: for each length p I walk over the chain at most once. In the worst case that is quadratic. In practice almost every attempt stops after a few beads, because two colours collide in the same slot. The chains in the first part are short, so this costs nothing.',
    },
  },
  {
    id: 'glue',
    scene: 'glue',
    overlay: {
      de: `<div class="kicker">Teil 2 · ${learned.de} 4</div><h2>Alles ist eine einzige Kette</h2><div class="eq">2 + 2 + 2 = 6 → r g b r g b = 3</div>`,
      en: `<div class="kicker">Part 2 · ${learned.en} 4</div><h2>It is all one single chain</h2><div class="eq">2 + 2 + 2 = 6 → r g b r g b = 3</div>`,
    },
    overlayAt: 0.12,
    text: {
      de: 'Teil zwei: Die vielen Zeilen waren gar keine einzelnen Ketten, sondern Stücke einer einzigen langen Kette. Ich klebe sie also zusammen. Meine drei kurzen Stücke rot grün, blau rot, grün blau brauchen einzeln je zwei Perlen, zusammen sechs. Aneinandergeklebt ergeben sie rot, grün, blau, zweimal: Drei Perlen reichen. Mein Fächer-Verfahren bleibt gleich. Selbst bei zwanzigtausend Perlen ist es nach einem Wimpernschlag fertig.',
      en: 'Part two: the many lines were not separate chains at all, but pieces of one single long chain. So I glue them together. My three short pieces red green, blue red, green blue need two beads each on their own, six together. Glued end to end they make red, green, blue, twice: three beads are enough. My slot method stays the same. Even with twenty thousand beads it is done in the blink of an eye.',
    },
  },
  {
    id: 'outro',
    scene: 'outro',
    overlay: {
      de: '<h1>Tag 4 ⭐⭐</h1><p>Beide Teile gelöst.</p>',
      en: '<h1>Day 4 ⭐⭐</h1><p>Both parts solved.</p>',
    },
    overlayAt: 0.15,
    text: {
      de: 'Zwei Sterne für Tag vier. Die Lehre des Tages: Ein Joker passt zu allem, aber er verbindet nichts. Bis morgen!',
      en: 'Two stars for day four. The lesson of the day: a joker fits everything, but it connects nothing. See you tomorrow!',
    },
  },
];

export default { meta, data, segments };
