import { Room, Client } from 'colyseus';
import { randomBytes } from 'node:crypto';
import {
  genRoomCode,
  type RaceStartConfig,
  type RoomPlayer,
  type RoomState,
} from '../../src/game/net/protocol.js';
import type { DuckSkin } from '../../src/game/skins.js';

interface JoinOptions {
  name?: string;
  skin?: DuckSkin;
}

interface Player extends RoomPlayer {
  joinedAt: number;
}

/**
 * LobbyRoom — phòng chờ deterministic.
 * Server KHÔNG chạy race engine: chỉ giữ danh sách người chơi + skin,
 * khi admin start thì phát seed + config → mọi client tự chạy engine.
 */
export class LobbyRoom extends Room {
  maxClients = 50;
  autoDispose = true; // phòng trống → tự hủy

  private players = new Map<string, Player>();
  private adminId: string | null = null;
  private phase: RoomState['phase'] = 'lobby';
  private roomCode = '';
  private joinCounter = 0;

  onCreate() {
    // Dùng roomId của Colyseus làm mã phòng — client.joinById(code) join trực tiếp.
    this.roomCode = this.roomId || genRoomCode();
    this.setMetadata({ code: this.roomCode });

    this.onMessage('setReady', (client, payload: { ready?: boolean }) => {
      const me = this.players.get(client.sessionId);
      // Admin là quản lý — không chơi nên không có trạng thái ready
      if (me && !me.isAdmin) {
        me.ready = Boolean(payload?.ready ?? true);
        this.broadcastState();
      }
    });

    this.onMessage('startRace', (client, payload: { duration?: number; winnerCount?: number; eliminate?: boolean }) => {
      if (client.sessionId !== this.adminId) {
        client.send('error', { message: 'Chỉ admin mới được bắt đầu' });
        return;
      }
      if (this.phase !== 'lobby') return;
      // Admin không chơi — chỉ người chơi thường được xếp vịt
      const racers = [...this.players.values()]
        .filter(p => !p.isAdmin)
        .sort((a, b) => a.joinedAt - b.joinedAt);
      if (racers.length < 2) {
        client.send('error', { message: 'Cần ít nhất 2 người chơi để đua' });
        return;
      }
      if (!racers.every(p => p.ready)) {
        client.send('error', { message: 'Chờ tất cả người chơi sẵn sàng' });
        return;
      }
      const config: RaceStartConfig = {
        seed: randomBytes(4).readUInt32LE(0),
        duration: Number(payload?.duration ?? 60),
        winnerCount: Math.max(1, Number(payload?.winnerCount ?? 1)),
        eliminate: Boolean(payload?.eliminate),
        players: racers.map(pl => ({ id: pl.id, name: pl.name, skin: pl.skin })),
      };
      this.phase = 'racing';
      this.broadcast('raceStart', config);
      this.broadcastState();
      console.log(`[room ${this.roomCode}] race started — ${racers.length} ducks, seed=${config.seed}`);
    });

    this.onMessage('resetRoom', (client) => {
      if (client.sessionId !== this.adminId) {
        client.send('error', { message: 'Chỉ admin mới được reset phòng' });
        return;
      }
      this.phase = 'lobby';
      for (const p of this.players.values()) p.ready = false;
      this.broadcastState();
    });

    this.onMessage('leave', (client) => {
      client.leave(4000, 'leave');
    });

    // Client gửi 'hello' sau khi bind xong onMessage → trả state riêng
    // (tránh lỡ broadcast roomState đầu tiên bắn trước khi client sẵn sàng)
    this.onMessage('hello', (client) => {
      client.send('roomState', this.buildState());
    });

    console.log(`[room ${this.roomCode}] created`);
  }

  onJoin(client: Client, options: JoinOptions) {
    const name = (options.name ?? 'Player').slice(0, 20) || 'Player';
    const skin = options.skin ?? { tailColor: '#ff4d6d' };

    // Admin = người đầu tiên vào phòng
    const isAdmin = this.players.size === 0;
    if (isAdmin) this.adminId = client.sessionId;

    const player: Player = {
      id: client.sessionId,
      name,
      skin,
      ready: false,
      isAdmin,
      connected: true,
      joinedAt: ++this.joinCounter,
    };
    this.players.set(client.sessionId, player);

    // Đổi admin nếu admin cũ rời (xử lý trong onLeave)
    this.broadcastState();
    console.log(`[room ${this.roomCode}] ${name} joined (admin=${isAdmin}) — ${this.players.size} players`);
  }

  onLeave(client: Client) {
    const me = this.players.get(client.sessionId);
    this.players.delete(client.sessionId);

    if (client.sessionId === this.adminId) {
      // Admin rời → người vào sớm nhất còn lại làm admin
      const next = [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      this.adminId = next?.id ?? null;
      if (next) {
        next.isAdmin = true;
        next.ready = false; // chuyển vai trò player → quản lý, không còn đua
      }
    }
    if (this.players.size === 0) {
      this.phase = 'lobby';
      this.adminId = null;
    }
    this.broadcastState();
    console.log(`[room ${this.roomCode}] ${me?.name ?? '?'} left — ${this.players.size} players`);
  }

  private buildState(): RoomState {
    return {
      code: this.roomCode,
      phase: this.phase,
      adminId: this.adminId,
      players: [...this.players.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map(({ joinedAt: _j, ...p }) => ({ ...p, connected: true })),
    };
  }

  private broadcastState() {
    this.broadcast('roomState', this.buildState());
  }

  /** Cho client lấy mã phòng sau khi create. */
  onAuth?(client: Client, options: unknown, context: unknown) {
    return true;
  }
}
