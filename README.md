# Foxes vs Sharks — a 5-a-side soccer game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/AuruumAshcroft/mf-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/AuruumAshcroft/mf-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5-a-side soccer game that runs in a desktop browser from static
files — no build step, no network request. You are the **Crimson Foxes** (red) against the
**Azure Sharks** (blue, CPU) in a two-minute cup final: most goals wins.

## How to play

Serve `game/` with any static server (or `node serve.ts`, then open
http://localhost:8080) and play in desktop Chrome.

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move (your player is the one with the white ring and marker) |
| Space | Pass — the ball travels to the teammate best placed in the direction you face |
| X | Shoot — shots rise off the grass; aim wide of the keeper |
| Shift | Sprint — spends stamina, which comes back when you ease off |
| Q | Switch to another Foxes player |
| Click / Space | Kick off, and rematch at full time |

## What is in the game

- **A real match that ends:** a 2:00 clock on the scoreboard, goals, goal
  celebrations with a reacting crowd and confetti, goal kicks when a shot sails over
  the bar, and a full-time screen with the result and match stats (passes, shots,
  tackles) plus a rematch.
- **Depth, not chasing:** passing picks a teammate up the pitch and leads them;
  pressing wins the ball back with tackles; sprinting costs stamina, and tired
  players slow down; goalkeepers track the ball and parry shots; AI teammates hold
  shape, push up in support, and the Sharks pass, dribble and shoot.
- **Feel:** a pass that travels with a motion trail, a shot that lifts off the grass
  (watch its shadow), a crowd that jumps when the ball crosses the line, and
  synthesised WebAudio — boot thump, referee's whistle, crowd roar. No audio files.
- **Look:** a striped pitch with marked areas (centre circle, penalty boxes, spots,
  corner arcs), two goals with nets, readable red-vs-blue kits with shirt numbers,
  and a scoreboard with the clock always in view.

## Layout

```
game/
  index.html          the page: a 1280x720 canvas and the module entry point
  src/
    config.js         every tuning number, team and colour
    random.js         seeded random numbers (repeatable screenshot scenes)
    input.js          keyboard + pointer input, one-shot action flags
    audio.js          synthesised WebAudio: kicks, whistle, crowd cheer
    pitch.js          pitch geometry: goals, boxes, formation slots
    ball.js           ball physics: roll, bounce, height, goal detection
    players.js        players: movement, stamina, tackling, trapping
    ai.js             pressing, shape, support runs, keeper, carrier decisions
    match.js          the match: kick-off, play, goals, restarts, full time
    render.js         everything drawn: stands, pitch, players, HUD, banners
    shots.js          staged screenshot scenes (real renders of this code)
    main.js           boot and the fixed-step loop
```

## Screenshots

The three screenshots in `screenshots/` are real renders of this game's own code in
headless Chrome: `1-kickoff.jpg` (a match in progress), `2-goal.jpg` (a goal
celebration) and `3-fulltime.jpg` (the full-time result screen).

## License

MIT — see [LICENSE](LICENSE). An entry for the
[make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
