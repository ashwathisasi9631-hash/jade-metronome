# Jade Metronome — Imperial Terrace Garden

A 2D HTML5 Canvas rhythm-platformer set in a moonlit imperial terrace garden.

## How to Play

1. Open `index.html` in any modern web browser.
2. Click **Begin** to start **Level 1**.
3. Gather falling jade and golden lotus orbs, slide the pendulum weight to shift the metronome tempo (`60–150 BPM`), and strike the beat to activate resonant stone platforms.
4. Reach **100 points** to unlock **Level 2: Imperial Garden Finale**, featuring narrower multi-axis platforms, cracking stone counterweights, and a rotating spotlight cone.
5. Reach **250 points** to restore Imperial Harmony and win!

## Controls

| Action | Keys / Input |
| :--- | :--- |
| **Move** | `A` / `D` or `←` / `→` |
| **Jump** | `W` / `↑` / `Space` |
| **Slide Pendulum Weight** | `Q` / `E`, `[` / `]`, or **Mouse Drag** along the upper beam |
| **Beat Strike (Resonance Surge)** | `F` or `Enter` |
| **Restart Current Level** | `R` or **Restart** button |
| **Pause / Resume** | `P` / `Esc` or **Pause** button |

## Project Structure

- `index.html` — Game layout, HUD (Score, Level, Timer, Tempo, Streak, Harmony), and overlays.
- `style.css` — Imperial terrace garden theme styling.
- `game.js` — 2D Canvas game loop, physics, pendulum tempo system, movable platforms, counterweights, spotlight visibility, Web Audio API sound effects, and particles.
