import type { PieceType, PlacedPiece, Rotation } from './grid';

export interface LevelDef {
  id: string;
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
  {
    id: 'level-1',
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
    name: '2 · Steam Climb',
    tagline: 'The Goal sits higher than the Start! Use a Steam Lift (↑2) or Spring Jump (↑1) to climb.',
    defaultFloor: 1,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 1, gz: 3, rot: 3, locked: true },
      { type: 'goal', gx: 6, gy: 2, gz: 3, rot: 3, locked: true },
    ],
  },
  {
    id: 'level-3',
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
    name: '4 · Chain Relay',
    tagline: 'Climb from Floor 2 up to Floor 5 using Relays: Pulley ↑2, Seesaw ↑1, Hammer & Dominoes!',
    defaultFloor: 1,
    allowMoveEndpoints: false,
    pieces: [
      { type: 'start', gx: 1, gy: 1, gz: 1, rot: 3, locked: true },
      { type: 'goal', gx: 6, gy: 4, gz: 6, rot: 0, locked: true },
    ],
  },
  {
    id: 'demo',
    name: 'Demo Machine',
    tagline: 'A 4-story 5-marble chain reaction showcasing all 4 Relays (Domino, Hammer, Pulley ↑2 & Seesaw ↑1)!',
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
      { type: 'bumper', gx: 5, gy: 0, gz: 4, rot: 3 },
      { type: 'straight', gx: 4, gy: 0, gz: 4, rot: 1 },
      { type: 'pulley', gx: 3, gy: 0, gz: 4, rot: 1 },
      { type: 'curve', gx: 2, gy: 2, gz: 4, rot: 1 },
      { type: 'seesaw', gx: 2, gy: 2, gz: 5, rot: 0 },
      { type: 'goal', gx: 2, gy: 3, gz: 7, rot: 0 },
    ],
  },
  {
    id: 'sandbox',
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
