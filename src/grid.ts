import * as THREE from 'three';

export const GRID_SIZE = 8; // 8x8 horizontal grid (0..7)
export const MAX_LEVELS = 6; // 6 vertical elevation floors (0..5, displayed as Floor 1..6)
export const CELL = 2.0; // World units per horizontal grid cell
export const LEVEL_H = 0.9; // World units per vertical elevation floor (~24.2 deg slope for 1-tile ramp)
export const DECK_THICK = 0.14; // Track floor thickness above level base
export const MARBLE_RADIUS = 0.30; // Toy marble radius (diameter 0.60 fits comfortably in 1.04 channel)

export type Rotation = 0 | 1 | 2 | 3;

export type PieceType =
  | 'start'
  | 'goal'
  | 'straight'
  | 'ramp'
  | 'curve'
  | 'xylophone'
  | 'booster'
  | 'spring'
  | 'lift'
  | 'corkscrew'
  | 'domino'
  | 'pendulum'
  | 'seesaw'
  | 'pulley'
  | 'bumper';

export interface PieceDef {
  type: PieceType;
  name: string;
  shortName: string;
  badge: string;
  hint: string;
  /** Number of vertical levels this piece occupies upward from its base gy */
  verticalSpan: number;
  /** Highlights chain-reaction relay contraptions in the palette */
  isRelay?: boolean;
  /** Whether only one can exist on the board */
  unique?: boolean;
}

export const PIECE_CATALOG: PieceDef[] = [
  {
    type: 'straight',
    name: 'Straight Track',
    shortName: 'Straight',
    badge: '━',
    hint: 'Flat brass-railed trough carrying momentum forward',
    verticalSpan: 1,
  },
  {
    type: 'ramp',
    name: 'Sloped Ramp',
    shortName: 'Ramp ↓1',
    badge: '╲',
    hint: 'Drops 1 floor (enters high at Floor+1, exits low at Floor)',
    verticalSpan: 1,
  },
  {
    type: 'curve',
    name: '90° Curve',
    shortName: 'Curve 90°',
    badge: '╭',
    hint: 'Banked brass quarter-turn (works in both directions)',
    verticalSpan: 1,
  },
  {
    type: 'xylophone',
    name: 'Xylophone Chime',
    shortName: 'Chimes',
    badge: '♪',
    hint: 'Musical brass chime bars that glow and ring on contact',
    verticalSpan: 1,
  },
  {
    type: 'booster',
    name: 'Steam Booster',
    shortName: 'Booster',
    badge: '»',
    hint: 'Pneumatic steam pad that launches the marble forward fast',
    verticalSpan: 1,
  },
  {
    type: 'spring',
    name: 'Spring Trampoline',
    shortName: 'Jump ↑1',
    badge: '⤴',
    hint: 'Launches marble UP 1 floor and 2 tiles forward (dotted arc)',
    verticalSpan: 1,
  },
  {
    type: 'lift',
    name: 'Steam Lift',
    shortName: 'Lift ↑2',
    badge: '⇑',
    hint: 'Vertical brass elevator — lifts marble UP 2 floors',
    verticalSpan: 3,
  },
  {
    type: 'corkscrew',
    name: 'Corkscrew Drop',
    shortName: 'Drop ↓2',
    badge: '⇓',
    hint: 'Helical brass funnel — spirals marble DOWN 2 floors',
    verticalSpan: 3,
  },
  {
    type: 'domino',
    name: 'Domino Relay',
    shortName: 'Dominoes',
    badge: '▯▯',
    hint: 'RELAY: Toppling copper dominoes knock a waiting marble off the far end',
    verticalSpan: 1,
    isRelay: true,
  },
  {
    type: 'pendulum',
    name: 'Pendulum Relay',
    shortName: 'Hammer',
    badge: '⏉',
    hint: 'RELAY: Trip-latch drops a brass hammer that blasts a waiting marble forward fast',
    verticalSpan: 1,
    isRelay: true,
  },
  {
    type: 'seesaw',
    name: 'Seesaw Catapult',
    shortName: 'Seesaw ↑1',
    badge: '⚖',
    hint: 'RELAY: Weight tips a brass seesaw to catapult a waiting marble UP 1 floor & 2 tiles forward',
    verticalSpan: 1,
    isRelay: true,
  },
  {
    type: 'pulley',
    name: 'Pulley Drop Relay',
    shortName: 'Pulley ↑2',
    badge: '⇪',
    hint: 'RELAY: Falling bucket spins an overhead pulley to release a waiting marble 2 floors UP',
    verticalSpan: 3,
    isRelay: true,
  },
  {
    type: 'bumper',
    name: 'Cog Bumper',
    shortName: 'Cog 90°',
    badge: '⚙',
    hint: 'Spinning 45° brass gear deflector — press F (or click placed Cog) to reverse spin',
    verticalSpan: 1,
  },
  {
    type: 'start',
    name: 'Start Hopper',
    shortName: 'Start',
    badge: '▶',
    hint: 'Releases the clockwork toy marble (1 per board)',
    verticalSpan: 1,
    unique: true,
  },
  {
    type: 'goal',
    name: 'Goal Toy Box',
    shortName: 'Goal',
    badge: '★',
    hint: 'Victory delivery crate & bronze bell (1 per board)',
    verticalSpan: 1,
    unique: true,
  },
];

