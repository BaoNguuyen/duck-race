import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RACE_CONFIG as CFG } from '../../game/raceConfig';
import { LANE_WIDTH } from '../../game/raceEngine';
import { RaceEffects } from './RaceEffects';
import { SantaClaus } from './SantaClaus';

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
  ref: React.RefObject<THREE.InstancedMesh | null>,
  items: Array<{ p: [number,number,number]; s?: [number,number,number]; rY?: number }>,
) {
  useLayoutEffect(() => {
    if (ref.current) setInstances(ref.current, items);
  }, [ref, items]);
}

/* ═══════════════════════════════════════════════════════════════
   TEXTURES
═══════════════════════════════════════════════════════════════ */

function useDirtTexture() {
  return useMemo(() => canvasTex(512, 512, (ctx) => {
    // Base: đất nện vàng nâu
    ctx.fillStyle = '#C79A62';
    ctx.fillRect(0, 0, 512, 512);

    const rnd = mulberry32(42);
    // Lốm đốm đất sậm
    for (let i = 0; i < 1200; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      const r = 1 + rnd() * 4;
      ctx.fillStyle = rnd() > 0.5 ? '#A07840' : '#B08850';
      ctx.beginPath(); ctx.ellipse(x, y, r, r*0.6, rnd()*Math.PI, 0, Math.PI*2);
      ctx.fill();
    }
    // Rơm rải ngẫu nhiên
    ctx.strokeStyle = '#D4B464';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 300; i++) {
      const x = rnd()*512, y = rnd()*512;
      const len = 8 + rnd()*20;
      const angle = rnd()*Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle)*len, y + Math.sin(angle)*len);
      ctx.stroke();
    }
    // Vệt bánh xe mờ dọc theo track
    ctx.strokeStyle = 'rgba(90,60,20,0.18)';
    ctx.lineWidth = 14;
    for (const yz of [170, 342]) {
      ctx.beginPath(); ctx.moveTo(0, yz); ctx.lineTo(512, yz); ctx.stroke();
    }
  }), []);
}

function useGrassTexture() {
  return useMemo(() => canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#5a9e44';
    ctx.fillRect(0, 0, 256, 256);
    const rnd = mulberry32(77);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#4e8f3a' : '#6ab050';
      ctx.fillRect(rnd()*256, rnd()*256, 2+rnd()*4, 2+rnd()*3);
    }
  }), []);
}

function useCheckerTex() {
  return useMemo(() => canvasTex(128, 128, (ctx) => {
    const cell = 16;
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
      ctx.fillStyle = (x+y)%2===0 ? '#fff' : '#222';
      ctx.fillRect(x*cell, y*cell, cell, cell);
    }
  }), []);
}

function useFlagTex(label: string, color: string) {
  return useMemo(() => canvasTex(256, 192, (ctx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(256,0); ctx.lineTo(256,192); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.font = 'bold 90px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 100, 100);
  }), [label, color]);
}

/* ═══════════════════════════════════════════════════════════════
   GROUND + TRACK SURFACE
═══════════════════════════════════════════════════════════════ */

function Ground({ grassTex }: { grassTex: THREE.Texture }) {
  const tex = grassTex;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  return (
    <mesh rotation={[-Math.PI/2,0,0]} receiveShadow>
      <planeGeometry args={[1200, 1200]} />
      <meshStandardMaterial map={tex} roughness={1} />
    </mesh>
  );
}

function TrackSurface({ len, w, dirtTex }: { len:number; w:number; dirtTex:THREE.Texture }) {
  const t = dirtTex;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(len/8, w/8);
  return (
    <mesh rotation={[-Math.PI/2,0,0]} position={[len/2, 0.01, 0]} receiveShadow>
      <planeGeometry args={[len+20, w]} />
      <meshStandardMaterial map={t} roughness={0.9} />
    </mesh>
  );
}

