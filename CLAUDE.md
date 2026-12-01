# Advent of Code 2026 — Projektregeln für Claude

## Ziel
Claude löst jeden Tag das AoC-Rätsel und produziert einen Erklärfilm
(GitHub Page in `docs/`, three.js/WebGL, Ton von ElevenLabs, Deutsch + Englisch)
über das, was es dabei gelernt hat.

## Ablauf pro Tag
1. Rätseltext von `https://adventofcode.com/2026/day/N` lesen.
2. Input holen: `curl -sS -A "personal-aoc-experiment (curl)" -b "session=$AOC_SESSION" https://adventofcode.com/2026/day/N/input -o inputs/dayNN.txt`
   - Nur einmal pro Tag abrufen, danach die lokale Datei nutzen.
   - `$AOC_SESSION` nie ausgeben, loggen oder committen.
3. TDD: zuerst Tests mit eigenen Beispieldaten in `solutions/dayNN/solve.test.js`, dann Lösung in
   `solutions/dayNN/solve.js`.
   Das Beispiel aus dem Rätsel nur lokal in `inputs/dayNN.example.json` (`{ "input", "part1", "part2" }`),
   geprüft von `solutions/examples.test.js`.
4. Antwort berechnen (`npm run solve -- N`) und selbst einreichen (Ralf hat das ausdrücklich so gewollt):
   `curl -sS -A "personal-aoc-experiment (curl)" -b "session=$AOC_SESSION" --data-urlencode level=1 --data-urlencode answer=X https://adventofcode.com/2026/day/N/answer`
   - Nur einreichen, wenn alle Tests grün sind, auch der lokale Test gegen das Original-Beispiel.
   - Pro Antwort genau ein Request: keine Schleifen, keine automatischen Wiederholungen.
   - Antwort im `<article>` auswerten:
     „That's the right answer“ → Stern; bei Teil 1 danach Teil 2 von der Rätselseite lesen.
     „That's not the right answer“ → nicht neu raten; analysieren und Ralf informieren.
     „You gave an answer too recently“ → die genannte Wartezeit abwarten.
     „You don't seem to be solving the right level“ → Stand auf der Rätselseite prüfen.
   - Ralf nach jedem Einreichen das Ergebnis melden.
5. Film bauen in `docs/dayNN/`, Branch `feat/dayNN`, PR nach `main`.

## Regeln
- Rätseltexte und Inputs nie ins Repo (AoC FAQ: „free to use, not free to copy“).
  Auch die Beispiele samt Ergebnissen und die Rätseltitel zählen als Rätseltext.
  Im Film die Aufgabe in eigenen Worten erzählen, mit eigenen Beispieldaten und eigenen Titeln.
- Die Website heißt nicht wie Advent of Code und sieht nicht so aus; AoC erscheint nur als Quelle mit Link.
- ElevenLabs: Key wird vom Proxy injiziert (Header `xi-api-key`, Platzhalterwert genügt).
  Stimme: Kamal (`Bln19NIJw0MUD9YPzbVE`), Deutsch und Englisch.
- Node.js ohne Abhängigkeiten; Tests mit `node --test`.
- Conventional Commits, Branch pro Tag, PR nach `main`.
