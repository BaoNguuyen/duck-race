/* ─────────────────────────────────────────────────────────────
   PROTOCOL — message types chung cho client ↔ game server.

   Kiến trúc deterministic: server KHÔNG chạy race engine.
   Khi start, server chỉ phát { seed, duration, winnerCount, players[] }
   → mỗi client tự chạy RaceEngine(seed) → race giống hệt nhau.

   Dùng chung được cho mọi backend (Colyseus self-host, PartyKit…)
   thông qua RoomClient interface.
───────────────────────────────────────────────────────────── */

import type { DuckSkin } from '../skins';

/* ── Trạng thái phòng ─────────────────────────────────────── */

export type RoomPhase = 'lobby' | 'racing' | 'finished';

export interface RoomPlayer {
  id: string;
  name: string;
  skin: DuckSkin;
  ready: boolean;
  isAdmin: boolean;
  connected: boolean;
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  adminId: string | null;
  players: RoomPlayer[];
}

/** Payload khi admin bấm start — mọi client nhận và tự chạy engine. */
export interface RaceStartConfig {
  seed: number;
  duration: number;        // giây, 0 = vô hạn
  winnerCount: number;
  eliminate: boolean;
  /** Chỉ NGƯỜI CHƠI (admin/quản lý bị loại) — thứ tự lane = thứ tự mảng. */
  players: Array<{ id: string; name: string; skin: DuckSkin }>;
}

/* ── Client → Server ──────────────────────────────────────── */

export type ClientMessage =
  | { type: 'createRoom' }
  | { type: 'joinRoom'; code: string; name: string; skin: DuckSkin }
  | { type: 'setReady'; ready: boolean }
  | { type: 'startRace'; duration: number; winnerCount: number; eliminate: boolean }
  | { type: 'resetRoom' }
  | { type: 'leave' };

/* ── Server → Client ──────────────────────────────────────── */

export type ServerMessage =
  | { type: 'roomCreated'; code: string; playerId: string }
  | { type: 'roomState'; state: RoomState }
  | { type: 'raceStart'; config: RaceStartConfig }
  | { type: 'error'; message: string }
  | { type: 'kicked'; reason: string };

/* ── Helpers ──────────────────────────────────────────────── */

/** Sinh mã phòng 6 ký tự (bỏ ký tự dễ nhầm). */
export function genRoomCode(rand: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(rand() * chars.length)];
  return code;
}
