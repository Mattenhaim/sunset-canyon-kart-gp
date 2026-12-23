# sunset-canyon-kart-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Mattenhaim/sunset-canyon-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Mattenhaim/sunset-canyon-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Sunset Canyon Kart Grand Prix — an 8-kart, 3-lap pseudo-3D kart racer through a desert canyon at sunset. Grid start under the gantry, seven named rivals, item boxes that grant a turbo boost, a bubble shield or a homing comet (weighted toward whoever is behind, for comebacks), drift-to-boost cornering, sun coins, boost pads, a shortcut shelf under a rock arch, a live minimap, lap and position counters, and a podium finish with full standings. Static site under `game/` (HTML plus ES modules, no build step, no network, no image assets — every sprite is drawn with canvas shapes).

Controls: arrow keys or WASD drive, Shift drifts (release for a boost), Space uses your item, P pauses, R restarts. Touch: hold the left or right third to steer, tap the middle to use an item.

## Run it

```sh
node serve.ts
```

Then open the printed address in a browser. The hand-in entrypoint is `main.ts` (Node 22, standard library only): it copies `game/` and `screenshots/` into the output directory and writes `dossier.json` there.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
