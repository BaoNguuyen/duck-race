import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const RED = '#c62828';
const RED_DARK = '#a02020';
const WHITE = '#f5f0e6';
const SKIN = '#f0c8a0';
const BLACK = '#1c1c1c';
const GOLD = '#ffd166';

type Props = {
  position: [number, number, number];
  /** Hướng mặt — radian quanh Y. Mặt trước của model là +Z. */
  facing?: number;
};

/**
 * Ông già Noel làm từ primitives — đứng gần đường đua, tay phải vẫy liên tục.
 */
export function SantaClaus({ position, facing = 0 }: Props) {
  const armRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Vẫy tay phải
    if (armRef.current) {
      armRef.current.rotation.z = -2.4 + Math.sin(t * 5.5) * 0.45;
    }
    // Thở + nảy nhẹ
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.abs(Math.sin(t * 2.2)) * 0.06;
      bodyRef.current.rotation.z = Math.sin(t * 1.4) * 0.02;
    }
  });

  return (
    <group position={position} rotation={[0, facing, 0]}>
      <group ref={bodyRef}>
        {/* Ủng */}
        {[-0.28, 0.28].map(x => (
          <mesh key={x} position={[x, 0.18, 0]} castShadow>
            <boxGeometry args={[0.42, 0.36, 0.6]} />
            <meshStandardMaterial color={BLACK} roughness={0.6} />
          </mesh>
        ))}
        {/* Chân + ống quần đỏ */}
        {[-0.28, 0.28].map(x => (
          <mesh key={x} position={[x, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.18, 0.8, 8]} />
            <meshStandardMaterial color={RED} roughness={0.8} />
          </mesh>
        ))}
        {/* Thân áo đỏ (belly) */}
        <mesh position={[0, 1.75, 0]} castShadow>
          <cylinderGeometry args={[0.62, 0.78, 1.35, 12]} />
          <meshStandardMaterial color={RED} roughness={0.85} />
        </mesh>
        {/* Viền áo trắng dưới bụng */}
        <mesh position={[0, 1.12, 0]}>
          <cylinderGeometry args={[0.8, 0.82, 0.22, 12]} />
          <meshStandardMaterial color={WHITE} roughness={0.9} />
        </mesh>
        {/* Thắt lưng đen + khóa vàng */}
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.8, 0.8, 0.18, 12]} />
          <meshStandardMaterial color={BLACK} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.35, 0.82]}>
          <boxGeometry args={[0.34, 0.3, 0.1]} />
          <meshStandardMaterial color={GOLD} metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Tay trái (bên -X) buông thõng */}
        <group position={[-0.78, 2.35, 0]} rotation={[0, 0, 0.35]}>
          <mesh position={[0, -0.55, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 1.0, 8]} />
            <meshStandardMaterial color={RED} roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.12, 0]}>
            <sphereGeometry args={[0.17, 8, 8]} />
            <meshStandardMaterial color={SKIN} roughness={0.7} />
          </mesh>
        </group>
        {/* Tay phải (bên +X) — pivot vẫy */}
        <group ref={armRef} position={[0.78, 2.35, 0]}>
          <mesh position={[0, -0.55, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 1.0, 8]} />
            <meshStandardMaterial color={RED} roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.12, 0]}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshStandardMaterial color={SKIN} roughness={0.7} />
          </mesh>
        </group>
        {/* Đầu */}
        <mesh position={[0, 2.95, 0]} castShadow>
          <sphereGeometry args={[0.42, 14, 12]} />
          <meshStandardMaterial color={SKIN} roughness={0.7} />
        </mesh>
        {/* Mũi */}
        <mesh position={[0, 2.9, 0.42]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color="#e8a880" roughness={0.7} />
        </mesh>
        {/* Râu trắng (khối lớn trước cằm) */}
        <mesh position={[0, 2.62, 0.3]} scale={[1.05, 0.9, 0.75]} castShadow>
          <sphereGeometry args={[0.34, 12, 10]} />
          <meshStandardMaterial color={WHITE} roughness={0.95} />
        </mesh>
        {/* Ria mép 2 bên */}
        {[-1, 1].map(s => (
          <mesh key={s} position={[s * 0.34, 2.78, 0.28]} scale={[0.7, 0.55, 0.6]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshStandardMaterial color={WHITE} roughness={0.95} />
          </mesh>
        ))}
        {/* Mũ đỏ: vành trắng + chóp + quả bông */}
        <mesh position={[0, 3.32, 0]} rotation={[Math.PI / 2.3, 0, 0]}>
          <cylinderGeometry args={[0.4, 0.44, 0.16, 14]} />
          <meshStandardMaterial color={WHITE} roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.62, -0.12]} rotation={[0.35, 0, 0]} castShadow>
          <coneGeometry args={[0.34, 0.85, 12]} />
          <meshStandardMaterial color={RED_DARK} roughness={0.85} />
        </mesh>
        <mesh position={[0, 4.05, -0.38]}>
          <sphereGeometry args={[0.13, 8, 8]} />
          <meshStandardMaterial color={WHITE} roughness={0.95} />
        </mesh>
      </group>
    </group>
  );
}
