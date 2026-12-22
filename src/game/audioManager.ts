/**
 * AudioManager
 * - Tiếng vịt kêu: load từ file mp3
 * - Nhạc nền: 3 bài (EN / IN / VI). Nếu file /sound/bgm/<id>.mp3 tồn tại
 *   thì phát file đó; không có thì fallback sang nhạc procedural sinh bằng
 *   Web Audio API (3 phong cách khác nhau).
 */

const QUACK_URL = '/sound/quack.mp3';

export type BgmTrackId = 'en' | 'in' | 'vi';

export const BGM_TRACKS: Array<{ id: BgmTrackId; label: string; icon: string }> = [
  { id: 'en', label: 'Nhạc Anh', icon: '🎄' },
  { id: 'in', label: 'Nhạc Ấn', icon: '🪔' },
  { id: 'vi', label: 'Nhạc Việt', icon: '🧧' },
];

const BGM_URLS: Record<BgmTrackId, string> = {
  en: '/sound/bgm/en.mp3',
  in: '/sound/bgm/in.mp3',
  vi: '/sound/bgm/vi.mp3',
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private quackBuffer: AudioBuffer | null = null;
  private bgmNode: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private quackCooldowns: Map<number, number> = new Map(); // duckId → timestamp

  private currentTrack: BgmTrackId = 'en';
  private muted = false;
  private fileBuffers = new Map<BgmTrackId, AudioBuffer | null>();

  /** Must be called after a user gesture */
  async init() {
    if (this.ctx) return;
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = this.muted ? 0 : 0.35;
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

  /* ── Nhạc nền ──────────────────────────────────────────── */

  setBgmTrack(id: BgmTrackId) {
    this.currentTrack = id;
    if (this.ctx) void this._startCurrentBgm();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(m ? 0 : 0.35, this.ctx.currentTime, 0.15);
    }
  }

  startBgm() {
    void this._startCurrentBgm();
  }

  stopBgm() {
    try { this.bgmNode?.stop(); } catch {}
    this.bgmNode = null;
  }

  pauseBgm() {
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.3);
  }

  resumeBgm() {
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx!.currentTime, 0.3);
  }

  dispose() {
    this.stopBgm();
    this.ctx?.close();
    this.ctx = null;
  }

  private bgmGen = 0;

  private async _startCurrentBgm() {
    if (!this.ctx || !this.bgmGain) return;
    this.stopBgm();
    const gen = ++this.bgmGen;

    // Ưu tiên file mp3 thật nếu có
    let buf = await this._loadFileBuffer(this.currentTrack);
    if (gen !== this.bgmGen) return; // đã đổi bài trong lúc load
    if (!buf) buf = this._buildProceduralBgm(this.currentTrack);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start();
    this.bgmNode = src;
  }

  /** Thử load /sound/bgm/<id>.mp3; trả null nếu không có (404 / html). */
  private async _loadFileBuffer(id: BgmTrackId): Promise<AudioBuffer | null> {
    if (this.fileBuffers.has(id)) return this.fileBuffers.get(id) ?? null;
    try {
      const res = await fetch(BGM_URLS[id]);
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || type.includes('text/html')) {
        this.fileBuffers.set(id, null);
        return null;
      }
      const ab = await res.arrayBuffer();
      const buf = await this.ctx!.decodeAudioData(ab);
      this.fileBuffers.set(id, buf);
      return buf;
    } catch {
      this.fileBuffers.set(id, null);
      return null;
    }
  }

  /* ── Nhạc procedural fallback (3 phong cách) ───────────── */

  private _buildProceduralBgm(id: BgmTrackId): AudioBuffer {
    switch (id) {
      case 'in': return this._renderLoop(LOOP_IN);
      case 'vi': return this._renderLoop(LOOP_VI);
      default:  return this._renderLoop(LOOP_EN);
    }
  }

  /**
   * Render một loop nhạc từ config: melody = nốt lead (Hz, 0 = nghỉ),
   * mỗi ô = 1 nốt móc (eighth note). bass = 1 nốt mỗi 2 beats.
   */
  private _renderLoop(o: LoopConfig): AudioBuffer {
    const ctx = this.ctx!;
    const BEAT = 60 / o.bpm;
    const noteLen = BEAT / 2; // eighth notes
    const bars = o.melody.length / 8;
    const duration = BEAT * 4 * bars;
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(2, Math.ceil(sr * duration), sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    // Melody
    for (let ni = 0; ni < o.melody.length; ni++) {
      const freq = o.melody[ni];
      if (freq === 0) continue;
      const start = ni * noteLen;
      const end = Math.min(start + noteLen * 0.75, duration);
      const s0 = Math.floor(start * sr);
      const s1 = Math.floor(end * sr);
      const amp = o.leadAmp;
      for (let s = s0; s < s1 && s < L.length; s++) {
        const t = (s - s0) / sr;
        const env = Math.min(1, t / 0.01) * Math.max(0, 1 - (t / (noteLen * 0.75)) * 1.2);
        let v: number;
        if (o.lead === 'sine') {
          // sine mềm + vibrato nhẹ cho kiểu dân gian
          const vib = 1 + Math.sin(2 * Math.PI * 5.5 * t) * 0.008;
          v = Math.sin(2 * Math.PI * freq * vib * t) * amp * env;
        } else {
          const sq = Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1;
          v = sq * amp * env + Math.sin(2 * Math.PI * freq * 1.5 * t) * amp * 0.15 * env;
        }
        L[s] += v * 0.6;
        R[s] += v * 0.6;
      }
    }

    // Bass
    for (let bi = 0; bi < o.bass.length; bi++) {
      const freq = o.bass[bi];
      const start = bi * BEAT * 2;
      const end = start + BEAT * 2 * 0.8;
      const s0 = Math.floor(start * sr);
      const s1 = Math.floor(end * sr);
      const amp = o.bassAmp;
      for (let s = s0; s < s1 && s < L.length; s++) {
        const t = (s - s0) / sr;
        const env = Math.min(1, t / 0.02) * Math.max(0, 1 - t / (BEAT * 2 * 0.9));
        const v = Math.sin(2 * Math.PI * freq * t) * amp * env;
        L[s] += v;
        R[s] += v;
      }
    }

    // Hi-hat / shaker nhẹ
    if (o.hat) {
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
    }

    // Kick mỗi beat
    if (o.kick) {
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
    }

    // Tabla-ish: trống Ấn — sine trầm pitch-drop ở offbeat
    if (o.tabla) {
      const hitEvery = Math.floor(BEAT * sr); // mỗi beat 1 hit, xen kẽ cao/thấp
      const hitLen = Math.floor(0.18 * sr);
      for (let h = 0; h < Math.floor(duration / BEAT); h++) {
        const base = h % 2 === 0 ? 160 : 210;
        const pos = Math.floor(h * BEAT * sr);
        for (let j = 0; j < hitLen && pos + j < L.length; j++) {
          const t = j / sr;
          const env = Math.exp(-t * 18);
          const f = base * Math.exp(-t * 8);
          const v = Math.sin(2 * Math.PI * f * t) * 0.22 * env;
          L[pos + j] += v * (h % 4 === 0 ? 1.3 : 0.8);
          R[pos + j] += v * (h % 4 === 0 ? 1.3 : 0.8);
        }
      }
      void hitEvery;
    }

    return buf;
  }
}

