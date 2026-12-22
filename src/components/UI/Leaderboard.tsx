import { RaceEngine } from '../../game/raceEngine';

type Props = {
  engine: RaceEngine;
  winnerCount: number;
};

const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

export function Leaderboard({ engine, winnerCount }: Props) {
  const board = engine.getLeaderboard().slice(0, 10);
  if (engine.status === 'ready') return null;

  return (
    <div className="leaderboard">
      <div className="leaderboard-title">🏆 Xếp hạng</div>
      <div className="leaderboard-list">
        {board.map((racer, idx) => {
          const pos = idx + 1;
          const isWinner = pos <= winnerCount;
          const pct = Math.round((racer.x / RACE_CONFIG_LENGTH) * 100);
          return (
            <div key={racer.id}
              className={`leaderboard-item${isWinner ? ' lb-winner' : ''}`}>
              <span className="duck-dot" style={{ background: racer.color }} />
              <span className="rank">{MEDAL[pos] ?? `#${pos}`}</span>
              <span className="duck-name">{racer.name}</span>
              <span className="distance">
                {racer.finished ? '✓' : `${pct}%`}
              </span>
              {isWinner && <span className="lb-crown">🏆</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// avoid importing raceConfig just for this
const RACE_CONFIG_LENGTH = 220;
