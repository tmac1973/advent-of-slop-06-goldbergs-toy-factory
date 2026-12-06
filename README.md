# Goldberg’s Toy Factory — 3D Contraption Builder

Day 6 of [Advent of AI Slop](https://advent-of-slop.quesma.com) (December 2026).

Live page: [https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/](https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/)

## What was built

An interactive 3D grid-based Rube Goldberg marble contraption builder set on a steampunk brass-and-mahogany toymaker’s workbench, featuring **6 vertical elevation floors**, real 3D rigid-body physics (`cannon-es`), **4 multi-marble chain-reaction Relay contraptions**, automatic telescoping brass support stilts under elevated tracks, and a movable, rotatable 3rd-person camera (with toggleable marble Follow Cam).

### Contraption Palette (15 Pieces)
- **Start Hopper (`▶`) & Goal Toy Box (`★`)** — Releases the clockwork marble and celebrates delivery with a swinging bronze victory bell and confetti sparks (movable in Free Sandbox and Demo Machine).
- **Straight Track (`━`), Sloped Ramp (`╲`, ↓1 floor), & 90° Curve (`╭`)** — Core modular tracks that snap cleanly across floors.
- **Xylophone Chime (`♪`)** — Spring-mounted brass bars that dip, glow amber, and chime a musical scale on contact.
- **Steam Booster (`»`)** — Pneumatic pad that accelerates the marble forward in a puff of steam.
- **Spring Trampoline (`⤴`, ↑1 floor, +2 tiles forward)** — Calibrated ballistic spring pad with a live dotted trajectory preview arc.
- **Steam Lift (`⇑`, ↑2 floors)** — Vertical brass-and-glass pneumatic elevator shaft.
- **Corkscrew Drop (`⇓`, ↓2 floors)** — Helical brass spiral funnel dropping two full stories.
- **Spinning Cog Bumper (`⚙`)** — 45° rotating brass gear deflector with user-reversible spin direction (`F` or click placed Cog to flip `CCW`/`CW` and sweep marbles in either direction).
- **4 Chain-Reaction Relays (`RELAY`):**
  - **Domino Relay (`▯▯`)** — Incoming marble parks at entry while 3 copper dominoes cascade and knock a waiting relay marble off the far exit tee.
  - **Pendulum Hammer Relay (`⏉`)** — Incoming marble trips a glowing latch to drop a cocked overhead brass mallet, blasting a waiting relay marble forward at boosted speed.
  - **Seesaw Catapult Relay (`⚖`, ↑1 floor, +2 tiles forward)** — Incoming marble drops into the near cup, snapping the teeter-totter up to catapult a waiting far-end marble across a gap and up 1 floor (with dotted trajectory preview).
  - **Pulley Drop Relay (`⇪`, ↑2 floors)** — Incoming marble drops into a weighted bottom catch bucket, spinning an overhead brass pulley wheel to yank open an upper release gate 2 floors up and launch a waiting marble.

### Modes & Controls
- **4 Pre-Built Machines (`▶ Pre-Built (4)`):** Ready to watch immediately (or edit & remix) — **1 · Grand 4-Relay** (all 4 relays), **2 · Sky Leapfrog** (dual Spring Jumps + Steam Lift up to Floor 5), **3 · Double Corkscrew** (6-floor plunge through two Corkscrew Drops & CW/CCW Cog Bumpers), and **4 · Relay Gauntlet** (6-marble, 5-relay chain reaction).
- **4 Build Puzzles (`🔧 Puzzles (4)`):** Pre-placed Start & Goal across multiple floors (`First Descent`, `Steam Climb`, `Corkscrew Drop`, `Chain Relay`) — all freely movable if you want to remix.
- **Free Sandbox (`✦ Sandbox`):** Open 8×8×6 workbench with movable Start & Goal.
- **Browser Save / Load (`💾 Save` / `📂 Load`):** Save named custom contraptions to `localStorage` and reload or delete them anytime across sessions.
- **Controls:** **Left-Click:** Place piece (or click a placed Cog 90° to flip spin) · **`M` (`✥ Move`):** Pick up & move any piece (including Start & Goal) · **`Ctrl+Z` (`↶ Undo`):** Undo last edit · **Right-Click / `X`:** Erase piece · **`R`:** Rotate 90° · **`F`:** Flip Cog spin (`CCW`/`CW`) · **`1`–`6` or `Q`/`E`:** Switch vertical build floor (`F1`–`F6`) · **Middle-Drag (or Left-Drag):** Orbit camera · **Right-Drag / `WASD` / Arrows:** Move/pan camera · **Scroll:** Zoom · **`Space`:** Release marble / Reset.

## Sources

All 3D models, PBR textures, and sound effects are generated procedurally in the browser — no external images, models, or audio files are used.

- [Three.js](https://threejs.org/) — 3D WebGL rendering, `OrbitControls`, PBR lighting, procedural gear/lathe geometry, and particle systems.
- [cannon-es](https://pmndrs.github.io/cannon-es/) — 3D rigid-body physics for the marble, cascading dominoes, ramps, curves, and bumpers.
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) — Real-time procedural foley, chimes, hammer clangs, seesaw flips, pulley ratchets, steam hisses, and bronze victory bell.
- Template: [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template)

## How it was made

- **Model:** Gemini (High)
- **Agent:** Antigravity
- **Tokens used:** ~295k tokens (3D 6-floor grid contraption builder, 4 multi-marble chain-reaction relay contraptions, real physics, live browser testing, and deployment)

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```