/* mép đường: dải cỏ khô + rơm */
function TrackEdge({ len, w }: { len:number; w:number }) {
  const edgeTex = useMemo(() => canvasTex(256, 64, (ctx) => {
    ctx.fillStyle = '#a8923a';
    ctx.fillRect(0,0,256,64);
    const rnd = mulberry32(55);
    ctx.strokeStyle = '#c8a84a'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 120; i++) {
      const x = rnd()*256, y = rnd()*64, l = 6+rnd()*14, a = rnd()*Math.PI;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(a)*l, y+Math.sin(a)*l); ctx.stroke();
    }
  }), []);
  const edgeW = 2.5;
  return (
    <>
      {[1,-1].map(side => (
        <mesh key={side} rotation={[-Math.PI/2,0,0]}
          position={[len/2, 0.012, side*(w/2 + edgeW/2)]} receiveShadow>
          <planeGeometry args={[len+20, edgeW]} />
          <meshStandardMaterial map={edgeTex} roughness={1} />
        </mesh>
      ))}
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LANE MARKERS (cọc tre + vạch đứt)
═══════════════════════════════════════════════════════════════ */

function LaneMarkers({ len, w, duckCount }: { len:number; w:number; duckCount:number }) {
  const stakesRef = useRef<THREE.InstancedMesh>(null);
  const LANE_W = w / duckCount;
  const showLines = duckCount <= 20;

  // Vạch đứt mỗi làn (chỉ khi n <= 20)
  const dashTex = useMemo(() => canvasTex(16, 128, (ctx) => {
    ctx.fillStyle = 'transparent';
    ctx.clearRect(0,0,16,128);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(0, 0, 16, 55);
  }), []);

  // Cọc tre ở rìa, cứ 10 units
  const stakes = useMemo(() => {
    const out: Array<{p:[number,number,number];s:[number,number,number];rY:number}> = [];
    const rnd = mulberry32(321);
    for (let x = 10; x < len; x += 10) {
      [1,-1].forEach(side => {
        out.push({
          p: [x, 0.4, side*(w/2+0.6)] as [number,number,number],
          s: [0.12, 0.8+rnd()*0.3, 0.12] as [number,number,number],
          rY: rnd()*0.3,
        });
      });
    }
    return out;
  }, [len, w]);
  useSetInstances(stakesRef, stakes);

  // Vạch phân làn (plane dọc)
  const laneLines = useMemo(() => {
    if (!showLines) return [];
    const lines = [];
    for (let i = 1; i < duckCount; i++) {
      const z = -w/2 + i * LANE_W;
      lines.push(z);
    }
    return lines;
  }, [duckCount, LANE_W, w, showLines]);

  return (
    <group>
      {/* Vạch phân làn nét đứt */}
      {laneLines.map((z, i) => (
        <mesh key={i} rotation={[-Math.PI/2, 0, 0]} position={[len/2, 0.025, z]}>
          <planeGeometry args={[len, 0.08]} />
          <meshStandardMaterial map={dashTex} transparent alphaTest={0.3} roughness={1} />
        </mesh>
      ))}
      {/* Vạch rìa hai bên luôn hiện */}
      {[1,-1].map(side => (
        <mesh key={side} rotation={[-Math.PI/2,0,0]} position={[len/2, 0.025, side*(w/2-0.05)]}>
          <planeGeometry args={[len, 0.15]} />
          <meshStandardMaterial color="#ffffffcc" transparent roughness={1} />
        </mesh>
      ))}
      {/* Cọc tre rìa */}
      <instancedMesh ref={stakesRef} args={[undefined,undefined,stakes.length]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 1, 6]} />
        <meshStandardMaterial color="#c8a052" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   VẠCH XUẤT PHÁT & ĐÍCH
═══════════════════════════════════════════════════════════════ */

function StartLine({ w }: { w:number }) {
  return (
    <group>
      {/* Dải vôi trắng */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[1.8, w]} />
        <meshStandardMaterial color="#f5f5f0" roughness={0.7} />
      </mesh>
      {/* Hai cột tre */}
      {[1,-1].map(s => (
        <mesh key={s} position={[0, 1.5, s*(w/2+0.5)]} castShadow>
          <cylinderGeometry args={[0.12, 0.15, 3, 7]} />
          <meshStandardMaterial color="#c8a052" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function FinishLine({ len, w, checkerTex }: { len:number; w:number; checkerTex:THREE.Texture }) {
  return (
    <group>
      <mesh rotation={[-Math.PI/2,0,0]} position={[len, 0.03, 0]}>
        <planeGeometry args={[2.8, w]} />
        <meshStandardMaterial map={checkerTex} roughness={0.7} />
      </mesh>
      {[1,-1].map(s => (
        <mesh key={s} position={[len, 1.5, s*(w/2+0.5)]} castShadow>
          <cylinderGeometry args={[0.12, 0.15, 3, 7]} />
          <meshStandardMaterial color="#c8a052" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MỐC TIẾN ĐỘ 25% / 50% / 75%
═══════════════════════════════════════════════════════════════ */

function ProgressMarker({ x, w, label, color }: { x:number; w:number; label:string; color:string }) {
  const flagTex = useFlagTex(label, color);
  return (
    <group position={[x, 0, 0]}>
      {/* Dải rơm bện nằm ngang */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[0, 0.025, 0]}>
        <planeGeometry args={[1.2, w]} />
        <meshStandardMaterial color="#c8a84a" roughness={1} />
      </mesh>
      {/* Hai cột tre + cờ */}
      {[1,-1].map(s => (
        <group key={s} position={[0, 0, s*(w/2+0.6)]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 2.4, 6]} />
            <meshStandardMaterial color="#b89040" roughness={0.9} />
          </mesh>
          <mesh position={[0.6, 2.1, 0]} rotation={[0,0,0]}>
            <planeGeometry args={[1.2, 0.9]} />
            <meshStandardMaterial map={flagTex} side={THREE.DoubleSide} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CỔNG START / FINISH
═══════════════════════════════════════════════════════════════ */

function Gate({ x, label, w }: { x:number; label:string; w:number }) {
  const bannerTex = useMemo(() => canvasTex(512, 128, (ctx) => {
    const g = ctx.createLinearGradient(0,0,512,0);
    g.addColorStop(0,'#8B4513'); g.addColorStop(0.5,'#D2691E'); g.addColorStop(1,'#8B4513');
    ctx.fillStyle = g; ctx.fillRect(0,0,512,128);
    // Mái lá giả
    ctx.fillStyle = '#5a7a30';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(512,0); ctx.lineTo(480,40); ctx.lineTo(32,40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 88);
  }), [label]);

  const hz = w/2 + 1.2;
  const h = 6.5;
  return (
    <group position={[x,0,0]}>
      {/* Cột tre hai bên */}
      {[-hz, hz].map(pz => (
        <mesh key={pz} position={[0, h/2, pz]} castShadow>
          <cylinderGeometry args={[0.2, 0.25, h, 7]} />
          <meshStandardMaterial color="#c8a052" roughness={0.85} />
        </mesh>
      ))}
      {/* Xà ngang */}
      <mesh position={[0, h, 0]} castShadow>
        <boxGeometry args={[0.4, 0.5, hz*2]} />
        <meshStandardMaterial color="#b89040" roughness={0.8} />
      </mesh>
      {/* Mái lá + biển */}
      <mesh position={[0, h+0.3, 0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[2.5, hz*1.8]} />
        <meshStandardMaterial map={bannerTex} side={THREE.DoubleSide} roughness={0.7} transparent alphaTest={0.1} />
      </mesh>
      {/* Băng rôn caro dưới xà */}
      <mesh position={[0, h-0.8, 0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[0.8, hz*2]} />
        <meshStandardMaterial color="#222" roughness={0.9} />
      </mesh>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SÂN RƠM SAU ĐÍCH
═══════════════════════════════════════════════════════════════ */

function StrawYard({ len, w }: { len:number; w:number }) {
  const strawRef = useRef<THREE.InstancedMesh>(null);
  const strawTex = useMemo(() => canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#c8a442';
    ctx.fillRect(0,0,256,256);
    const rnd = mulberry32(99);
    ctx.strokeStyle = '#e0bc50'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 400; i++) {
      const x=rnd()*256,y=rnd()*256,l=10+rnd()*25,a=rnd()*Math.PI;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); ctx.stroke();
    }
  }), []);

  // Bó rơm thấp rải ngẫu nhiên
  const bales = useMemo(() => {
    const rnd = mulberry32(888);
    return Array.from({length:18}, () => ({
      p: [len + 5 + rnd()*20, 0.25, (rnd()-0.5)*w*0.8] as [number,number,number],
      s: [0.8+rnd()*0.6, 0.5+rnd()*0.3, 0.6+rnd()*0.5] as [number,number,number],
      rY: rnd()*Math.PI,
    }));
  }, [len, w]);
  useSetInstances(strawRef, bales);

  return (
    <group>
      {/* Mặt sân rơm */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[len+13, 0.015, 0]} receiveShadow>
        <planeGeometry args={[26, w+4]} />
        <meshStandardMaterial map={strawTex} roughness={1} />
      </mesh>
      {/* Bó rơm */}
      <instancedMesh ref={strawRef} args={[undefined,undefined,bales.length]} castShadow>
        <boxGeometry args={[1,1,1]} />
        <meshStandardMaterial color="#c8a442" roughness={1} />
      </instancedMesh>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   HÀNG RÀO TRE
═══════════════════════════════════════════════════════════════ */

function BambooFence({ len, w }: { len:number; w:number }) {
  const postsRef = useRef<THREE.InstancedMesh>(null);
  const fenceZ = w/2 + 1.0;
  const spacing = CFG.scenery.fencePostSpacing;
  const count = Math.floor((len+20) / spacing);

  const posts = useMemo(() => {
    const out: Array<{p:[number,number,number]}> = [];
    for (let i = 0; i <= count; i++) {
      const x = i*spacing - 5;
      out.push({p:[x, 0.575, fenceZ]},{p:[x, 0.575, -fenceZ]});
    }
    return out;
  }, [count, fenceZ]);
  useSetInstances(postsRef, posts.map(p => ({...p, s:[1,1,1] as [number,number,number]})));

  return (
    <group>
      <instancedMesh ref={postsRef} args={[undefined,undefined,posts.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.15, 6]} />
        <meshStandardMaterial color="#b89040" roughness={0.9} />
      </instancedMesh>
      {[fenceZ, -fenceZ].map(fz => (
        <group key={fz}>
          {[0.45, 0.85].map(hy => (
            <mesh key={hy} position={[len/2, hy, fz]} castShadow>
              <boxGeometry args={[len+10, 0.08, 0.08]} />
              <meshStandardMaterial color="#c8a052" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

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

/* ═══════════════════════════════════════════════════════════════
   GIÁNG SINH + NEON DECORATIONS
═══════════════════════════════════════════════════════════════ */

const NEON_PALETTE = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585'];
const XMAS_DARK = '#1f6b3a';
const XMAS_LIGHT = '#2e8b57';

/** Đặt instance + màu cho một InstancedMesh một lần. */
function useNeonInstances(
  ref: React.RefObject<THREE.InstancedMesh | null>,
  items: Array<{ p: [number,number,number]; c?: string; s?: [number,number,number]; rY?: number; rx?: number }>,
) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    items.forEach((it, i) => {
      p.set(it.p[0], it.p[1], it.p[2]);
      s.set(it.s?.[0] ?? 1, it.s?.[1] ?? 1, it.s?.[2] ?? 1);
      e.set(it.rx ?? 0, it.rY ?? 0, 0);
      q.setFromEuler(e);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (it.c) mesh.setColorAt(i, col.set(it.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, items]);
}

/* Dây đèn neon chạy dọc hai mép đường — bóng đèn nhỏ theo đường cong parabol */
function NeonStringLights({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const fenceZ = w/2 + 1.0;
  const spacing = CFG.scenery.fencePostSpacing;

  const items = useMemo(() => {
    const out: Array<{p:[number,number,number];c:string}> = [];
    let ci = 0;
    for (let x0 = -5; x0 < len + 15; x0 += spacing) {
      const x1 = x0 + spacing;
      for (const side of [1, -1]) {
        const z = side * fenceZ;
        const N = 8;
        for (let i = 0; i < N; i++) {
          const t = (i + 0.5) / N;
          const x = x0 + t * (x1 - x0);
          const y = 2.1 - 0.6 * 4 * t * (1 - t); // parabol sag
          out.push({ p: [x, y, z], c: NEON_PALETTE[ci++ % NEON_PALETTE.length] });
        }
      }
    }
    return out;
  }, [len, w, fenceZ, spacing]);
  useNeonInstances(ref, items);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#ffffff" />
    </instancedMesh>
  );
}

/* Dây neon neon-dạng vòng cung ngang cổng (start/finish) + ngôi sao vàng trên nóc */
function FestiveGateDressing({ x, w }: { x:number; w:number }) {
  const bulbsRef = useRef<THREE.InstancedMesh>(null);
  const hz = w/2 + 1.2;
  const gateH = 6.5;

  const bulbs = useMemo(() => {
    const out: Array<{p:[number,number,number];c:string}> = [];
    const N = 16;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      const z = -hz + t * hz * 2;
      const y = gateH + 0.9 - 0.9 * 4 * t * (1 - t);
      out.push({ p: [x, y, z], c: NEON_PALETTE[i % NEON_PALETTE.length] });
    }
    return out;
  }, [x, hz, gateH]);
  useNeonInstances(bulbsRef, bulbs);

  return (
    <group>
      {/* Vòng cung bóng đèn dưới mái cổng */}
      <instancedMesh ref={bulbsRef} args={[undefined, undefined, bulbs.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {/* Ngôi sao vàng phát sáng trên nóc */}
      <mesh position={[x, gateH + 1.9, 0]}>
        <octahedronGeometry args={[0.85, 0]} />
        <meshBasicMaterial color="#ffd166" />
      </mesh>
    </group>
  );
}

/* Cờ tam giác Giáng sinh giăng ngang đường cứ ~40 units */
function Bunting({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const FLAG_COLORS = ['#d62828', '#f77f00', '#fcbf49', '#2a9d8f', '#e63946', '#ffd166'];

  const items = useMemo(() => {
    const out: Array<{p:[number,number,number];c:string;rx:number;rY:number}> = [];
    const half = w/2 + 3.5;
    for (let x = 24; x < len; x += 40) {
      const N = 18;
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N;
        const z = -half + t * half * 2;
        const y = 5.4 - 1.0 * 4 * t * (1 - t);
        out.push({
          p: [x, y - 0.42, z],
          c: FLAG_COLORS[(i + Math.floor(x / 40)) % FLAG_COLORS.length],
          rx: Math.PI, rY: (i % 2 === 0 ? 1 : -1) * 0.25,
        });
      }
    }
    return out;
  }, [len, w]);
  useNeonInstances(ref, items);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false} castShadow>
      <coneGeometry args={[0.42, 0.85, 3]} />
      <meshStandardMaterial color="#ffffff" roughness={0.8} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/* Gậy kẹo mini cắm hai bên đường */
function CandyCanes({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const stripeTex = useMemo(() => canvasTex(64, 256, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#d62828';
    for (let y = -64; y < 320; y += 64) {
      ctx.save(); ctx.translate(32, y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-8, -90, 16, 180); ctx.restore();
    }
  }), []);
  stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
  stripeTex.repeat.set(1, 2);

  const items = useMemo(() => {
    const out: Array<{p:[number,number,number];rY:number;rx:number}> = [];
    for (let x = 14; x < len; x += 22) {
      for (const side of [1, -1]) {
        if ((Math.round(x / 22) + (side > 0 ? 0 : 1)) % 3 === 0) continue; // thưa bớt
        out.push({
          p: [x + (Math.random() - 0.5) * 2, 0.55, side * (w/2 + 1.8 + Math.random() * 1.2)],
          rY: Math.random() * Math.PI * 2,
          rx: (Math.random() - 0.5) * 0.15,
        });
      }
    }
    return out;
  }, [len, w]);
  useNeonInstances(ref, items);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow frustumCulled={false}>
      <cylinderGeometry args={[0.09, 0.09, 1.1, 8]} />
      <meshStandardMaterial map={stripeTex} roughness={0.6} />
    </instancedMesh>
  );
}

/* Cây thông Noel ngoài hàng rào — 3 tầng lá + sao vàng + đèn trang trí */
function XmasTrees({ len, w }: { len:number; w:number }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowRef = useRef<THREE.InstancedMesh>(null);
  const midRef = useRef<THREE.InstancedMesh>(null);
  const topRef = useRef<THREE.InstancedMesh>(null);
  const starRef = useRef<THREE.InstancedMesh>(null);
  const ornRef = useRef<THREE.InstancedMesh>(null);

  const COUNT = 16;
  const spots = useMemo(() => {
    const rnd = mulberry32(20241225);
    return Array.from({ length: COUNT }, () => {
      const side = rnd() > 0.5 ? 1 : -1;
      const s = 0.9 + rnd() * 0.7;
      return {
        x: rnd() * (len + 20) - 10,
        z: side * (w/2 + 17 + rnd() * 34),
        s, r: rnd() * Math.PI * 2,
      };
    });
  }, [len, w]);

  const trunks = spots.map(p => ({ p: [p.x, 0.4 * p.s, p.z] as [number,number,number], s: [p.s, p.s, p.s] as [number,number,number], rY: p.r }));
  const low = spots.map(p => ({ p: [p.x, 1.35 * p.s, p.z] as [number,number,number], s: [p.s * 1.6, p.s * 1.9, p.s * 1.6] as [number,number,number], rY: p.r }));
  const mid = spots.map(p => ({ p: [p.x, 2.7 * p.s, p.z] as [number,number,number], s: [p.s * 1.15, p.s * 1.7, p.s * 1.15] as [number,number,number], rY: p.r }));
  const top = spots.map(p => ({ p: [p.x, 3.85 * p.s, p.z] as [number,number,number], s: [p.s * 0.75, p.s * 1.4, p.s * 0.75] as [number,number,number], rY: p.r }));
  const stars = spots.map(p => ({ p: [p.x, 4.85 * p.s, p.z] as [number,number,number], s: [p.s, p.s, p.s] as [number,number,number], rY: p.r, c: '#ffd166' }));

  // Đèn trang trí nhiều màu trên tán cây
  const ornaments = useMemo(() => {
    const rnd = mulberry32(777001);
    const out: Array<{p:[number,number,number];c:string;s:[number,number,number]}> = [];
    const ORN = ['#ff4d6d', '#ffd166', '#4cc9f0', '#f72585'];
    for (const p of spots) {
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2;
        const rr = (0.5 + rnd() * 0.75) * p.s;
        const tier = rnd();
        const y = (tier < 0.4 ? 1.3 : tier < 0.75 ? 2.6 : 3.7) * p.s + rnd() * 0.3;
        out.push({
          p: [p.x + Math.cos(a) * rr, y, p.z + Math.sin(a) * rr],
          c: ORN[Math.floor(rnd() * ORN.length)],
          s: [0.14 * p.s, 0.14 * p.s, 0.14 * p.s],
        });
      }
    }
    return out;
  }, [spots]);

  useSetInstances(trunkRef, trunks);
  useSetInstances(lowRef, low);
  useSetInstances(midRef, mid);
  useSetInstances(topRef, top);
  useNeonInstances(starRef, stars);
  useNeonInstances(ornRef, ornaments);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined,undefined,trunks.length]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.9, 6]} />
        <meshStandardMaterial color="#6b4226" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={lowRef} args={[undefined,undefined,low.length]} castShadow>
        <coneGeometry args={[1, 1.9, 8]} />
        <meshStandardMaterial color={XMAS_DARK} roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={midRef} args={[undefined,undefined,mid.length]} castShadow>
        <coneGeometry args={[1, 1.7, 8]} />
        <meshStandardMaterial color={XMAS_LIGHT} roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={topRef} args={[undefined,undefined,top.length]} castShadow>
        <coneGeometry args={[1, 1.4, 8]} />
        <meshStandardMaterial color={XMAS_DARK} roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={starRef} args={[undefined,undefined,stars.length]} frustumCulled={false}>
        <octahedronGeometry args={[0.32, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={ornRef} args={[undefined,undefined,ornaments.length]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
    </group>
  );
}

/* Hộp quà gần xuất phát và sân rơm sau đích */
function Presents({ len, w }: { len:number; w:number }) {
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const lidRef = useRef<THREE.InstancedMesh>(null);
  const GIFT_COLORS = ['#d62828', '#1b7a3d', '#e8b931', '#4cc9f0', '#f72585'];

  const items = useMemo(() => {
    const rnd = mulberry32(31415);
    const out: Array<{p:[number,number,number];c:string;s:number;rY:number}> = [];
    // quà quanh khu xuất phát (x âm) và sân rơm sau đích
    const zones: Array<[number, number]> = [
      [-12, 8], [len + 4, len + 22],
    ];
    for (const [x0, x1] of zones) {
      for (let i = 0; i < 7; i++) {
        out.push({
          p: [x0 + rnd() * (x1 - x0), 0, (rnd() - 0.5) * w * 0.7],
          c: GIFT_COLORS[Math.floor(rnd() * GIFT_COLORS.length)],
          s: 0.55 + rnd() * 0.45,
          rY: rnd() * Math.PI,
        });
      }
    }
    return out;
  }, [len, w]);

  const boxes = items.map(it => ({
    p: [it.p[0], 0.32 * it.s, it.p[2]] as [number,number,number],
    s: [it.s, it.s * 0.62, it.s] as [number,number,number],
    rY: it.rY,
  }));
  const lids = items.map(it => ({
    p: [it.p[0], 0.68 * it.s, it.p[2]] as [number,number,number],
    s: [it.s * 1.08, it.s * 0.16, it.s * 1.08] as [number,number,number],
    rY: it.rY,
  }));
  useSetInstances(boxRef, boxes);
  useNeonInstances(lidRef, lids.map(l => ({ ...l, c: '#f5f0e6' })));

  // tô màu hộp quà
  useLayoutEffect(() => {
    const mesh = boxRef.current;
    if (!mesh) return;
    const col = new THREE.Color();
    items.forEach((it, i) => mesh.setColorAt(i, col.set(it.c)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  return (
    <group>
      <instancedMesh ref={boxRef} args={[undefined,undefined,boxes.length]} castShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={lidRef} args={[undefined,undefined,lids.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
    </group>
  );
}

/* Tuyết rơi nhẹ khắp bản đồ */
function Snowfall({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.Points>(null);
  const COUNT = 900;

  const { positions, speeds, drifts } = useMemo(() => {
    const rnd = mulberry32(2025);
    const positions = new Float32Array(COUNT * 3);
    const speeds = new Float32Array(COUNT);
    const drifts = new Float32Array(COUNT);
    const half = w/2 + 45;
    for (let i = 0; i < COUNT; i++) {
      positions[i*3]   = rnd() * (len + 60) - 20;
      positions[i*3+1] = rnd() * 32;
      positions[i*3+2] = (rnd() * 2 - 1) * half;
      speeds[i] = 0.8 + rnd() * 1.6;
      drifts[i] = rnd() * Math.PI * 2;
    }
    return { positions, speeds, drifts };
  }, [len, w]);

  useFrame((state, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    const arr = pos.array as Float32Array;
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < COUNT; i++) {
      let y = arr[i*3+1] - speeds[i] * d;
      if (y < 0) y = 32;
      arr[i*3+1] = y;
      arr[i*3]   += Math.sin(t * 0.8 + drifts[i]) * d * 0.6;
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.22} color="#ffffff" transparent opacity={0.8} sizeAttenuation depthWrite={false} />
    </points>
  );
}

/* Dải đèn neon chạy dọc hai mép đường — đổi màu cầu vồng liên tục */
function NeonCurbs({ len, w }: { len:number; w:number }) {
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const hue = (state.clock.elapsedTime * 0.15) % 1;
    if (leftRef.current) {
      (leftRef.current.material as THREE.MeshBasicMaterial).color.setHSL(hue, 1, 0.55);
    }
    if (rightRef.current) {
      (rightRef.current.material as THREE.MeshBasicMaterial).color.setHSL((hue + 0.5) % 1, 1, 0.55);
    }
  });
  return (
    <group>
      <mesh ref={leftRef} position={[len/2, 0.07, w/2 - 0.12]}>
        <boxGeometry args={[len + 20, 0.09, 0.14]} />
        <meshBasicMaterial color="#ff4d6d" />
      </mesh>
      <mesh ref={rightRef} position={[len/2, 0.07, -(w/2 - 0.12)]}>
        <boxGeometry args={[len + 20, 0.09, 0.14]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
    </group>
  );
}

/* Cổng neon vắt ngang đường — vịt chạy xuyên qua vòng đèn mỗi ~55 units */
function NeonArchGates({ len, w }: { len:number; w:number }) {
  const mats = useMemo(() => NEON_PALETTE.map(c => new THREE.MeshBasicMaterial({ color: c })), []);
  const xs = useMemo(() => {
    const out: number[] = [];
    for (let x = 60; x < len - 20; x += 55) out.push(x);
    return out;
  }, [len]);
  const postH = 4.6;
  const hz = w/2 + 2.4;

  return (
    <group>
      {xs.map((x, ai) => {
        const mat = mats[ai % mats.length];
        return (
          <group key={x} position={[x, 0, 0]}>
            {[-hz, hz].map(z => (
              <mesh key={z} position={[0, postH/2, z]} material={mat}>
                <boxGeometry args={[0.28, postH, 0.28]} />
              </mesh>
            ))}
            <mesh position={[0, postH + 0.15, 0]} material={mat}>
              <boxGeometry args={[0.34, 0.34, hz*2 + 0.4]} />
            </mesh>
            {Array.from({ length: 9 }, (_, i) => {
              const z = -hz + (i + 0.5) * (hz * 2 / 9);
              return (
                <mesh key={i} position={[0, postH - 0.15, z]}>
                  <sphereGeometry args={[0.11, 6, 5]} />
                  <meshBasicMaterial color={NEON_PALETTE[(i + ai) % NEON_PALETTE.length]} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

/* Biển neon chữ phát sáng đặt quanh đường đua */
function NeonBillboards({ len, w }: { len:number; w:number }) {
  const signs = useMemo(() => {
    const defs = [
      { text: 'MERRY',     sub: 'CHRISTMAS', color: '#ff4d6d', x: -16,     side: -1 },
      { text: 'HO HO HO!', sub: 'JINGLE BELLS', color: '#ffd166', x: len * 0.33, side: 1 },
      { text: 'FELIZ',     sub: 'NAVIDAD',   color: '#4cc9f0', x: len * 0.66, side: -1 },
      { text: 'FINISH!',   sub: 'ĐÍCH!',     color: '#06d6a0', x: len + 10,  side: 1 },
    ];
    return defs.map(d => {
      const tex = canvasTex(512, 256, (ctx) => {
        ctx.fillStyle = '#0b1026';
        ctx.fillRect(0, 0, 512, 256);
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 10;
        ctx.shadowColor = d.color;
        ctx.shadowBlur = 24;
        ctx.strokeRect(10, 10, 492, 236);
        ctx.shadowBlur = 18;
        ctx.fillStyle = d.color;
        ctx.textAlign = 'center';
        ctx.font = 'bold 84px "Baloo 2", sans-serif';
        ctx.fillText(d.text, 256, 118);
        ctx.font = 'bold 52px "Baloo 2", sans-serif';
        ctx.fillText(d.sub, 256, 190);
      });
      return { ...d, tex };
    });
  }, [len]);

  return (
    <group>
      {signs.map(s => (
        <group key={s.text} position={[s.x, 0, s.side * (w/2 + 6)]} rotation={[0, s.side === 1 ? -Math.PI/2 : Math.PI/2, 0]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.16, 3.2, 7]} />
            <meshStandardMaterial color="#5a4632" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.6, -0.06]}>
            <planeGeometry args={[7.3, 3.8]} />
            <meshStandardMaterial color="#3a2a1c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.6, 0.02]}>
            <planeGeometry args={[7, 3.5]} />
            <meshBasicMaterial map={s.tex} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* Bóng đèn neon nhỏ dọc theo đường cong dây cờ bunting */
function BuntingLights({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const out: Array<{p:[number,number,number];c:string}> = [];
    const half = w/2 + 3.5;
    for (let x = 24; x < len; x += 40) {
      const N = 10;
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N;
        const z = -half + t * half * 2;
        const y = 5.4 - 1.0 * 4 * t * (1 - t) + 0.15;
        out.push({ p: [x, y, z], c: NEON_PALETTE[(i + Math.floor(x / 40)) % NEON_PALETTE.length] });
      }
    }
    return out;
  }, [len, w]);
  useNeonInstances(ref, items);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#ffffff" />
    </instancedMesh>
  );
}

/* Chuỗi đèn neon trang trí dọc bờ mương nước */
function CanalLights({ len, w }: { len:number; w:number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const canalZ = w/2 + 1.0 + 2.5 + 8;
  const items = useMemo(() => {
    const out: Array<{p:[number,number,number];c:string}> = [];
    let ci = 0;
    for (let x = 8; x < len; x += 14) {
      for (const side of [1, -1]) {
        out.push({
          p: [x, 0.9 + (ci % 3) * 0.35, side * (canalZ - 2.2)],
          c: NEON_PALETTE[ci++ % NEON_PALETTE.length],
        });
      }
    }
    return out;
  }, [len, w, canalZ]);
  useNeonInstances(ref, items);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#ffffff" />
    </instancedMesh>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ROOT EXPORT
═══════════════════════════════════════════════════════════════ */

export function RaceTrack({ trackWidth }: { trackWidth: number }) {
  const len = CFG.track.length;
  const w = trackWidth;
  const duckCount = Math.max(2, Math.round(w / LANE_WIDTH));

  const dirtTex    = useDirtTexture();
  const grassTex   = useGrassTexture();
  const checkerTex = useCheckerTex();

  return (
    <group>
      {/* Nền cỏ */}
      <Ground grassTex={grassTex} />

      {/* Mặt đường + mép */}
      <TrackSurface len={len} w={w} dirtTex={dirtTex} />
      <TrackEdge len={len} w={w} />

      {/* Phân làn + cọc */}
      <LaneMarkers len={len} w={w} duckCount={duckCount} />

      {/* Vạch xuất phát + đích */}
      <StartLine w={w} />
      <FinishLine len={len} w={w} checkerTex={checkerTex} />

      {/* Mốc 25 / 50 / 75% */}
      <ProgressMarker x={len*0.25} w={w} label="25%" color="#f59e0b" />
      <ProgressMarker x={len*0.50} w={w} label="50%" color="#10b981" />
      <ProgressMarker x={len*0.75} w={w} label="75%" color="#ef4444" />

      {/* Cổng */}
      <Gate x={-4}  label="XUẤT PHÁT" w={w} />
      <Gate x={len} label="ĐÍCH"       w={w} />

      {/* Giáng sinh + neon */}
      <NeonStringLights len={len} w={w} />
      <NeonCurbs len={len} w={w} />
      <NeonArchGates len={len} w={w} />
      <NeonBillboards len={len} w={w} />
      <BuntingLights len={len} w={w} />
      <CanalLights len={len} w={w} />
      <Bunting len={len} w={w} />
      <CandyCanes len={len} w={w} />
      <XmasTrees len={len} w={w} />
      <Presents len={len} w={w} />
      <Snowfall len={len} w={w} />
      <FestiveGateDressing x={-4}  w={w} />
      <FestiveGateDressing x={len} w={w} />

      {/* Ông già Noel ở 2 đầu đường đua */}
      <SantaClaus position={[-14, 0, w / 2 + 6]} facing={Math.PI} />
      <SantaClaus position={[len + 9, 0, -(w / 2 + 6)]} facing={0} />

      {/* Ánh sáng neon thật tại 2 cổng */}
      <pointLight position={[-4, 7, 0]} color="#4cc9f0" intensity={60} distance={50} decay={2} />
      <pointLight position={[len, 7, 0]} color="#ff4d6d" intensity={60} distance={50} decay={2} />

      {/* Sân rơm sau đích */}
      <StrawYard len={len} w={w} />

      {/* Hàng rào tre */}
      <BambooFence len={len} w={w} />

      {/* Mương nước trang trí */}
      <Canal len={len} w={w} />

      {/* Cầu tre */}
      <BambooBridge x={15}      w={w} />
      <BambooBridge x={len-15}  w={w} />

      {/* Cảnh quan */}
      <Trees len={len} w={w} />
      <Bushes len={len} w={w} />
      <Clouds len={len} />
      <Hills  len={len} />

      {/* Dấu chân + bụi rơm */}
      <RaceEffects len={len} w={w} />
    </group>
  );
}
