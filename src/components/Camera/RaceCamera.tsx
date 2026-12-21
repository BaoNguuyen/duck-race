import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from '../../game/raceConfig';

/**
 * Config-driven follow camera. In Phase 1 it frames the stationary duck from
 * behind and slightly above, exactly the angle where waddle/hip motion must
 * stay readable later. The same rig will track the race leader in Phase 3/4.
 */
export function RaceCamera() {
  const camera = useThree((s) => s.camera);
  const target = useRef(new THREE.Vector3(0, 0.6, 0));
  const desired = useRef(new THREE.Vector3());
  const lookAt = useRef(new THREE.Vector3());

  useFrame((_, dt) => {
    const cfg = RACE_CONFIG.camera;
    // Behind the duck along -X, raised by `height`, pitched by `pitchDeg`.
    const pitch = THREE.MathUtils.degToRad(-cfg.pitchDeg);
    const horiz = Math.cos(pitch) * cfg.distance;
    const vert = Math.sin(pitch) * cfg.distance;

    desired.current.set(
      target.current.x - horiz,
      target.current.y + vert,
      target.current.z,
    );
    lookAt.current.copy(target.current).add(new THREE.Vector3(1.5, 0.15, 0));

    const k = 1 - Math.pow(1 - cfg.smoothing, dt * 60);
    camera.position.lerp(desired.current, k);
    camera.lookAt(lookAt.current);
  });

  return null;
}
