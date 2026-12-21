import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from '../../game/raceConfig';

type Props = {
  targetX?: number;
  targetZ?: number;
};

export function RaceCamera({ targetX = 0, targetZ = 0 }: Props) {
  const camera = useThree((s) => s.camera);
  const desired = useRef(new THREE.Vector3());
  const lookPt = useRef(new THREE.Vector3());

  useFrame((_, dt) => {
    const cfg = RACE_CONFIG.camera;
    const pitch = THREE.MathUtils.degToRad(cfg.pitchDeg); // pitchDeg is now positive = up
    const horiz = Math.cos(pitch) * cfg.distance;
    const vert   = Math.sin(pitch) * cfg.distance;

    // Sit behind (-X) and above the duck
    desired.current.set(targetX - horiz, vert, targetZ);
    // Look at a point just ahead of the duck, at duck head height
    lookPt.current.set(targetX + 3, 0.9, targetZ);

    const k = 1 - Math.pow(1 - cfg.smoothing, dt * 60);
    camera.position.lerp(desired.current, k);
    camera.lookAt(lookPt.current);
  });

  return null;
}
