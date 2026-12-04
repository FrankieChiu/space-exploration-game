# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/FrankieChiu/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/FrankieChiu/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starforge Drift — a complete, original space exploration game that plays offline in a desktop browser from its own files. Pilot a survey ship through a seeded star system: scan five uncharted worlds for Helium-3, Titanium and Xenocrystals, salvage the derelict ark SS Meridian for relic tech, decode drifting signal anomalies for finder bonuses, scoop hydrogen from Sol Prime's corona when the star is calm, dodge the asteroid belt and the solar flares — then dock at Haven Station with your cargo.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## How to play

- **W / ↑** thrust · **A D** steer · **S** brake · **E** scan (hold near a site)
- **T** jumps the waypoint to the nearest site still worth reaching
- **Click** a site to target it, or anywhere to drop a waypoint
- **P** pause · **M** sound on/off
- Survey all 5 worlds, then dock at Haven Station to win. Running low on fuel? Skim Sol Prime's corona to scoop hydrogen — but only while the star is calm.

## How it is built

Plain static files under `game/` — no build step, no library, no network request. `main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library. Screenshots are real renders of the game's own code, staged with `?shot=start|play|anomaly|end&seed=1`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
