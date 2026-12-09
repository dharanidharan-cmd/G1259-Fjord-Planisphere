# FJORD PLANISPHERE

An HTML5 Canvas & Vanilla JavaScript 2D Arctic constellation puzzle-adventure game. Align ancient glacier-floe star wheels to unlock boreal sky portals while managing core thermal pressure and dodging calving icebergs.

## Gameplay Overview

Each round places you above a frozen fjord channel housing one or two concentric **planisphere star-wheel machines**. Compare the **Target Constellation** diagram with the stars mounted on each wheel's rings, rotate the rings into alignment, and confirm when the energy conduit to the sky portal is clear.

### Core Mechanics
- **Concentric Star Wheels**: Rounds progress from a single 1-ring wheel to twin 3-ring planispheres (`WEST GATE` and `EAST GATE`).
- **Central Core Pressure**: Elapsed time, ring rotation, wrong confirmations, and iceberg collisions raise core pressure (`0%–100%`). Successful constellation alignments vent pressure. Reaching `100%` shatters the seals.
- **Calving Icebergs**: Glacier cliffs fracture after a visual/audio warning telegraph, launching drifting or bouncing icebergs that obstruct portal conduits and gradually choke the fjord route.

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Rotate active star-wheel ring |
| `W` / `S` or `↑` / `↓` | Switch between rings |
| `1` / `2` / `3` | Select ring directly |
| `TAB` | Switch active planisphere (Rounds 4 & 5) |
| `Mouse Drag` / `Wheel` | Drag or scroll any ring directly on the canvas |
| `SPACE` / `ENTER` | Confirm constellation alignment & open portal |
| `R` | Restart current round |
| `ESC` | Pause / resume or return from menu modals |

## Progression (5 Rounds)

1. **The Frozen Awakening** — Single ring, 3-star constellation (`THE ICE CROWN`), calm channel tutorial.
2. **Whispers of the North** — Two rings (`THE FROST SWAN`) with drifting calving icebergs.
3. **The Glacier Maze** — Narrow fjord walls, 5-star constellation (`THE GLACIER SERPENT`), bouncing icebergs.
4. **Twin Sky Gates** — Split channel with a central glacier spire and two planispheres (`NORTH BEACON` & `BOREAL FOX`).
5. **The Final Planisphere** — Twin 3-ring machines (`LEVIATHAN'S EYE` & `ASTRAL SOVEREIGN`) feeding the Grand Sky Portal.

## Project Structure

- `index.html` — Game shell, overlay screens, and gameplay HUD markup.
- `style.css` — Arctic glassmorphism UI styling, HUD telemetry meters, and responsive layout.
- `levels.js` — Five-round progression, constellation links, pressure curves, and iceberg configs.
- `audio.js` — Procedural Web Audio synthesizer (`SoundEngine`) for gear ticks, chimes, iceberg cracks, and fanfares.
- `script.js` — Canvas rendering pipeline, ring physics/input, iceberg collisions, and game loop.

## Running Locally

No build step is required. Serve the directory with any static HTTP server or open `index.html` in a modern browser:

```bash
npx serve .
```
