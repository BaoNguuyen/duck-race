/**
 * AudioManager
 * - Tiếng vịt kêu: load từ file mp3
 * - Nhạc nền: sinh bằng Web Audio API (không cần file)
 */

const QUACK_URL = '/sound/quack.mp3';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private quackBuffer: AudioBuffer | null = null;
  private bgmNode: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private quackCooldowns: Map<number, number> = new Map(); // duckId → timestamp

  /** Must be called after a user gesture */
  async init() {
    if (this.ctx) return;
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.35;
    this.bgmGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 1.0;
    this.sfxGain.connect(this.masterGain);

    // Load quack
    try {
      const res = await fetch(QUACK_URL);
      const buf = await res.arrayBuffer();
      this.quackBuffer = await this.ctx.decodeAudioData(buf);
    } catch (e) {
      console.warn('[Audio] Could not load quack:', e);
    }
  }

  /* ── Tiếng vịt kêu ─────────────────────────────────────── */

  playQuack(duckId: number, pitch = 1.0) {
    if (!this.ctx || !this.quackBuffer || !this.sfxGain) return;
    const now = Date.now();
    const last = this.quackCooldowns.get(duckId) ?? 0;
    if (now - last < 800) return; // cooldown per duck
    this.quackCooldowns.set(duckId, now);

    const src = this.ctx.createBufferSource();
    src.buffer = this.quackBuffer;
    src.playbackRate.value = 0.9 + Math.random() * 0.3 + (pitch - 1) * 0.3;
    src.connect(this.sfxGain);
    src.start();
  }

  playWinQuack() {
    if (!this.ctx || !this.quackBuffer || !this.sfxGain) return;
    // Play 3 quacks in quick succession
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (!this.ctx || !this.quackBuffer || !this.sfxGain) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.quackBuffer!;
        src.playbackRate.value = 1.1 + i * 0.15;
        src.connect(this.sfxGain!);
        src.start();
      }, i * 220);
    }
  }

  /* ── Nhạc nền Web Audio ────────────────────────────────── */

  startBgm() {
    if (!this.ctx || !this.bgmGain) return;
    this.stopBgm();

    // Tạo nhạc nền vui nhộn kiểu hội chợ bằng oscillators
    const buf = this._buildBgmBuffer();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start();
    this.bgmNode = src;
  }

  stopBgm() {
    try { this.bgmNode?.stop(); } catch {}
    this.bgmNode = null;
  }

  pauseBgm() {
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.3);
  }

  resumeBgm() {
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.35, this.ctx!.currentTime, 0.3);
  }

  dispose() {
    this.stopBgm();
    this.ctx?.close();
    this.ctx = null;
  }

  /* ── Build nhạc nền ────────────────────────────────────── */

  private _buildBgmBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const BPM = 138;
    const BEAT = 60 / BPM;
    const BARS = 8;
    const duration = BEAT * 4 * BARS; // 8 bars
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(2, Math.ceil(sr * duration), sr);

    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    // Chord progression: C major pentatonic vibes
    // C  E  G  A  repeated
    const melody = [
      // bar 1
      261.63, 329.63, 392.00, 440.00,
      392.00, 329.63, 261.63, 329.63,
      // bar 2
      392.00, 440.00, 523.25, 440.00,
      392.00, 329.63, 261.63, 0,
      // bar 3
      329.63, 392.00, 440.00, 523.25,
      440.00, 392.00, 329.63, 261.63,
      // bar 4
      392.00, 440.00, 392.00, 329.63,
      261.63, 329.63, 392.00, 0,
      // repeat with variation
      261.63, 392.00, 523.25, 392.00,
      440.00, 392.00, 329.63, 440.00,
      523.25, 440.00, 392.00, 329.63,
      261.63, 329.63, 261.63, 0,
      392.00, 440.00, 523.25, 587.33,
      523.25, 440.00, 392.00, 329.63,
      261.63, 329.63, 392.00, 440.00,
      392.00, 329.63, 261.63, 0,
    ];

    // Bass line (root notes)
    const bass = [130.81, 130.81, 164.81, 164.81,
                  130.81, 130.81, 196.00, 196.00];

    const noteLen = BEAT / 2; // eighth notes

    // Render melody (square wave, light)
    for (let ni = 0; ni < melody.length; ni++) {
      const freq = melody[ni];
      if (freq === 0) continue;
      const start = ni * noteLen;
      const end = Math.min(start + noteLen * 0.75, duration);
      const startSample = Math.floor(start * sr);
      const endSample = Math.floor(end * sr);
      const amp = 0.12;
      for (let s = startSample; s < endSample && s < L.length; s++) {
        const t = (s - startSample) / sr;
        const env = Math.min(1, t / 0.01) * Math.max(0, 1 - (t / (noteLen * 0.75)) * 1.2);
        const v = (Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1) * amp * env;
        L[s] += v * 0.6;
        R[s] += v * 0.6;
        // Add 5th harmonic for brightness
        L[s] += Math.sin(2 * Math.PI * freq * 1.5 * t) * amp * 0.15 * env;
      }
    }

    // Render bass (sine, warm)
    for (let bi = 0; bi < bass.length; bi++) {
      const freq = bass[bi];
      const start = bi * BEAT * 2;
      const end = start + BEAT * 2 * 0.8;
      const startSample = Math.floor(start * sr);
      const endSample = Math.floor(end * sr);
      const amp = 0.18;
      for (let s = startSample; s < endSample && s < L.length; s++) {
        const t = (s - startSample) / sr;
        const env = Math.min(1, t / 0.02) * Math.max(0, 1 - t / (BEAT * 2 * 0.9));
        const v = Math.sin(2 * Math.PI * freq * t) * amp * env;
        L[s] += v;
        R[s] += v;
      }
    }

    // Hi-hat (noise burst every 8th note)
    const hatEvery = Math.floor(noteLen * sr);
    const hatLen = Math.floor(0.04 * sr);
    for (let pos = 0; pos < L.length; pos += hatEvery) {
      for (let j = 0; j < hatLen && pos + j < L.length; j++) {
        const env = 1 - j / hatLen;
        const noise = (Math.random() * 2 - 1) * 0.04 * env;
        L[pos + j] += noise * 0.7;
        R[pos + j] += noise * 0.9;
      }
    }

    // Kick drum (every beat)
    const kickEvery = Math.floor(BEAT * sr);
    const kickLen = Math.floor(0.12 * sr);
    for (let pos = 0; pos < L.length; pos += kickEvery) {
      for (let j = 0; j < kickLen && pos + j < L.length; j++) {
        const t = j / sr;
        const env = Math.exp(-t * 30);
        const freq = 80 * Math.exp(-t * 25);
        const v = Math.sin(2 * Math.PI * freq * t) * 0.35 * env;
        L[pos + j] += v;
        R[pos + j] += v;
      }
    }

    return buf;
  }
}

export const audioManager = new AudioManager();
