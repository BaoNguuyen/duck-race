import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RACE_CONFIG as CFG } from '../../game/raceConfig';
import { canvasTex, mulberry32, useSetInstances } from './utils';
import { useFlagTex } from './textures';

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
      out.push({p:[x, 0.9, fenceZ]},{p:[x, 0.9, -fenceZ]});
    }
    return out;
  }, [count, fenceZ]);
  useSetInstances(postsRef, posts.map(p => ({...p, s:[1,1,1] as [number,number,number]})));

  return (
    <group>
      <instancedMesh ref={postsRef} args={[undefined,undefined,posts.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.8, 6]} />
        <meshStandardMaterial color="#b89040" roughness={0.9} />
      </instancedMesh>
      {[fenceZ, -fenceZ].map(fz => (
        <group key={fz}>
          {[1.3, 0.65].map(hy => (
            <mesh key={hy} position={[len/2, hy, fz]} castShadow>
              <boxGeometry args={[len+10, 0.1, 0.1]} />
              <meshStandardMaterial color="#c8a052" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
export {
  Ground, TrackSurface, TrackEdge, LaneMarkers, StartLine, FinishLine,
  ProgressMarker, Gate, StrawYard, BambooFence,
};
