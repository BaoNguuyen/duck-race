import { RACE_CONFIG } from './raceConfig';

export const LANE_WIDTH = 1.2;

export type RacerState = {
  id: number;
  name: string;
  color: string;
  x: number;
  lane: number;
  /** Visual speed this frame (m/s) */
  speed: number;
  animPhase: number;
  finished: boolean;
  rank: number;
};

export type RaceStatus = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

/* ── Noise helpers ───────────────────────────────────────────── */

/** Deterministic hash [0,1) from two integers */
function hash(a: number, b: number): number {
  let x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Smooth value noise sampled at time t for a given duck/channel.
 * Frequency controls how fast it oscillates.
 */
function vnoise(t: number, seed: number, freq: number): number {
  const ft = t * freq;
  const i  = Math.floor(ft);
  const f  = ft - i;
  const s  = f * f * (3 - 2 * f);            // smoothstep
  return hash(seed, i) * (1 - s) + hash(seed, i + 1) * s;
}

/* ── Colors ──────────────────────────────────────────────────── */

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

/* ── Per-duck internal state (not exposed to UI) ─────────────── */

type DuckInternal = {
  /** Noise seed — unique per duck per race */
  seed: number;
  /** Current speed (m/s), smoothed toward target */
  spd: number;
  /** Stamina: 0=exhausted → slow, 1=fresh → fast */
  stamina: number;
  /** Burst timer: > 0 means currently sprinting */
  burstTimer: number;
  /** Rest timer: > 0 means currently resting after burst */
  restTimer: number;
};

/* ══════════════════════════════════════════════════════════════
   RaceEngine
══════════════════════════════════════════════════════════════ */

export class RaceEngine {
  status: RaceStatus = 'ready';
  racers:   RacerState[]   = [];
  time = 0;
  raceDuration: number;
  winnerCount:  number;
  countdownRemaining = 0;
  tick = 0;

  private nextRank = 1;
  private internals: DuckInternal[] = [];

  get timeRemaining() {
    if (this.raceDuration <= 0) return Infinity;
    return Math.max(0, this.raceDuration - this.time);
  }

  constructor(public names: string[], raceDuration = 0, winnerCount = 1) {
    this.raceDuration = raceDuration;
    this.winnerCount  = Math.max(1, Math.min(winnerCount, names.length - 1));
    this._build();
  }

  private _build() {
    this.status = 'ready';
    this.time = 0;
    this.countdownRemaining = 0;
    this.nextRank = 1;
    this.tick = 0;

    this.racers = this.names.map((name, i) => ({
      id: i, name,
      color: DUCK_COLORS[i % DUCK_COLORS.length],
      x: 0, lane: i,
      speed: 0,
      animPhase: Math.random() * Math.PI * 2,
      finished: false, rank: 0,
    }));

    // Each duck gets truly random seeds every race
    this.internals = this.racers.map((_, i) => ({
      seed:        Math.floor(Math.random() * 999983) + i * 1000,
      spd:         0,
      stamina:     0.5 + Math.random() * 0.5,   // random starting stamina
      burstTimer:  0,
      restTimer:   0,
    }));
  }

  reset()           { this._build(); }
  startCountdown()  {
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
    const trackLen = RACE_CONFIG.track.length;

    if (this.raceDuration > 0 && this.time >= this.raceDuration) {
      this._forceFinish(); return;
    }

    const d = Math.min(dt, 1 / 20);

    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      const s = this.internals[i];
      if (r.finished) continue;

      /* ── 1. Stamina model ────────────────────────────────── */
      // Stamina drains when running fast, recovers slowly
      if (s.burstTimer > 0) {
        s.stamina -= d * 0.18;   // drain during burst
      } else {
        s.stamina += d * 0.08;   // slow recovery
      }
      s.stamina = Math.max(0, Math.min(1, s.stamina));

      /* ── 2. Burst / rest cycle ───────────────────────────── */
      if (s.burstTimer > 0) {
        s.burstTimer -= d;
        if (s.burstTimer <= 0 || s.stamina < 0.08) {
          // end of burst → mandatory rest
          s.restTimer = 0.8 + Math.random() * 1.4;
          s.burstTimer = 0;
        }
      } else if (s.restTimer > 0) {
        s.restTimer -= d;
      } else {
        // decide: burst or not?
        // Higher chance if stamina is high, lower if already ahead
        const progress    = r.x / trackLen;
        const burstChance = s.stamina * (0.4 - progress * 0.2);  // 0–0.4 → decays late
        if (Math.random() < burstChance * d * 3) {
          s.burstTimer = 0.6 + s.stamina * 1.8 + Math.random() * 1.0;
        }
      }

      /* ── 3. Target speed calculation ─────────────────────── */
      // Base: smooth noise → 5–12 m/s organic wobble
      const baseNoise   = vnoise(this.time, s.seed,       0.4);   // slow drift
      const detailNoise = vnoise(this.time, s.seed + 500, 1.8);   // fast wobble
      let   targetSpd   = 5 + baseNoise * 5 + detailNoise * 2;   // 5–12

      // Burst: +4 to +9 m/s sprint
      if (s.burstTimer > 0) {
        const burstPower = s.stamina * 9;
        targetSpd += 4 + burstPower;
      }

      // Rest penalty
      if (s.restTimer > 0) {
        targetSpd *= 0.35 + (1 - s.restTimer / 2.2) * 0.3;  // slow down hard
      }

      // Stamina penalty when exhausted
      targetSpd *= 0.5 + s.stamina * 0.5;

      // Warm-up: first 2s gradually accelerate
      const warmup = Math.min(1, this.time / 2);
      targetSpd *= warmup;

      // Clamp
      targetSpd = Math.max(1.5, Math.min(20, targetSpd));

      /* ── 4. Smooth speed toward target ───────────────────── */
      const tau = s.burstTimer > 0 ? 0.18 : 0.35;      // faster accel into burst
      s.spd += (targetSpd - s.spd) * (1 - Math.exp(-d / tau));
      r.speed = s.spd;

      /* ── 5. Move ─────────────────────────────────────────── */
      r.x += s.spd * d;
      r.animPhase += d * 6;

      if (r.x >= trackLen) {
        r.x = trackLen;
        r.finished = true;
        r.rank = this.nextRank++;
      }
    }

    if (this.racers.every(r => r.finished)) this.status = 'finished';
    this.tick++;
  }

  private _forceFinish() {
    const unfinished = this.racers
      .filter(r => !r.finished)
      .sort((a, b) => b.x - a.x);
    for (const r of unfinished) {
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
