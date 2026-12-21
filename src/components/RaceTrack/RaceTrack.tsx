import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RACE_CONFIG as CFG } from '../../game/raceConfig';

/* ---------------------------------------------------------------- helpers */

/** Deterministic RNG so scenery never shifts between reloads. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  return canvas;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const tex = new THREE.CanvasTexture(makeCanvas(w, h, draw));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Reusable matrix writer for one-shot InstancedMesh setup. */
function useInstances(
  ref: React.RefObject<THREE.InstancedMesh | null>,
  transforms: Array<{ p: [number, number, number]; s?: [number, number, number]; rY?: number }>,
) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    transforms.forEach((t, i) => {
      pos.set(t.p[0], t.p[1], t.p[2]);
      scl.set(t.s?.[0] ?? 1, t.s?.[1] ?? 1, t.s?.[2] ?? 1);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rY ?? 0);
      m.compose(pos, q, scl);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, transforms]);
}

/* ------------------------------------------------------------- textures */

function useTrackTexture() {
  return useMemo(() => {
    const lanes = CFG.track.laneCount;
    // Canvas: X = along the track, Y = across lanes (mapped to world Z).
    const lanePx = 8;
    return canvasTexture(256, lanes * lanePx, (ctx) => {
      ctx.fillStyle = '#e9c992';
      ctx.fillRect(0, 0, 256, lanes * lanePx);
      // speckles for a hand-paved feel
      const rnd = mulberry32(7);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rnd() > 0.5 ? '#f0d5a4' : '#dfbd84';
        ctx.fillRect(rnd() * 256, rnd() * lanes * lanePx, 3, 3);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      for (let l = 0; l <= lanes; l++) {
        const y = l * lanePx;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
    });
  }, []);
}

function useCheckerTexture() {
  return useMemo(
    () =>
      canvasTexture(128, 32, (ctx) => {
        const cell = 16;
        for (let x = 0; x < 8; x++) {
          for (let y = 0; y < 2; y++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#22242b';
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }),
    [],
  );
}

function useBannerTexture(label: string) {
  return useMemo(
    () =>
      canvasTexture(512, 128, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 0);
        g.addColorStop(0, '#ff8fab');
        g.addColorStop(0.5, '#ffd166');
        g.addColorStop(1, '#ff8fab');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 128);
        ctx.fillStyle = '#3a2a05';
        ctx.font = '800 64px "Baloo 2", "Nunito", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 256, 70);
      }),
    [label],
  );
}

/* --------------------------------------------------------------- pieces */

function TrackSurface({ trackWidth }: { trackWidth: number }) {
  const laneTex = useTrackTexture();
  const { length } = CFG.track;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[length / 2, 0.02, 0]} receiveShadow>
      <planeGeometry args={[length + 10, trackWidth]} />
      <meshStandardMaterial map={laneTex} roughness={0.95} />
    </mesh>
  );
}

function Grass() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[900, 900]} />
      <meshStandardMaterial color="#63b559" roughness={1} />
    </mesh>
  );
}

