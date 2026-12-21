import { RaceEngine } from '../../game/raceEngine';

type Props = {
  engine: RaceEngine;
  onPause: () => void;
  onReset: () => void;
};

function fmt(sec: number) {
  if (!isFinite(sec)) return '∞';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

export function RaceControls({ engine, onPause, onReset }: Props) {
  const { status } = engine;
  const canPause = status === 'running' || status === 'paused';

  return (
    <div className="race-controls">
      {/* Timer */}
      {(status === 'running' || status === 'paused') && (
        <div className="race-timer">
          <span className="timer-icon">⏱</span>
          <span className="timer-val">{fmt(engine.timeRemaining)}</span>
        </div>
      )}

      <div className="btn-row">
        {canPause && (
          <button className="btn btn-pause" onClick={onPause}>
            {status === 'paused' ? '▶ TIẾP TỤC' : '⏸ TẠM DỪNG'}
          </button>
        )}
        <button className="btn btn-reset" onClick={onReset}>
          🔄 RESET
        </button>
      </div>

      {/* Countdown overlay */}
      {status === 'countdown' && (() => {
        const r = engine.countdownRemaining;
        const text = r > 3 ? '3' : r > 2 ? '2' : r > 1 ? '1' : 'GO!';
        return (
          <div className={`countdown${text === 'GO!' ? ' go' : ''}`}>{text}</div>
        );
      })()}
    </div>
  );
}
