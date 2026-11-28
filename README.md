# Gobble Dash — Turkey's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![make.fun · rank](https://make.fun/badge/turkey-run-game-01/fiedysiti/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![make.fun · reward](https://make.fun/badge/turkey-run-game-01/fiedysiti/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

<sub>Entered on [make.fun](https://make.fun/?ref=3debkpg7&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · competition [turkey-run-game-01](https://make.fun/bounty/turkey-run-game-01)</sub>

A turkey escapes Thanksgiving dinner in this side-scrolling HTML5 runner. The farmer is right behind you, the oven is already warm, and the woods are 1,400 m away.

## How to play

- **SPACE / ↑ / W** — jump the fences, hay bales, pumpkins, ovens and pots
- **↓ / S** — slide under the swinging cleavers
- **← → / A D** — sidestep the falling carving knives (watch their shadow)
- **P** — pause · **M** — mute · tap / click works too

Grab corn (+10) and golden feathers (+50, plus 2.5 s of invulnerability and a speed boost). Pie slices restore a life. Every hit costs a life and lets the farmer close in — watch the **FARMER** meter: if it empties, or your three lives run out, you're caught for dinner.

The escape runs through three stages — **Farmyard** (0–400 m), **Barn** (400–900 m, cleavers and rolling pins join in), **Kitchen** (900–1,400 m, the oven and pots) — and ends in the woods.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network requests: plain ES modules in `game/`, all art drawn on canvas and all sound synthesized with WebAudio.

`?seed=N` fixes the spawn pattern; `?shot=start|play|kitchen|escaped|caught` stages a scene for a screenshot (`shots.json` lists the four shots).

## Files

- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — the rules: physics, farmer chase, spawns, collisions
- `game/src/render.js` — all the canvas art (farm, barn, kitchen, turkey, farmer)
- `game/src/audio.js` — synthesized gobbles, jumps and the autumn tune
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/shots.js` — the screenshot scenes and their autopilot
- `game/src/main.js` — the loop and the four screens
- `main.ts` — builds `/output/dossier.json` for the judge
- `serve.ts` — the tiny local static server

MIT licensed.