function StartFinishLines({ trackWidth }: { trackWidth: number }) {
  const checker = useCheckerTexture();
  const { length } = CFG.track;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <planeGeometry args={[1.6, trackWidth]} />
        <meshStandardMaterial color="#ffffff" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[length, 0.035, 0]}>
        <planeGeometry args={[2.8, trackWidth]} />
        <meshStandardMaterial map={checker} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Gate({ x, label, z }: { x: number; label: string; z: number }) {
  const banner = useBannerTexture(label);
  const postR = 0.35;
  const height = 7;
  return (
    <group position={[x, 0, 0]}>
      {[-z, z].map((pz) => (
        <mesh key={pz} position={[0, height / 2, pz]} castShadow>
          <cylinderGeometry args={[postR, postR, height, 12]} />
          <meshStandardMaterial color="#f7f3e8" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, height, 0]} castShadow>
        <boxGeometry args={[0.5, 2.2, z * 2]} />
        <meshStandardMaterial color="#f7f3e8" roughness={0.6} />
      </mesh>
      <mesh position={[0, height + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, z * 1.7]} />
        <meshStandardMaterial map={banner} side={THREE.DoubleSide} roughness={0.7} />
      </mesh>
      {[-z, z].map((pz) => (
        <mesh key={`b-${pz}`} position={[0, height + 1.9, pz]} castShadow>
          <sphereGeometry args={[0.55, 12, 10]} />
          <meshStandardMaterial
            color={pz < 0 ? '#ffd166' : '#ff8fab'}
            roughness={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}

function Fence({ trackWidth }: { trackWidth: number }) {
  const posts = useRef<THREE.InstancedMesh>(null);
  const { length } = CFG.track;
  const z = trackWidth / 2 + 2.5;
  const spacing = CFG.scenery.fencePostSpacing;
  const count = Math.floor(length / spacing);
  const transforms = useMemo(() => {
    const t: Array<{ p: [number, number, number] }> = [];
    for (let i = 0; i <= count; i++) {
      const x = i * spacing;
      t.push({ p: [x, 0.9, z] });
      t.push({ p: [x, 0.9, -z] });
    }
    return t;
  }, [count, z]);
  useInstances(posts, transforms);

  return (
    <group>
      <instancedMesh ref={posts} args={[undefined, undefined, transforms.length]} castShadow>
        <boxGeometry args={[0.28, 1.8, 0.28]} />
        <meshStandardMaterial color="#c98d5a" roughness={0.8} />
      </instancedMesh>
      {[z, -z].map((rz) => (
        <group key={rz}>
          <mesh position={[length / 2, 1.5, rz]} castShadow>
            <boxGeometry args={[length, 0.16, 0.12]} />
            <meshStandardMaterial color="#e6b57f" roughness={0.8} />
          </mesh>
          <mesh position={[length / 2, 0.9, rz]} castShadow>
            <boxGeometry args={[length, 0.16, 0.12]} />
            <meshStandardMaterial color="#e6b57f" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Kerbs({ trackWidth }: { trackWidth: number }) {
  const reds = useRef<THREE.InstancedMesh>(null);
  const whites = useRef<THREE.InstancedMesh>(null);
  const { length } = CFG.track;
  const z = trackWidth / 2 + 0.6;
  const segLen = CFG.scenery.kerbSegmentLength;
  const segCount = Math.floor(length / segLen);
  const transforms = useMemo(() => {
    const red: Array<{ p: [number, number, number] }> = [];
    const white: Array<{ p: [number, number, number] }> = [];
    for (let i = 0; i < segCount; i++) {
      const x = i * segLen + segLen / 2;
      const target = i % 2 === 0 ? red : white;
      target.push({ p: [x, 0.08, z] });
      target.push({ p: [x, 0.08, -z] });
    }
    return { red, white };
  }, [segCount, z]);
  useInstances(reds, transforms.red);
  useInstances(whites, transforms.white);

  return (
    <group>
      <instancedMesh ref={reds} args={[undefined, undefined, transforms.red.length]}>
        <boxGeometry args={[segLen, 0.16, 0.7]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={whites} args={[undefined, undefined, transforms.white.length]}>
        <boxGeometry args={[segLen, 0.16, 0.7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </instancedMesh>
    </group>
  );
}

function Trees({ trackWidth }: { trackWidth: number }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const { length } = CFG.track;
  const count = CFG.scenery.treeCount;
  const placements = useMemo(() => {
    const rnd = mulberry32(1337);
    const out: Array<{ x: number; z: number; s: number; r: number }> = [];
    for (let i = 0; i < count; i++) {
      const side = rnd() > 0.5 ? 1 : -1;
      const dist = trackWidth / 2 + 8 + rnd() * 55;
      out.push({
        x: rnd() * (length + 30) - 15,
        z: side * dist,
        s: 0.8 + rnd() * 0.9,
        r: rnd() * Math.PI * 2,
      });
    }
    return out;
  }, [count, length, trackWidth]);

  const trunkT = useMemo(
    () => placements.map((p) => ({ p: [p.x, 0.9 * p.s, p.z] as [number, number, number], s: [p.s, p.s, p.s] as [number, number, number], rY: p.r })),
    [placements],
  );
  const crownT = useMemo(
    () => placements.map((p) => ({ p: [p.x, (0.9 + 1.5) * p.s, p.z] as [number, number, number], s: [p.s, p.s * 1.15, p.s] as [number, number, number], rY: p.r })),
    [placements],
  );
  useInstances(trunks, trunkT);
  useInstances(crowns, crownT);

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, trunkT.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.3, 1.8, 7]} />
        <meshStandardMaterial color="#9c6b43" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, crownT.length]} castShadow>
        <icosahedronGeometry args={[1.6, 1]} />
        <meshStandardMaterial color="#3f9d4a" roughness={0.85} flatShading />
      </instancedMesh>
    </group>
  );
}

function Bushes({ trackWidth }: { trackWidth: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { length } = CFG.track;
  const count = CFG.scenery.bushCount;
  const transforms = useMemo(() => {
    const rnd = mulberry32(4242);
    const t: Array<{ p: [number, number, number]; s: [number, number, number] }> = [];
    for (let i = 0; i < count; i++) {
      const side = rnd() > 0.5 ? 1 : -1;
      const dist = trackWidth / 2 + 2.5 + rnd() * 8;
      const s = 0.5 + rnd() * 0.7;
      t.push({
        p: [rnd() * (length + 20) - 10, s * 0.45, side * dist],
        s: [s * 1.3, s * 0.8, s * 1.3],
      });
    }
    return t;
  }, [count, length, trackWidth]);
  useInstances(ref, transforms);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, transforms.length]} castShadow>
      <icosahedronGeometry args={[0.9, 1]} />
      <meshStandardMaterial color="#57a84f" roughness={0.95} flatShading />
    </instancedMesh>
  );
}

function Clouds() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.cloudCount;
  const transforms = useMemo(() => {
    const rnd = mulberry32(99);
    const t: Array<{ p: [number, number, number]; s: [number, number, number] }> = [];
    for (let i = 0; i < count; i++) {
      const s = 2.5 + rnd() * 5;
      t.push({
        p: [rnd() * CFG.track.length - 20, 22 + rnd() * 12, (rnd() - 0.5) * 260],
        s: [s * 1.6, s * 0.55, s],
      });
    }
    return t;
  }, [count]);
  useInstances(ref, transforms);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, transforms.length]}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#ffffff" roughness={1} flatShading />
    </instancedMesh>
  );
}

function Hills() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = CFG.scenery.hillCount;
  const transforms = useMemo(() => {
    const rnd = mulberry32(555);
    const t: Array<{ p: [number, number, number]; s: [number, number, number] }> = [];
    for (let i = 0; i < count; i++) {
      const s = 24 + rnd() * 26;
      t.push({
        p: [rnd() * CFG.track.length - 30, -s * 0.35, (rnd() > 0.5 ? 1 : -1) * (120 + rnd() * 90)],
        s: [s, s * 0.75, s],
      });
    }
    return t;
  }, [count]);
  useInstances(ref, transforms);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, transforms.length]}>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial color="#7ecf7a" roughness={1} flatShading />
    </instancedMesh>
  );
}

/* ---------------------------------------------------------------- track */

/**
 * Environment: grass field, racetrack surface, start/finish lines and gates,
 * fences, kerbs, and instanced cartoon scenery.
 * trackWidth is passed in from the engine so the track always fits the ducks.
 */
export function RaceTrack({ trackWidth }: { trackWidth: number }) {
  const { length } = CFG.track;
  const w = trackWidth;
  return (
    <group>
      <Grass />
      <TrackSurface trackWidth={w} />
      <StartFinishLines trackWidth={w} />
      <Kerbs trackWidth={w} />
      <Fence trackWidth={w} />
      <Trees trackWidth={w} />
      <Bushes trackWidth={w} />
      <Clouds />
      <Hills />
      <Gate x={-3} label="START" z={w / 2 + 1.5} />
      <Gate x={length} label="FINISH" z={w / 2 + 1.5} />
    </group>
  );
}
