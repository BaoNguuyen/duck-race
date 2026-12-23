import { RACE_CONFIG } from './raceConfig';
import { mulberry32 } from './rng';
import type { DuckSkin } from './skins';

export const LANE_WIDTH = 1.6;

export type RacerState = {
  id: number;
  name: string;
  color: string;
  skin?: DuckSkin;
  x: number;
  lane: number;
  speed: number;
  animPhase: number;
  finished: boolean;
  rank: number;
};

export type RaceStatus = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

const DUCK_COLORS = [
  '#ff6b6b','#ffd166','#06d6a0','#118ab2','#ef476f',
  '#ffa552','#74d7cb','#a78bfa','#fb7185','#34d399',
  '#60a5fa','#f97316','#8b5cf6','#10b981','#f43f5e',
  '#0ea5e9','#d946ef','#22c55e','#eab308','#3b82f6',
  '#ec4899','#14b8a6','#f59e0b','#6366f1','#84cc16',
  '#7c3aed','#059669','#dc2626','#2563eb','#d97706',
  '#be185d','#0369a1','#16a34a','#c2410c','#7e22ce',
  '#0891b2','#65a30d','#9333ea','#0284c7','#ca8a04',
  '#db2777','#1d4ed8','#15803d','#b91c1c','#6d28d9',
  '#0e7490','#4d7c0f','#7c2d12','#1e3a5f','#5b21b6',
];

/* ─────────────────────────────────────────────────────────────
   RANDOM PACE PLANNING

   Ngay khi bắt đầu, mỗi vịt được "vạch lộ trình" riêng:
   - Track chia thành SEGMENTS đoạn bằng nhau (mặc định 5 đoạn = 20%).
   - Mỗi vịt có 1 tốc độ cơ bản (base) + hệ số ngẫu nhiên cho TỪNG đoạn.
   - Vịt tăng/giảm tốc êm theo gia tốc (ACCEL), không bao giờ phanh gấp
     hay chạy lùi → vượt mặt nhau tự nhiên, thứ hạng nổi lên thật.
───────────────────────────────────────────────────────────── */

const SEGMENTS = 5;                 // 5 đoạn × 20% track
const BASE_MIN = 9.5, BASE_SPREAD = 3.0;  // base speed 9.5–12.5 m/s (ít quan trọng)
const SEG_MIN = 0.65, SEG_SPREAD = 0.9;   // hệ số đoạn 0.65–1.55
const SPEED_MIN = 5.5, SPEED_MAX = 22.0;  // clamp: "nhào" 5.5, "bùng" 22
const ACCEL = 7.0;                  // m/s² — tăng/giảm tốc êm
const WOBBLE = 0.04;                // dao động tốc độ nhỏ quanh target

type DuckInternal = {
  /** Tốc số mục tiêu của từng đoạn (đã gồm base × hệ số đoạn × archetype) */
  segmentSpeeds: number[];
  /** Pha nhiễu nhỏ để chuyển động tự nhiên hơn */
  noisePhase: number;
};

/* "Tính cách đua" — áp lên hệ số đoạn để tạo kịch tính có chủ đích:
   - sprinter: nhanh đầu, tắt ga cuối  → dẫn giữa chừng rồi tụt
   - stalker:  chậm đầu, bùng 40% cuối → từ giữa đàn bứt lên
   - closer:   chỉ đoạn cuối bùng mạnh → cú nước rút
   - random:   không archetype, thuần ngẫu nhiên */
type Archetype = 'sprinter' | 'stalker' | 'closer' | 'random';

const ARCH_SPRINT = 0.22, ARCH_STALK = 0.22, ARCH_CLOSE = 0.14; // còn lại 'random'

type Rng = () => number;

function rollArchetype(rng: Rng): Archetype {
  const r = rng();
  if (r < ARCH_SPRINT) return 'sprinter';
  if (r < ARCH_SPRINT + ARCH_STALK) return 'stalker';
  if (r < ARCH_SPRINT + ARCH_STALK + ARCH_CLOSE) return 'closer';
  return 'random';
}

function archetypeFactors(kind: Archetype): number[] {
  switch (kind) {
    case 'sprinter': return [1.28, 1.22, 1.05, 0.55, 0.5];
    case 'stalker':  return [0.9, 0.9, 0.95, 1.45, 1.55];
    case 'closer':   return [0.95, 0.95, 1.0, 1.1, 1.7];
    default:         return [1, 1, 1, 1, 1];
  }
}

function buildPacePlan(n: number, rng: Rng): DuckInternal[] {
  return Array.from({ length: n }, () => {
    const base = BASE_MIN + rng() * BASE_SPREAD;
    const arch = archetypeFactors(rollArchetype(rng));
    const segmentSpeeds = Array.from({ length: SEGMENTS }, (_, seg) => {
      const factor = (SEG_MIN + rng() * SEG_SPREAD) * arch[seg];
      return Math.min(SPEED_MAX, Math.max(SPEED_MIN, base * factor));
    });
    return {
      segmentSpeeds,
      noisePhase: rng() * Math.PI * 2,
    };
  });
}

