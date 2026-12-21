import type { GaitParams, GaitState } from '../../game/duckMovement';

type Props = {
  state: GaitState;
  onState: (s: GaitState) => void;
  params: GaitParams;
  onParams: (p: GaitParams) => void;
};

const STATES: Array<{ id: GaitState; label: string; icon: string }> = [
  { id: 'idle', label: 'Idle', icon: '🧘' },
  { id: 'walk', label: 'Walk', icon: '🚶' },
  { id: 'run', label: 'Run', icon: '🏃' },
  { id: 'finish', label: 'Finish', icon: '🏆' },
];

const SLIDERS: Array<{ key: keyof GaitParams; label: string; min: number; max: number }> = [
  { key: 'sway', label: 'Hip / butt sway', min: 0, max: 2 },
  { key: 'bob', label: 'Body bounce', min: 0, max: 2 },
  { key: 'wing', label: 'Wing flap', min: 0, max: 2 },
  { key: 'speed', label: 'Stride speed', min: 0.4, max: 2.2 },
];

/** Live tuning dock for the waddle. Values map 1:1 onto DuckMovement. */
export function GaitControls({ state, onState, params, onParams }: Props) {
  return (
    <div className="dock">
      <div className="dock-title">
        <span>Phase 2 · Waddle Lab</span>
        <span className="dock-sub">tune it live</span>
      </div>

      <div className="state-row">
        {STATES.map((s) => (
          <button
            key={s.id}
            className={`btn state-btn ${state === s.id ? 'active' : ''}`}
            onClick={() => onState(s.id)}
          >
            <span className="btn-icon">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>

      {SLIDERS.map((sl) => (
        <label className="slider" key={sl.key}>
          <span className="slider-label">
            {sl.label}
            <b>{params[sl.key].toFixed(2)}</b>
          </span>
          <input
            type="range"
            min={sl.min}
            max={sl.max}
            step={0.05}
            value={params[sl.key]}
            onChange={(e) =>
              onParams({ ...params, [sl.key]: Number(e.target.value) })
            }
          />
        </label>
      ))}
    </div>
  );
}
