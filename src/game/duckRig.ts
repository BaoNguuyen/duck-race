import * as THREE from 'three';

/**
 * Node map for vit_chuyen_dong.glb
 *
 * Hierarchy (from GLB):
 *   con_vit
 *     goc
 *       than      ← body (rotation + translation animated)
 *         co      ← neck
 *           dau   ← head
 *         duoi    ← tail
 *         chan_trai ← left leg
 *         chan_phai ← right leg
 *
 * Animation clip "di_bo" drives: than, co, dau, duoi, chan_trai, chan_phai
 */
export type DuckRig = {
  root:      THREE.Object3D;
  body:      THREE.Object3D | null; // than
  neck:      THREE.Object3D | null; // co
  head:      THREE.Object3D | null; // dau
  tail:      THREE.Object3D | null; // duoi
  legL:      THREE.Object3D | null; // chan_trai
  legR:      THREE.Object3D | null; // chan_phai
  /** All nodes that the clip targets — used to verify the rig loaded OK. */
  animatedNodes: THREE.Object3D[];
};

function find(root: THREE.Object3D, name: string): THREE.Object3D | null {
  return root.getObjectByName(name) ?? null;
}

const CLIP_TARGETS = ['than', 'co', 'dau', 'duoi', 'chan_trai', 'chan_phai'];

export function buildRig(root: THREE.Object3D): DuckRig {
  const animatedNodes: THREE.Object3D[] = [];
  for (const name of CLIP_TARGETS) {
    const n = find(root, name);
    if (n) animatedNodes.push(n);
  }

  return {
    root,
    body:  find(root, 'than'),
    neck:  find(root, 'co'),
    head:  find(root, 'dau'),
    tail:  find(root, 'duoi'),
    legL:  find(root, 'chan_trai'),
    legR:  find(root, 'chan_phai'),
    animatedNodes,
  };
}
