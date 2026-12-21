import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE_CONFIG } from '../../game/raceConfig';
import { buildRig } from '../../game/duckRig';
import { DuckMovement } from '../../game/duckMovement';
import { RaceEngine } from '../../game/raceEngine';

type Props = {
  engine: RaceEngine;
};

/**
 * Phase 4: Renders all ducks in the race.
 * Each duck is a full skeleton clone with its own AnimationMixer and
 * DuckMovement driver. The engine.update() call lives here so it runs
 * in the R3F frame loop at the correct deltaTime.
 */
export function RaceScene({ engine }: Props) {
  const { scene, animations } = useGLTF(RACE_CONFIG.model.url);
  const groupRef = useRef<THREE.Group>(null);

  // Build one normalized template once; clones are made from it.
  const template = useMemo(() => {
    const cloned = skeletonClone(scene);
    const box = new THREE.Box3().setFromObject(cloned);
    const rawSize = box.getSize(new THREE.Vector3());
    const scale = rawSize.y > 1e-6 ? RACE_CONFIG.model.targetHeight / rawSize.y : 1;
    // Lift duck so its feet sit on y=0.
    const groundOffset = scale * -box.min.y;

    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      }
    });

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

      // Tint every mesh on this duck with the racer's jersey color.
      const tintColor = new THREE.Color(racer.color);
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          // Clone material so tinting one duck doesn't affect others.
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          // Blend the duck's natural color with the jersey tint (subtle overlay).
          mat.color.lerp(tintColor, 0.25);
          mesh.material = mat;
        }
      });

      const outer = new THREE.Group();
      const inner = new THREE.Group();
      inner.add(cloned);
      inner.scale.setScalar(template.scale);
      inner.position.y = template.groundOffset;
      // Model's natural forward is +Z; rotate -90° around Y to face +X (direction of travel).
      inner.rotation.y = Math.PI / 2;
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

  useFrame((_, dt) => {
    // Advance the race engine (positions, ranks, countdown).
    engine.update(dt);

    // Don't animate when paused (keep ducks frozen in place).
    const frozen = engine.status === 'paused';

    ducks.forEach(({ racer, outer, movement }) => {
      // World position: X = along track, Z = lane offset.
      outer.position.x = racer.x;
      outer.position.z = engine.getLaneZ(racer.lane);

      // Choose gait state.
      if (engine.status === 'running' && !racer.finished) {
        movement.state = 'run';
      } else if (racer.finished) {
        movement.state = 'finish';
      } else {
        movement.state = 'idle';
      }

      if (!frozen) movement.update(dt);
    });
  });

  return <group ref={groupRef} />;
}

useGLTF.preload(RACE_CONFIG.model.url);
