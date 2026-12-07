# UNDERDOGS FC — Outplay the Champions

[![bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yihaabim/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yihaabim/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete top-down soccer game for make.fun's best soccer game bounty.
UNDERDOGS FC, a village team of 11 named players in red, must outplay the
city CHAMPIONS in blue — and stop their star striker, THE HAMMER #9 — to win
a cup tie. One match, 3 minutes, first to 3 goals or full-time.

## The game

- **16 teams · 8 stadiums · 1 cup.** One cup tie, one village team, one champion to beat.
- **A real match, not a kickabout:** passing, pressing, shooting and stamina
  that reward shaping a move rather than chasing the ball. The ball travels,
  a shot rises, and the crowd reacts when it crosses the line.
- **A named threat:** THE HAMMER #9, the Champions' star striker, bigger and
  faster than anyone on the pitch. His callout reads his distance, his shot
  countdown ("SHOOTS IN 2 s") and his counter ("TACKLE OR BLOCK").
- **A tactics board:** formation 4-4-2 with 11 named players, three tactics
  (PRESS / COUNTER / PARK THE BUS), scope tiles and the league table.
- **A full-time diagnosis:** every match ends with WHY YOU WON/LOST, the cause
  with numbers, the effect, and the fix ("FIX → mark #9 tight").

## Play

Open `game/index.html` in a desktop browser. Move with WASD or arrows,
Space shoots (or tackles when defending), X passes, Shift sprints (it drains
stamina), Tab switches the controlled player, T opens the tactics board.

## Shots (deterministic, 768x480)

`game/index.html?shot=cover` — the titled play shot (UNDERDOGS FC over a
live match: pitch, 2 goals, 2 teams, ball, scoreboard, clock, the rule, the
threat, the cause).
`?shot=play` — the attacking moment (LUKMAN #9 at the edge of the box, the
Hammer threatening on the counter).
`?shot=tactics` — the scope proof (tactics board, 4-4-2, 11 named players,
3 tactics, 16 teams · 8 stadiums · 1 cup, league table).
`?shot=end` — full-time 2-1 with the diagnosis (why you won, the fix).

## Files

- `game/index.html` — the page and canvas.
- `game/src/main.js` — boot, the fixed-step loop, the five screens.
- `game/src/world.js` — the match simulation: movement, ball physics,
  possession, passing, shooting, tackling, stamina, goals, the clock.
- `game/src/state.js` — the match state: two squads, the ball, the score.
- `game/src/render.js` — all drawing: pitch, players, ball, scoreboard,
  info strip, crowd, threat callout, title / tactics / full-time screens.
- `game/src/players.js` — the named squads (UNDERDOGS + CHAMPIONS, 11+11),
  THE HAMMER #9, the tactics, the league table.
- `game/src/shots.js` — the deterministic `?shot=` scenes.
- `game/src/input.js` — keyboard + mouse.
- `game/src/config.js` — every tuning number.
- `game/src/palette.js` — the one palette for the whole game.
- `game/src/random.js` — the seeded RNG.
- `main.ts` — the entry program: copies game/ and screenshots/ to /output
  and writes dossier.json.
- `shots.json` — the four screenshot queries.

## Run

Serve the game locally (`node serve.ts` in the starter, or any static server)
and open http://localhost:8080. To build the dossier:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
