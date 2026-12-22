import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE_CONFIG } from '../../game/raceConfig';
import { buildRig } from '../../game/duckRig';
import { DuckMovement, type GaitParams } from '../../game/duckMovement';
import { RaceEngine } from '../../game/raceEngine';
import { effects } from '../../game/effectsBus';

type Props = {
  engine: RaceEngine;
  gaitParams: GaitParams;
  onDuckFinish?: (duckId: number) => void;
};

/**
 * Phase 4: Renders all ducks in the race.
 * Each duck is a full skeleton clone with its own AnimationMixer and
 * DuckMovement driver. The engine.update() call lives here so it runs
 * in the R3F frame loop at the correct deltaTime.
 */
/** Mũ ông già Noel — vành trắng, thân đỏ dài rủ xuống một bên, quả bông. */
function makeSantaHat(): THREE.Group {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.55 });
  const white = new THREE.MeshStandardMaterial({ color: '#fafafa', roughness: 0.7 });

  // vành mũ trắng xòe
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 18), white);
  brim.position.y = 0.15;
  g.add(brim);

  // thân mũ đỏ dài, rủ nghiêng sang một bên như mũ Noel thật
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 16), red);
  cone.position.set(0.03, 0.33, -0.03);
  cone.rotation.set(-0.15, 0, 0.55); // rủ sang phải
  g.add(cone);

  // dải trắng viền gốc mũ
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.07, 16), white);
  band.position.set(0.005, 0.2, -0.008);
  band.rotation.z = 0.12;
  g.add(band);

  // quả bông trắng ở đầu mũ rủ
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), white);
  pom.position.set(0.16, 0.52, -0.1);
  g.add(pom);
  return g;
}

/** Lông đuôi màu riêng của từng vịt — gắn vào bone đuôi (duoi). */
function makeTail(color: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });

  // quạt lông đuôi: 3 lá dẹt xòe ra sau
  const leafGeo = new THREE.ConeGeometry(0.07, 0.34, 4);
  for (let i = -1; i <= 1; i++) {
    const leaf = new THREE.Mesh(leafGeo, mat);
    leaf.scale.set(0.35, 1, 1); // dẹt
    leaf.position.set(i * 0.06, 0.12 + Math.abs(i) * -0.02, -0.12);
    leaf.rotation.set(-1.9, 0, i * 0.45);
    g.add(leaf);
  }
  return g;
}

function makeEyes(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#14100c', roughness: 0.25 });
  const geo = new THREE.SphereGeometry(0.032, 8, 8);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(geo, mat);
    eye.position.set(sx * 0.075, 0.1, 0.135);
    g.add(eye);
  }
  return g;
}

/** Tên nổi trên đầu vịt */
function DuckLabel({ name, color }: { name: string; color: string }) {
  return (
    <Html
      position={[0, 1.6, 0]}
      center
      distanceFactor={8}
      style={{ pointerEvents: 'none' }}
      zIndexRange={[0, 10]}
    >
      <div style={{
        background: 'rgba(0,0,0,0.65)',
        color: color,
        padding: '2px 7px',
        borderRadius: '8px',
        fontSize: '70px',
        fontWeight: 800,
        fontFamily: 'Baloo 2, Nunito, sans-serif',
        whiteSpace: 'nowrap',
        border: `1px solid ${color}`,
        textShadow: '0 1px 3px rgba(0,0,0,0.8)',
        letterSpacing: '0.5px',
      }}>
        {name}
      </div>
    </Html>
  );
}

