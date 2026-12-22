import { useEffect } from 'react';
import type { CameraMode } from '../Camera/RaceCamera';

type Props = {
  mode: CameraMode;
  onChange: (m: CameraMode) => void;
};

const MODES: { id: CameraMode; label: string; icon: string; key: string }[] = [
  { id: 'chase',    label: 'Chase',    icon: '🎯', key: '1' },
  { id: 'iso',      label: 'Iso',      icon: '📐', key: '2' },
  { id: 'side',     label: 'Side',     icon: '👁',  key: '3' },
  { id: 'isoback',  label: 'Iso ↺',    icon: '🔄', key: '4' },
  { id: 'overview', label: 'Top',      icon: '🗺',  key: '5' },
  { id: 'finish',   label: 'Finish',   icon: '🏁', key: '6' },
  { id: 'dramatic', label: 'Dramatic', icon: '🎬', key: '7' },
];

export function CameraSelector({ mode, onChange }: Props) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const found = MODES.find((m) => m.key === e.key);
      if (found) onChange(found.id);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onChange]);

  return (
    <div className="cam-selector">
      <div className="cam-selector-title">📷 Camera</div>
      <div className="cam-selector-row">
        {MODES.map((m) => (
          <button
            key={m.id}
            className={`cam-btn${mode === m.id ? ' active' : ''}`}
            onClick={() => onChange(m.id)}
            title={`${m.label} (${m.key})`}
          >
            <span className="cam-icon">{m.icon}</span>
            <span className="cam-label">{m.label}</span>
            <span className="cam-key">{m.key}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
