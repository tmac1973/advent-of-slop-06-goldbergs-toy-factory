# Goldberg’s Toy Factory — 3D Contraption Builder

Day 6 of [Advent of AI Slop](https://advent-of-slop.quesma.com) (December 2026).

Live page: [https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/](https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/)

## What was built

An interactive 3D grid-based Rube Goldberg marble contraption builder set on a steampunk brass-and-mahogany toymaker’s workbench, featuring **6 vertical elevation floors**, real 3D rigid-body physics (`cannon-es`), automatic telescoping brass support stilts under elevated tracks, and a movable, rotatable 3rd-person camera (with toggleable marble Follow Cam).

### Contraption Palette (12 Pieces)
- **Start Hopper (`▶`) & Goal Toy Box (`★`)** — Releases the clockwork marble and celebrates delivery with a swinging bronze victory bell and confetti sparks (movable in Free Sandbox and Demo Machine).
- **Straight Track (`━`), Sloped Ramp (`╲`, ↓1 floor), & 90° Curve (`╭`)** — Core modular tracks that snap cleanly across floors.
- **Xylophone Chime (`♪`)** — Spring-mounted brass bars that dip, glow amber, and chime a musical scale on contact.
- **Steam Booster (`»`)** — Pneumatic pad that accelerates the marble forward in a puff of steam.
- **Spring Trampoline (`⤴`, ↑1 floor, +2 tiles forward)** — Calibrated ballistic spring pad with a live dotted trajectory preview arc.
- **Steam Lift (`⇑`, ↑2 floors)** — Vertical brass-and-glass pneumatic elevator shaft.
- **Corkscrew Drop (`⇓`, ↓2 floors)** — Helical brass spiral funnel dropping two full stories.
- **Domino Relay (`▯▯`)** — Incoming marble parks at the entry while three copper dominoes cascade and knock a waiting relay marble off the far exit tee.
- **Spinning Cog Bumper (`⚙`)** — 45° rotating brass gear deflector with snappy 90° bounce.

### Modes & Controls
- **3 Multi-Story Puzzles**, a working **4-Story Demo Machine** showcasing all 12 pieces, and **Free Sandbox**.
- **Left-Click:** Place piece · **Right-Click / `X`:** Erase piece · **`R`:** Rotate 90° · **`Q` / `E` (or `F1`–`F6`):** Switch vertical build floor · **Left-Drag:** Orbit camera · **Right-Drag / `WASD` / Arrows:** Move/pan camera · **Scroll:** Zoom · **`Space`:** Release marble / Reset.

## Sources

All 3D models, PBR textures, and sound effects are generated procedurally in the browser — no external images, models, or audio files are used.

- [Three.js](https://threejs.org/) — 3D WebGL rendering, `OrbitControls`, PBR lighting, procedural gear/lathe geometry, and particle systems.
- [cannon-es](https://pmndrs.github.io/cannon-es/) — 3D rigid-body physics for the marble, cascading dominoes, ramps, curves, and bumpers.
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) — Real-time procedural foley, chimes, spring boings, steam hisses, and bronze victory bell.
- Template: [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template)

## How it was made

- **Model:** Gemini (High)
- **Agent:** Antigravity
- **Tokens used:** ~240k tokens (full redesign from kinetic diorama to 3D 6-floor grid contraption builder, real physics + Domino Relay + vertical contraptions, iterative browser testing, and deployment)

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```