type LoopConfig = {
  bpm: number;
  lead: 'square' | 'sine';
  leadAmp: number;
  bassAmp: number;
  hat: boolean;
  kick: boolean;
  tabla: boolean;
  /** bass notes — độ dài = số bars (mỗi phần tử = 2 beats) */
  bass: number[];
  /** melody — nốt lead theo eighth note, 0 = nghỉ. Độ dài = bars * 8 */
  melody: number[];
};

/* C5 D5 E5 G5 A5 C6 — pentatonic vui nhộn kiểu Giáng sinh phương Tây */
const N = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0,
  A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25,
  F5: 698.46, G5: 783.99, A5: 880.0, C6: 1046.5,
};

/* EN — jingle bells-ish, vui nhộn, 138bpm, square lead. 8 bars × 8 eighth-notes */
const B = N.C4 / 2, C = N.C4 / 2, E = N.E4 / 2, F = N.F4 / 2, G = N.G4 / 2, A = N.A4 / 2;
const LOOP_EN: LoopConfig = {
  bpm: 138, lead: 'square', leadAmp: 0.12, bassAmp: 0.18,
  hat: true, kick: true, tabla: false,
  // 16 phần tử = 1 nốt mỗi 2 beats → phủ hết 8 bars
  bass: [B,B,C,C,E,E,F,F, G,G,A,A,B,B,C,C],
  melody: [
    // bar 1
    N.E4, N.E4, N.E4, 0, N.E4, 0, N.C4, N.E4,
    // bar 2
    N.G4, 0, 0, 0, N.D4, N.D4, N.D4, 0,
    // bar 3
    N.D4, 0, N.C4, N.D4, N.B4, 0, 0, 0,
    // bar 4
    N.E4, N.E4, N.E4, 0, N.E4, 0, N.C4, N.E4,
    // bar 5
    N.G4, N.A4, N.G4, 0, N.F4, N.D4, N.C4, 0,
    // bar 6
    N.E4, N.E4, N.E4, 0, N.E4, 0, N.C4, N.E4,
    // bar 7
    N.D4, N.D4, N.D4, 0, N.D4, 0, N.G4, N.A4,
    // bar 8
    N.G4, 0, 0, 0, N.C4, 0, 0, 0,
  ],
};

