import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE_CONFIG } from '../../game/raceConfig';
import { buildRig } from '../../game/duckRig';
import { DuckMovement } from '../../game/duckMovement';
import { buildAccessory, makeEyes, makeTail } from '../Race/Accessories';
import type { DuckSkin } from '../../game/skins';

/* Giải phóng material clone (geometry được share với template — KHÔNG dispose) */
function disposeMaterials(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m.dispose());
  });
}

/** 1 con vịt đầy đủ skin, idle animation, đặt trong group xoay chậm. */
function PreviewDuck({ skin }: { skin: DuckSkin }) {
  const { scene, animations } = useGLTF(RACE_CONFIG.model.url);
  const spinRef = useRef<THREE.Group>(null);

  const duck = useMemo(() => {
    const cloned = skeletonClone(scene);
    cloned.traverse((obj) => {
      const mesh = obj as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh) mesh.pose();
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const rawSize = box.getSize(new THREE.Vector3());
    const scale = rawSize.y > 1e-6 ? RACE_CONFIG.model.targetHeight / rawSize.y : 1;

    const rig = buildRig(cloned);

    // Vịt trắng — clone material riêng để không ảnh hưởng template
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mat.color.set('#ffffff');
      mat.roughness = 0.65;
      mat.metalness = 0;
      mesh.material = mat;
    });

    // Skin: mắt luôn có + phụ kiện theo slot + đuôi màu
    if (rig.head) {
      rig.head.add(makeEyes());
      if (skin.hat)     { const h = buildAccessory(skin.hat);     if (h) rig.head.add(h); }
      if (skin.glasses) { const g = buildAccessory(skin.glasses); if (g) rig.head.add(g); }
      if (skin.hair)    { const h2 = buildAccessory(skin.hair);   if (h2) rig.head.add(h2); }
    }
    if (rig.neck && skin.scarf) { const s = buildAccessory(skin.scarf); if (s) rig.neck.add(s); }
    if (rig.body && skin.bag)   { const b = buildAccessory(skin.bag);   if (b) rig.body.add(b); }
    if (rig.tail) rig.tail.add(makeTail(skin.tailColor));

    const inner = new THREE.Group();
    inner.add(cloned);
    inner.scale.setScalar(scale);
    inner.position.y = scale * -box.min.y;
    inner.rotation.y = THREE.MathUtils.degToRad(RACE_CONFIG.model.yawCorrectionDeg);
    const outer = new THREE.Group();
    outer.add(inner);

    const mixer = new THREE.AnimationMixer(cloned);
    const action = animations.length > 0 ? mixer.clipAction(animations[0]) : null;
    const movement = new DuckMovement(mixer, action, rig);
    movement.state = 'idle';

    return { outer, movement, cloned };
  }, [scene, animations, skin]);

  // Dọn material khi skin đổi / unmount
  useEffect(() => () => disposeMaterials(duck.cloned), [duck]);

  useFrame((_, dt) => {
    duck.movement.update(dt);
    if (spinRef.current) spinRef.current.rotation.y += dt * 0.7; // xoay chậm
  });

  return (
    <group ref={spinRef}>
      <primitive object={duck.outer} />
    </group>
  );
}

/** Canvas preview nhỏ — đặt trong panel, cao ~140-160px. */
export function DuckPreview({ skin, height = 150 }: { skin: DuckSkin; height?: number }) {
  return (
    <div className="duck-preview" style={{ height }}>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [2.9, 2.0, 3.2], fov: 40 }}
        onCreated={({ camera }) => camera.lookAt(0, 1.35, 0)}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[3, 5, 2]} intensity={1.15} />
        <directionalLight position={[-3, 2, -2]} intensity={0.3} />
        <PreviewDuck skin={skin} />
      </Canvas>
    </div>
  );
}

useGLTF.preload(RACE_CONFIG.model.url);
