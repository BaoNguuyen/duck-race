/**
 * Central tuning file for the whole game.
 * Every magic number that designers may want to tweak lives here.
 */

export const MODEL_URL = '/models/ducks/vit_chuyen_dong.glb';

export const RACE_CONFIG = {
  model: {
    /** Where the GLB lives (public folder is served at '/'). */
    url: MODEL_URL,
    /** Normalized standing height of one duck in world units, so the
     *  track/camera math never depends on the source model scale. */
    targetHeight: 3.0,
    /** World axis the duck runs along. Race code moves ducks along +X. */
    forwardAxis: 'x' as 'x' | 'z',
    /** Set to true once we confirm the GLB faces another direction,
     *  so a single correction yaw fixes every duck at once.
     *  Confirmed: GLB natural forward = +X, no yaw correction needed. */
    yawCorrectionDeg: 0,
  },
  track: {
    length: 220,
    /** Wide enough for 50 ducks to run side by side and overtake. */
    width: 60,
    laneCount: 50,
  },
  scenery: {
    treeCount: 72,
    bushCount: 46,
    cloudCount: 26,
    hillCount: 7,
    fencePostSpacing: 6,
    kerbSegmentLength: 4,
  },
  race: {
    duckCountMin: 2,
    duckCountMax: 50,
    duckCountDefault: 8,
  },
  camera: {
    fov: 65,
    distance: 7,
    height: 3.8,
    pitchDeg: -16,
    smoothing: 0.12,
  },
  render: {
    shadows: true,
    /** Shadow map size: 2048 is plenty for a toon-style track. */
    shadowMapSize: 2048,
    dpr: [1, 2] as [number, number],
    /** Keeps skinning cost flat no matter how many ducks exist. */
    maxAnimatableDucks: 50,
  },
  animation: {
    /** Seconds to re-target clip rate / amplitudes between gait states. */
    blendTau: 0.22,

    // Stride engine (clip playback + procedural frequency).
    timeScaleWalk: 1.0,
    timeScaleRun: 1.7,
    strideHzWalk: 2.2,
    strideHzRun: 3.6,

    // Hip / butt sway (radians at peak, multiplied by UI slider).
    swayRad: 0.11,
    rollRad: 0.06,
    bobY: 0.02,

    // Tail.
    tailGain: 1.6,
    tailJiggleRad: 0.05,
    tailPhaseLag: 0.7,
    tailIdleRad: 0.09,
    tailIdleHz: 0.8,

    // Head stabilization.
    neckDamp: 0.55,
    headDamp: 0.35,

    // Wings.
    wingRad: 0.35,
    wingHz: 1.6,
    wingHzFinish: 5.0,
    wingStrideShare: 0.5,

    // Idle breathing.
    breathHz: 0.35,
    breathY: 0.012,
    neckSwayRad: 0.03,

    // Finish celebration.
    hopHz: 2.4,
    hopY: 0.0,
    hopNeckRad: 0.18,
  },
} as const;
