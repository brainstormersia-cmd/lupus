import fs from 'fs';
import path from 'path';
import type { RoomState } from '../src/shared/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const MAX_ROOM_AGE_MS = 24 * 60 * 60 * 1000;

export function loadRoomsFromDisk(): Map<string, RoomState> {
  const map = new Map<string, RoomState>();
  try {
    if (!fs.existsSync(ROOMS_FILE)) return map;
    const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, RoomState>;
    const now = Date.now();
    for (const [code, room] of Object.entries(parsed)) {
      if (!room || !room.code || now - (room.updatedAt || room.createdAt || 0) > MAX_ROOM_AGE_MS) {
        continue;
      }
      // On server boot, mark sockets disconnected until clients auto-reconnect
      room.players = (room.players || []).map((p) => ({ ...p, connected: false }));
      map.set(code, room);
    }
  } catch {
    // Corrupted or empty snapshot: start fresh cleanly
  }
  return map;
}

export function saveRoomsToDisk(rooms: Map<string, RoomState>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, RoomState> = {};
    for (const [code, room] of rooms.entries()) {
      obj[code] = room;
    }
    const tmp = `${ROOMS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf-8');
    fs.renameSync(tmp, ROOMS_FILE);
  } catch {
    // Non-fatal persistence failure (in-memory state remains authoritative)
  }
}
