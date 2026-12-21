import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from './game/raceConfig';
import { useModelAvailability } from './game/modelAvailability';
import { DuckModel, type DuckModelInfo } from './components/Duck/DuckModel';
import { MissingModelNotice } from './components/Duck/MissingModelNotice';
import { RaceTrack } from './components/RaceTrack/RaceTrack';
import { RaceCamera } from './components/Camera/RaceCamera';
import { ModelInspectorPanel } from './components/UI/ModelInspectorPanel';
import { GaitControls } from './components/UI/GaitControls';
import {
  DEFAULT_GAIT_PARAMS,
  type GaitParams,
  type GaitState,
} from './game/duckMovement';

export default function App() {
  const availability = useModelAvailability();
  const [info, setInfo] = useState<DuckModelInfo | null>(null);
  const [gaitState, setGaitState] = useState<GaitState>('walk');
  const [gaitParams, setGaitParams] = useState<GaitParams>({
    ...DEFAULT_GAIT_PARAMS,
  });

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
        <span className="phase-tag">Phase 2 · Waddle Animation</span>
      </header>

      <div className="scene-root">
        <Canvas
          shadows={RACE_CONFIG.render.shadows}
          dpr={RACE_CONFIG.render.dpr as [number, number]}
          camera={{ fov: RACE_CONFIG.camera.fov, near: 0.1, far: 500, position: [-6, 3, 0] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl, scene }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            scene.fog = new THREE.Fog('#bfe3ff', 60, 180);
          }}
        >
          <color attach="background" args={['#bfe3ff']} />
          <hemisphereLight args={['#dff4ff', '#4c7a3f', 0.9]} />
          <directionalLight
            position={[30, 45, 20]}
            intensity={2.1}
            castShadow
            shadow-mapSize-width={RACE_CONFIG.render.shadowMapSize}
            shadow-mapSize-height={RACE_CONFIG.render.shadowMapSize}
            shadow-camera-left={-40}
            shadow-camera-right={40}
            shadow-camera-top={40}
            shadow-camera-bottom={-40}
          />
          <RaceCamera />
          <RaceTrack />
          <Suspense fallback={null}>
            {availability === 'available' ? (
              <DuckModel
                gaitState={gaitState}
                gaitParams={gaitParams}
                onInspected={setInfo}
              />
            ) : availability === 'missing' ? (
              <MissingModelNotice />
            ) : null}
          </Suspense>
        </Canvas>
      </div>

      {availability === 'available' && (
        <GaitControls
          state={gaitState}
          onState={setGaitState}
          params={gaitParams}
          onParams={setGaitParams}
        />
      )}

      <ModelInspectorPanel availability={availability} info={info} />
    </div>
  );
}
