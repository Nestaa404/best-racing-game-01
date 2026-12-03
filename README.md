# LOCKSTEP GP — chase cam, 12-car field, 6 circuits, 36 named corners, 6 cars, 10 paints, 18 upgrades, drift chain x8, damage & repair, telemetry, 16 medals, ghost replay, sector splits

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/Nestaa404/best-racing-game-01/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

Entry for the [make.fun bounty "Make the best racing game"](https://make.fun/c/best-racing-game-20261202-2000) — $100, 50 paid places, deadline 3 Dec 2026 20:00 UTC.

A chase-camera championship racer on stone causeways over canal water, written
from scratch in plain ES modules (no library, no build step). Twelve cars,
three laps, six circuits and one lock gate whose green light opens a shortcut
chord — the season is won by the driver who times the lock, chains the drifts,
manages tyres and damage, rides the slipstream into overboost and spends the
garage credits wisely between rounds.

## Features

- **Chase camera** — pseudo-3D segment projection from the centreline
  (scale = focal/z): bold kerbs, stone shoulders, canal water, gradient sky
  with sun and hills, anchored scenery (lighthouse, port cranes, sailboats,
  houses, lamps, grandstand), named-corner boards, chevron signs, the
  START/FINISH checker gantry, surge arches and the lock gate. Rivals render
  rear-view at projected size with name labels when close; your car sits large
  at the bottom centre with number, livery, drift smoke, boost flames and
  damage smoke. Six weathers, night headlights, speed lines and a circuit
  minimap finish the frame.
- **6 circuits, 36 named corners** — Kestrel Cut (clear), Heron Sluice (rain),
  Ochre Basin (dust), Cinder Lock (night, headlights), Mistral Fog (sea fog),
  Tempest Reach (storm with lightning). Every circuit names its six corners on
  trackside boards — Sluice Hairpin, Lightning Bend, Breakwater Chicane and 33
  more — with its own palette, par lap and scenery.
- **12-car field** — eleven named rivals with distinct cars, skills and racing
  lines: they brake for bends they can see, ride the slipstream and slingshot
  past, drift the sharp ones, spend boost on straights, take the shortcut
  while the gate is open, and pit for fresh tyres and repairs. Championship
  rivals develop their cars between rounds.
- **Drift chain x1–x8** — clean drifts, apex kisses (fast, tyres kissing the
  kerb) and sustained slipstreams raise the chain; a collision or hard offroad
  resets it, and the timer decays it. The chain multiplies drift score and
  boost charge, with "APEX KISS xN" and "DRIFT CHAIN xN" banners. Hold a
  slipstream for 2.2s and the **overboost** burst fires you past.
- **Damage & repair** — car-to-car contact, scrapes, gate hits and hard
  offroad running add damage %; damage bleeds top speed and grip, trails smoke
  past 50% and sparks on impact. The pit crew repairs damage while swapping
  tyres, and the Armour line cuts what you take.
- **Telemetry** — a live panel with gear, speed, RPM, throttle/brake bars,
  lateral G, tyre temperature and boost/tyre/damage bars; the debrief adds a
  telemetry strip (your time, top speed, max chain, damage taken, best
  sector, apex/overboost counts).
- **6 cars, 10 paints** — Skiff, Barge, Dart, Keel, Tug and Otter, told apart
  by silhouette and handling, plus ten player paints (P in the menu or garage)
  that recolour your car in every render. The garage shows your car big with
  stat bars.
- **18 garage upgrades** — six lines × three tiers (Engine, Tyres, Boost,
  Aero, Brakes, Armour), bought with credits from results, medals and
  contracts. Every tier moves real physics numbers: aero adds high-speed
  grip, brakes add stopping force, armour reduces damage taken.
- **3 game modes** — Sprint (one race), Championship (all six rounds in order,
  points 30-24-20-16-13-10-8-6-4-3-2-1 across 12 drivers, wins tiebreak,
  champion crowned), and Time Trial (solo against the ghost of your best lap).
- **Lock-gate shortcut** — a chord that cuts one loop of the circuit. The gate
  cycles green → amber → red: green opens the chord, red slams sliding doors
  across it. The HUD counts the light down.
- **Sector splits** — S1/S2/S3 timing lines on the road and the minimap, live
  sector clocks, deltas against your best sectors, and purple flashes when you
  set a new best sector.
- **Tyre wear & pit stops** — sliding, speed and gravel eat the rubber and
  bleed grip. Dive into the pit lane on the start straight, slow down, and the
  crew swaps fresh tyres, repairs damage and tops up boost in 2.2 seconds.
- **Slipstream** — tuck in behind a rival and the wake pulls you along; hold
  it for the chain bump, then overboost out and slingshot past.
- **Ghost replay** — your best lap is recorded and replayed as a translucent
  ghost car with a live ahead/behind delta. Beat it and the ghost updates.
- **16 medals** — Lock Champion, Drift King, Locksmith, Slipstream Ace, Clean
  Hands, Purple Sector, Pit Perfect, Comeback Kid, Ghost Buster, Weather
  Master, Photo Finish, Chain Master, Overboost Ace and more, each tied to a
  stat the sim really tracks.
- **6 contracts** — three active at a time (Podium or Bust, Lock Runner, Chain
  Gang, Clean Sheet…), paying credits on delivery.
- **Drift → boost** — velocity lives in world space and grip drags it around
  behind the nose; the handbrake loosens that grip, so slides are real. Drift
  angle and speed charge the boost meter and score drift points. Surge arches
  pay +boost on green, and glowing pad strips shove the car forward.
- **Surfaces and weather that matter** — wet stone, gravel shoulders and open
  canal water, plus rain, dust, night, fog and storm bending grip for the
  whole field.
- **Full race presentation** — countdown lights, position tower for all twelve
  cars with live gaps and PIT/DMG tags, sector clocks, chain meter, ghost
  delta, telemetry panel, circuit minimap with sector ticks and pit entry,
  event banners, spray, smoke, sparks, speed lines, and a debrief with race
  results, championship standings, telemetry strip, medals, contracts and
  garage state.
- **Procedural audio** — engine hum tracking speed, countdown beeps, drift
  hiss, surge chimes and a finish jingle, all synthesized with WebAudio.
- **Keyboard and mouse** — WASD/arrows drive, Space handbrakes, Shift boosts,
  holding the mouse steers toward the pointer; C cycles mode, G opens the
  garage, P paints in the menu/garage and pauses in a race, R restarts,
  M mutes.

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
- `screenshots/` — four real renders of the game (championship menu with hero
  car, paints and upgrades; lap-two slipstream battle at the start gantry with
  apex-kiss chain and ghost; storm drift with damage warnings; championship
  final debrief with telemetry and medals).
- `main.ts` — the Node 22 hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot scenes behind `?shot=cover|play|drift|finish`.
