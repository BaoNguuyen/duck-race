import * as THREE from 'three';

/**
 * Named anchors of the duck GLB's node hierarchy. The GLB has no skin, so the
 * rig is just animated Object3D nodes; we address them by name once and cache
 * the references for every frame of animation.
 *
 * Node names present in the file:
 *   duck > body > { skin, wing, wing, tail, neck > head, leg_0 > hip_0 > knee_0 > foot_0, leg_1 > ... }
 */
export type DuckRig = {
  root: THREE.Object3D;
  body: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  tail: THREE.Object3D | null;
  /** Two sibling nodes both named "wing". */
  wings: THREE.Object3D[];
  /** Index 0 = leg_0 chain, index 1 = leg_1 chain. */
  hips: Array<THREE.Object3D | null>;
  knees: Array<THREE.Object3D | null>;
  feet: Array<THREE.Object3D | null>;
  /** Nodes the GLB "Walk" clip animates (rotation/translation channels). */
  animatedNodes: THREE.Object3D[];
};

function findFirst(root: THREE.Object3D, name: string): THREE.Object3D | null {
  return root.getObjectByName(name) ?? null;
}

function findAllNamed(root: THREE.Object3D, name: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === name) out.push(o);
  });
  return out;
}

const CLIP_TARGETS = [
  'body',
  'neck',
  'head',
  'tail',
  'leg_0',
  'hip_0',
  'knee_0',
  'foot_0',
  'leg_1',
  'hip_1',
  'knee_1',
  'foot_1',
];

export function buildRig(root: THREE.Object3D): DuckRig {
  const animatedNodes: THREE.Object3D[] = [];
  for (const name of CLIP_TARGETS) {
    const node = findFirst(root, name);
    if (node) animatedNodes.push(node);
  }

  return {
    root,
    body: findFirst(root, 'body'),
    neck: findFirst(root, 'neck'),
    head: findFirst(root, 'head'),
    tail: findFirst(root, 'tail'),
    wings: findAllNamed(root, 'wing'),
    hips: [findFirst(root, 'hip_0'), findFirst(root, 'hip_1')],
    knees: [findFirst(root, 'knee_0'), findFirst(root, 'knee_1')],
    feet: [findFirst(root, 'foot_0'), findFirst(root, 'foot_1')],
    animatedNodes,
  };
}
