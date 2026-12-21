import { RaceEngine } from '../../game/raceEngine';

type Props = {
  engine: RaceEngine;
};

const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

export function Leaderboard({ engine }: Props) {
  const board = engine.getLeaderboard().slice(0, 10);

  if (engine.status === 'ready') return null;

  return (
    <div className="leaderboard">
      <div className="leaderboard-title">Live Rankings</div>
      <div className="leaderboard-list">
        {board.map((racer, idx) => {
          const pos = idx + 1;
          const medal = MEDAL[pos] ?? null;
          const pct = Math.round((racer.x / 220) * 100);
          return (
            <div
              key={racer.id}
              className={`leaderboard-item ${racer.rank === 1 ? 'leader' : ''}`}
            >
              <span
                className="duck-dot"
                style={{ background: racer.color }}
              />
              <span className="rank">{medal ?? `#${pos}`}</span>
              <span className="duck-name">{racer.name}</span>
              <span className="distance">
                {racer.finished ? '✓ Fin' : `${pct}%`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
