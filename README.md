# mkfn-racing_game2

[![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/aditisstillalive/mkfn-racing_game2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/aditisstillalive/mkfn-racing_game2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down racing game for the make.fun bounty "Make the best racing game".
Static files under `game/`, no build step, no network.

- Play: `node serve.ts`, then open http://localhost:8080
- Screenshots: `xvfb-run -a node tools/captureShots.mjs` stages each scene in the real game (tools/shotScenes.js) and writes screenshots/
- Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

License: MIT (see LICENSE).
