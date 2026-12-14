export interface AudioLevels {
  bass: number; // 0..1
  mid: number; // 0..1
  treble: number; // 0..1
  energy: number; // 0..1 overall
  isBeat: boolean;
}

/**
 * Real-time Web Audio API FFT analyzer for live bass/beat reactivity.
 * Designed to run inside requestAnimationFrame without React re-renders.
 */
export class AudioReactiveEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private rollingBass = 0.08;
  private active = false;

  public isActive(): boolean {
    return this.active;
  }

  public async start(): Promise<void> {
    if (this.active) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Audio input is not supported in this environment.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;

    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.72;
    source.connect(analyser);

    this.stream = stream;
    this.ctx = ctx;
    this.analyser = analyser;
    this.bins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.rollingBass = 0.08;
    this.active = true;
  }

  public stop(): void {
    this.active = false;
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.bins = null;
  }

  public sample(): AudioLevels {
    if (!this.active || !this.analyser || !this.bins) {
      return { bass: 0, mid: 0, treble: 0, energy: 0, isBeat: false };
    }

    this.analyser.getByteFrequencyData(this.bins);
    const bins = this.bins;
    const len = bins.length; // 256 bins

    // Approximate frequency bands at 44.1kHz / 512 FFT (~86 Hz per bin)
    const bassEnd = Math.min(len, 4); // ~0 - 340 Hz
    const midEnd = Math.min(len, 28); // ~340 - 2400 Hz
    const trebleEnd = Math.min(len, 110); // ~2.4 - 9.5 kHz

    let bassSum = 0;
    for (let i = 0; i < bassEnd; i++) bassSum += bins[i];
    const bass = bassEnd > 0 ? bassSum / (bassEnd * 255) : 0;

    let midSum = 0;
    for (let i = bassEnd; i < midEnd; i++) midSum += bins[i];
    const midCount = Math.max(1, midEnd - bassEnd);
    const mid = midSum / (midCount * 255);

    let trebleSum = 0;
    for (let i = midEnd; i < trebleEnd; i++) trebleSum += bins[i];
    const trebleCount = Math.max(1, trebleEnd - midEnd);
    const treble = trebleSum / (trebleCount * 255);

    const energy = Math.min(1, bass * 0.55 + mid * 0.3 + treble * 0.15);

    // Beat onset detection against slow EMA of bass
    this.rollingBass = this.rollingBass * 0.92 + bass * 0.08;
    const isBeat = bass > Math.max(0.18, this.rollingBass * 1.32);

    return { bass, mid, treble, energy, isBeat };
  }
}
