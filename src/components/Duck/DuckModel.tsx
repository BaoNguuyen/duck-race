import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE_CONFIG } from '../../game/raceConfig';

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
  /** Called once after inspection, so React can show the report. */
  onInspected: (info: DuckModelInfo) => void;
};

/**
 * Phase 1 component: loads the real GLB, measures it, normalizes scale and
 * ground contact, and reports skeleton/animation data up to the UI.
 *
 * The scene graph is cloned through SkeletonUtils so the same parsed GLTF
 * (buffers, textures, geometries) can back many ducks later without
 * re-downloading or re-parsing the file.
 */
export function DuckModel({ onInspected }: Props) {
  const groupRef = useRef<THREE.Group>(null);

  const { scene, animations } = useGLTF(RACE_CONFIG.model.url);
  const cloned = useMemo(() => skeletonClone(scene), [scene]);

  const prepared = useMemo(() => {
    const box = new THREE.Box3().setFromObject(cloned);
    const rawSize = box.getSize(new THREE.Vector3());
    const targetHeight = RACE_CONFIG.model.targetHeight;
    const appliedScale = rawSize.y > 1e-6 ? targetHeight / rawSize.y : 1;

    let skinnedMeshes = 0;
    let meshes = 0;
    let materials = 0;
    const bones: THREE.Bone[] = [];
    const materialSet = new Set<THREE.Material>();

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes += 1;
        const mesh = obj as THREE.Mesh;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          skinnedMeshes += 1;
          mesh.frustumCulled = false;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => materialSet.add(m));
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      }
      if ((obj as THREE.Bone).isBone) bones.push(obj as THREE.Bone);
    });
    materials = materialSet.size;

    // Feet on the ground after scaling.
    const groundOffset = appliedScale * (-box.min.y);

    return {
      rawSize: [rawSize.x, rawSize.y, rawSize.z] as [number, number, number],
      appliedScale,
      groundOffset,
      skinnedMeshes,
      meshes,
      materials,
      bones,
      animationNames: animations.map((a) => a.name),
    };
  }, [cloned, animations]);

  useEffect(() => {
    const info: DuckModelInfo = {
      url: RACE_CONFIG.model.url,
      found: true,
      rawSize: prepared.rawSize,
      appliedScale: prepared.appliedScale,
      skinnedMeshes: prepared.skinnedMeshes,
      meshes: prepared.meshes,
      materials: prepared.materials,
      bones: prepared.bones.length,
      animations: prepared.animationNames,
      boneNames: prepared.bones.slice(0, 40).map((b) => b.name),
    };
    onInspected(info);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared]);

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
