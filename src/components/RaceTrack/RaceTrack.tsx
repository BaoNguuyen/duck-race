import { RACE_CONFIG as CFG } from '../../game/raceConfig';
import { LANE_WIDTH } from '../../game/raceEngine';
import { RaceEffects } from './RaceEffects';
import { SantaClaus } from './SantaClaus';
import { useDirtTexture, useGrassTexture, useCheckerTex } from './textures';
import {
  Ground, TrackSurface, TrackEdge, LaneMarkers, StartLine, FinishLine,
  ProgressMarker, Gate, StrawYard, BambooFence,
} from './track';
import { Canal, BambooBridge, Trees, Bushes, Clouds, Hills } from './scenery';
import {
  FestiveGateDressing, Bunting, CandyCanes, XmasTrees, Presents, Snowfall,
  NeonCurbs, NeonArchGates, NeonBillboards, BuntingLights, CanalLights,
} from './xmas';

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