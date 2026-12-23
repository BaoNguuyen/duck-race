import type { ReactNode } from 'react';
import type { RacerState } from '../../game/raceEngine';

type Props = {
  leaderboard: RacerState[];
  winnerCount: number;
  eliminate: boolean;
  onReset: () => void;
  onRaceAgain: () => void;
  onNextRound: (remainingNames: string[]) => void;
  /** Chế độ online: thay toàn bộ cụm nút bằng actions riêng. */
  customActions?: ReactNode;
};

const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

export function WinnerOverlay({ leaderboard, winnerCount, eliminate, onReset, onRaceAgain, onNextRound, customActions }: Props) {
  const winners  = leaderboard.slice(0, winnerCount);
  const losers   = leaderboard.slice(winnerCount);

  return (
    <div className="winner-overlay">
      <div className="winner-card">

        <div className="winner-emoji">🏆</div>
        <div className="winner-label">KẾT QUẢ CUỘC ĐUA</div>

        {/* Winners */}
        <div className="podium-row">
          {winners.map((r, i) => (
            <div key={r.id} className={`podium-item podium-${Math.min(i+1,3)}`}>
              <span className="podium-medal">{MEDAL[i+1] ?? `#${i+1}`}</span>
              <span className="podium-dot" style={{ background: r.color }} />
              <span className="podium-name">{r.name}</span>
            </div>
          ))}
        </div>

        {/* Losers (nếu có) */}
        {losers.length > 0 && (
          <>
            <div className="winner-divider" />
            <div className="loser-label">Những người còn lại</div>
            <div className="loser-list">
              {losers.map((r, i) => (
                <div key={r.id} className="loser-item">
                  <span className="loser-rank">#{winnerCount + i + 1}</span>
                  <span className="round-dot" style={{ background: r.color }} />
                  <span>{r.name}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="winner-divider" />

        {/* Actions */}
        {customActions ?? (
        <div className="winner-actions">
          <button className="btn btn-start winner-btn" onClick={onRaceAgain}>
            🔄 Đua lại
          </button>

          {eliminate && losers.length >= 1 && (
            <button className="btn winner-btn-next"
              onClick={() => onNextRound(losers.map(r => r.name))}>
              ▶ Vòng sau ({losers.length} người)
            </button>
          )}

          <button className="btn winner-btn-sec" onClick={onReset}>
            ✏️ Đổi người chơi
          </button>
        </div>
        )}

      </div>
    </div>
  );
}
