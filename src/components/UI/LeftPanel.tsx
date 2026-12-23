import { useState } from 'react';
import type { RaceEngine } from '../../game/raceEngine';
import type { GaitParams } from '../../game/duckMovement';
import { BGM_TRACKS, type BgmTrackId } from '../../game/audioManager';
import { SkinPanel } from './SkinPanel';
import {
  loadSkin, saveSkin, randomSkin,
  type DuckSkin,
} from '../../game/skins';

const DURATION_OPTIONS = [
  { label: '30s',   value: 30  },
  { label: '1 min', value: 60  },
  { label: '2 min', value: 120 },
  { label: '3 min', value: 180 },
  { label: '∞',     value: 0   },
];

const GAIT_SLIDERS: Array<{ key: keyof GaitParams; label: string; icon: string; min: number; max: number }> = [
  { key: 'sway',  label: 'Lắc mông',    icon: '🍑', min: 0,   max: 3   },
  { key: 'bob',   label: 'Nhún thân',   icon: '🫧', min: 0,   max: 3   },
  { key: 'wing',  label: 'Vẫy cánh',   icon: '🪽', min: 0,   max: 3   },
  { key: 'speed', label: 'Tốc độ bước', icon: '👟', min: 0.3, max: 2.5 },
];

function DuckTuning({ params, onChange }: { params: GaitParams; onChange: (p: GaitParams) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lp-tuning">
      <button className="lp-tuning-toggle" onClick={() => setOpen(o => !o)}>
        <span>🦆 Tinh chỉnh vịt</span>
        <span className="lp-tuning-arrow">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="lp-tuning-body">
          {GAIT_SLIDERS.map(sl => (
            <label className="lp-slider" key={sl.key}>
              <span className="lp-slider-label">
                <span>{sl.icon} {sl.label}</span>
                <b>{params[sl.key].toFixed(2)}</b>
              </span>
              <input type="range" min={sl.min} max={sl.max} step={0.05}
                value={params[sl.key]}
                onChange={e => onChange({ ...params, [sl.key]: Number(e.target.value) })}
              />
            </label>
          ))}
          <button className="lp-reset-tuning"
            onClick={() => onChange({ sway: 1.75, bob: 0.40, wing: 0.45, speed: 1.90 })}>
            ↺ Reset
          </button>
        </div>
      )}
    </div>
  );
}