export const PIECE_DEF_MAP = new Map<PieceType, PieceDef>(
  PIECE_CATALOG.map((d) => [d.type, d]),
);

export interface PlacedPiece {
  id: string;
  type: PieceType;
  gx: number;
  gy: number;
  gz: number;
  rot: Rotation;
  /** Spin direction for Cog 90° bumper: -1 = CCW (from above), +1 = CW */
  spinDir?: 1 | -1;
  locked?: boolean;
}

export function cellKey(gx: number, gy: number, gz: number): string {
  return `${gx},${gy},${gz}`;
}

export function inBounds(gx: number, gy: number, gz: number): boolean {
  return (
    gx >= 0 &&
    gx < GRID_SIZE &&
    gz >= 0 &&
    gz < GRID_SIZE &&
    gy >= 0 &&
    gy < MAX_LEVELS
  );
}

/** Converts integer grid coordinates to world-space center of that cell's floor base. */
export function gridToWorld(gx: number, gy: number, gz: number, out = new THREE.Vector3()): THREE.Vector3 {
  const half = (GRID_SIZE - 1) * 0.5;
  out.set((gx - half) * CELL, gy * LEVEL_H, (gz - half) * CELL);
  return out;
}

/** Converts world XZ point to nearest integer grid cell (clamped inside bounds). */
export function worldToGridXZ(wx: number, wz: number): { gx: number; gz: number } | null {
  const half = (GRID_SIZE - 1) * 0.5;
  const gx = Math.round(wx / CELL + half);
  const gz = Math.round(wz / CELL + half);
  if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) return null;
  return { gx, gz };
}

/** Rotation angle in radians around Y so local +Z points along rotToDir(rot). */
export function rotToYaw(rot: Rotation): number {
  return -rot * (Math.PI / 2);
}

/** Forward (+Z in local piece coords) unit vector in world XZ for a given 90° rotation. */
export function rotToDir(rot: Rotation): { dx: number; dz: number } {
  switch (rot) {
    case 0:
      return { dx: 0, dz: 1 };
    case 1:
      return { dx: -1, dz: 0 };
    case 2:
      return { dx: 0, dz: -1 };
    case 3:
      return { dx: 1, dz: 0 };
  }
}

/** Returns local +X unit vector in world XZ for a given 90° rotation. */
export function rotToRight(rot: Rotation): { dx: number; dz: number } {
  switch (rot) {
    case 0:
      return { dx: 1, dz: 0 };
    case 1:
      return { dx: 0, dz: 1 };
    case 2:
      return { dx: -1, dz: 0 };
    case 3:
      return { dx: 0, dz: -1 };
  }
}
