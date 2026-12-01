# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Mittominato/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Mittominato/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall Vale** — a tiny original survival game that runs in a desktop browser from static files, no network. You are Wren, a wanderer in a forest vale. Chop wood, mine stone and pick berries by day; build a campfire and wooden walls before dusk; cook berries and meat at the fire; and keep the wolves — who hunt only at night and fear firelight — at bay with your axe until the dawn of Day 4.

Health and hunger are the two clocks: hunger drains always, starvation hurts, and a campfire's warmth slowly mends you. Gathering leads to crafting (torch, campfire, walls, cooked meals) that answers the night's danger, and every choice spends one resource to save another.

## Run it

```sh
python3 -m http.server --directory game 8080
# open http://localhost:8080 in desktop Chrome
```

Controls: WASD / arrows to move, click to chop, mine and fight, B campfire (5 wood + 3 stone), N wall (6 wood), T torch (2 wood), C cook at the fire, 1 / 2 / 3 eat berry / meal / roast, Esc pause, M mute, R restart.

## Screenshots

The four shots in `screenshots/` are real renders of the game in headless Chrome, staged by `game/src/shots.js` through the game's own rules (`?shot=day|gather|night|win&seed=1`): a morning of gathering, a mid-chop gather with the campfire built, a night with three wolves closing in on the firelight, and the dawn-of-Day-4 victory.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/index.html` + `game/css/style.css` — the page.
- `game/src/config.js` — all tuning numbers in one place.
- `game/src/random.js` — seeded randomness for replays.
- `game/src/world.js` — the world and its rules: gathering, building, crafting, wolves, hunger, day and night.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — the world, its creatures, night light and the HUD.
- `game/src/audio.js` — tiny WebAudio blips, no sound files.
- `game/src/shots.js` — the screenshot scenes, played through the real rules.
- `game/src/main.js` — boot, the fixed-step loop and the five screens.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6xedf17w&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
