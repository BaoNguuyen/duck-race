import { Text } from '@react-three/drei';

/**
 * Shown only when the real GLB is absent. This is deliberately NOT a
 * placeholder duck: per the brief, we never fake the character.
 */
export function MissingModelNotice() {
  return (
    <group position={[0, 1.4, 0]}>
      <Text fontSize={0.34} color="#ff7b7b" anchorX="center" anchorY="middle" maxWidth={9}>
        MISSING MODEL:{' '}
        {'public/models/ducks/duck.glb'}
      </Text>
      <Text
        fontSize={0.2}
        color="#9db8cc"
        anchorX="center"
        anchorY="middle"
        position={[0, -0.55, 0]}
        maxWidth={9}
      >
        Drop the file in and reload the page. The game will pick it up automatically.
      </Text>
    </group>
  );
}