export function RaceScene({ engine, gaitParams, onDuckFinish }: Props) {
  const { scene, animations } = useGLTF(RACE_CONFIG.model.url);
  const groupRef = useRef<THREE.Group>(null);

  // Build one normalized template once; clones are made from it.
  const template = useMemo(() => {
    const cloned = skeletonClone(scene);

    // Force skeleton to bind pose before measuring bounding box
    cloned.traverse((obj) => {
      const mesh = obj as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh) {
        mesh.pose();
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      } else if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).castShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const rawSize = box.getSize(new THREE.Vector3());
    const scale = rawSize.y > 1e-6 ? RACE_CONFIG.model.targetHeight / rawSize.y : 1;
    const groundOffset = scale * -box.min.y;

    return { cloned, scale, groundOffset };
  }, [scene]);

  // Clone one duck per racer; each gets its own mixer + movement driver.
  const ducks = useMemo(() => {
    return engine.racers.map((racer) => {
      const cloned = skeletonClone(template.cloned);
      const rig = buildRig(cloned);
      const mixer = new THREE.AnimationMixer(cloned);
      const action = animations.length > 0 ? mixer.clipAction(animations[0]) : null;
      const movement = new DuckMovement(mixer, action, rig);
      movement.state = 'idle';

      // Mũ Noel + mắt gắn vào bone đầu; lông đuôi màu riêng vào bone đuôi
      if (rig.head) {
        rig.head.add(makeSantaHat());
        rig.head.add(makeEyes());
      }
      if (rig.tail) {
        rig.tail.add(makeTail(racer.color));
      }

      // Vịt trắng; chỉ đuôi mang màu áo đấu của từng người
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.set('#ffffff');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
        mat.roughness = 0.65;
        mat.metalness = 0.0;
        mesh.material = mat;
      });

      const outer = new THREE.Group();
      const inner = new THREE.Group();
      inner.add(cloned);
      inner.scale.setScalar(template.scale);
      inner.position.y = template.groundOffset;
      // GLB faces +Z; yawCorrectionDeg (+90°) maps it onto +X, the race direction.
      inner.rotation.y = THREE.MathUtils.degToRad(RACE_CONFIG.model.yawCorrectionDeg);
      outer.add(inner);

      return { racer, outer, movement };
    });
  }, [engine.racers, template, animations]);

  // Attach / detach duck groups from the scene group.
  useEffect(() => {
    if (!groupRef.current) return;
    ducks.forEach((d) => groupRef.current!.add(d.outer));
    return () => {
      ducks.forEach((d) => groupRef.current?.remove(d.outer));
    };
  }, [ducks]);

  const finishedRef = useRef<Set<number>>(new Set());
  const finishTimes = useRef<Map<number, number>>(new Map());
  const lastStep = useRef<number[]>([]);
  const sceneTime = useRef(0);
  const labelRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame((_, dt) => {
    engine.update(dt);
    const frozen = engine.status === 'paused';
    if (!frozen) sceneTime.current += dt;

    ducks.forEach(({ racer, outer, movement }, i) => {
      const x = racer.x;
      const z = engine.getLaneZ(racer.lane);
      outer.position.x = x;
      outer.position.z = z;

      // Finish celebration: whole-duck hop (legs included, so it reads as a jump)
      if (racer.finished) {
        if (!finishTimes.current.has(racer.id)) finishTimes.current.set(racer.id, sceneTime.current);
        const t = sceneTime.current - finishTimes.current.get(racer.id)!;
        const hopHz = RACE_CONFIG.animation.hopHz;
        const amp = Math.min(1, t / 0.25); // ease-in
        outer.position.y = Math.abs(Math.sin(t * hopHz * Math.PI * 2)) * 0.45 * amp;
      } else {
        outer.position.y = 0;
      }

      // Footprints + straw dust on each step
      if (engine.status === 'running' && !racer.finished) {
        const step = Math.floor(racer.animPhase / Math.PI);
        if (lastStep.current[i] !== step) {
          lastStep.current[i] = step;
          const footZ = z + (step % 2 === 0 ? 0.3 : -0.3);
          effects.addFootprint(x - 0.4, footZ);
          effects.addDust(x, z, racer.speed);
        }
      }

      // Update label position
      const lbl = labelRefs.current[i];
      if (lbl) { lbl.position.x = x; lbl.position.z = z; lbl.position.y = outer.position.y; }

      // Fire quack when duck just finished
      if (racer.finished && !finishedRef.current.has(racer.id)) {
        finishedRef.current.add(racer.id);
        onDuckFinish?.(racer.id);
      }

      if (engine.status === 'running' && !racer.finished) {
        movement.state = 'run';
      } else if (racer.finished) {
        movement.state = 'finish';
      } else {
        movement.state = 'idle';
      }

      movement.params = gaitParams;
      if (!frozen) movement.update(dt);
    });
  });

  return (
    <>
      <group ref={groupRef} />
      {ducks.map(({ racer }, i) => (
        <group
          key={racer.id}
          ref={(el) => { labelRefs.current[i] = el; }}
          position={[0, 0, 0]}
        >
          <DuckLabel name={racer.name} color={racer.color} />
        </group>
      ))}
    </>
  );
}

useGLTF.preload(RACE_CONFIG.model.url);
