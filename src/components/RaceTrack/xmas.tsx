import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { canvasTex, mulberry32, useSetInstances } from './utils';

/* ═══════════════════════════════════════════════════════════════
   GIÁNG SINH + NEON DECORATIONS
═══════════════════════════════════════════════════════════════ */

const NEON_PALETTE = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585'];
const XMAS_DARK = '#1f6b3a';
const XMAS_LIGHT = '#2e8b57';

/** Đặt instance + màu cho một InstancedMesh một lần. */
function useNeonInstances(
  ref: RefObject<THREE.InstancedMesh | null>,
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
export {
  FestiveGateDressing, Bunting, CandyCanes, XmasTrees, Presents, Snowfall,
  NeonCurbs, NeonArchGates, NeonBillboards, BuntingLights, CanalLights,
};
