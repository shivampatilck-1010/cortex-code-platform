/* Procedural Web Audio Karplus-Strong Plucked String Synthesizer
 * Models dual-detuned acoustic waveguides, comb-filtered noise excitation,
 * wooden body resonance filters (110Hz & 245Hz), and voice limiting cleanly
 * with zero external audio asset fetches.
 */

const C_MAJ_CHORD = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25];
const PENTATONIC_SCALE = [
  130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
];

const MAX_ACTIVE_VOICES = 14;

class ArcordAudioEngineImpl {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private activeVoices = 0;
  private bufferCache = new Map<string, AudioBuffer>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const master = this.ctx.createGain();
      master.gain.value = 0.72;

      // Wooden acoustic body formant resonances
      const bodyLow = this.ctx.createBiquadFilter();
      bodyLow.type = 'peaking';
      bodyLow.frequency.value = 110;
      bodyLow.Q.value = 1.1;
      bodyLow.gain.value = 5.0;

      const bodyMid = this.ctx.createBiquadFilter();
      bodyMid.type = 'peaking';
      bodyMid.frequency.value = 245;
      bodyMid.Q.value = 1.5;
      bodyMid.gain.value = 3.0;

      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 12;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.15;

      master.connect(bodyLow);
      bodyLow.connect(bodyMid);
      bodyMid.connect(limiter);
      limiter.connect(this.ctx.destination);
      this.bus = master;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getPluckBuffer(ctx: AudioContext, freq: number, edgePluck: number): AudioBuffer {
    const key = `${freq.toFixed(2)}_${edgePluck}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;

    const sr = ctx.sampleRate;
    const tau = Math.min(2.4, 1 / (freq * 0.0036));
    const totalSamples = Math.min(sr * 2.8, Math.floor(sr * (tau * 1.45 + 0.18)));
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const out = buffer.getChannelData(0);

    // Two slightly detuned waveguides for lush acoustic chorus beats
    const detunes = [0.9986, 1.0014];
    for (const detune of detunes) {
      const f = freq * detune;
      const periodFloat = sr / f;
      const n = Math.max(4, Math.floor(periodFloat));
      const frac = periodFloat - n;
      const apCoeff = (1 - frac) / (1 + frac);
      const decay = Math.exp(-1 / (tau * f));
      const combOffset = Math.max(1, Math.round(n * (edgePluck ? 0.1 : 0.3)));

      const ring = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        ring[i] = Math.random() * 2 - 1;
      }
      // Comb excitation shaping pluck zone brightness
      const exc = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        exc[i] = (ring[i] - ring[(i + combOffset) % n]) * 0.5;
      }

      let idx = 0;
      let prevSample = 0;
      let prevApOut = 0;
      for (let i = 0; i < totalSamples; i++) {
        const cur = exc[idx];
        const avg = 0.5 * (cur + prevSample) * decay;
        prevSample = cur;
        const apOut = apCoeff * (avg - prevApOut) + (i > 0 ? avg : 0) * 0.01;
        prevApOut = apOut;
        exc[idx] = avg;
        out[i] += cur * 0.42 + apOut * 0.08;
        idx = (idx + 1) % n;
      }
    }

    // Smooth micro tail fade
    const fadeStart = Math.max(0, totalSamples - Math.floor(sr * 0.04));
    for (let i = fadeStart; i < totalSamples; i++) {
      const t = (i - fadeStart) / Math.max(1, totalSamples - fadeStart);
      out[i] *= 1 - t;
    }

    this.bufferCache.set(key, buffer);
    return buffer;
  }

  public snapToScale(baseFreq: number, pluckRatio = 0.5): number {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < PENTATONIC_SCALE.length; i++) {
      const d = Math.abs(PENTATONIC_SCALE[i] - baseFreq);
      if (d < bestDiff) {
        bestDiff = d;
        bestIdx = i;
      }
    }
    const zoneShift = pluckRatio < 0.34 ? 0 : pluckRatio < 0.67 ? 1 : 2;
    const targetIdx = Math.min(PENTATONIC_SCALE.length - 1, bestIdx + zoneShift);
    return PENTATONIC_SCALE[targetIdx];
  }

  public playPluck(
    freq: number,
    velocity = 0.6,
    delaySec = 0,
    pan = 0,
    pluckRatio = 0.5
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    if (this.activeVoices >= MAX_ACTIVE_VOICES) return;

    const vel = Math.max(0.15, Math.min(1, velocity));
    const edgePluck = pluckRatio < 0.25 || pluckRatio > 0.75 ? 1 : 0;
    const buf = this.getPluckBuffer(ctx, freq, edgePluck);

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 900 + 5200 * vel * vel;
    lpf.Q.value = 0.5;

    const gain = ctx.createGain();
    gain.gain.value = 0.08 + 0.34 * vel;

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-0.75, Math.min(0.75, pan));
    }

    src.connect(lpf);
    lpf.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(this.bus);
    } else {
      gain.connect(this.bus);
    }

    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      lpf.disconnect();
      gain.disconnect();
      if (panner) panner.disconnect();
    };

    const startAt = ctx.currentTime + Math.max(0, delaySec);
    src.start(startAt);
  }

  public playChordStrum(direction: 1 | -1 = 1, velocity = 0.55, spreadScale = 1): void {
    const gap = Math.max(0.018, Math.min(0.05, 0.06 - 0.012 * velocity)) * spreadScale;
    const notes = direction === 1 ? C_MAJ_CHORD : [...C_MAJ_CHORD].reverse();
    notes.forEach((freq, i) => {
      const pan = ((i / (notes.length - 1)) * 2 - 1) * 0.45;
      this.playPluck(freq, velocity, i * gap, pan, 0.35 + i * 0.06);
    });
  }

  public warmup(): void {
    this.ensureContext();
  }
}

export const arcordAudio = new ArcordAudioEngineImpl();
export { C_MAJ_CHORD, PENTATONIC_SCALE };
