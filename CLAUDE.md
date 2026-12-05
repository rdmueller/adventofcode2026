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
5. Film bauen auf Branch `feat/dayNN` (von aktuellem `main`):
   - `docs/dayNN/` mit `index.html`, `script.js` (Segmente, Texte DE/EN, eigene Beispieldaten),
     `world.js` (three.js-Szenen). Vorlage ist `docs/day01/`; den Player in `docs/engine/` wiederverwenden,
     nur generisch erweitern.
   - Inhalt: Aufgabe in eigenen Worten, Ansatz, Teil 2, und vor allem „Was ich gelernt habe“
     (Algorithmus, Komplexität, Fallen, falsche Fährten des Tages).
   - Ton: `node tools/tts.mjs N` erzeugt nur geänderte Segmente.
   - Tag in `docs/index.html` (`DAYS`) eintragen.
6. Vor dem PR prüfen (Lehren aus Tag 1):
   - `npm test` grün.
   - Playwright: Film einmal komplett abspielen und belegen, dass in **jedem** Segment der Ton startet
     ('playing'-Event pro Datei), auch nach Seek und Sprachwechsel DE/EN.
   - Screenshots in Desktop- und Handy-Größe (z. B. iPhone 13): Einblendungen und Untertitel lesbar,
     nichts überlappt oder ragt aus dem Bild.
   - `git grep` auf Rätseltitel und Zahlen aus dem Original-Beispiel: kein Treffer.
7. PR nach `main` öffnen (REST: `gh api repos/rdmueller/adventofcode2026/pulls ...`).
   **Review durch einen frischen Agenten** (Ralf hat das so entschieden; Copilot-Budget ist aufgebraucht):
   - Starte mit dem Agent-Tool einen neuen Agenten (general-purpose). Er bekommt nur die PR-Nummer, den Diff
     (`git diff origin/main...HEAD`) und diese CLAUDE.md, nicht deine Begründungen oder Annahmen.
   - Prüfauftrag: Korrektheit von Lösung und Tests (Randfälle, Off-by-one, Überlauf); Regeln (kein Rätseltext,
     kein Original-Beispiel, kein Rätseltitel, kein Input, kein Secret); Film (Zahlen und Aussagen im
     Sprechertext stimmen mit den Beispieldaten und der Lösung überein, keine Ressourcen-Lecks in three.js,
     Player nur generisch erweitert). Ergebnis als Liste mit Schweregrad (muss / sollte / optional).
   - Das Ergebnis als Kommentar in den PR posten (`gh api repos/rdmueller/adventofcode2026/issues/<n>/comments`).
     Alle „muss“- und berechtigten „sollte“-Punkte umsetzen, im Kommentar-Thread kurz antworten.
   - Kommt zusätzlich eine Copilot-Review, deren Hinweise ebenso abarbeiten; nicht auf sie warten.
   Dann **selbst mergen** (Ralf hat das so gewollt):
   `gh api -X PUT repos/rdmueller/adventofcode2026/pulls/<n>/merge -f merge_method=merge`.
   Den gemergten Branch nicht selbst löschen: Der Proxy blockiert das (HTTP 403).
   GitHub löscht ihn automatisch („Automatically delete head branches“ in den Repo-Einstellungen).
   Nicht mergen bei roten Tests, offenen „muss“-Punkten der Review oder wenn ein Stern fehlt – dann Ralf fragen.
8. Nach dem Merge das Deployment prüfen: GitHub Pages braucht 1–2 Minuten. Danach müssen
   `https://rdmueller.github.io/adventofcode2026/dayNN/` und eine Audiodatei des Tages HTTP 200 liefern.
9. Ralf zum Schluss kurz melden: Sterne, Link zum Film
   (`https://rdmueller.github.io/adventofcode2026/dayNN/`), was der Tag Besonderes hatte.

## Regeln
- Rätseltexte und Inputs nie ins Repo (AoC FAQ: „free to use, not free to copy“).
  Auch die Beispiele samt Ergebnissen und die Rätseltitel zählen als Rätseltext.
  Im Film die Aufgabe in eigenen Worten erzählen, mit eigenen Beispieldaten und eigenen Titeln.
- Die Website heißt nicht wie Advent of Code und sieht nicht so aus; AoC erscheint nur als Quelle mit Link.
- ElevenLabs: Key wird vom Proxy injiziert (Header `xi-api-key`, Platzhalterwert genügt).
  Stimme: Kamal (`Bln19NIJw0MUD9YPzbVE`), Deutsch und Englisch.
- Node.js ohne Abhängigkeiten; Tests mit `node --test`.
- Conventional Commits, Branch pro Tag, PR nach `main`.
