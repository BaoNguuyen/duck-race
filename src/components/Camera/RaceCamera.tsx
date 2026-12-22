import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG } from '../../game/raceConfig';

export type CameraMode =
  | 'chase'     // behind the leader, classic 3rd-person
  | 'iso'       // diagonal high-right angle — between chase and side
  | 'side'      // lateral, sees full pack width
  | 'isoback'   // iso flipped: ahead of leader looking back — ducks run toward camera
  | 'overview'  // high bird's-eye following the leader
  | 'finish'    // fixed at finish line looking back
  | 'dramatic'; // low angle ahead of leader

type Props = {
  mode: CameraMode;
  leaderX: number;
  leaderZ: number;
  /** Current track width so camera offsets scale with duck count. */
  trackWidth: number;
};

const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();

export function RaceCamera({ mode, leaderX, leaderZ, trackWidth }: Props) {
  const camera = useThree((s) => s.camera);
  const posSmooth = useRef(new THREE.Vector3(0, 10, 0));
  const lookSmooth = useRef(new THREE.Vector3(10, 1, 0));

  useFrame((_, dt) => {
    const cfg = RACE_CONFIG.camera;
    const trackLen = RACE_CONFIG.track.length;
    const hw = trackWidth / 2; // half-width, used for side offset

    const lx = Math.min(leaderX, trackLen + 10);

    switch (mode) {
      /* ---- 1. Chase: tight 3rd-person behind the leader ---- */
      case 'chase':
        tmpPos.set(lx - 6, 3.0, leaderZ);
        tmpLook.set(lx + 4, 0.6, leaderZ);
        break;

      /* ---- 2. Iso: diagonal from right-above, between Chase and Side ---- */
      case 'iso':
        tmpPos.set(lx - 8, 10, hw + 14);
        tmpLook.set(lx + 4, 0.5, 0);
        break;

      /* ---- 3. Side: full lateral view of the whole pack ---- */
      case 'side':
        tmpPos.set(lx, 7, hw + 20);
        tmpLook.set(lx, 0.5, 0);
        break;

      /* ---- 4. IsoBack: same iso angle but flipped — camera ahead of the
             leader looking backward, ducks run toward the lens ---- */
      case 'isoback':
        tmpPos.set(lx + 10, 9, hw + 13);
        tmpLook.set(lx - 5,  0.6, 0);
        break;

      /* ---- 5. Overview: high bird's-eye ---- */
      case 'overview':
        tmpPos.set(lx - 30, 55, 0);
        tmpLook.set(lx + 20,  0, 0);
        break;

      /* ---- 6. Finish: static camera at the finish line ---- */
      case 'finish':
        tmpPos.set(trackLen + 18, 6, 0);
        tmpLook.set(trackLen - 20, 0.5, 0);
        break;

      /* ---- 7. Dramatic: low angle, ducks running toward camera ---- */
      case 'dramatic':
        tmpPos.set(lx + 14, 1.4, leaderZ + 1.5);
        tmpLook.set(lx - 2,  0.9, leaderZ);
        break;
    }

    const tau = mode === 'overview' ? 0.18 : mode === 'finish' ? 0.5 : cfg.smoothing;
    const k = 1 - Math.pow(1 - tau, dt * 60);

    posSmooth.current.lerp(tmpPos, k);
    lookSmooth.current.lerp(tmpLook, k);

    camera.position.copy(posSmooth.current);
    camera.lookAt(lookSmooth.current);
  });

  return null;
}
