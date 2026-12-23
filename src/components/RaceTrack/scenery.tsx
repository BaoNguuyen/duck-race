import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG as CFG } from '../../game/raceConfig';
import { mulberry32, useSetInstances } from './utils';

/* ═══════════════════════════════════════════════════════════════
   MƯƠNG NƯỚC TRANG TRÍ
═══════════════════════════════════════════════════════════════ */

function Canal({ len, w }: { len:number; w:number }) {
  const canalZ = w/2 + 1.0 + 2.5 + 8; // ngoài hàng rào ~8 units
  const canalW = 3;

  // Sóng nhẹ vertex displacement
  const waterGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(len+20, canalW, Math.floor((len+20)/4), 4);
    return geo;
  }, [len, canalW]);

  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#2F9AA3',
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.88,
  }), []);

  // Lục bình nổi — cả hai bên mương trong một InstancedMesh
  const lilyRef = useRef<THREE.InstancedMesh>(null);
  const lilies = useMemo(() => {
    const rnd = mulberry32(555);
    const out: Array<{p:[number,number,number];s:[number,number,number];rY:number}> = [];
    for (const side of [1, -1]) {
      for (let i = 0; i < 12; i++) {
        out.push({
          p: [rnd()*(len+10)-5, 0.05, side*canalZ + (rnd()-0.5)*canalW*0.8] as [number,number,number],
          s: [0.4+rnd()*0.5, 0.05, 0.4+rnd()*0.5] as [number,number,number],
          rY: rnd()*Math.PI*2,
        });
      }
    }
    return out;
  }, [len, canalZ, canalW]);
  useSetInstances(lilyRef, lilies);

  // Cây sậy ở mép — cả hai bên mương trong một InstancedMesh
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const reeds = useMemo(() => {
    const rnd = mulberry32(777);
    const out: Array<{p:[number,number,number];s:[number,number,number];rY:number}> = [];
    for (const side of [1, -1]) {
      for (let i = 0; i < 24; i++) {
        out.push({
          p: [(rnd()*(len+10))-5, 0.6, side*canalZ + (rnd()-0.5)*canalW*0.8] as [number,number,number],
          s: [0.08, 0.8+rnd()*0.8, 0.08] as [number,number,number],
          rY: rnd()*Math.PI*2,
        });
      }
    }
    return out;
  }, [len, canalZ, canalW]);
  useSetInstances(reedRef, reeds);

  const tWave = useRef(0);
  useFrame((_, dt) => {
    tWave.current += dt * 0.8;
    const pos = waterGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, Math.sin(x*0.3 + tWave.current)*0.04 + Math.cos(z*0.5 + tWave.current*0.7)*0.02);
    }
    pos.needsUpdate = true;
    waterGeo.computeVertexNormals();
  });

  return (
    <>
      {[1,-1].map(side => (
        <group key={side} position={[len/2, 0, side*canalZ]}>
          {/* Mặt nước */}
          <mesh rotation={[-Math.PI/2,0,0]} geometry={waterGeo} material={waterMat} />
        </group>
      ))}
      {/* Lục bình + sậy: một InstancedMesh cho cả hai bên mương */}
      <instancedMesh ref={lilyRef} args={[undefined,undefined,lilies.length]} frustumCulled={false}>
        <cylinderGeometry args={[1,1,0.05,8]} />
        <meshStandardMaterial color="#3a7a30" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={reedRef} args={[undefined,undefined,reeds.length]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.04,0.06,1,5]} />
        <meshStandardMaterial color="#8b6914" roughness={0.9} />
      </instancedMesh>
    </>
  );
}