/* ─────────────────────────────────────────────────────────────
   RACE ENGINE
───────────────────────────────────────────────────────────── */

export class RaceEngine {
  status: RaceStatus = 'ready';
  racers: RacerState[] = [];
  time = 0;
  raceDuration: number;
  winnerCount: number;
  countdownRemaining = 0;
  tick = 0;

  private nextRank = 1;
  private internals: DuckInternal[] = [];
  private trackLen = RACE_CONFIG.track.length;
  private rng: Rng;

  get timeRemaining() {
    if (this.raceDuration <= 0) return Infinity;
    return Math.max(0, this.raceDuration - this.time);
  }

  constructor(
    public names: string[],
    raceDuration = 0,
    winnerCount = 1,
    skins?: (DuckSkin | undefined)[],
    seed?: number,
  ) {
    this.raceDuration = raceDuration;
    this.winnerCount = Math.max(1, Math.min(winnerCount, Math.max(1, names.length - 1)));
    this.skins = skins;
    // Cùng seed → cùng pace plan → deterministic (multiplayer Phase B).
    // Không truyền seed → random như cũ (solo chơi).
    this.rng = mulberry32(seed ?? ((Math.random() * 0xffffffff) >>> 0));
    this._build();
  }

  private skins?: (DuckSkin | undefined)[];

  private _build() {
    this.status = 'ready';
    this.time = 0;
    this.countdownRemaining = 0;
    this.nextRank = 1;
    this.tick = 0;
    const n = this.names.length;

    this.racers = this.names.map((name, i) => ({
      id: i, name,
      color: DUCK_COLORS[i % DUCK_COLORS.length],
      skin: this.skins?.[i],
      x: 0, lane: i, speed: 0,
      animPhase: this.rng() * Math.PI * 2,
      finished: false, rank: 0,
    }));

    // Bốc lộ trình tốc độ ngẫu nhiên cho từng vịt
    this.internals = buildPacePlan(n, this.rng);
  }

  reset() { this._build(); }

  startCountdown() {
    if (this.status !== 'ready') return;
    this.status = 'countdown';
    this.countdownRemaining = 3.5;
  }

  togglePause() {
    if (this.status === 'running') this.status = 'paused';
    else if (this.status === 'paused') this.status = 'running';
  }

  update(dt: number) {
    if (this.status === 'countdown') {
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= 0) { this.status = 'running'; this.time = 0; }
      this.tick++;
      return;
    }
    if (this.status !== 'running') return;

    this.time += dt;
    const d = Math.min(dt, 1 / 20);
    const n = this.racers.length;

    if (this.raceDuration > 0 && this.time >= this.raceDuration) {
      this._forceFinish(); return;
    }

    for (let i = 0; i < n; i++) {
      const s = this.internals[i];
      const r = this.racers[i];
      if (r.finished) continue;

      // Đoạn hiện tại theo tiến độ trên track (0 → SEGMENTS-1)
      const frac = Math.min(0.9999, r.x / this.trackLen);
      const seg = Math.min(SEGMENTS - 1, Math.floor(frac * SEGMENTS));

      // Target speed của đoạn + wobble nhỏ cho tự nhiên
      s.noisePhase += d * 2.1;
      const wobble = 1 + Math.sin(s.noisePhase) * WOBBLE
                          + Math.sin(s.noisePhase * 2.7) * WOBBLE * 0.5;
      const target = s.segmentSpeeds[seg] * wobble;

      // Đuổi theo target bằng gia tốc giới hạn → tăng/giảm êm, không phanh gấp
      const diff = target - r.speed;
      const maxDelta = ACCEL * d;
      r.speed += Math.max(-maxDelta, Math.min(maxDelta, diff));
      r.speed = Math.max(0, r.speed);

      r.x += r.speed * d;
      // Nhịp bước bám theo tốc độ thật → nhanh thì chân nhanh
      r.animPhase += d * (4.5 + r.speed * 0.5);

      if (r.x >= this.trackLen) {
        r.x = this.trackLen;
        r.finished = true;
        r.rank = this.nextRank++;
      }
    }

    if (this.racers.every(r => r.finished)) this.status = 'finished';
    this.tick++;
  }

  private _forceFinish() {
    // Hết giờ: xếp hạng theo vị trí X thực tế tại thời điểm đó
    const unfinished = this.racers
      .filter(r => !r.finished)
      .sort((a, b) => b.x - a.x);
    for (const r of unfinished) {
      r.x = this.trackLen;
      r.finished = true;
      r.rank = this.nextRank++;
    }
    this.status = 'finished';
    this.tick++;
  }

  getLeaderboard(): RacerState[] {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.rank - b.rank;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.x - a.x;
    });
  }

  getWinners(): RacerState[] {
    return this.getLeaderboard().slice(0, this.winnerCount);
  }

  getLaneZ(lane: number): number {
    return (lane - (this.racers.length - 1) / 2) * LANE_WIDTH;
  }

  get trackWidth(): number {
    return Math.max(this.racers.length, 1) * LANE_WIDTH;
  }
}
