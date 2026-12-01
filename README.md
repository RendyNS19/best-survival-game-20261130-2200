# Emberhollow — Survive the Hollow

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/RendyNS19/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/RendyNS19/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original 2D survival game that runs offline in a desktop browser from static files. You are Ash, shipwrecked on the island of Emberhollow. Survive five days and nights, then light the Beacon on the stone circle to be rescued.

## How to play

- **Move** — WASD or arrow keys. **Aim** — mouse. **Attack** — click or Space.
- **Gather** — hold **E** beside a pine (wood), rock (stone), berry bush (berries) or flax grass (fibre).
- **Eat** — **Q** eats a berry (+26 hunger, +4 health).
- **Craft** — **C** opens the craft menu, or press **1–5** directly:
  - **1 Torch** (1 wood + 1 fibre) — light to carry; needed to light the Beacon.
  - **2 Spear** (2 wood + 1 stone) — one hit fells a Gloomwisp.
  - **3 Campfire** (5 wood + 3 stone) — placed at your feet; its light keeps wisps away and slowly heals you.
  - **4 Wooden wall** (3 wood) — blocks wisps until they break it.
  - **5 Beacon** (8 wood + 6 stone + 3 fibre) — only on the stone circle. Stand beside it and press **F** with a torch to light it and win.
- **Night** — Gloomwisps hunt you after dark; from night 3 a Hollow Stalker joins them. Firelight holds wisps back, dawn burns them away.
- **P** pause · **M** mute · **R** restart after the end.

## The arc

Gathering leads to crafting, and crafting answers the night: a torch lets you move in the dark, a spear lets you fight, a campfire is a safe pocket of light, and the Beacon is the way home. Hunger drains constantly (faster in the rain), health falls when you starve or are hit, and a campfire slowly heals you — so every resource is a choice between eating, building and fighting.

## Play it

Serve the game folder with any static server and open `game/index.html`:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no assets beyond the files in `game/`. Sound is generated in code with WebAudio.

## Layout

- `game/index.html` — the page, one canvas.
- `game/src/main.js` — game loop, day/night clock, win/lose arc, screenshot presets.
- `game/src/world.js` — seeded island: pond, stone circle, trees, rocks, bushes, grass, structures.
- `game/src/player.js` — movement, health, hunger, inventory, gather and attack.
- `game/src/creatures.js` — Gloomwisps and the Hollow Stalker, night spawning.
- `game/src/crafting.js` — recipes, costs, placement rules, lighting the Beacon.
- `game/src/render.js` — all canvas drawing: terrain, night light, weather, HUD, screens.
- `game/src/input.js` — keyboard and mouse state. `game/src/audio.js` — WebAudio bleeps.
- `game/src/random.js` — seeded RNG. `game/src/shots.js` — deterministic screenshot states.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game's own code: day gathering, night hunt, craft menu, title screen.

Built for the [best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) on make.fun.
