# CALL IT COLD — call the shot, then make it

[![make.fun bounty](https://make.fun/api/competitions/best-curling-game-20261228-2125/badge.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game for desktop Chrome, built for make.fun's
"Make the best curling game" bounty. No build step, no network requests, no assets:
every sound is synthesised and every pixel is drawn by the game's own code.

## The idea

Before every stone you **call the shot out loud** — DRAW, TAKEOUT or GUARD — and the
weight meter shows that call's sweet zone. Make the call and you earn ★ Nerve; at
3 stars your broom runs hot and sweeping bites harder. Miss, and Maren the Metronome
(the AI skip, who simulates her candidate shots on a cloned sheet and plays the best)
punishes you with the hammer.

## How to play

- `1 / 2 / 3` — call draw / takeout / guard (or click the call buttons)
- Mouse — aim the broom; the dotted line previews the curl
- `Q / E` — choose the turn (curls up / curls down)
- Hold mouse or `SPACE` — set the weight; release to throw
- `A D A D…` (or wiggle the mouse) — sweep in rhythm to straighten and stretch the stone
- `P` pause · `R` restart · `M` sound

Real curling rules: 8 stones a side per end, hammer passes to the team that did not
score, blank ends keep the hammer, the free guard zone protects early guards, hogged
stones are removed, and a tied match goes to an extra end. The ice changes every end —
keen, swingy, heavy, straight — so last end's weight is this end's mistake. Play a
full 8-end match or a quick 4, against Maren (Club / Pro / World) or a second player
on the same keyboard.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Hand in / verify the entry bundle:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's copy,
unchanged). Screenshots are real renders of the game staged via `?shot=cover|aim|sweep|score`
(see `shots.json`).

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — sheet geometry, teams, ice conditions, called shots
- `game/src/physics.js` — friction, spin curl, sweeping, collisions, throw simulation
- `game/src/rules.js` — counting stones, free guards, hammer, call verdicts
- `game/src/ai.js` — Maren's shot search over simulated candidates
- `game/src/render.js` — sheet, house, stones, brush trails, broom, scoreboard
- `game/src/audio.js` — synthesised slide, swish, clack and cheer
- `game/src/main.js` — state machine, input, staged screenshots
