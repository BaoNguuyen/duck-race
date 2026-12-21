import { RACE_CONFIG } from './raceConfig';

export type RacerState = {
  id: number;
  /** Display name shown in the leaderboard. */
  name: string;
  /** Color hex string for this duck's jersey / tint. */
  color: string;
  /** Current X position along the track. */
  x: number;
  /** Lane index (0..49), determines Z coordinate. */
  lane: number;
  /** Meters per second, varies per duck. */
  speed: number;
  /** Acceleration variance. */
  accel: number;
  /** Animation phase offset so ducks don't walk in lockstep. */
  animPhase: number;
  /** Whether this duck crossed the finish line. */
  finished: boolean;
  /** Final rank (1-based), assigned when finished. */
  rank: number;
};

export type RaceStatus = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

/** Deterministic pseudo-random float [0,1) from a seed integer. */
function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 43758.5453123;
  return x - Math.floor(x);
}

const DUCK_NAMES = [
  'Donald', 'Daffy', 'Quackers', 'Waddles', 'Splash', 'Puddles', 'Feathers', 'Honkers',
  'Ducky', 'Webfoot', 'Quilliam', 'Mallard', 'Drake', 'Clucker', 'Ducksworth',
  'Quackadoodle', 'Flipper', 'Bubbles', 'Squirt', 'Pepper', 'Beak', 'Goldie',
  'Nemo', 'Ziggy', 'Ruffles', 'Patches', 'Chomps', 'Tubby', 'Speedy', 'Flash',
  'Blaze', 'Thunder', 'Rocket', 'Turbo', 'Nitro', 'Zoom', 'Vroom', 'Dash',
  'Bolt', 'Buzz', 'Zip', 'Skipper', 'Pebbles', 'Cobalt', 'Finley', 'Sherbet',
  'Mango', 'Papaya', 'Coconut', 'Tangerine',
];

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

/**
 * Phase 4 race engine: manages up to 50 ducks, each with independent speed,
 * lane, name, color, and animation phase. Rank is determined by real position
 * when crossing the finish line, not random UI updates.
 */
export class RaceEngine {
  status: RaceStatus = 'ready';
  racers: RacerState[] = [];
  time = 0;
  countdownRemaining = 0;
  private nextRank = 1;
  /** Incremented every frame so React can detect changes. */
  tick = 0;

  constructor(public duckCount: number) {
    this.reset();
  }

  reset() {
    this.status = 'ready';
    this.time = 0;
    this.countdownRemaining = 0;
    this.nextRank = 1;
    this.tick = 0;
    this.racers = [];

    for (let i = 0; i < this.duckCount; i++) {
      const r = seededRandom(i * 17 + 3);
      const baseSpeed = 8 + r * 6; // 8–14 m/s
      const accel = 0.4 + r * 0.8;

      this.racers.push({
        id: i,
        name: DUCK_NAMES[i % DUCK_NAMES.length],
        color: DUCK_COLORS[i % DUCK_COLORS.length],
        x: 0,
        lane: i,
        speed: baseSpeed,
        accel,
        animPhase: seededRandom(i * 31 + 7) * Math.PI * 2,
        finished: false,
        rank: 0,
      });
    }
  }

  startCountdown() {
    if (this.status !== 'ready') return;
    this.status = 'countdown';
    this.countdownRemaining = 3.5; // extra 0.5s for "GO!" display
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

    for (const racer of this.racers) {
      if (racer.finished) continue;

      // Gradual acceleration at start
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

  /** Sorted by current X position (leader first). */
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
    const { width, laneCount } = RACE_CONFIG.track;
    const spacing = width / laneCount;
    return (lane - laneCount / 2 + 0.5) * spacing;
  }
}
