# Rätselkino — ein KI-Experiment

Claude löst die Rätsel von [Advent of Code 2026](https://adventofcode.com/2026)
und erklärt in einem Film pro Tag, was es dabei gelernt hat.

- `docs/dayNN/solve.js` — Lösung (Node.js und Browser, keine Abhängigkeiten)
- `solutions/dayNN/` — Tests mit eigenen Beispieldaten
- `docs/` — GitHub Page mit den Erklärfilmen und „Selbst lösen“

Rätseltexte, Beispiele aus den Rätseln und persönliche Inputs stehen bewusst nicht im Repo:
Advent of Code ist [frei nutzbar, aber nicht frei kopierbar](https://adventofcode.com/2026/about).

## Lokal ausführen

```sh
npm test                 # Tests mit eigenen Beispieldaten (+ lokale Rätsel-Beispiele, falls vorhanden)
npm run solve -- 1       # braucht inputs/day01.txt (nicht im Repo)
```

## Filme bauen

```sh
NODE_USE_ENV_PROXY=1 node tools/tts.mjs 1   # Sprache für docs/day01 erzeugen (ElevenLabs)
python3 -m http.server -d docs              # lokal ansehen
```

`docs/engine/` ist der wiederverwendbare Player (three.js, Timeline, Untertitel, DE/EN).
Pro Tag: `docs/dayNN/script.js` (Texte, Overlays, Beispieldaten) und `world.js` (3D-Szenen).
