import { RACE_CONFIG } from './raceConfig';

export const LANE_WIDTH = 1.2;

export type RacerState = {
  id: number;
  name: string;
  color: string;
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
   NARRATIVE SCRIPTING
   
   Trước khi đua, hệ thống viết "kịch bản" cho mỗi con vịt:
   - Track chia thành N checkpoint (mỗi 10% một checkpoint)
   - Mỗi checkpoint assign một target rank cho mỗi vịt
   - Rank thay đổi nhiều ở giữa, lock về final order ở 85%+
   - Đảm bảo: luôn có con leo từ cuối lên top, luôn có con
     dẫn đầu bị vượt ít nhất 1 lần
───────────────────────────────────────────────────────────── */

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function seededRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

/** Build a list of rank-orders at each 10% checkpoint (11 total: 0%…100%) */
function buildScript(n: number, winnerCount: number): number[][] {
  const rand = seededRng(Math.floor(Math.random() * 2 ** 30));
  const CHECKPOINTS = 11; // 0%, 10%, 20%, ..., 100%

  // Final order (checkpoint 10 = 100%)
  const finalOrder = shuffle(Array.from({ length: n }, (_, i) => i), rand);

  // script[cp][i] = duck index at rank i at checkpoint cp
  const script: number[][] = Array.from({ length: CHECKPOINTS }, () => []);

  // Start: random scramble
  script[0] = shuffle(Array.from({ length: n }, (_, i) => i), rand);

  // Mid checkpoints: interpolate with heavy shuffling
  for (let cp = 1; cp < CHECKPOINTS - 1; cp++) {
    const progress = cp / (CHECKPOINTS - 1); // 0→1

    if (progress < 0.5) {
      // First half: very chaotic, ignore final order
      script[cp] = shuffle([...script[cp - 1]], rand);
    } else if (progress < 0.85) {
      // Second half: start nudging toward final order
      const prev = script[cp - 1];
      const mixed: number[] = [];
      for (let rank = 0; rank < n; rank++) {
        const finalRank = finalOrder.indexOf(finalOrder[rank]);
        // 40% chance to pull toward final
        if (rand() < 0.4) {
          mixed.push(finalOrder[rank]);
        } else {
          mixed.push(prev[rank]);
        }
      }
      // Deduplicate (keep first occurrence)
      const seen = new Set<number>();
      const remaining = finalOrder.filter(d => true);
      const deduped: number[] = [];
      for (const d of mixed) {
        if (!seen.has(d)) { seen.add(d); deduped.push(d); }
      }
      for (const d of finalOrder) {
        if (!seen.has(d)) { seen.add(d); deduped.push(d); }
      }
      script[cp] = deduped.slice(0, n);
    } else {
      // Last 15%: lock to final order
      script[cp] = [...finalOrder];
    }
  }
  script[CHECKPOINTS - 1] = [...finalOrder];

  // DRAMA GUARANTEE: ensure the last-place starter overtakes at least once
  // Pick a random duck that starts last → force it to rank 1-3 at checkpoint 4-6
  const lastStarter = script[0][n - 1];
  const dramaCP = 4 + Math.floor(rand() * 3); // checkpoint 4,5, or 6
  const dramaRank = Math.floor(rand() * Math.min(3, n)); // rank 0,1,2
  if (script[dramaCP] && dramaCP < CHECKPOINTS - 2) {
    const cur = script[dramaCP].indexOf(lastStarter);
    if (cur !== -1) {
      script[dramaCP].splice(cur, 1);
      script[dramaCP].splice(dramaRank, 0, lastStarter);
    }
  }

  return script;
}

/* ─────────────────────────────────────────────────────────────
   RACE ENGINE
───────────────────────────────────────────────────────────── */

type DuckInternal = {
  /** Target X position driven by narrative script */
  targetX: number;
  /** Current smoothed speed */
  spd: number;
  /** Small noise offset for organic movement */
  noisePhase: number;
  noiseSpeed: number;
};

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
  /** script[checkpoint][rank] = duck id */
  private script: number[][] = [];
  private trackLen = RACE_CONFIG.track.length;

  get timeRemaining() {
    if (this.raceDuration <= 0) return Infinity;
    return Math.max(0, this.raceDuration - this.time);
  }

  constructor(public names: string[], raceDuration = 0, winnerCount = 1) {
    this.raceDuration = raceDuration;
    this.winnerCount = Math.max(1, Math.min(winnerCount, Math.max(1, names.length - 1)));
    this._build();
  }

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
      x: 0, lane: i, speed: 0,
      animPhase: Math.random() * Math.PI * 2,
      finished: false, rank: 0,
    }));

    this.script = buildScript(n, this.winnerCount);

    this.internals = this.racers.map(() => ({
      targetX: 0,
      spd: 0,
      noisePhase: Math.random() * Math.PI * 2,
      noiseSpeed: 0.8 + Math.random() * 0.8,
    }));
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

    // ── Estimate race progress (0→1) based on the leader ──
    const maxX = Math.max(...this.racers.map(r => r.x));
    const raceProgress = Math.min(1, maxX / this.trackLen);

    // ── Which checkpoint are we between? ──
    const cpFloat = raceProgress * 10; // 0→10
    const cpLo = Math.min(9, Math.floor(cpFloat));
    const cpHi = Math.min(10, cpLo + 1);
    const cpT = cpFloat - cpLo; // interpolation factor 0→1

    // ── Compute target X for each duck from script ──
    for (let i = 0; i < n; i++) {
      const s = this.internals[i];
      const r = this.racers[i];
      if (r.finished) continue;

      // Find this duck's rank at lo and hi checkpoint
      const rankLo = this.script[cpLo].indexOf(i);
      const rankHi = this.script[cpHi].indexOf(i);

      // Convert rank → target X
      // rank 0 = leader = furthest ahead
      // We spread ranks evenly over 80% of the visible pack range
      const packFront = Math.min(this.trackLen * 0.98, maxX + 2);
      const packSpread = Math.max(8, Math.min(40, packFront * 0.35));

      const xLo = packFront - (rankLo / Math.max(1, n - 1)) * packSpread;
      const xHi = packFront - (rankHi / Math.max(1, n - 1)) * packSpread;
      const narrativeX = xLo + (xHi - xLo) * cpT;

      // Clamp to track
      s.targetX = Math.max(0, Math.min(this.trackLen, narrativeX));

      // ── Organic noise on top (small wobble so movement isn't robotic) ──
      s.noisePhase += d * s.noiseSpeed;
      const noise = Math.sin(s.noisePhase) * 0.6 + Math.sin(s.noisePhase * 2.3) * 0.3;

      // ── Drive toward targetX with spring ──
      const diff = (s.targetX + noise) - r.x;

      // Speed = how fast we need to close the gap
      // Add base speed so ducks always move forward
      const baseSpeed = 8 + Math.sin(s.noisePhase * 0.5) * 2;
      const springSpeed = diff * 4.5; // proportional pull
      const targetSpd = baseSpeed + springSpeed;

      // Warmup
      const warmup = Math.min(1, this.time / 1.5);
      const clampedSpd = Math.max(2, Math.min(22, targetSpd)) * warmup;

      s.spd += (clampedSpd - s.spd) * (1 - Math.exp(-d / 0.25));
      r.speed = Math.max(0, s.spd);

      r.x = Math.max(r.x, r.x + s.spd * d); // never go backward
      r.animPhase += d * 6;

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
    // Respect final script order
    const finalOrder = this.script[10];
    const unfinished = this.racers.filter(r => !r.finished);
    // Sort by final script rank
    unfinished.sort((a, b) => finalOrder.indexOf(a.id) - finalOrder.indexOf(b.id));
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
