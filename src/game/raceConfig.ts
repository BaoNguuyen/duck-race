/**
 * Central tuning file for the whole game.
 * Every magic number that designers may want to tweak lives here.
 */

export const MODEL_URL = '/models/ducks/duck.glb';

export const RACE_CONFIG = {
  model: {
    /** Where the GLB lives (public folder is served at '/'). */
    url: MODEL_URL,
    /** Normalized standing height of one duck in world units, so the
     *  track/camera math never depends on the source model scale. */
    targetHeight: 1.0,
    /** World axis the duck runs along. Race code moves ducks along +X. */
    forwardAxis: 'x' as 'x' | 'z',
    /** Set to true once we confirm the GLB faces another direction,
     *  so a single correction yaw fixes every duck at once. */
    yawCorrectionDeg: 0,
  },
  track: {
    length: 220,
    /** Wide enough for 50 ducks to run side by side and overtake. */
    width: 60,
    laneCount: 50,
  },
  race: {
    duckCountMin: 2,
    duckCountMax: 50,
    duckCountDefault: 8,
  },
  camera: {
    fov: 55,
    /** Follow distance behind the duck, along the run direction. */
    distance: 6,
    height: 3.2,
    /** Pitch in degrees: negative looks down at the duck's back and hips. */
    pitchDeg: -18,
    /** Lerp factor for camera smoothing (higher = stiffer). */
    smoothing: 0.08,
  },
  render: {
    shadows: true,
    /** Shadow map size: 2048 is plenty for a toon-style track. */
    shadowMapSize: 2048,
    dpr: [1, 2] as [number, number],
    /** Keeps skinning cost flat no matter how many ducks exist. */
    maxAnimatableDucks: 50,
  },
} as const;