/* IN — phong cách Ấn: raga-ish (D E F# G A B D), tabla + lead, 116bpm */
const N_IN = {
  D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, B4: 493.88,
  D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, B5: 987.77, D6: 1174.66,
};
const IN_B = N_IN.D4 / 2, IN_A = N_IN.A4 / 2, IN_G = N_IN.G4 / 2;
const LOOP_IN: LoopConfig = {
  bpm: 116, lead: 'square', leadAmp: 0.1, bassAmp: 0.16,
  hat: false, kick: true, tabla: true,
  bass: [IN_B,IN_B,IN_A,IN_A,IN_G,IN_G,IN_A,IN_A, IN_B,IN_B,IN_A,IN_A,IN_G,IN_G,IN_A,IN_A],
  melody: [
    // bar 1
    N_IN.D5, 0, N_IN.E5, N_IN.D5, 0, N_IN.G5, N_IN.A5, 0,
    // bar 2
    N_IN.B5, N_IN.A5, N_IN.G5, N_IN.A5, N_IN.B5, 0, N_IN.A5, 0,
    // bar 3
    N_IN.D6, 0, N_IN.B5, N_IN.A5, N_IN.G5, 0, N_IN.E5, N_IN.D5,
    // bar 4
    N_IN.E5, 0, N_IN.D5, 0, N_IN.G5, N_IN.A5, 0, N_IN.B5,
    // bar 5
    N_IN.D5, 0, N_IN.E5, N_IN.D5, 0, N_IN.G5, N_IN.A5, 0,
    // bar 6
    N_IN.B5, N_IN.A5, N_IN.G5, N_IN.A5, N_IN.B5, 0, N_IN.A5, 0,
    // bar 7
    N_IN.D6, 0, N_IN.B5, N_IN.A5, N_IN.G5, 0, N_IN.E5, N_IN.D5,
    // bar 8
    N_IN.E5, 0, N_IN.D5, 0, N_IN.G5, N_IN.A5, 0, 0,
  ],
};

/* VI — nhẹ nhàng dân gian: sine lead vibrato, pentatonic, 96bpm */
const VI_C = N.C4 / 2, VI_F = N.F4 / 2, VI_G = N.G4 / 2, VI_A = N.A4 / 2;
const LOOP_VI: LoopConfig = {
  bpm: 96, lead: 'sine', leadAmp: 0.14, bassAmp: 0.14,
  hat: false, kick: false, tabla: false,
  bass: [VI_C,VI_C,VI_F,VI_F,VI_C,VI_C,VI_G,VI_G, VI_A,VI_A,VI_F,VI_F,VI_G,VI_G,VI_C,VI_C],
  melody: [
    // bar 1
    N.C5, 0, N.D5, N.E5, 0, N.G5, 0, N.E5,
    // bar 2
    N.D5, 0, N.C5, 0, N.A4, 0, N.G4, 0,
    // bar 3
    N.A4, 0, N.C5, N.D5, 0, N.E5, 0, N.D5,
    // bar 4
    N.C5, 0, 0, 0, N.G4, 0, N.A4, 0,
    // bar 5
    N.C5, 0, N.D5, N.E5, 0, N.G5, 0, N.E5,
    // bar 6
    N.D5, 0, N.C5, 0, N.A4, 0, N.G4, 0,
    // bar 7
    N.A4, 0, N.C5, N.D5, 0, N.E5, 0, N.D5,
    // bar 8
    N.C5, 0, 0, 0, N.G4, 0, N.C5, 0,
  ],
};

export const audioManager = new AudioManager();
