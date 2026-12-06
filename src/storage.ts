import { PIECE_DEF_MAP, inBounds } from './grid';
import type { PieceType, PlacedPiece, Rotation } from './grid';

const STORAGE_KEY = 'goldberg-toy-factory-saves-v1';

export interface SavedMachine {
  id: string;
  name: string;
  savedAt: number;
  activeFloor: number;
  pieces: Array<{
    type: PieceType;
    gx: number;
    gy: number;
    gz: number;
    rot: Rotation;
    spinDir?: 1 | -1;
  }>;
}

function isValidRotation(v: unknown): v is Rotation {
  return v === 0 || v === 1 || v === 2 || v === 3;
}

function sanitizeSaves(raw: unknown): SavedMachine[] {
  if (!Array.isArray(raw)) return [];
  const valid: SavedMachine[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj['id'] !== 'string' || typeof obj['name'] !== 'string') continue;
    if (!Array.isArray(obj['pieces'])) continue;

    const pieces: SavedMachine['pieces'] = [];
    for (const p of obj['pieces']) {
      if (!p || typeof p !== 'object') continue;
      const po = p as Record<string, unknown>;
      const type = po['type'];
      const gx = po['gx'];
      const gy = po['gy'];
      const gz = po['gz'];
      const rot = po['rot'];
      if (
        typeof type !== 'string' ||
        !PIECE_DEF_MAP.has(type as PieceType) ||
        typeof gx !== 'number' ||
        typeof gy !== 'number' ||
        typeof gz !== 'number' ||
        !inBounds(gx, gy, gz) ||
        !isValidRotation(rot)
      ) {
        continue;
      }
      const spinDir = po['spinDir'] === 1 || po['spinDir'] === -1 ? po['spinDir'] : undefined;
      pieces.push({
        type: type as PieceType,
        gx,
        gy,
        gz,
        rot,
        ...(spinDir ? { spinDir } : {}),
      });
    }

    valid.push({
      id: obj['id'],
      name: obj['name'].trim() || 'Untitled Machine',
      savedAt: typeof obj['savedAt'] === 'number' ? obj['savedAt'] : Date.now(),
      activeFloor: typeof obj['activeFloor'] === 'number' ? obj['activeFloor'] : 0,
      pieces,
    });
  }
  return valid.sort((a, b) => b.savedAt - a.savedAt);
}

export function listSavedMachines(): SavedMachine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSaves(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeSavedMachines(list: SavedMachine[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function saveMachineToStorage(
  name: string,
  pieces: PlacedPiece[],
  activeFloor: number,
): SavedMachine | null {
  const cleanName = name.trim() || `Contraption ${listSavedMachines().length + 1}`;
  const list = listSavedMachines();
  const existingIdx = list.findIndex((s) => s.name.toLowerCase() === cleanName.toLowerCase());

  const entry: SavedMachine = {
    id: existingIdx >= 0 && list[existingIdx] ? list[existingIdx].id : `save_${Date.now()}`,
    name: cleanName,
    savedAt: Date.now(),
    activeFloor,
    pieces: pieces.map((p) => ({
      type: p.type,
      gx: p.gx,
      gy: p.gy,
      gz: p.gz,
      rot: p.rot,
      ...(p.spinDir ? { spinDir: p.spinDir } : {}),
    })),
  };

  if (existingIdx >= 0) {
    list[existingIdx] = entry;
  } else {
    list.unshift(entry);
  }
  return writeSavedMachines(list) ? entry : null;
}

export function deleteSavedMachine(id: string): SavedMachine[] {
  const next = listSavedMachines().filter((s) => s.id !== id);
  writeSavedMachines(next);
  return next;
}
