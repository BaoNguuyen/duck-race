import type { RacerState } from '../../game/raceEngine';

type Props = {
  winner: RacerState;
  /** Return to setup screen */
  onReset: () => void;
  /** Replay with the same config */
  onRaceAgain: () => void;
};

export function WinnerOverlay({ winner, onReset, onRaceAgain }: Props) {
  return (
    <div className="winner-overlay">
      <div className="winner-card">
        <div className="winner-emoji">🏆</div>
        <div className="winner-label">CHIẾN THẮNG!</div>
        <div className="winner-name" style={{ color: winner.color }}>
          {winner.name}
        </div>
        <div className="winner-sub">về đích đầu tiên 🦆</div>
        <div className="winner-actions">
          <button className="btn btn-start winner-btn" onClick={onRaceAgain}>
            🔄 Đua lại
          </button>
          <button className="btn btn-reset winner-btn-sec" onClick={onReset}>
            ✏️ Đổi người chơi
          </button>
        </div>
      </div>
    </div>
  );
}
