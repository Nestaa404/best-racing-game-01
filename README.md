# LOCKSTEP GP — 3 canal circuits, lock-gate shortcut, drift-boost, surge gates, 5 AI rivals

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

Entry for the [make.fun bounty "Make the best racing game"](https://make.fun/c/best-racing-game-20261202-2000) — $100, 50 paid places, deadline 3 Dec 2026 20:00 UTC.

A top-down sprint racer on stone causeways over canal water, written from
scratch in plain ES modules (no library, no build step). Six cars, three laps,
and one lock gate whose green light opens a shortcut chord — the race is won
by the driver who times the lock, drifts the hairpins and spends boost on the
straights.

## Features

- **3 circuits with distinct shapes and weather** — Kestrel Cut (clear, wide,
  first lock), Heron Sluice (rain-slick switchbacks), Ochre Basin (dusk dust,
  long straights, one hairpin). Each has its own palette, par lap and scenery.
- **Lock-gate shortcut** — a chord that cuts one loop of the circuit. The gate
  cycles green → amber → red: green opens the chord, red slams sliding doors
  across it. Rivals dive for it too, and the HUD counts the light down.
- **Drift → boost** — velocity lives in world space and grip drags it around
  behind the nose; the handbrake loosens that grip, so slides are real. Drift
  angle and speed charge the boost meter and score drift points.
- **Surge gates and pads** — arches that pay +boost when crossed on green, and
  glowing pad strips that shove the car forward.
- **Surfaces that matter** — wet stone (low grip, spray), gravel shoulders
  (drag, dust) and open canal water (heavy drag). Rain and dust weather bend
  grip for the whole field.
- **5 AI rivals** with different cars, skills and racing lines: they brake for
  bends they can see, follow traffic, drift the sharp ones, spend boost on
  straights and take the shortcut while the gate is open. Mild rubber-banding
  keeps the pack a race to the line.
- **3 cars** told apart by silhouette and handling — Skiff (balanced), Barge
  (heavy, long legs), Dart (light, sticky tyres) — with stat cards in the menu.
- **Full race presentation** — countdown lights, lap and position tower with
  live gaps, speedometer with boost bar, circuit minimap with the shortcut
  chord, event banners, skid marks, spray, smoke, speed lines, and a finish
  debrief with medal, standings, best lap, top speed, drift points and three
  star challenges.
- **Procedural audio** — engine hum tracking speed, countdown beeps, drift
  hiss, surge chimes and a finish jingle, all synthesized with WebAudio.
- **Keyboard and mouse** — WASD/arrows drive, Space handbrakes, Shift boosts,
  holding the mouse steers toward the pointer; P pauses, R restarts, M mutes.

## Run it

```
node serve.ts        # serves game/ on http://localhost:8080
```

Hand in the entry (writes `game/`, `screenshots/` and `dossier.json`):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the static game: `index.html` plus one ES module per job
  (`tracks`, `physics`, `ai`, `race`, `render`, `hud`, `input`, `audio`,
  `shots`, `config`, `random`, `main`).
- `screenshots/` — four real renders of the game (title, race, drift, finish).
- `main.ts` — the Node 22 hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot scenes behind `?shot=cover|play|drift|finish`.
