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
import { buildAccessory, makeEyes, makeTail } from './Accessories';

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

      // Vịt trắng (chạy TRƯỚC khi gắn phụ kiện để không bị tô trắng theo)
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.set('#ffffff');
        mat.roughness = 0.65;
        mat.metalness = 0.0;
        mesh.material = mat;
      });

      // Skin: đuôi màu riêng + phụ kiện gắn vào bone; mắt luôn có
      const skin = racer.skin;
      if (rig.head) {
        rig.head.add(makeEyes());
        if (skin?.hat) {
          const hat = buildAccessory(skin.hat);
          if (hat) rig.head.add(hat);
        }
        if (skin?.glasses) {
          const g = buildAccessory(skin.glasses);
          if (g) rig.head.add(g);
        }
        if (skin?.hair) {
          const h = buildAccessory(skin.hair);
          if (h) rig.head.add(h);
        }
      }
      if (rig.neck && skin?.scarf) {
        const s = buildAccessory(skin.scarf);
        if (s) rig.neck.add(s);
      }
      if (rig.body && skin?.bag) {
        const b = buildAccessory(skin.bag);
        if (b) rig.body.add(b);
      }
      if (rig.tail) {
        rig.tail.add(makeTail(skin?.tailColor ?? racer.color));
      }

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
