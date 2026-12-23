/* ─────────────────────────────────────────────────────────────
   ColyseusRoomClient — adapter Colyseus.js cho RoomClient.

   Server URL lấy từ env VITE_GAME_SERVER (mặc định localhost dev).
   Production self-host Ubuntu: wbs://api.domain.com (qua nginx wss).
───────────────────────────────────────────────────────────── */

import { Client, type Room } from 'colyseus.js';
import type { RoomClient, RoomHandlers } from './RoomClient';
import type { DuckSkin } from '../skins';
import type { RaceStartConfig, RoomState } from './protocol';

const SERVER_URL =
  (import.meta.env.VITE_GAME_SERVER as string | undefined) ?? 'ws://localhost:2567';

export class ColyseusRoomClient implements RoomClient {
  private client = new Client(SERVER_URL);
  private room: Room | null = null;
  private pending?: { action: 'create' | 'join'; name: string; skin: DuckSkin; code?: string };

  constructor(private handlers: RoomHandlers) {}

  createRoom(name: string, skin: DuckSkin) {
    this.pending = { action: 'create', name, skin };
    this.connect('create');
  }

  joinRoom(code: string, name: string, skin: DuckSkin) {
    this.pending = { action: 'join', name, skin, code }; // roomId case-sensitive
    this.connect('join');
  }

  private async connect(mode: 'create' | 'join') {
    try {
      const p = this.pending;
      if (!p) return;
      const room = mode === 'create'
        ? await this.client.create('lobby', { name: p.name, skin: p.skin })
        : await this.client.joinById(p.code!, { name: p.name, skin: p.skin });
      this.room = room;
      this.bindRoom(room);
    } catch (e) {
      this.handlers.onError(e instanceof Error ? e.message : String(e));
      // Không gọi onClose — để UI ở lại màn nhập và hiện lỗi cho user
    }
  }

  private bindRoom(room: Room) {
    room.onMessage('roomState', (s: RoomState) => this.handlers.onRoomState(s));
    room.onMessage('raceStart', (c: RaceStartConfig) => this.handlers.onRaceStart(c));
    room.onMessage('error', (m: { message: string }) => this.handlers.onError(m.message));
    room.onMessage('kicked', (m: { reason: string }) => {
      this.handlers.onClose(m.reason);
      this.room = null;
    });
    room.onLeave((code) => {
      this.room = null;
      this.handlers.onClose(`left:${code}`);
    });
    // Xin state hiện tại — phòng có thể đã đổi trong lúc handshake
    room.send('hello');
  }

  setReady(ready: boolean) {
    this.room?.send('setReady', ready);
  }

  startRace(duration: number, winnerCount: number, eliminate: boolean) {
    this.room?.send('startRace', { duration, winnerCount, eliminate });
  }

  resetRoom() {
    this.room?.send('resetRoom');
  }

  myId(): string | null {
    return this.room?.sessionId ?? null;
  }

  leave() {
    this.room?.send('leave');
    this.room?.leave();
    this.room = null;
  }

  dispose() {
    this.room?.leave();
    this.room = null;
  }
}
