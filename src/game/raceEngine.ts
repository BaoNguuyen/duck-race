import { RACE_CONFIG } from './raceConfig';

/** World-unit width allocated to each duck's lane. */
export const LANE_WIDTH = 1.6;

export type RacerState = {
  id: number;
  /** Display name — either the player's real name or a fallback. */
  name: string;
  /** Color hex string for this duck's jersey tint. */
  color: string;
  /** Current X position along the track (0 → track.length). */
  x: number;
  /** Lane index (0..N-1), determines Z coordinate. */
  lane: number;
  /** Meters per second, varies per duck. */
  speed: number;
  /** Acceleration variance. */
  accel: number;
  /** Per-duck animation phase offset so they don't walk in lockstep. */
  animPhase: number;
  /** Whether this duck crossed the finish line. */
  finished: boolean;
  /** Final rank (1-based), 0 = not yet finished. */
  rank: number;
};

export type RaceStatus = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 43758.5453123;
  return x - Math.floor(x);
}

const DUCK_COLORS = [
  '#ff6b6b', '#ffd166', '#06d6a0', '#118ab2', '#ef476f',
  '#ffa552', '#74d7cb', '#a78bfa', '#fb7185', '#34d399',
  '#60a5fa', '#f97316', '#8b5cf6', '#10b981', '#f43f5e',
  '#0ea5e9', '#d946ef', '#22c55e', '#eab308', '#3b82f6',
  '#ec4899', '#14b8a6', '#f59e0b', '#6366f1', '#84cc16',
  '#7c3aed', '#059669', '#dc2626', '#2563eb', '#d97706',
  '#be185d', '#0369a1', '#16a34a', '#c2410c', '#7e22ce',
  '#0891b2', '#65a30d', '#9333ea', '#0284c7', '#ca8a04',
  '#db2777', '#1d4ed8', '#15803d', '#b91c1c', '#6d28d9',
  '#0e7490', '#4d7c0f', '#7c2d12', '#1e3a5f', '#5b21b6',
];

export class RaceEngine {
  status: RaceStatus = 'ready';
  racers: RacerState[] = [];
  /** Elapsed race time in seconds (starts at 0 when GO fires). */
  time = 0;
  /** Time budget chosen by the user (seconds). 0 = unlimited. */
  raceDuration: number;
  countdownRemaining = 0;
  /** Remaining race time shown in the HUD. */
  get timeRemaining() {
    if (this.raceDuration <= 0) return Infinity;
    return Math.max(0, this.raceDuration - this.time);
  }
  private nextRank = 1;
  /** Bumped every frame so React knows to re-render. */
  tick = 0;

  /**
   * @param names   Player names; length determines duck count.
   * @param raceDuration  Max seconds for the race (0 = no limit).
   */
  constructor(
    public names: string[],
    raceDuration = 0,
  ) {
    this.raceDuration = raceDuration;
    this._buildRacers();
  }

  private _buildRacers() {
    this.status = 'ready';
    this.time = 0;
    this.countdownRemaining = 0;
    this.nextRank = 1;
    this.tick = 0;
    this.racers = [];

    for (let i = 0; i < this.names.length; i++) {
      const r = seededRandom(i * 17 + 3);
      this.racers.push({
        id: i,
        name: this.names[i],
        color: DUCK_COLORS[i % DUCK_COLORS.length],
        x: 0,
        lane: i,
        speed: 8 + r * 6,   // 8–14 m/s
        accel: 0.4 + r * 0.8,
        animPhase: seededRandom(i * 31 + 7) * Math.PI * 2,
        finished: false,
        rank: 0,
      });
    }
  }

  reset() {
    this._buildRacers();
  }

  startCountdown() {
    if (this.status !== 'ready') return;
    this.status = 'countdown';
    this.countdownRemaining = 3.5; // 3-2-1 + 0.5 s "GO!" display
  }

  togglePause() {
    if (this.status === 'running') this.status = 'paused';
    else if (this.status === 'paused') this.status = 'running';
  }

  update(dt: number) {
    if (this.status === 'countdown') {
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= 0) {
        this.status = 'running';
        this.time = 0;
      }
      this.tick++;
      return;
    }

    if (this.status !== 'running') return;

    this.time += dt;
    const { length } = RACE_CONFIG.track;

    // Time limit expired — rank unfinished ducks by current position.
    if (this.raceDuration > 0 && this.time >= this.raceDuration) {
      const unfinished = this.racers
        .filter((r) => !r.finished)
        .sort((a, b) => b.x - a.x);
      for (const r of unfinished) {
        r.finished = true;
        r.rank = this.nextRank++;
      }
      this.status = 'finished';
      this.tick++;
      return;
    }

    for (const racer of this.racers) {
      if (racer.finished) continue;
      const speedMult = Math.min(1, this.time * racer.accel);
      racer.x += racer.speed * speedMult * dt;
      racer.animPhase += dt * 6;

      if (racer.x >= length) {
        racer.x = length;
        racer.finished = true;
        racer.rank = this.nextRank++;
      }
    }

    if (this.racers.every((r) => r.finished)) {
      this.status = 'finished';
    }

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

  getWinner(): RacerState | null {
    return this.racers.find((r) => r.rank === 1) ?? null;
  }

  getLaneZ(lane: number): number {
    const n = this.racers.length;
    // Each duck gets LANE_WIDTH world units; pack is centered on Z=0.
    const spacing = LANE_WIDTH;
    return (lane - (n - 1) / 2) * spacing;
  }

  /** Total track width for the current duck count. */
  get trackWidth(): number {
    return Math.max(this.racers.length, 1) * LANE_WIDTH;
  }
}
