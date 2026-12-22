import * as THREE from 'three';
import type { DuckRig } from './duckRig';
import { RACE_CONFIG } from './raceConfig';

export type GaitState = 'idle' | 'walk' | 'run' | 'finish';

export type GaitParams = {
  /** Hip/butt sway multiplier. 1 = default. */
  sway:  number;
  /** Wing/leg flap multiplier. */
  wing:  number;
  /** Vertical body bounce multiplier. */
  bob:   number;
  /** Stride speed multiplier. */
  speed: number;
};

export const DEFAULT_GAIT_PARAMS: GaitParams = {
  sway: 1.75, wing: 0.45, bob: 0.40, speed: 1.90,
};

const lerp  = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

/**
 * Animation driver for one duck using vit_chuyen_dong.glb.
 *
 * Layer 1 — GLB clip "di_bo":
 *   The AnimationMixer plays the baked walk cycle. We only control
 *   timeScale to smoothly speed up / slow down between idle and run.
 *
 * Layer 2 — Procedural additive on top each frame:
 *   Extra sway, bounce, tail wag, head stabilisation, finish hop.
 *   Applied AFTER mixer.update() so we write on top of the clip pose.
 */
export class DuckMovement {
  state:  GaitState  = 'idle';
  params: GaitParams = { ...DEFAULT_GAIT_PARAMS };

  private time      = 0;
  private phase     = 0;
  private timeScale = 0;
  private strideW   = 0;   // 0 = idle, 1 = walking/running

  constructor(
    private readonly mixer:  THREE.AnimationMixer,
    private readonly action: THREE.AnimationAction | null,
    private readonly rig:    DuckRig,
  ) {
    if (action) {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.setEffectiveTimeScale(0);
      action.play();
    }
  }

  update(dt: number) {
    const cfg = RACE_CONFIG.animation;
    const d   = Math.min(dt, 1 / 20);
    this.time += d;

    const moving = this.state === 'walk' || this.state === 'run';

    // Smooth clip speed re-targeting
    const targetTS = moving
      ? (this.state === 'run' ? cfg.timeScaleRun : cfg.timeScaleWalk) * this.params.speed
      : 0;
    this.timeScale = lerp(this.timeScale, targetTS, smooth(d, cfg.blendTau));
    this.action?.setEffectiveTimeScale(this.timeScale);

    this.strideW = lerp(this.strideW, moving ? 1 : 0, smooth(d, cfg.blendTau));

    // Advance mixer (plays the baked "di_bo" clip)
    this.mixer.update(d);

    // Procedural stride phase (drives additive layers below)
    const freqHz = (this.state === 'run' ? cfg.strideHzRun : cfg.strideHzWalk) * this.params.speed;
    this.phase  += d * Math.PI * 2 * freqHz * this.strideW;

    this._applyWaddle();
    this._applyIdle();
    this._applyFinish();
  }

  /** Additive body sway + bounce + tail wag + head counter-rotation. */
  private _applyWaddle() {
    const cfg  = RACE_CONFIG.animation;
    const { body, tail, neck, head } = this.rig;
    const sw   = cfg.swayRad * this.params.sway * this.strideW;
    const s    = Math.sin(this.phase);
    const sTail = Math.sin(this.phase + cfg.tailPhaseLag);

    if (body) {
      body.rotateY(s * sw);
      body.rotateZ(s * cfg.rollRad * this.params.sway * this.strideW);
      body.position.y += Math.sin(2 * this.phase) * cfg.bobY * this.params.bob * this.strideW;
    }
    if (tail) {
      tail.rotateY(sTail * sw * cfg.tailGain);
      tail.rotateZ(sTail * cfg.tailJiggleRad * this.strideW);
    }
    // Counter-rotate so head stays readable
    if (neck) neck.rotateY(-s * sw * cfg.neckDamp);
    if (head) head.rotateY(-s * sw * cfg.headDamp);
  }

  /** Idle breathing when stationary. */
  private _applyIdle() {
    if (this.strideW > 0.05) return;
    const cfg = RACE_CONFIG.animation;
    const t   = this.time;
    if (this.rig.body) this.rig.body.position.y += Math.sin(t * cfg.breathHz * Math.PI * 2) * cfg.breathY;
    this.rig.neck?.rotateX(Math.sin(t * cfg.breathHz * Math.PI * 2) * cfg.neckSwayRad);
    this.rig.tail?.rotateY(Math.sin(t * cfg.tailIdleHz * Math.PI * 2) * cfg.tailIdleRad);
  }

  /** Finish celebration — happy hops. */
  private _applyFinish() {
    if (this.state !== 'finish') return;
    const cfg = RACE_CONFIG.animation;
    const hop = Math.abs(Math.sin(this.time * cfg.hopHz * Math.PI * 2));
    if (this.rig.body) this.rig.body.position.y += hop * cfg.hopY;
    this.rig.neck?.rotateX(-hop * cfg.hopNeckRad);
  }
}
