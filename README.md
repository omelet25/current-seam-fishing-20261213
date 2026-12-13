# current-seam-fishing-20261213

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/omelet25/current-seam-fishing-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/omelet25/current-seam-fishing-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Current Seam — Read the Drift.** A complete fishing game about the foam line where fast water meets slow. Aim at a seam, charge and release a cast, then mend the line so the fly drifts naturally while ripples close in. Strike the take, fight the fish on line tension — reel in the green, ease off in the red, steer it away from rocks and the log — and watch every catch land in the log with its species, size, spot and price. Eight species hold in different water and feed at different hours, the river changes colour from morning rise to evening hatch, and the tackle shop's rods, lines, flies and waders each change how the next cast, drift and fight behave. Beat each day's earnings goal before 19:00, then face a bigger one tomorrow.

## How to play

- **Aim** with the mouse or the arrow keys / WASD. **Hold Space or the mouse button** to charge the cast, release when the power reaches the gold zone to land the fly on your aim ring.
- **Mend the drift** with ← → ↑ ↓, or hold the mouse and move it: keep the fly riding a foam seam and the drift-quality meter filling. Dragging across the current fools nobody.
- **Strike** with Space or a click the instant the bite marker pops.
- **Fight**: hold Space / mouse to reel, release to give line, steer with ← →. Slack line slips the hook, red-zone tension snaps it, and cover snags it.
- **Shop**: click a tackle row or press 1–4. **M** toggles the synthesised sound, **R** retrieves the fly, **Enter** starts the day.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in desktop Chrome
```

The game is static files under `game/` with no build step and no network requests: plain Canvas 2D and WebAudio, split into one module per job (river current, fish species, cast and drift, fight and tension, gear shop, synthesised sounds, river and fish drawing, HUD with log and shop, and the main loop). `main.ts` at the repository root hands the entry in: it copies `game/` and `screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR` outside the grader) and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=1wywzre1&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
