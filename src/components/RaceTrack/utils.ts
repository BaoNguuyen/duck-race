import { useLayoutEffect, type RefObject } from 'react';
import * as THREE from 'three';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════════════ */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function setInstances(
  mesh: THREE.InstancedMesh,
  items: Array<{ p: [number,number,number]; s?: [number,number,number]; rY?: number }>,
) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  items.forEach((it, i) => {
    p.set(it.p[0], it.p[1], it.p[2]);
    s.set(it.s?.[0]??1, it.s?.[1]??1, it.s?.[2]??1);
    q.setFromAxisAngle(new THREE.Vector3(0,1,0), it.rY??0);
    m.compose(p,q,s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function useSetInstances(
  ref: RefObject<THREE.InstancedMesh | null>,
  items: Array<{ p: [number,number,number]; s?: [number,number,number]; rY?: number }>,
) {
  useLayoutEffect(() => {
    if (ref.current) setInstances(ref.current, items);
  }, [ref, items]);
}
export { mulberry32, canvasTex, setInstances, useSetInstances };
