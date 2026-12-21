import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE_CONFIG } from '../../game/raceConfig';
import { buildRig, type DuckRig } from '../../game/duckRig';
import { DuckMovement, type GaitParams, type GaitState } from '../../game/duckMovement';

export type DuckModelInfo = {
  url: string;
  found: boolean;
  /** Raw size of the GLB scene, before normalization. */
  rawSize: [number, number, number];
  /** Scale factor applied so the duck is `targetHeight` units tall. */
  appliedScale: number;
  skinnedMeshes: number;
  meshes: number;
  bones: number;
  materials: number;
  /** Names of embedded AnimationClips, if any. */
  animations: string[];
  boneNames: string[];
};

type Props = {
  gaitState: GaitState;
  gaitParams: GaitParams;
  /** Called once after inspection, so React can show the report. */
  onInspected: (info: DuckModelInfo) => void;
};

/**
 * Phase 2 component: loads the real GLB, normalizes scale/ground contact,
 * builds the named rig, then runs the layered Walk-clip + procedural waddle
 * animation every frame.
 *
 * The scene graph is cloned through SkeletonUtils so the same parsed GLTF
 * (buffers, textures, geometries) can back many ducks later without
 * re-downloading or re-parsing the file.
 */
export function DuckModel({ gaitState, gaitParams, onInspected }: Props) {
  const groupRef = useRef<THREE.Group>(null);

  const { scene, animations } = useGLTF(RACE_CONFIG.model.url);
  const cloned = useMemo(() => skeletonClone(scene), [scene]);
  const rig = useMemo<DuckRig>(() => buildRig(cloned), [cloned]);

  const prepared = useMemo(() => {
    const box = new THREE.Box3().setFromObject(cloned);
    const rawSize = box.getSize(new THREE.Vector3());
    const targetHeight = RACE_CONFIG.model.targetHeight;
    const appliedScale = rawSize.y > 1e-6 ? targetHeight / rawSize.y : 1;

    let skinnedMeshes = 0;
    let meshes = 0;
    const materialSet = new Set<THREE.Material>();

    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        meshes += 1;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          skinnedMeshes += 1;
          mesh.frustumCulled = false;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => materialSet.add(m));
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      }
    });

    // Feet on the ground after scaling.
    const groundOffset = appliedScale * -box.min.y;

    return {
      rawSize: [rawSize.x, rawSize.y, rawSize.z] as [number, number, number],
      appliedScale,
      groundOffset,
      skinnedMeshes,
      meshes,
      materials: materialSet.size,
      animationNames: animations.map((a) => a.name),
      rigNodeCount: rig.animatedNodes.length,
      boneNames: rig.animatedNodes.map((n) => n.name),
    };
  }, [cloned, animations, rig]);

  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);
  const action = useMemo(() => {
    if (!animations.length) return null;
    return mixer.clipAction(animations[0]);
  }, [mixer, animations]);
  const movement = useMemo(
    () => new DuckMovement(mixer, action, rig),
    [mixer, action, rig],
  );

  useEffect(() => {
    movement.state = gaitState;
  }, [gaitState, movement]);
  useEffect(() => {
    movement.params = { ...gaitParams };
  }, [gaitParams, movement]);

  useEffect(() => {
    const info: DuckModelInfo = {
      url: RACE_CONFIG.model.url,
      found: true,
      rawSize: prepared.rawSize,
      appliedScale: prepared.appliedScale,
      skinnedMeshes: prepared.skinnedMeshes,
      meshes: prepared.meshes,
      materials: prepared.materials,
      bones: prepared.rigNodeCount,
      animations: prepared.animationNames,
      boneNames: prepared.boneNames,
    };
    onInspected(info);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared]);

  useFrame((_, dt) => {
    movement.update(dt);
  });

  const yaw = THREE.MathUtils.degToRad(RACE_CONFIG.model.yawCorrectionDeg);

  return (
    <group ref={groupRef}>
      <primitive
        object={cloned}
        scale={prepared.appliedScale}
        position={[0, prepared.groundOffset, 0]}
        rotation={[0, yaw, 0]}
      />
      {/* Forward marker: points along +X so orientation is easy to verify. */}
      <mesh position={[0.9, 0.55, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <coneGeometry args={[0.12, 0.5, 12]} />
        <meshBasicMaterial color="#ff5d5d" />
      </mesh>
    </group>
  );
}

// Single network + parse per session; every future duck reuses this cache.
useGLTF.preload(RACE_CONFIG.model.url);
