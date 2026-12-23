/* ─────────────────────────────────────────────────────────────
   RoomClient — interface transport duy nhất cho phòng chơi.

   Mọi backend (Colyseus self-host, PartyKit, mock local…)
   implement interface này → game code không đổi khi đổi backend.
───────────────────────────────────────────────────────────── */

import type {
  RaceStartConfig, RoomState,
} from './protocol';
import type { DuckSkin } from '../skins';
import { ColyseusRoomClient } from './colyseusClient';

export interface RoomHandlers {
  /** State phòng thay đổi (join/leave/ready/phase). */
  onRoomState(state: RoomState): void;
  /** Admin start → nhận config để chạy engine deterministic. */
  onRaceStart(config: RaceStartConfig): void;
  onError(message: string): void;
  /** Bị kick / server đóng / mất kết nối. */
  onClose(reason?: string): void;
}

export interface RoomClient {
  /** Tạo phòng mới, trở thành admin. */
  createRoom(name: string, skin: DuckSkin): void;
  /** Vào phòng bằng mã. */
  joinRoom(code: string, name: string, skin: DuckSkin): void;
  setReady(ready: boolean): void;
  /** Chỉ admin — server sẽ broadcast raceStart cho cả phòng. */
  startRace(duration: number, winnerCount: number, eliminate: boolean): void;
  /** Chỉ admin — đưa phòng về lobby sau khi đua xong. */
  resetRoom(): void;
  /** sessionId của chính mình trong phòng (null nếu chưa vào). */
  myId(): string | null;
  leave(): void;
  /** Ngắt kết nối hoàn toàn. */
  dispose(): void;
}

/** Factory — đổi backend chỉ cần sửa ở đây. */
export function createRoomClient(handlers: RoomHandlers): RoomClient {
  return new ColyseusRoomClient(handlers);
}
