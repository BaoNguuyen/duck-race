import { Grid } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Phase 1 ground + measurement grid. The stylized track (grass, lanes,
 * start/finish gates, scenery) replaces the grid in Phase 3.
 */
export function RaceTrack() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#5fae57" />
      </mesh>
      <Grid
        position={[0, 0.01, 0]}
        args={[80, 80]}
        cellSize={0.5}
        cellColor="#8fd08a"
        sectionSize={2}
        sectionColor="#ffd166"
        fadeDistance={70}
        infiniteGrid={false}
      />
      {/* Reference wall so scale/orientation read at a glance. */}
      <mesh position={[0, 0.5, 3]}>
        <boxGeometry args={[6, 1, 0.1]} />
        <meshStandardMaterial color={new THREE.Color('#4a90d9')} />
      </mesh>
    </group>
  );
}
