import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from './game/raceConfig';
import { RaceEngine } from './game/raceEngine';
import { audioManager, type BgmTrackId } from './game/audioManager';
import { RaceScene } from './components/Race/RaceScene';
import { RaceTrack } from './components/RaceTrack/RaceTrack';
import { RaceCamera } from './components/Camera/RaceCamera';
import { SetupPanel, RacePanel } from './components/UI/LeftPanel';
import { Leaderboard } from './components/UI/Leaderboard';
import { WinnerOverlay } from './components/UI/WinnerOverlay';
import { CameraSelector } from './components/UI/CameraSelector';
import type { CameraMode } from './components/Camera/RaceCamera';
import { DEFAULT_GAIT_PARAMS, type GaitParams } from './game/duckMovement';
import { skinForName, type DuckSkin } from './game/skins';
import type { RoomClient } from './game/net/RoomClient';
import type { RaceStartConfig, RoomState } from './game/net/protocol';
import { LobbyPanel } from './components/UI/LobbyPanel';

const DEFAULT_NAMES    = 'Văn An\nBình Ca\nLưu Bị\nTào Tháo';
const DEFAULT_DURATION = 60;
const DEFAULT_WINNERS  = 1;

export default function App() {
  const [savedNames,       setSavedNames]       = useState(DEFAULT_NAMES);
  const [savedDuration,    setSavedDuration]    = useState(DEFAULT_DURATION);
  const [savedWinnerCount, setSavedWinnerCount] = useState(DEFAULT_WINNERS);
  const [savedEliminate,   setSavedEliminate]   = useState(false);
  const [sceneKey,         setSceneKey]         = useState(0);
  const [camMode,          setCamMode]          = useState<CameraMode>('chase');
  const [racing,           setRacing]           = useState(false);
  const [gaitParams,       setGaitParams]       = useState<GaitParams>(DEFAULT_GAIT_PARAMS);
  const [bgmTrack,         setBgmTrack]         = useState<BgmTrackId>('en');
  const [bgmMuted,         setBgmMuted]         = useState(false);
  const [online,           setOnline]           = useState(false);
  const [panelOpen,        setPanelOpen]        = useState(true);
  const [roomState,        setRoomState]        = useState<RoomState | null>(null);
  const [netClient,        setNetClient]        = useState<RoomClient | null>(null);

  const engineRef   = useRef<RaceEngine | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clientRef   = useRef<RoomClient | null>(null);
  const [, setUiTick] = useState(0);

  const startUiTimer = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      setUiTick(t => t + 1);
      if (engineRef.current?.status === 'finished') {
        clearInterval(intervalRef.current!);
        intervalRef.current = null;
        setUiTick(t => t + 1);
      }
    }, 120);
  }, []);

  const stopUiTimer = () => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  };

  const launchRace = (names: string[], duration: number, winnerCount: number, skins?: DuckSkin[], seed?: number) => {
    stopUiTimer();
    engineRef.current = new RaceEngine(names, duration, winnerCount, skins, seed);
    engineRef.current.startCountdown();
    setSceneKey(k => k + 1);
    setRacing(true);
    startUiTimer();
    setUiTick(t => t + 1);
    // Khởi động audio (cần user gesture — đã có vì user click nút)
    audioManager.init().then(() => {
      audioManager.setBgmTrack(bgmTrack);
      audioManager.setMuted(bgmMuted);
      audioManager.startBgm();
    });
  };

  const handleStart = (names: string[], duration: number, winnerCount: number, eliminate: boolean) => {
    setSavedNames(names.join('\n'));
    setSavedDuration(duration);
    setSavedWinnerCount(winnerCount);
    setSavedEliminate(eliminate);
    launchRace(names, duration, winnerCount, names.map(skinForName));
  };

  const handlePause = () => {
    engineRef.current?.togglePause();
    if (engineRef.current?.status === 'paused') audioManager.pauseBgm();
    else audioManager.resumeBgm();
    setUiTick(t => t + 1);
  };

  const handleReset = () => {
    stopUiTimer();
    audioManager.stopBgm();
    engineRef.current = null;
    setRacing(false);
    setUiTick(t => t + 1);
  };

  const handleRaceAgain = () => {
    const names = savedNames.split('\n').map(s => s.trim()).filter(Boolean);
    launchRace(names, savedDuration, savedWinnerCount);
  };

  const handleNextRound = (remainingNames: string[]) => {
    setSavedNames(remainingNames.join('\n'));
    launchRace(remainingNames, savedDuration, savedWinnerCount);
  };

  // Mobile: tự thu panel khi vào race để nhìn rõ cảnh 3D
  useEffect(() => {
    if (!racing) return;
    if (window.matchMedia('(max-width: 820px)').matches) setPanelOpen(false);
  }, [racing]);

  const engine     = engineRef.current;
  const leader     = engine?.getLeaderboard()[0] ?? null;
  const leaderX    = leader?.x ?? 0;
  const leaderZ    = leader && engine ? engine.getLaneZ(leader.lane) : 0;
  const trackWidth = engine?.trackWidth ?? 8;
  const finished   = engine?.status === 'finished';

  // Play win quack when race finishes
  const prevFinished = useRef(false);
  useEffect(() => {
    if (finished && !prevFinished.current) {
      audioManager.playWinQuack();
    }
    prevFinished.current = !!finished;
  }, [finished]);

  // Ambient quacks: vịt kêu ngẫu nhiên cách nhau ~2–5 giây trong lúc đua
  useEffect(() => {
    if (!racing || !engineRef.current) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const eng = engineRef.current;
      const alive = eng?.racers.filter(r => !r.finished) ?? [];
      const pool = alive.length ? alive : (eng?.racers ?? []);
      if (pool.length) {
        const r = pool[Math.floor(Math.random() * pool.length)];
        audioManager.playQuack(r.id, 0.85 + Math.random() * 0.4);
      }
      timer = setTimeout(tick, 2200 + Math.random() * 3200);
    };
    timer = setTimeout(tick, 1500);
    return () => clearTimeout(timer);
  }, [racing, sceneKey]);

  const handleBgmTrack = (id: BgmTrackId) => {
    setBgmTrack(id);
    audioManager.setBgmTrack(id); // đổi bài ngay nếu đang phát
  };
  const handleBgmMute = (m: boolean) => {
    setBgmMuted(m);
    audioManager.setMuted(m);
  };

  /* ── Online room ───────────────────────────────────────── */

  const exitOnline = () => {
    clientRef.current?.dispose();
    clientRef.current = null;
    setNetClient(null);
    setRoomState(null);
    setOnline(false);
  };

  const enterOnline = () => {
    setOnline(true);
    setRacing(false);
    engineRef.current = null;
  };

  const handleRoomRaceStart = (cfg: RaceStartConfig) => {
    // Mọi client nhận cùng config → engine deterministic giống hệt nhau
    setSavedWinnerCount(cfg.winnerCount);
    setSavedEliminate(cfg.eliminate);
    setSavedDuration(cfg.duration);
    const names = cfg.players.map(p => p.name);
    launchRace(names, cfg.duration, cfg.winnerCount, cfg.players.map(p => p.skin), cfg.seed);
  };

  const isRoomAdmin = !!roomState && !!netClient && roomState.adminId === netClient.myId();

  // Admin bấm "Về sảnh" → server phase='lobby' → cả phòng thoát race về sảnh.
  // Chỉ thoát SAU KHI đã thấy phase 'racing' — tránh roomState 'lobby' cũ
  // (đến trước raceStart) đá mình ra giữa chừng.
  const sawRacingPhase = useRef(false);
  useEffect(() => {
    if (roomState?.phase === 'racing') sawRacingPhase.current = true;
    if (online && sawRacingPhase.current && roomState?.phase === 'lobby' && racing) {
      sawRacingPhase.current = false;
      stopUiTimer();
      engineRef.current = null;
      setRacing(false);
      setUiTick(t => t + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomState?.phase, online, racing]);

  const handleBackToLobby = () => {
    if (isRoomAdmin) netClient?.resetRoom();
    else netClient?.leave(); // non-admin rời phòng luôn cho đơn giản
  };

  return (
    <div className={`app${panelOpen ? '' : ' panel-closed'}${racing ? ' racing' : ''}`}>

      {!racing ? (
        online ? (
          <LobbyPanel
            onRaceStart={handleRoomRaceStart}
            onExit={exitOnline}
            onClient={setNetClient}
            onRoom={setRoomState}
          />
        ) : (
        <SetupPanel
          initialNames={savedNames}
          initialDuration={savedDuration}
          initialWinnerCount={savedWinnerCount}
          initialEliminate={savedEliminate}
          gaitParams={gaitParams}
          onGaitChange={setGaitParams}
          onStart={handleStart}
          onOnline={enterOnline}
          bgmTrack={bgmTrack}
          onBgmTrack={handleBgmTrack}
          bgmMuted={bgmMuted}
          onBgmMute={handleBgmMute}
        />
        )
      ) : (
        engine && (
          <RacePanel
            engine={engine}
            winnerCount={savedWinnerCount}
            eliminate={savedEliminate}
            gaitParams={gaitParams}
            onGaitChange={setGaitParams}
            onPause={handlePause}
            onReset={handleReset}
            bgmTrack={bgmTrack}
            onBgmTrack={handleBgmTrack}
            bgmMuted={bgmMuted}
            onBgmMute={handleBgmMute}
            hideReset={online}
          />
        )
      )}

      <div className="scene-root">
        <Canvas
          shadows={RACE_CONFIG.render.shadows}
          dpr={RACE_CONFIG.render.dpr as [number, number]}
          camera={{ fov: RACE_CONFIG.camera.fov, near: 0.1, far: 600 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl, scene }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.1;
            scene.fog = new THREE.FogExp2('#c8e8ff', 0.008);
          }}
        >
          <color attach="background" args={['#c8e8ff']} />
          <hemisphereLight args={['#e8f4ff', '#5a9e52', 1.0]} />
          <directionalLight
            position={[60, 80, 30]} intensity={2.4} castShadow
            shadow-mapSize-width={RACE_CONFIG.render.shadowMapSize}
            shadow-mapSize-height={RACE_CONFIG.render.shadowMapSize}
            shadow-camera-left={-80} shadow-camera-right={80}
            shadow-camera-top={60}   shadow-camera-bottom={-60}
            shadow-camera-near={0.1} shadow-camera-far={300}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-20, 30, -15]} intensity={0.4} />

          <RaceCamera mode={camMode} leaderX={leaderX} leaderZ={leaderZ} trackWidth={trackWidth} />
          <RaceTrack trackWidth={trackWidth} />

          {engine && (
            <Suspense fallback={null}>
              <RaceScene key={sceneKey} engine={engine} gaitParams={gaitParams} onDuckFinish={(id) => audioManager.playQuack(id, 1.2)} />
            </Suspense>
          )}
        </Canvas>
      </div>

      {racing && engine && (
        <>
          <Leaderboard engine={engine} winnerCount={savedWinnerCount} />
          <CameraSelector mode={camMode} onChange={setCamMode} />
        </>
      )}

      {finished && engine && (
        <WinnerOverlay
          leaderboard={engine.getLeaderboard()}
          winnerCount={savedWinnerCount}
          eliminate={online ? false : savedEliminate}
          onReset={handleReset}
          onRaceAgain={handleRaceAgain}
          onNextRound={handleNextRound}
          customActions={online ? (
            <div className="winner-actions">
              {isRoomAdmin ? (
                <button className="btn btn-start winner-btn" onClick={handleBackToLobby}>
                  🏠 VỀ SẢNH
                </button>
              ) : (
                <button className="btn winner-btn-sec" disabled>
                  ⏳ Chờ admin về sảnh…
                </button>
              )}
              <button className="btn winner-btn-sec" onClick={exitOnline}>
                🚪 Rời phòng
              </button>
            </div>
          ) : undefined}
        />
      )}

      <button
        className="panel-fab"
        onClick={() => setPanelOpen(o => !o)}
        aria-label={panelOpen ? 'Thu nhỏ bảng điều khiển' : 'Mở bảng điều khiển'}
      >
        {panelOpen ? '▼' : '▲'}
      </button>
    </div>
  );
}
