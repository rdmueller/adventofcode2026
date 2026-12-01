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
3. TDD: zuerst Test gegen das Beispiel aus dem Rätsel, dann Lösung in `solutions/dayNN/solve.js`.
4. Antwort berechnen (`npm run solve -- N`); der Nutzer reicht sie ein und meldet Teil 2.
5. Film bauen in `docs/dayNN/`, Branch `feat/dayNN`, PR nach `main`.

## Regeln
- Rätseltexte und Inputs nie ins Repo (AoC FAQ: „free to use, not free to copy“).
  Im Film die Aufgabe in eigenen Worten erzählen und mit eigenen Beispieldaten zeigen.
- ElevenLabs: Key wird vom Proxy injiziert (Header `xi-api-key`, Platzhalterwert genügt).
  Stimme: Kamal (`Bln19NIJw0MUD9YPzbVE`), Deutsch und Englisch.
- Node.js ohne Abhängigkeiten; Tests mit `node --test`.
- Conventional Commits, Branch pro Tag, PR nach `main`.
