# LOCKSTEP GP — 6 circuits, 36 named corners, 10-car field, 6-round championship, 9 upgrades, 14 medals, 6 contracts, ghost replay, sector splits, tyre wear & pit stops, slipstream

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

Entry for the [make.fun bounty "Make the best racing game"](https://make.fun/c/best-racing-game-20261202-2000) — $100, 50 paid places, deadline 3 Dec 2026 20:00 UTC.

A top-down championship racer on stone causeways over canal water, written from
scratch in plain ES modules (no library, no build step). Ten cars, three laps,
six circuits and one lock gate whose green light opens a shortcut chord — the
season is won by the driver who times the lock, manages the tyres, rides the
slipstream and spends the garage credits wisely between rounds.

## Features

- **6 circuits, 36 named corners** — Kestrel Cut (clear), Heron Sluice (rain),
  Ochre Basin (dust), Cinder Lock (night, headlights), Mistral Fog (sea fog),
  Tempest Reach (storm with lightning). Every circuit names its six corners on
  trackside boards — Sluice Hairpin, Lightning Bend, Breakwater Chicane and 33
  more — with its own palette, par lap and scenery.
- **3 game modes** — Sprint (one race), Championship (all six rounds in order,
  points 25-18-15-12-10-8-6-4-2-1, wins tiebreak, champion crowned), and Time
  Trial (solo against the ghost of your own best lap).
- **10-car field** — nine named rivals with distinct cars, skills and racing
  lines: they brake for bends they can see, ride the slipstream and slingshot
  past, drift the sharp ones, spend boost on straights, take the shortcut while
  the gate is open, and pit for fresh tyres when the wear bites. Championship
  rivals develop their cars between rounds.
- **Lock-gate shortcut** — a chord that cuts one loop of the circuit. The gate
  cycles green → amber → red: green opens the chord, red slams sliding doors
  across it. The HUD counts the light down.
- **Sector splits** — S1/S2/S3 timing lines on the road and the minimap, live
  sector clocks, deltas against your best sectors, and purple flashes when you
  set a new best sector.
- **Tyre wear & pit stops** — sliding, speed and gravel eat the rubber and bleed
  grip. Dive into the pit lane on the start straight, slow down, and the crew
  swaps fresh tyres and tops up your boost in 2.2 seconds. The HUD warns you
  when the tyres are gone.
- **Slipstream** — tuck in behind a rival and the wake pulls you along; boost
  out and slingshot past. Streaks and a HUD meter show the tow building.
- **Ghost replay** — your best lap is recorded and replayed as a translucent
  ghost car with a live ahead/behind delta. Beat it and the ghost updates.
- **9 garage upgrades** — Engine, Tyres and Boost lines, three tiers each
  (Tuned Intake → Lock-Tuned V8, Slick Compound → Endurance Slicks, Bigger
  Bottle → Lock Nitro Kit), bought with credits earned from results, medals
  and contracts. Every tier moves real physics numbers.
- **14 medals** — Lock Champion, Drift King, Locksmith, Slipstream Ace, Clean
  Hands, Purple Sector, Pit Perfect, Comeback Kid, Ghost Buster, Weather
  Master, Photo Finish and more, each tied to a stat the sim really tracks.
- **6 contracts** — three active at a time (Podium or Bust, Lock Runner, Sector
  Sniper…), paying credits on delivery.
- **Drift → boost** — velocity lives in world space and grip drags it around
  behind the nose; the handbrake loosens that grip, so slides are real. Drift
  angle and speed charge the boost meter and score drift points. Surge arches
  pay +boost on green, and glowing pad strips shove the car forward.
- **Surfaces and weather that matter** — wet stone, gravel shoulders and open
  canal water, plus rain, dust, night, fog and storm bending grip for the whole
  field.
- **3 cars** told apart by silhouette and handling — Skiff (balanced), Barge
  (heavy, long legs), Dart (light, sticky tyres) — with stat cards in the menu.
- **Full race presentation** — countdown lights, position tower for all ten
  cars with live gaps, sector clocks, tyre and boost bars, ghost delta,
  slipstream meter, circuit minimap with sector ticks and pit entry, event
  banners, skid marks, spray, smoke, speed lines, and a debrief with race
  results, championship standings, medals, contracts and garage state.
- **Procedural audio** — engine hum tracking speed, countdown beeps, drift
  hiss, surge chimes and a finish jingle, all synthesized with WebAudio.
- **Keyboard and mouse** — WASD/arrows drive, Space handbrakes, Shift boosts,
  holding the mouse steers toward the pointer; C cycles mode, G opens the
  garage, P pauses, R restarts, M mutes.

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
- `screenshots/` — four real renders of the game (championship menu, slipstream
  battle with sector split and ghost, storm drift on worn tyres, championship
  final debrief).
- `main.ts` — the Node 22 hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot scenes behind `?shot=cover|play|drift|finish`.
