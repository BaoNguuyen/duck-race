import { useState } from 'react';

const DURATION_OPTIONS = [
  { label: '30s', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '3 min', value: 180 },
  { label: 'No limit', value: 0 },
];

const PLACEHOLDER = `Văn An\nBình Ca\nLưu Bị\nTào Tháo`;

type Props = {
  initialNames: string;
  initialDuration: number;
  onStart: (names: string[], duration: number) => void;
};

export function SetupScreen({ initialNames, initialDuration, onStart }: Props) {
  const [raw, setRaw] = useState(initialNames);
  const [duration, setDuration] = useState(initialDuration);

  const names = raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

  const valid = names.length >= 2;

  return (
    <div className="setup-overlay">
      <div className="setup-card">
        {/* Header */}
        <div className="setup-header">
          <span className="setup-duck">🦆</span>
          <div>
            <div className="setup-title">DUCK RACE 3D</div>
            <div className="setup-sub">Waddle. Overtake. Win.</div>
          </div>
        </div>

        {/* Player names */}
        <div className="setup-section">
          <label className="setup-label">
            Danh sách người chơi
            <span className="setup-count">
              {names.length > 0 ? `${names.length} người` : 'tối thiểu 2'}
            </span>
          </label>
          <textarea
            className="setup-textarea"
            placeholder={PLACEHOLDER}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={8}
            spellCheck={false}
          />
          <div className="setup-hint">Mỗi dòng = một người chơi · Tối đa 50</div>
        </div>

        {/* Duration picker */}
        <div className="setup-section">
          <label className="setup-label">Thời gian đua</label>
          <div className="duration-row">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`duration-btn${duration === opt.value ? ' active' : ''}`}
                onClick={() => setDuration(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Preview chips */}
        {names.length > 0 && (
          <div className="setup-preview">
            {names.map((n, i) => (
              <span key={i} className="preview-chip">
                {n}
              </span>
            ))}
          </div>
        )}

        {/* Start */}
        <button
          className="setup-start-btn"
          disabled={!valid}
          onClick={() => onStart(names, duration)}
        >
          🏁 BẮT ĐẦU ĐUA
        </button>

        {!valid && (
          <div className="setup-warn">Nhập ít nhất 2 người chơi để bắt đầu</div>
        )}
      </div>
    </div>
  );
}
