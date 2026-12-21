import { RaceEngine } from '../../game/raceEngine';
import { RACE_CONFIG } from '../../game/raceConfig';

type Props = {
  engine: RaceEngine;
  duckCount: number;
  onDuckCountChange: (n: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
};

export function RaceControls({
  engine,
  duckCount,
  onDuckCountChange,
  onStart,
  onPause,
  onReset,
}: Props) {
  const { status } = engine;
  const canStart = status === 'ready';
  const canPause = status === 'running' || status === 'paused';
  const canReset = status !== 'ready';
  const isSetup = status === 'ready';

  return (
    <div className="race-controls">
      <div className="control-title">🏁 Race Setup</div>

      {isSetup && (
        <label className="slider">
          <span className="slider-label">
            Ducks
            <b>{duckCount}</b>
          </span>
          <input
            type="range"
            min={RACE_CONFIG.race.duckCountMin}
            max={RACE_CONFIG.race.duckCountMax}
            step={1}
            value={duckCount}
            onChange={(e) => onDuckCountChange(Number(e.target.value))}
          />
        </label>
      )}

      <div className="btn-row">
        {canStart && (
          <button className="btn btn-start" onClick={onStart}>
            🏁 START RACE
          </button>
        )}

        {canPause && (
          <button className="btn btn-pause" onClick={onPause}>
            {status === 'paused' ? '▶ RESUME' : '⏸ PAUSE'}
          </button>
        )}

        {canReset && (
          <button className="btn btn-reset" onClick={onReset}>
            🔄 RESET
          </button>
        )}
      </div>

      {status === 'countdown' && (() => {
        const r = engine.countdownRemaining;
        const text = r > 3 ? '3' : r > 2 ? '2' : r > 1 ? '1' : 'GO!';
        return (
          <div className={`countdown${text === 'GO!' ? ' go' : ''}`}>
            {text}
          </div>
        );
      })()}
    </div>
  );
}
