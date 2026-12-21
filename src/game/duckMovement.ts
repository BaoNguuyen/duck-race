import * as THREE from 'three';
import type { DuckRig } from './duckRig';
import { RACE_CONFIG } from './raceConfig';

export type GaitState = 'idle' | 'walk' | 'run' | 'finish';

export type GaitParams = {
  /** Hip/butt sway multiplier. 1 = tuned default. */
  sway: number;
  /** Wing flap multiplier. */
  wing: number;
  /** Vertical body bounce multiplier. */
  bob: number;
  /** Stride speed multiplier. */
  speed: number;
};

export const DEFAULT_GAIT_PARAMS: GaitParams = {
  sway: 1,
  wing: 1,
  bob: 1,
  speed: 1,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing factor (~tau seconds). */
const smooth = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);


/**
 * Layered animation driver for one duck.
 *
 * Layer 1: the GLB's own "Walk" clip drives legs, knees, feet, hips, body,
 *          neck, head and tail through an AnimationMixer. Its playback rate is
 *          smoothly re-targeted, which is what keeps Idle<->Walk<->Run free
 *          of visible snaps.
 * Layer 2: procedural waddle layered additively on top of the clip every
 *          frame: butt sway, body bounce/roll, tail jiggle, damped head,
 *          wing flapping and the Finish celebration. The mixer rewrites node
 *          transforms each frame, so additive offsets never accumulate.
 */
export class DuckMovement {
  state: GaitState = 'walk';
  params: GaitParams = { ...DEFAULT_GAIT_PARAMS };

  private time = 0;
  private phase = 0;
  private strideW = 0;
  private flapW = 0;
  private timeScale = 0;

  constructor(
    private readonly mixer: THREE.AnimationMixer,
    private readonly action: THREE.AnimationAction | null,
    private readonly rig: DuckRig,
  ) {
    if (action) {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.setEffectiveTimeScale(0);
      action.play();
    }
  }

  update(dt: number) {
    const cfg = RACE_CONFIG.animation;
    const d = Math.min(dt, 1 / 20);
    this.time += d;

    const moving = this.state === 'walk' || this.state === 'run';
    const targetStride = this.state === 'run' ? cfg.timeScaleRun : cfg.timeScaleWalk;
    const targetTimeScale = moving ? targetStride * this.params.speed : 0;

    // Smooth re-targeting of the clip playback rate (no snap between states).
    this.timeScale = lerp(this.timeScale, targetTimeScale, smooth(d, cfg.blendTau));
    this.action?.setEffectiveTimeScale(this.timeScale);

    this.strideW = lerp(this.strideW, moving ? 1 : 0, smooth(d, cfg.blendTau));
    this.flapW = lerp(
      this.flapW,
      this.state === 'finish' ? 1 : this.strideW * cfg.wingStrideShare,
      smooth(d, cfg.blendTau),
    );

    this.mixer.update(d);

    const freqHz =
      (this.state === 'run' ? cfg.strideHzRun : cfg.strideHzWalk) * this.params.speed;
    this.phase += d * Math.PI * 2 * freqHz * this.strideW;

    this.applyWaddle();
    this.applyWings();
    this.applyIdleBreathing();
    this.applyFinishCelebration();
  }

  /** Butt sway + body bounce/roll + tail jiggle + damped head. */
  private applyWaddle() {
    const cfg = RACE_CONFIG.animation;
    const { body, tail, neck, head, hips } = this.rig;
    const sway = cfg.swayRad * this.params.sway * this.strideW;
    const s = Math.sin(this.phase);
    const sTail = Math.sin(this.phase + cfg.tailPhaseLag);

    if (body) {
      // Lower body yaw: the visible hip/butt wiggle.
      body.rotateY(s * sway);
      // Gentle side roll synced with the stride.
      body.rotateZ(s * cfg.rollRad * this.params.sway * this.strideW);
      // Two bounces per stride cycle (each footfall).
      body.position.y += Math.sin(2 * this.phase) * cfg.bobY * this.params.bob * this.strideW;
    }
    if (tail) {
      // Tail follows the hips with extra waggle.
      tail.rotateY(sTail * sway * cfg.tailGain);
      tail.rotateZ(sTail * cfg.tailJiggleRad * this.strideW);
    }
    // Counter-rotate upper body so the head stays readable, not shaky.
    if (neck) neck.rotateY(-s * sway * cfg.neckDamp);
    if (head) head.rotateY(-s * sway * cfg.headDamp);
    // Hips roll opposite to the body for a duck-like pivot.
    hips.forEach((hip) => hip?.rotateZ(-s * cfg.rollRad * 0.5 * this.strideW));
  }

  private applyWings() {
    const cfg = RACE_CONFIG.animation;
    const flapHz = this.state === 'finish' ? cfg.wingHzFinish : cfg.wingHz;
    const flapAngle =
      Math.sin(this.time * Math.PI * 2 * flapHz) *
      cfg.wingRad *
      this.params.wing *
      this.flapW;
    const w0 = this.rig.wings[0];
    const w1 = this.rig.wings[1];
    // Opposite signs mirror the flap around the duck's midline.
    w0?.rotateZ(flapAngle);
    w1?.rotateZ(-flapAngle);
  }

  private applyIdleBreathing() {
    const cfg = RACE_CONFIG.animation;
    if (this.strideW > 0.05) return;
    const t = this.time;
    const bodyY = Math.sin(t * cfg.breathHz * Math.PI * 2) * cfg.breathY;
    if (this.rig.body) this.rig.body.position.y += bodyY;
    this.rig.neck?.rotateX(Math.sin(t * cfg.breathHz * Math.PI * 2) * cfg.neckSwayRad);
    this.rig.tail?.rotateY(Math.sin(t * cfg.tailIdleHz * Math.PI * 2) * cfg.tailIdleRad);
  }

  private applyFinishCelebration() {
    if (this.state !== 'finish') return;
    const cfg = RACE_CONFIG.animation;
    const hop = Math.abs(Math.sin(this.time * cfg.hopHz * Math.PI * 2));
    const hopY = hop * cfg.hopY;
    if (this.rig.body) this.rig.body.position.y += hopY;
    this.rig.neck?.rotateX(-hop * cfg.hopNeckRad);
  }
}
