import { Suspense, useCallback, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from './game/raceConfig';
import { RaceEngine } from './game/raceEngine';
import { RaceScene } from './components/Race/RaceScene';
import { RaceTrack } from './components/RaceTrack/RaceTrack';
import { RaceCamera } from './components/Camera/RaceCamera';
import { RaceControls } from './components/UI/RaceControls';
import { SetupScreen } from './components/UI/SetupScreen';
import { Leaderboard } from './components/UI/Leaderboard';
import { WinnerOverlay } from './components/UI/WinnerOverlay';
import { CameraSelector } from './components/UI/CameraSelector';
import type { CameraMode } from './components/Camera/RaceCamera';

type AppScreen = 'setup' | 'race';

const DEFAULT_NAMES = 'Văn An\nBình Ca\nLưu Bị\nTào Tháo';
const DEFAULT_DURATION = 60;

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('setup');

  // Setup state — persisted so "Reset" returns to same config
  const [savedNames, setSavedNames] = useState(DEFAULT_NAMES);
  const [savedDuration, setSavedDuration] = useState(DEFAULT_DURATION);

  const [sceneKey, setSceneKey] = useState(0);
  const [camMode, setCamMode] = useState<CameraMode>('chase');

  const engineRef = useRef<RaceEngine | null>(null);

  // Lightweight React re-render pump for the in-race UI
  const [, setUiTick] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startUiTimer = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      setUiTick((t) => t + 1);
      if (engineRef.current?.status === 'finished') {
        clearInterval(intervalRef.current!);
        intervalRef.current = null;
        setUiTick((t) => t + 1);
      }
    }, 120);
  }, []);

  // ── Setup → Race ─────────────────────────────────────────────
  const handleSetupStart = (names: string[], duration: number) => {
    setSavedNames(names.join('\n'));
    setSavedDuration(duration);
    engineRef.current = new RaceEngine(names, duration);
    setSceneKey((k) => k + 1);
    setScreen('race');
    // Auto-start countdown immediately
    engineRef.current.startCountdown();
    startUiTimer();
    setUiTick((t) => t + 1);
  };

  // ── In-race actions ───────────────────────────────────────────
  const handlePause = () => {
    engineRef.current?.togglePause();
    setUiTick((t) => t + 1);
  };

  // Returns to setup screen (preserving last names + duration)
  const handleReset = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    engineRef.current = null;
    setScreen('setup');
    setUiTick((t) => t + 1);
  };

  // Race-again: same names + duration, skip setup
  const handleRaceAgain = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    const names = savedNames.split('\n').map((s) => s.trim()).filter(Boolean);
    engineRef.current = new RaceEngine(names, savedDuration);
    setSceneKey((k) => k + 1);
    engineRef.current.startCountdown();
    startUiTimer();
    setUiTick((t) => t + 1);
  };

  const engine = engineRef.current;
  const leader = engine?.getLeaderboard()[0] ?? null;
  const leaderX = leader?.x ?? 0;
  const leaderZ = leader && engine ? engine.getLaneZ(leader.lane) : 0;
  const trackWidth = engine?.trackWidth ?? 8;
  const winner = engine?.status === 'finished' ? engine.getWinner() : null;

  return (
    <div className="app">
      {/* ── Setup screen (full-page overlay) ── */}
      {screen === 'setup' && (
        <SetupScreen
          initialNames={savedNames}
          initialDuration={savedDuration}
          onStart={handleSetupStart}
        />
      )}

      {/* ── 3-D canvas always mounted so GLB is preloaded ── */}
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
            position={[60, 80, 30]}
            intensity={2.4}
            castShadow
            shadow-mapSize-width={RACE_CONFIG.render.shadowMapSize}
            shadow-mapSize-height={RACE_CONFIG.render.shadowMapSize}
            shadow-camera-left={-80}
            shadow-camera-right={80}
            shadow-camera-top={60}
            shadow-camera-bottom={-60}
            shadow-camera-near={0.1}
            shadow-camera-far={300}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-20, 30, -15]} intensity={0.4} />

          <RaceCamera mode={camMode} leaderX={leaderX} leaderZ={leaderZ} trackWidth={trackWidth} />
          <RaceTrack trackWidth={trackWidth} />

          {engine && (
            <Suspense fallback={null}>
              <RaceScene key={sceneKey} engine={engine} />
            </Suspense>
          )}
        </Canvas>
      </div>

      {/* ── In-race HUD (only during race) ── */}
      {screen === 'race' && engine && (
        <>
          <header className="topbar">
            <div className="logo">
              <span className="logo-duck">🦆</span>
              <div>
                <div className="logo-text">DUCK RACE 3D</div>
                <div className="logo-sub">Waddle. Overtake. Win.</div>
              </div>
            </div>
          </header>

          <RaceControls
            engine={engine}
            onPause={handlePause}
            onReset={handleReset}
          />

          <Leaderboard engine={engine} />

          <CameraSelector mode={camMode} onChange={setCamMode} />

          {winner && (
            <WinnerOverlay
              winner={winner}
              onReset={handleReset}
              onRaceAgain={handleRaceAgain}
            />
          )}
        </>
      )}
    </div>
  );
}
