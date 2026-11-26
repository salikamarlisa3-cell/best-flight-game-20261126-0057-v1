[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/salikamarlisa3-cell/best-flight-game-20261126-0057-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/salikamarlisa3-cell/best-flight-game-20261126-0057-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Aurora Pass

A golden-hour flight game for the desktop browser. You fly a small propeller
tourer over a procedurally built tropical archipelago at sunset, threading a
course of twelve glowing aurora rings scattered between the islands. Rings
pay points and hand back a little time and fuel; the clock, the tank and the
terrain all argue otherwise. Land gently back at Aurora Field whenever you
need fuel — arrive rough, sideways or fast anywhere else and the run ends.

Everything is original: the islands, the course, the aeroplane, the name.

## Play

Open `game/index.html` through any static server (see below). No network,
no build step.

| Input | Action |
| --- | --- |
| `W` / `S` | throttle up / down |
| `↑` / `↓` | climb / dive |
| `←` / `→` or `A` / `D` | bank and turn |
| `Q` / `E` | rudder nudge |
| `B` or `Space` | air brake |
| mouse drag | fine stick control |
| `M` | mute |
| `Enter` | take off (on the title screen) |
| `R` | fly again (on the end sheet) |

Thread all 12 rings before the 4-minute clock and your fuel run out to
complete the mission. A ring threaded through its middle pays a clean-thread
bonus. The HUD shows altitude, speed and heading at all times; the dial
cluster below it carries a working artificial horizon, airspeed indicator
with a stall warning, and an altimeter. A pillar of light marks the ring you
are hunting, and the objective arrow at the top of the screen points the way.

## Run it locally

Node 22 or later, nothing to install:

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Then open http://localhost:8080 in a desktop browser.

Add `?test=1` to the URL and the game flies the course on autopilot,
logging milestones into the page — a headless end-to-end check of take-off,
rings and the win. Add `?seed=1234` to generate a different archipelago
(the ring course and the field stay where they are; the hills move).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library in `vendor/`,
byte-for-byte the way the scorer rebuilds it.

## Layout

- `game/index.html` — the page: HUD, title screen, end sheet, canvases
- `game/styles.css` — the dusk-and-amber page styling
- `game/src/config.js` — every tunable: islands, course, flight model, mission economy
- `game/src/random.js` — seeded PRNG and value noise
- `game/src/world.js` — terrain, sea, sky, runway, rings, trees, clouds; one height function drives both the mesh and ground collision
- `game/src/aircraft.js` — the aeroplane, built from primitives
- `game/src/instruments.js` — the lit dial cluster (canvas)
- `game/src/hud.js` — readouts, objective arrow, banner, fuel gauge
- `game/src/input.js` — keyboard and mouse-drag controls
- `game/src/audio.js` — oscillator engine, wind and cues; no audio files
- `game/src/shots.js` — the deterministic screenshot poses (`shots.json`)
- `game/src/main.js` — flight model, mission logic, camera, the game loop
- `game/vendor/three.min.js` — three.js r149, vendored (MIT, © Three.js Authors)

## License

MIT — see `LICENSE`. The vendored three.js build keeps its own MIT license
header in the file.
