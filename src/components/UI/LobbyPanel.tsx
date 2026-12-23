import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { createRoomClient, type RoomClient } from '../../game/net/RoomClient';
import type { RaceStartConfig, RoomState } from '../../game/net/protocol';
import { saveSkin, randomSkin, type DuckSkin } from '../../game/skins';
import { SkinPanel } from './SkinPanel';

const DURATIONS = [
  { label: '30s', value: 30 }, { label: '1 min', value: 60 },
  { label: '2 min', value: 120 }, { label: '3 min', value: 180 }, { label: '∞', value: 0 },
];

type Props = {
  onRaceStart: (cfg: RaceStartConfig) => void;
  onExit: () => void; // rời hẳn chế độ online
  onClient?: (c: RoomClient | null) => void; // báo client lên App
  onRoom?: (s: RoomState | null) => void;   // báo room state lên App
};

/** Panel sảnh online: tạo/vào phòng, QR, danh sách người chơi, sẵn sàng, admin start. */
export function LobbyPanel({ onRaceStart, onExit, onClient, onRoom }: Props) {
  const [name, setName]       = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [skin, setSkin]       = useState<DuckSkin>(() => randomSkin());
  const [room, setRoom]       = useState<RoomState | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [busy, setBusy]       = useState(false);
  const [qr, setQr]           = useState<string | null>(null);
  const [copied, setCopied]   = useState(false);
  const [duration, setDuration] = useState(60);
  const [winnerCount, setWinnerCount] = useState(1);
  const [eliminate, setEliminate] = useState(false);
  const [skinOpen, setSkinOpen] = useState(false);
  const clientRef = useRef<RoomClient | null>(null);

  // Prefill mã phòng từ URL ?room=CODE (người chơi quét QR mở link)
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('room');
    if (m) setJoinCode(m); // roomId case-sensitive — giữ nguyên
  }, []);

  // Tạo QR khi đã có mã phòng
  useEffect(() => {
    if (!room?.code) { setQr(null); return; }
    const url = `${window.location.origin}/?room=${room.code}`;
    QRCode.toDataURL(url, { width: 160, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [room?.code]);

  const ensureClient = (): RoomClient => {
    if (!clientRef.current) {
      clientRef.current = createRoomClient({
        onRoomState: (s) => {
          setRoom(s);
          onRoom?.(s);
          // Về lobby sau khi đua xong (admin bấm reset → cả phòng nhận state)
          if (s.phase === 'lobby') setBusy(false);
        },
        onRaceStart: (cfg) => onRaceStart(cfg),
        onError: (m) => { setError(m); setBusy(false); },
        onClose: () => {
          clientRef.current = null;
          onClient?.(null);
          onRoom?.(null);
          setRoom(null);
          setBusy(false);
          onExit();
        },
      });
      onClient?.(clientRef.current);
    }
    return clientRef.current;
  };

  const doCreate = () => {
    if (!name.trim() || busy) return;
    setBusy(true); setError(null);
    saveSkin(name.trim(), skin);
    ensureClient().createRoom(name.trim(), skin);
  };

  const doJoin = () => {
    const code = joinCode.trim().replace(/[^A-Za-z0-9_-]/g, ''); // roomId: chữ/số/-/_, case-sensitive
    if (!name.trim() || !code || busy) return;
    setBusy(true); setError(null);
    saveSkin(name.trim(), skin);
    ensureClient().joinRoom(code, name.trim(), skin);
  };

  const myId = clientRef.current?.myId() ?? null;
  const isAdmin = !!room && room.adminId !== null && room.adminId === myId;
  const myPlayer = room?.players.find(p => p.id === myId);
  // Admin không chơi — chỉ tính người chơi thường
  const racers = room ? room.players.filter(p => !p.isAdmin) : [];
  const playerCount = racers.length;
  const allReady = playerCount >= 2 && racers.every(p => p.ready);

  const leave = () => {
    clientRef.current?.leave();
    clientRef.current = null;
    setRoom(null);
    onExit();
  };

  /* ── Trong phòng ─────────────────────────────────────── */
  if (room) {
    return (
      <div className="left-panel">
        <div className="lp-logo">
          <span className="lp-duck">🌐</span>
          <div>
            <div className="lp-title">PHÒNG {room.code}</div>
            <div className="lp-sub">{playerCount} người chơi{room.players.length > playerCount ? ' · 1 quản lý' : ''}</div>
          </div>
        </div>

        {qr && <img className="room-qr" src={qr} alt="QR mời vào phòng" />}
        <div className="room-code-box">
          <span className="room-code-label">MÃ PHÒNG</span>
          <span className="room-code-value">{room.code}</span>
          <button
            className="room-code-copy"
            onClick={() => { navigator.clipboard?.writeText(room.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          >{copied ? '✓ Đã copy' : '📋 Copy'}</button>
        </div>
        <div className="lp-hint">Quét QR hoặc nhập mã phòng để mời bạn bè</div>

        <div className="lp-racer-list">
          {room.players.map(p => (
            <div key={p.id} className="lp-racer-row">
              <span className="lp-racer-dot" style={{ background: p.skin.tailColor }} />
              <span className="lp-racer-name">
                {p.isAdmin ? '👑 ' : ''}{p.name}
                {p.id === myPlayer?.id ? ' (bạn)' : ''}
              </span>
              {p.isAdmin ? (
                <span className="room-ready admin">QUẢN LÝ</span>
              ) : (
                <span className={`room-ready${p.ready ? ' on' : ''}`}>
                  {p.ready ? '✓ Sẵn sàng' : '… chờ'}
                </span>
              )}
            </div>
          ))}
        </div>

        {isAdmin ? (
          <div className="lp-hint" style={{ textAlign: 'center' }}>
            👑 Bạn là quản lý phòng — không tham gia đua, chỉ bắt đầu khi mọi người sẵn sàng
          </div>
        ) : myPlayer?.ready ? (
          <button className="lp-start-btn" onClick={() => clientRef.current?.setReady(false)}>
            ✓ ĐÃ SẴN SÀNG — BỎ CHỌN
          </button>
        ) : (
          <button className="lp-start-btn" onClick={() => clientRef.current?.setReady(true)}>
            ✅ SẴN SÀNG
          </button>
        )}

        {isAdmin && (
          <div className="lp-section">
            <div className="lp-label">⚙️ Tuỳ chọn đua (admin)</div>
            <div className="lp-dur-row">
              {DURATIONS.map(o => (
                <button key={o.value}
                  className={`lp-dur-btn${duration === o.value ? ' active' : ''}`}
                  onClick={() => setDuration(o.value)}>{o.label}</button>
              ))}
            </div>
            <div className="lp-winner-row" style={{ marginTop: 8 }}>
              <button className="lp-wbtn" disabled={winnerCount <= 1}
                onClick={() => setWinnerCount(w => Math.max(1, w - 1))}>−</button>
              <span className="lp-wnum">{winnerCount}</span>
              <button className="lp-wbtn" disabled={winnerCount >= Math.max(1, playerCount - 1)}
                onClick={() => setWinnerCount(w => Math.min(Math.max(1, playerCount - 1), w + 1))}>+</button>
              <span className="lp-hint" style={{ marginLeft: 8 }}>người thắng</span>
            </div>
            <label className="lp-elim-toggle" style={{ marginTop: 8 }}>
              <div className={`lp-elim-check${eliminate ? ' checked' : ''}`}
                onClick={() => setEliminate(e => !e)}>{eliminate && '✓'}</div>
              <span>Loại người thắng sang vòng sau</span>
            </label>
            <button className="lp-start-btn" style={{ marginTop: 10 }}
              disabled={playerCount < 2 || !allReady}
              onClick={() => clientRef.current?.startRace(duration, winnerCount, eliminate)}>
              🏁 BẮT ĐẦU ({playerCount} vịt)
            </button>
            {playerCount < 2 && <div className="lp-warn">Cần ít nhất 2 người chơi…</div>}
            {playerCount >= 2 && !allReady && <div className="lp-warn">Chờ mọi người sẵn sàng…</div>}
          </div>
        )}

        <button className="btn btn-reset lp-btn-full" style={{ marginTop: 8 }} onClick={leave}>
          🚪 Rời phòng
        </button>
        {error && <div className="lp-warn">{error}</div>}
      </div>
    );
  }

  /* ── Màn chọn tạo/vào phòng ───────────────────────────── */
  return (
    <div className="left-panel">
      <div className="lp-logo">
        <span className="lp-duck">🌐</span>
        <div>
          <div className="lp-title">CHƠI ONLINE</div>
          <div className="lp-sub">Tạo phòng · mời bạn bè · đua cùng</div>
        </div>
      </div>

      <div className="lp-section">
        <div className="lp-label">Tên của bạn</div>
        <input className="lp-textarea" style={{ height: 40, resize: 'none' }}
          placeholder="Nhập tên…" value={name}
          onChange={e => setName(e.target.value)} maxLength={20} />
      </div>

      <div className="lp-tuning">
        <button className="lp-tuning-toggle" onClick={() => setSkinOpen(o => !o)}>
          <span>🎨 Skin của bạn {skinOpen ? '▲' : '▼'}</span>
        </button>
        {skinOpen && (
          <div className="lp-tuning-body">
            <SkinPanel skin={skin} onChange={s => { setSkin(s); if (name.trim()) saveSkin(name.trim(), s); }} />
          </div>
        )}
      </div>

      <button className="lp-start-btn" disabled={!name.trim() || busy} onClick={doCreate}>
        🏠 TẠO PHÒNG
      </button>
      <div className="lp-hint" style={{ textAlign: 'center' }}>
        Người tạo phòng sẽ làm <b>quản lý</b> — không điều khiển vịt
      </div>

      <div className="lp-section" style={{ marginTop: 6 }}>
        <div className="lp-label">Hoặc vào phòng có sẵn</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="lp-textarea" style={{ height: 40, flex: 1, resize: 'none' }}
            placeholder="MÃ PHÒNG" value={joinCode}
            onChange={e => setJoinCode(e.target.value)} maxLength={24} />
          <button className="lp-dur-btn" style={{ alignSelf: 'stretch' }}
            disabled={!name.trim() || !joinCode.trim() || busy} onClick={doJoin}>
            VÀO
          </button>
        </div>
      </div>

      <button className="btn btn-reset lp-btn-full" style={{ marginTop: 10 }} onClick={onExit}>
        ← Chơi offline
      </button>
      {busy && <div className="lp-hint">Đang kết nối…</div>}
      {error && <div className="lp-warn">{error}</div>}
    </div>
  );
}
