import type { RacerState } from '../../game/raceEngine';

type Props = {
  winner: RacerState;
  onReset: () => void;
};

export function WinnerOverlay({ winner, onReset }: Props) {
  return (
    <div className="winner-overlay">
      <div className="winner-card">
        <div className="winner-emoji">🏆</div>
        <div className="winner-label">WINNER!</div>
        <div
          className="winner-name"
          style={{ color: winner.color }}
        >
          {winner.name}
        </div>
        <div className="winner-sub">Duck #{winner.id + 1} crossed first!</div>
        <button className="btn btn-start winner-btn" onClick={onReset}>
          🔄 Race Again
        </button>
      </div>
    </div>
  );
}
