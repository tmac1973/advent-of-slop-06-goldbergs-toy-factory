# Goldberg’s Toy Factory — Steampunk Clockwork Tower

Day 6 of [Advent of AI Slop](https://advent-of-slop.quesma.com) (December 2026).

Live page: [https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/](https://tmac1973.github.io/advent-of-slop-06-goldbergs-toy-factory/)

## What was built

A moody, non-interactive 3rd-person 3D kinetic diorama set inside a Victorian steampunk cuckoo-clock tower. Driven by real 3D rigid-body physics with physical brass guide rails and smart anti-stall guidance, a raw wooden toy core spirals perpetually down seven mechanical stages:

1. **Cuckoo Summit** — Backlit Roman-numeral clock faces, hinged chalet doors, and an extending mechanical brass cuckoo that nudges the wooden core onto the launch chute.
2. **Domino Balcony** — Real-physics riveted copper-and-mahogany dominoes cascading alongside the rolling toy to trip a counterweight seesaw gate and bounce off a copper drum pad.
3. **Brass Xylophone** — Fourteen spring-mounted resonant brass bars that depress, glow amber, emit sparks, and chime a Victorian minor-key music-box melody.
4. **Enamel Cauldron** — A churning copper varnish vat that coats the raw wooden blank in glossy crimson enamel and riveted brass bands.
5. **Plinko Cog Gallery** — Translucent glass-shielded pinball run filled with spinning brass cog bumpers and a sweeping clockwork pendulum.
6. **Steam-Press Assembly Tunnel** — Twin overhead pneumatic brass stamping presses that hiss steam and attach glowing aviator goggles, ear-cogs, a miniature stovepipe top hat, and a spinning golden wind-up key.
7. **The Grand Bronze Bell & Counterweight Hoist** — The finished automaton toy rings a swinging bronze tower bell, settles into a velvet-lined gift crate on the rotating foundry turntable, and triggers a vertical brass hoist elevator to lift a fresh wooden blank back to the summit.

Click the discreet **Sound Off / Sound On** pill in the bottom-right corner to enable synthesized Web Audio clockwork foley, xylophone chimes, steam bursts, and the resonant bronze bell.

## Sources

All visuals, PBR textures, geometry, and sound effects are generated procedurally in the browser — no external image, model, or audio assets are used.

- [Three.js](https://threejs.org/) — 3D WebGL rendering, PBR environment lighting, procedural gear/lathe geometry, and particle systems.
- [cannon-es](https://pmndrs.github.io/cannon-es/) — 3D rigid-body physics for the rolling toy core, cascading dominoes, track colliders, and Plinko bumpers.
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) — Real-time procedural foley and music-box synthesis.
- Template: [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template)

## How it was made

- **Model:** Gemini (High)
- **Agent:** Antigravity
- **Tokens used:** ~120k tokens (brainstorming, implementation across 8 TypeScript modules, live browser verification, physics/camera refinement, and deployment)

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```
