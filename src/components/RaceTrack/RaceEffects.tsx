import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { effects } from '../../game/effectsBus';

const MAX_FOOTPRINTS = 300;
const MAX_DUST = 400;
const FOOTPRINT_LIFE = 5; // seconds before fully faded
const FOOTPRINT_FADE_START = 3;

const DARK = new THREE.Color('#3a2a1c');
const DIRT = new THREE.Color('#C79A62');
const DUST_COLOR = new THREE.Color('#d8b878');

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _eul = new THREE.Euler();
const _mat = new THREE.Matrix4();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

type Footprint = { x: number; z: number; rot: number; birth: number };
type Particle = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  birth: number; life: number; size: number;
};

/**
 * Ground decals + straw-dust particles for the race track.
 * Footprints fade by lerping instanceColor toward the dirt colour;
 * dust particles shrink out over their lifetime.
 */
export function RaceEffects({ len, w }: { len: number; w: number }) {
  const fpRef = useRef<THREE.InstancedMesh>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);

  const footprints = useRef<Footprint[]>(
    Array.from({ length: MAX_FOOTPRINTS }, () => ({ x: 0, z: 0, rot: 0, birth: -1e9 })),
  );
  const fpCursor = useRef(0);
  const particles = useRef<Particle[]>(
    Array.from({ length: MAX_DUST }, () => ({
      x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, birth: -1e9, life: 1, size: 0,
    })),
  );
  const pCursor = useRef(0);
  const time = useRef(0);

  useFrame((_, dt) => {
    const d = Math.min(dt, 1 / 20);
    time.current += d;
    const now = time.current;

    const minX = -2, maxX = len + 26;
    const maxZ = w / 2 + 1.6;

    /* ── spawn footprints ── */
    for (const f of effects.drainFootprints()) {
      const fp = footprints.current[fpCursor.current];
      fpCursor.current = (fpCursor.current + 1) % MAX_FOOTPRINTS;
      fp.x = Math.min(maxX, Math.max(minX, f.x));
      fp.z = Math.min(maxZ, Math.max(-maxZ, f.z));
      fp.rot = Math.random() * Math.PI * 2;
      fp.birth = now;
    }

    /* ── spawn dust ── */
    for (const e of effects.drainDust()) {
      const count = 3 + Math.min(6, Math.floor(e.speed / 4));
      for (let i = 0; i < count; i++) {
        const p = particles.current[pCursor.current];
        pCursor.current = (pCursor.current + 1) % MAX_DUST;
        p.x = e.x + (Math.random() - 0.5) * 0.5;
        p.y = 0.15;
        p.z = e.z + (Math.random() - 0.5) * 0.5;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.6 + Math.random() * 1.6 + e.speed * 0.06;
        p.vx = Math.cos(a) * sp;
        p.vy = 1.2 + Math.random() * 2.2;
        p.vz = Math.sin(a) * sp;
        p.birth = now;
        p.life = 0.55 + Math.random() * 0.55;
        p.size = 0.14 + Math.random() * 0.22;
      }
    }

    /* ── footprints: compose matrices + fade colour ── */
    const fpMesh = fpRef.current;
    if (fpMesh) {
      const c = new THREE.Color();
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = footprints.current[i];
        const age = now - fp.birth;
        if (age < 0 || age > FOOTPRINT_LIFE) {
          fpMesh.setMatrixAt(i, _zero);
          continue;
        }
        const fade = age < FOOTPRINT_FADE_START
          ? 0
          : (age - FOOTPRINT_FADE_START) / (FOOTPRINT_LIFE - FOOTPRINT_FADE_START);
        _pos.set(fp.x, 0.035, fp.z);
        _eul.set(-Math.PI / 2, 0, fp.rot);
        _quat.setFromEuler(_eul);
        _scl.set(0.16, 0.34, 1); // ellipse: narrow along local z after rot
        _mat.compose(_pos, _quat, _scl);
        fpMesh.setMatrixAt(i, _mat);
        c.copy(DARK).lerp(DIRT, fade);
        fpMesh.setColorAt(i, c);
      }
      fpMesh.instanceMatrix.needsUpdate = true;
      if (fpMesh.instanceColor) fpMesh.instanceColor.needsUpdate = true;
    }

    /* ── dust: integrate + compose ── */
    const dustMesh = dustRef.current;
    if (dustMesh) {
      for (let i = 0; i < MAX_DUST; i++) {
        const p = particles.current[i];
        const age = now - p.birth;
        if (age < 0 || age > p.life) {
          dustMesh.setMatrixAt(i, _zero);
          continue;
        }
        p.vy -= 5.5 * d;
        p.x += p.vx * d;
        p.y = Math.max(0.05, p.y + p.vy * d);
        p.z += p.vz * d;
        const t = age / p.life;
        const grow = t < 0.15 ? t / 0.15 : 1;
        const s = p.size * grow * (1 - t * 0.6);
        _pos.set(p.x, p.y, p.z);
        _quat.identity();
        _scl.set(s, s * 0.8, s);
        _mat.compose(_pos, _quat, _scl);
        dustMesh.setMatrixAt(i, _mat);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh
        ref={fpRef}
        args={[undefined, undefined, MAX_FOOTPRINTS]}
        frustumCulled={false}
        renderOrder={1}
      >
        <circleGeometry args={[1, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
      <instancedMesh
        ref={dustRef}
        args={[undefined, undefined, MAX_DUST]}
        frustumCulled={false}
        renderOrder={2}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={DUST_COLOR} transparent opacity={0.65} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}
