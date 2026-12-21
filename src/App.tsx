import { Suspense, useCallback, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from './game/raceConfig';
import { RaceEngine } from './game/raceEngine';
import { RaceScene } from './components/Race/RaceScene';
import { RaceTrack } from './components/RaceTrack/RaceTrack';
import { RaceCamera } from './components/Camera/RaceCamera';
import { RaceControls } from './components/UI/RaceControls';
import { Leaderboard } from './components/UI/Leaderboard';
import { WinnerOverlay } from './components/UI/WinnerOverlay';

export default function App() {
  const [duckCount, setDuckCount] = useState<number>(RACE_CONFIG.race.duckCountDefault);
  const [sceneKey, setSceneKey] = useState(0);
  const engineRef = useRef<RaceEngine>(new RaceEngine(duckCount));

  /**
   * We store the engine in a ref (mutable, no re-render on tick) and trigger
   * React re-renders with a lightweight counter. This keeps React out of every
   * single frame while still updating the UI ~10× per second.
   */
  const [, setUiTick] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const engine = engineRef.current;

  const startUiTimer = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      setUiTick((t) => t + 1);
      // Stop polling once the race is finished.
      if (engineRef.current.status === 'finished') {
        clearInterval(intervalRef.current!);
        intervalRef.current = null;
        // Final re-render to show the winner overlay.
        setUiTick((t) => t + 1);
      }
    }, 120); // ~8 fps for the UI panels
  }, []);

  const handleDuckCountChange = (n: number) => {
    setDuckCount(n);
    engineRef.current = new RaceEngine(n);
    setSceneKey((k) => k + 1);
    setUiTick((t) => t + 1);
  };

  const handleStart = () => {
    engine.startCountdown();
    startUiTimer();
    setUiTick((t) => t + 1);
  };

  const handlePause = () => {
    engine.togglePause();
    setUiTick((t) => t + 1);
  };

  const handleReset = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    engineRef.current = new RaceEngine(duckCount);
    setSceneKey((k) => k + 1);
    setUiTick((t) => t + 1);
  };

  // Camera tracks the current leader.
  const leader = engine.getLeaderboard()[0] ?? null;
  const targetX = leader ? Math.min(leader.x + 12, RACE_CONFIG.track.length + 15) : 15;
  const targetZ = leader ? engine.getLaneZ(leader.lane) : 0;

  const winner = engine.status === 'finished' ? engine.getWinner() : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <span className="logo-duck">🦆</span>
          <div>
            <div className="logo-text">DUCK RACE 3D</div>
            <div className="logo-sub">Waddle. Overtake. Win.</div>
          </div>
        </div>
        <span className="phase-tag">Phase 4 · Race Engine</span>
      </header>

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

          <RaceCamera targetX={targetX} targetZ={targetZ} />
          <RaceTrack />

          <Suspense fallback={null}>
            {/* Key on sceneKey so a new RaceScene mounts on every reset/count change. */}
            <RaceScene key={sceneKey} engine={engineRef.current} />
          </Suspense>
        </Canvas>
      </div>

      <RaceControls
        engine={engine}
        duckCount={duckCount}
        onDuckCountChange={handleDuckCountChange}
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
      />

      <Leaderboard engine={engine} />

      {winner && <WinnerOverlay winner={winner} onReset={handleReset} />}
    </div>
  );
}