function fmt(sec: number) {
  if (!isFinite(sec)) return '∞';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

/* ── Nhạc nền: chọn bài + mute ────────────────────────────── */

function MusicDock({
  track, onTrack, muted, onMute,
}: {
  track: BgmTrackId;
  onTrack: (id: BgmTrackId) => void;
  muted: boolean;
  onMute: (m: boolean) => void;
}) {
  return (
    <div className="lp-section lp-music">
      <div className="lp-label">🎵 Nhạc nền</div>
      <div className="lp-music-row">
        {BGM_TRACKS.map(t => (
          <button key={t.id}
            className={`lp-dur-btn lp-music-btn${track === t.id ? ' active' : ''}`}
            onClick={() => onTrack(t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
        <button className="lp-dur-btn lp-music-btn"
          onClick={() => onMute(!muted)}>
          {muted ? '🔇 Tắt' : '🔊 Bật'}
        </button>
      </div>
    </div>
  );
}

/* ── Setup pane ───────────────────────────────────────────── */

type SetupProps = {
  initialNames: string;
  initialDuration: number;
  initialWinnerCount: number;
  initialEliminate: boolean;
  gaitParams: GaitParams;
  onGaitChange: (p: GaitParams) => void;
  onStart: (names: string[], duration: number, winnerCount: number, eliminate: boolean) => void;
  onOnline?: () => void;
  bgmTrack: BgmTrackId;
  onBgmTrack: (id: BgmTrackId) => void;
  bgmMuted: boolean;
  onBgmMute: (m: boolean) => void;
};

export function SetupPanel({
  initialNames, initialDuration, initialWinnerCount, initialEliminate,
  gaitParams, onGaitChange, onStart, onOnline,
  bgmTrack, onBgmTrack, bgmMuted, onBgmMute,
}: SetupProps) {
  const [raw,          setRaw]          = useState(initialNames);
  const [duration,     setDuration]     = useState(initialDuration);
  const [winnerCount,  setWinnerCount]  = useState(initialWinnerCount);
  const [eliminate,    setEliminate]    = useState(initialEliminate);
  const [skinOpen,     setSkinOpen]     = useState(false);
  const [editIdx,      setEditIdx]      = useState(0);
  const [editSkin,     setEditSkin]     = useState<DuckSkin>(() => randomSkin());

  const names = raw.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 50);
  const valid = names.length >= 2;
  const maxWinners = Math.max(1, names.length - 1);
  const safeWinners = Math.min(winnerCount, maxWinners);

  const selectPlayer = (i: number) => {
    setEditIdx(i);
    const n = names[i];
    setEditSkin(n ? (loadSkin(n) ?? randomSkin()) : randomSkin());
  };
  const changeSkin = (s: DuckSkin) => {
    setEditSkin(s);
    const n = names[editIdx];
    if (n) saveSkin(n, s);
  };

  return (
    <div className="left-panel">
      <div className="lp-logo">
        <span className="lp-duck">🦆</span>
        <div>
          <div className="lp-title">DUCK RACE</div>
          <div className="lp-sub">Waddle · Overtake · Win</div>
        </div>
      </div>

      {/* Người chơi */}
      <div className="lp-section">
        <div className="lp-label">
          Người chơi
          <span className="lp-count">{names.length > 0 ? `${names.length}` : '≥ 2'}</span>
        </div>
        <textarea className="lp-textarea"
          placeholder={'Văn An\nBình Ca\nLưu Bị\nTào Tháo'}
          value={raw} onChange={e => setRaw(e.target.value)}
          rows={6} spellCheck={false}
        />
        <div className="lp-hint">Mỗi dòng = 1 người · tối đa 50</div>
      </div>

      {/* Thời gian */}
      <div className="lp-section">
        <div className="lp-label">Thời gian</div>
        <div className="lp-dur-row">
          {DURATION_OPTIONS.map(opt => (
            <button key={opt.value}
              className={`lp-dur-btn${duration === opt.value ? ' active' : ''}`}
              onClick={() => setDuration(opt.value)}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Số người thắng */}
      <div className="lp-section">
        <div className="lp-label">
          Số người thắng
          <span className="lp-count">{safeWinners}/{names.length}</span>
        </div>
        <div className="lp-winner-row">
          <button className="lp-wbtn" disabled={safeWinners <= 1}
            onClick={() => setWinnerCount(w => Math.max(1, w - 1))}>−</button>
          <span className="lp-wnum">{safeWinners}</span>
          <button className="lp-wbtn" disabled={safeWinners >= maxWinners}
            onClick={() => setWinnerCount(w => Math.min(maxWinners, w + 1))}>+</button>
        </div>

        {/* Loại vòng sau */}
        <label className="lp-elim-toggle">
          <div className={`lp-elim-check${eliminate ? ' checked' : ''}`}
            onClick={() => setEliminate(e => !e)}>
            {eliminate && '✓'}
          </div>
          <span>Loại {safeWinners} người thắng sang vòng sau</span>
        </label>
        {eliminate && names.length >= 2 && (
          <div className="lp-elim-hint">
            Vòng sau còn <b>{names.length - safeWinners}</b> người
          </div>
        )}
      </div>

      {/* Skin vịt */}
      <div className="lp-tuning">
        <button className="lp-tuning-toggle" onClick={() => setSkinOpen(o => !o)}>
          <span>🎨 Skin vịt</span>
          <span className="lp-tuning-arrow">{skinOpen ? '▲' : '▼'}</span>
        </button>
        {skinOpen && names.length > 0 && (
          <div className="lp-tuning-body">
            <div className="skin-player-row">
              {names.slice(0, 12).map((n, i) => (
                <button key={i}
                  className={`skin-player-chip${editIdx === i ? ' active' : ''}`}
                  onClick={() => selectPlayer(i)}>
                  {n}
                </button>
              ))}
              {names.length > 12 && <span className="lp-hint">+{names.length - 12} người khác</span>}
            </div>
            <div className="skin-editor-head">
              <span className="skin-editor-name">{names[editIdx] ?? '—'}</span>
              <button className="lp-reset-tuning"
                onClick={() => {
                  const s = randomSkin();
                  setEditSkin(s);
                  const n = names[editIdx];
                  if (n) saveSkin(n, s);
                }}>
                🎲 Ngẫu nhiên
              </button>
            </div>
            <SkinPanel skin={editSkin} onChange={changeSkin} />
            <div className="lp-hint">Skin lưu theo tên — lần sau vào lại vẫn của bạn</div>
          </div>
        )}
        {skinOpen && names.length === 0 && (
          <div className="lp-tuning-body"><div className="lp-hint">Nhập tên người chơi trước</div></div>
        )}
      </div>

      <button className="lp-start-btn" disabled={!valid}
        onClick={() => onStart(names, duration, safeWinners, eliminate)}>
        🏁 BẮT ĐẦU ĐUA
      </button>
      {onOnline && (
        <button className="btn btn-reset lp-btn-full" style={{ marginTop: 8 }} onClick={onOnline}>
          🌐 CHƠI ONLINE
        </button>
      )}
      {!valid && <div className="lp-warn">Nhập ít nhất 2 người</div>}

      <MusicDock track={bgmTrack} onTrack={onBgmTrack} muted={bgmMuted} onMute={onBgmMute} />
      <DuckTuning params={gaitParams} onChange={onGaitChange} />
    </div>
  );
}

/* ── In-race pane ─────────────────────────────────────────── */

type RaceProps = {
  engine: RaceEngine;
  winnerCount: number;
  eliminate: boolean;
  gaitParams: GaitParams;
  onGaitChange: (p: GaitParams) => void;
  onPause: () => void;
  onReset: () => void;
  bgmTrack: BgmTrackId;
  onBgmTrack: (id: BgmTrackId) => void;
  bgmMuted: boolean;
  onBgmMute: (m: boolean) => void;
  /** Chế độ online: ẩn nút ĐẶT LẠI (reset local sẽ lệch sync với phòng). */
  hideReset?: boolean;
};

export function RacePanel({ engine, winnerCount, eliminate, gaitParams, onGaitChange, onPause, onReset, bgmTrack, onBgmTrack, bgmMuted, onBgmMute, hideReset }: RaceProps) {
  const { status } = engine;
  const canPause = status === 'running' || status === 'paused';
  const isActive = status === 'running' || status === 'paused' || status === 'countdown';

  return (
    <div className="left-panel">
      <div className="lp-logo">
        <span className="lp-duck">🦆</span>
        <div>
          <div className="lp-title">DUCK RACE</div>
          <div className="lp-sub">Waddle · Overtake · Win</div>
        </div>
      </div>

      {/* Timer */}
      {isActive && (
        <div className="lp-timer">
          <span className="lp-timer-label">⏱ Thời gian</span>
          <span className="lp-timer-val">{fmt(engine.timeRemaining)}</span>
        </div>
      )}

      {/* Config badge */}
      <div className="lp-race-info">
        <span className="lp-info-badge">
          🏆 {winnerCount} người thắng
        </span>
        {eliminate && (
          <span className="lp-info-badge elim">
            ✂️ Loại vòng sau
          </span>
        )}
      </div>

      {/* Racer list */}
      <div className="lp-racer-list">
        {engine.racers.map(r => (
          <div key={r.id} className="lp-racer-row">
            <span className="lp-racer-dot" style={{ background: r.color }} />
            <span className="lp-racer-name">{r.name}</span>
          </div>
        ))}
      </div>

      <div className="lp-btn-col">
        {canPause && (
          <button className="btn btn-pause lp-btn-full" onClick={onPause}>
            {status === 'paused' ? '▶ TIẾP TỤC' : '⏸ TẠM DỪNG'}
          </button>
        )}
        {!hideReset && (
          <button className="btn btn-reset lp-btn-full" onClick={onReset}>
            🔄 ĐẶT LẠI
          </button>
        )}
      </div>

      <MusicDock track={bgmTrack} onTrack={onBgmTrack} muted={bgmMuted} onMute={onBgmMute} />
      <DuckTuning params={gaitParams} onChange={onGaitChange} />

      {/* Countdown overlay */}
      {status === 'countdown' && (() => {
        const r = engine.countdownRemaining;
        const text = r > 3 ? '3' : r > 2 ? '2' : r > 1 ? '1' : 'GO!';
        return <div className={`countdown${text === 'GO!' ? ' go' : ''}`}>{text}</div>;
      })()}
    </div>
  );
}