/* Cầu tre nhỏ bắc qua mương */
function BambooBridge({ x, w }: { x:number; w:number }) {
  const canalZ = w/2 + 1.0 + 2.5 + 8;
  const canalW = 3;
  return (
    <>
      {[1,-1].map(side => (
        <group key={side} position={[x, 0.1, side*canalZ]}>
          {/* Mặt cầu */}
          <mesh rotation={[-Math.PI/2,0,0]}>
            <planeGeometry args={[1.5, canalW+0.4]} />
            <meshStandardMaterial color="#b89040" roughness={0.9} />
          </mesh>
          {/* Lan can hai bên */}
          {[-0.65, 0.65].map(bz => (
            <mesh key={bz} position={[0, 0.3, bz*(canalW/2)]}>
              <boxGeometry args={[1.5, 0.3, 0.08]} />
              <meshStandardMaterial color="#c8a052" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CẢNH QUAN (cây, bụi, mây, đồi)
═══════════════════════════════════════════════════════════════ */

function Trees({ len, w }: { len:number; w:number }) {
  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const crownsRef = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.treeCount;

  const placements = useMemo(() => {
    const rnd = mulberry32(1337);
    return Array.from({length:count}, () => ({
      x: rnd()*(len+30)-15,
      z: (rnd()>0.5?1:-1) * (w/2 + 14 + rnd()*50),
      s: 0.8+rnd()*0.9,
      r: rnd()*Math.PI*2,
    }));
  }, [count, len, w]);

  const tT = useMemo(() => placements.map(p => ({
    p:[p.x, 0.9*p.s, p.z] as [number,number,number],
    s:[p.s,p.s,p.s] as [number,number,number], rY:p.r
  })), [placements]);
  const cT = useMemo(() => placements.map(p => ({
    p:[p.x, (0.9+1.6)*p.s, p.z] as [number,number,number],
    s:[p.s, p.s*1.2, p.s] as [number,number,number], rY:p.r
  })), [placements]);
  useSetInstances(trunksRef, tT);
  useSetInstances(crownsRef, cT);

  return (
    <group>
      <instancedMesh ref={trunksRef} args={[undefined,undefined,tT.length]} castShadow>
        <cylinderGeometry args={[0.2,0.28,1.8,7]} />
        <meshStandardMaterial color="#8B5E3C" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crownsRef} args={[undefined,undefined,cT.length]} castShadow>
        <icosahedronGeometry args={[1.6,1]} />
        <meshStandardMaterial color="#3a8a40" roughness={0.85} flatShading />
      </instancedMesh>
    </group>
  );
}

function Bushes({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.bushCount;
  const items = useMemo(() => {
    const rnd = mulberry32(4242);
    return Array.from({length:count}, () => {
      const s = 0.5+rnd()*0.7;
      return {
        p:[(rnd()*(len+20))-10, s*0.45, (rnd()>0.5?1:-1)*(w/2+2.5+rnd()*8)] as [number,number,number],
        s:[s*1.3, s*0.8, s*1.3] as [number,number,number], rY: 0,
      };
    });
  }, [count, len, w]);
  useSetInstances(ref, items);
  return (
    <instancedMesh ref={ref} args={[undefined,undefined,items.length]} castShadow>
      <icosahedronGeometry args={[0.9,1]} />
      <meshStandardMaterial color="#57a84f" roughness={0.95} flatShading />
    </instancedMesh>
  );
}

function Clouds({ len }: { len:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.cloudCount;
  const items = useMemo(() => {
    const rnd = mulberry32(99);
    return Array.from({length:count}, () => {
      const s = 3+rnd()*5;
      return { p:[rnd()*len-20, 24+rnd()*12, (rnd()-0.5)*300] as [number,number,number], s:[s*1.6,s*0.5,s] as [number,number,number], rY:0 };
    });
  }, [count, len]);
  useSetInstances(ref, items);
  return (
    <instancedMesh ref={ref} args={[undefined,undefined,items.length]}>
      <icosahedronGeometry args={[1,1]} />
      <meshStandardMaterial color="#f0f4ff" roughness={1} flatShading />
    </instancedMesh>
  );
}

function Hills({ len }: { len:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.hillCount;
  const items = useMemo(() => {
    const rnd = mulberry32(555);
    return Array.from({length:count}, () => {
      const s = 28+rnd()*28;
      return { p:[rnd()*len-30, -s*0.38, (rnd()>0.5?1:-1)*(130+rnd()*80)] as [number,number,number], s:[s,s*0.7,s] as [number,number,number], rY:0 };
    });
  }, [count, len]);
  useSetInstances(ref, items);
  return (
    <instancedMesh ref={ref} args={[undefined,undefined,items.length]}>
      <sphereGeometry args={[1,14,10]} />
      <meshStandardMaterial color="#7ecf6a" roughness={1} flatShading />
    </instancedMesh>
  );
}
export { Canal, BambooBridge, Trees, Bushes, Clouds, Hills };
