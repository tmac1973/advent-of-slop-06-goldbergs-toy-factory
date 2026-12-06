import type { PieceType, PlacedPiece, Rotation } from './grid';

export type LevelCategory = 'prebuilt' | 'puzzle' | 'sandbox';

export interface LevelDef {
  id: string;
  category: LevelCategory;
  name: string;
  tagline: string;
  defaultFloor: number;
  allowMoveEndpoints: boolean;
  pieces: Array<{
    type: PieceType;
    gx: number;
    gy: number;
    gz: number;
    rot: Rotation;
    spinDir?: 1 | -1;
    locked?: boolean;
  }>;
}

export const LEVELS: LevelDef[] = [
  // =========================================================================
  // PRE-BUILT MACHINES (Ready to Release & watch — or edit and remix!)
  // =========================================================================
  {
    id: 'pre-grand-relay',
    category: 'prebuilt',
    name: '1 · Grand 4-Relay',
    tagline: 'Ready to run! 5-marble chain reaction featuring all 4 Relays (Domino, Hammer, Pulley ↑2 & Seesaw ↑1).',
    defaultFloor: 2,
    allowMoveEndpoints: true,
    pieces: [
      { type: 'start', gx: 1, gy: 3, gz: 1, rot: 3 },
      { type: 'ramp', gx: 2, gy: 2, gz: 1, rot: 3 },
      { type: 'xylophone', gx: 3, gy: 2, gz: 1, rot: 3 },
      { type: 'domino', gx: 4, gy: 2, gz: 1, rot: 3 },
      { type: 'curve', gx: 5, gy: 2, gz: 1, rot: 2 },
      { type: 'corkscrew', gx: 5, gy: 0, gz: 2, rot: 0 },
      { type: 'pendulum', gx: 5, gy: 0, gz: 3, rot: 0 },
      { type: 'bumper', gx: 5, gy: 0, gz: 4, rot: 3, spinDir: -1 },
      { type: 'straight', gx: 4, gy: 0, gz: 4, rot: 1 },
      { type: 'pulley', gx: 3, gy: 0, gz: 4, rot: 1 },
      { type: 'curve', gx: 2, gy: 2, gz: 4, rot: 1 },
      { type: 'seesaw', gx: 2, gy: 2, gz: 5, rot: 0 },
      { type: 'goal', gx: 2, gy: 3, gz: 7, rot: 0 },
    ],
  },
  {
    id: 'pre-sky-leapfrog',
    category: 'prebuilt',
    name: '2 · Sky Leapfrog',
    tagline: 'Ready to run! Dual airborne Spring Jumps, a 2-story Steam Lift, Xylophones, and a climb to Floor 5.',
    defaultFloor: 2,
    allowMoveEndpoints: true,
    pieces: [
      { type: 'start', gx: 0, gy: 2, gz: 1, rot: 3 },
      { type: 'xylophone', gx: 1, gy: 2, gz: 1, rot: 3 },
      { type: 'spring', gx: 2, gy: 2, gz: 1, rot: 3 },
      { type: 'straight', gx: 4, gy: 3, gz: 1, rot: 3 },
      { type: 'curve', gx: 5, gy: 3, gz: 1, rot: 2 },
      { type: 'ramp', gx: 5, gy: 2, gz: 2, rot: 0 },
      { type: 'ramp', gx: 5, gy: 1, gz: 3, rot: 0 },
      { type: 'booster', gx: 5, gy: 1, gz: 4, rot: 0 },
      { type: 'bumper', gx: 5, gy: 1, gz: 5, rot: 3, spinDir: -1 },
      { type: 'xylophone', gx: 4, gy: 1, gz: 5, rot: 1 },
      { type: 'lift', gx: 3, gy: 1, gz: 5, rot: 1 },
      { type: 'spring', gx: 2, gy: 3, gz: 5, rot: 1 },
      { type: 'goal', gx: 0, gy: 4, gz: 5, rot: 1 },
    ],
  },
  {
    id: 'pre-double-corkscrew',
    category: 'prebuilt',
    name: '3 · Double Corkscrew',
    tagline: 'Ready to run! Plunge all 6 floors via two Corkscrew Drops, Domino Relay, CW Cog Bumper & Hammer!',
    defaultFloor: 3,
    allowMoveEndpoints: true,
    pieces: [
      { type: 'start', gx: 0, gy: 5, gz: 1, rot: 3 },
      { type: 'xylophone', gx: 1, gy: 5, gz: 1, rot: 3 },
      { type: 'booster', gx: 2, gy: 5, gz: 1, rot: 3 },
      { type: 'curve', gx: 3, gy: 5, gz: 1, rot: 2 },
      { type: 'corkscrew', gx: 3, gy: 3, gz: 2, rot: 0 },
      { type: 'domino', gx: 3, gy: 3, gz: 3, rot: 0 },
      { type: 'bumper', gx: 3, gy: 3, gz: 4, rot: 0, spinDir: 1 },
      { type: 'straight', gx: 4, gy: 3, gz: 4, rot: 3 },
      { type: 'curve', gx: 5, gy: 3, gz: 4, rot: 3 },
      { type: 'corkscrew', gx: 5, gy: 1, gz: 3, rot: 2 },
      { type: 'pendulum', gx: 5, gy: 1, gz: 2, rot: 2 },
      { type: 'curve', gx: 5, gy: 1, gz: 1, rot: 1 },
      { type: 'bumper', gx: 6, gy: 1, gz: 1, rot: 2, spinDir: -1 },
      { type: 'ramp', gx: 6, gy: 0, gz: 2, rot: 0 },
      { type: 'xylophone', gx: 6, gy: 0, gz: 3, rot: 0 },
      { type: 'goal', gx: 6, gy: 0, gz: 4, rot: 0 },
    ],
  },
  {
    id: 'pre-relay-gauntlet',
    category: 'prebuilt',
    name: '4 · Relay Gauntlet',
    tagline: 'Ready to run! A 6-marble, 5-relay extravaganza: Domino → Hammer → Pulley ↑2 → Domino → Seesaw ↑1!',
    defaultFloor: 1,
    allowMoveEndpoints: true,
    pieces: [
      { type: 'start', gx: 0, gy: 1, gz: 6, rot: 3 },
      { type: 'domino', gx: 1, gy: 1, gz: 6, rot: 3 },
      { type: 'pendulum', gx: 2, gy: 1, gz: 6, rot: 3 },
      { type: 'ramp', gx: 3, gy: 0, gz: 6, rot: 3 },
      { type: 'booster', gx: 4, gy: 0, gz: 6, rot: 3 },
      { type: 'bumper', gx: 5, gy: 0, gz: 6, rot: 3, spinDir: 1 },
      { type: 'pulley', gx: 5, gy: 0, gz: 5, rot: 2 },
      { type: 'domino', gx: 5, gy: 2, gz: 4, rot: 2 },
      { type: 'curve', gx: 5, gy: 2, gz: 3, rot: 2 },
      { type: 'seesaw', gx: 4, gy: 2, gz: 3, rot: 1 },
      { type: 'goal', gx: 2, gy: 3, gz: 3, rot: 1 },
    ],
  },

  // =========================================================================
  // BUILD PUZZLES (Locked Start & Goal — design your own solution!)
  // =========================================================================
  {
    id: 'level-1',
    category: 'puzzle',
    name: '1 · First Descent',
    tagline: 'Bridge from Floor 3 down to the Goal Toy Box on Floor 1 using Ramps, Curves & Tracks.',
    defaultFloor: 1,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 2, gz: 2, rot: 3, locked: true },
      { type: 'ramp', gx: 2, gy: 1, gz: 2, rot: 3 },
      { type: 'goal', gx: 6, gy: 0, gz: 5, rot: 0, locked: true },
    ],
  },
  {
    id: 'level-2',
    category: 'puzzle',
    name: '2 · Steam Climb',
    tagline: 'The Goal sits higher than the Start! Use a Steam Lift (↑2), Pulley (↑2), or Jump (↑1) to climb.',
    defaultFloor: 1,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 1, gz: 3, rot: 3, locked: true },
      { type: 'goal', gx: 6, gy: 2, gz: 3, rot: 3, locked: true },
    ],
  },
  {
    id: 'level-3',
    category: 'puzzle',
    name: '3 · Corkscrew Drop',
    tagline: 'Plunge 4 full stories from Floor 5 to Floor 1 with Corkscrews, Dominoes & Cog Bumpers.',
    defaultFloor: 2,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 4, gz: 1, rot: 3, locked: true },
      { type: 'goal', gx: 6, gy: 0, gz: 6, rot: 0, locked: true },
    ],
  },
  {
    id: 'level-4',
    category: 'puzzle',
    name: '4 · Chain Relay',
    tagline: 'Climb from Floor 2 up to Floor 5 using Relays: Pulley ↑2, Seesaw ↑1, Hammer & Dominoes!',
    defaultFloor: 1,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 1, gz: 1, rot: 3, locked: true },
      { type: 'goal', gx: 6, gy: 4, gz: 6, rot: 0, locked: true },
    ],
  },

  // =========================================================================
  // FREE SANDBOX
  // =========================================================================
  {
    id: 'sandbox',
    category: 'sandbox',
    name: 'Free Sandbox',
    tagline: 'Place & move Start, Goal, and any contraptions freely across all 6 vertical floors.',
    defaultFloor: 0,
    allowMoveEndpoints: true,
    pieces: [
      { type: 'start', gx: 1, gy: 2, gz: 3, rot: 3 },
      { type: 'goal', gx: 6, gy: 0, gz: 3, rot: 3 },
    ],
  },
];

let nextPieceId = 1;
export function createPlacedPiece(
  type: PieceType,
  gx: number,
  gy: number,
  gz: number,
  rot: Rotation,
  locked = false,
  spinDir?: 1 | -1,
): PlacedPiece {
  return {
    id: `p_${nextPieceId++}`,
    type,
    gx,
    gy,
    gz,
    rot,
    spinDir,
    locked,
  };
}
