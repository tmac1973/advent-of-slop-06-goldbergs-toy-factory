/**
 * Procedural Web Audio synthesizer for the Steampunk Cuckoo-Clock Tower.
 * Zero external audio assets — all chimes, steam hisses, domino clacks, and
 * bronze bell resonances are synthesized in real time.
 */

// 14-note Victorian clockwork music-box melody in D harmonic minor
const XYLO_FREQS = [
  587.33, // D5
  659.25, // E5
  698.46, // F5
  880.0, // A5
  932.33, // Bb5
  880.0, // A5
  783.99, // G5
  698.46, // F5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1108.73, // C#6
  1174.66, // D6
  1396.91, // F6
];

export class SteampunkAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private tickTimer = 0;
  private tickToggle = false;

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): boolean {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) return false;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    if (this.master) this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.05);
    return true;
  }

  public toggle(): boolean {
    if (!this.enabled) {
      return this.unlock();
    }
    this.enabled = false;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    return false;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.enabled || !this.ctx || !this.master) return null;
    if (this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.master };
  }

  /** Subtle steady clockwork escapement tick-tock. */
  public updateAmbience(dt: number): void {
    this.tickTimer += dt;
    if (this.tickTimer < 0.5) return;
    this.tickTimer -= 0.5;
    this.tickToggle = !this.tickToggle;

    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.tickToggle ? 1650 : 1280, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.018);
    g.gain.setValueAtTime(0.032, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  /** Classic wooden two-tone cuckoo pipe call ("Cuck-oo!"). */
  public playCuckoo(): void {
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    const notes: Array<[number, number, number]> = [
      [0.0, 698.46, 0.16], // F5
      [0.24, 587.33, 0.28], // D5
    ];
    for (const [delay, freq, dur] of notes) {
      const t = now + delay;
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  /** Crisp mahogany-and-copper domino knock. */
  public playDomino(index: number): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    const base = 420 + index * 24 + (Math.random() - 0.5) * 30;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, t + 0.045);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  /** Springy copper drum trampoline bounce. */
  public playDrumBounce(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.24);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  /** Tuned shimmering brass xylophone chime. */
  public playXylophone(noteIndex: number): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const freq = XYLO_FREQS[noteIndex % XYLO_FREQS.length] ?? 880;

    for (const [mult, amp, decay] of [
      [1, 0.22, 0.72],
      [2.76, 0.07, 0.26],
      [5.4, 0.03, 0.14],
    ] as const) {
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, t);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + decay + 0.03);
    }
  }

  /** Bubbly steam hiss + shimmering alchemical splash. */
  public playCauldronSplash(): void {
    this.playSteamHiss(0.65, 1100, 0.22);
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    for (const [i, freq] of [587.33, 739.99, 880, 1174.66].entries()) {
      const t = now + i * 0.055;
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + 0.48);
    }
  }

  /** Bright metallic Plinko brass cog ping. */
  public playPlinkoPing(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const pitches = [1046.5, 1174.66, 1318.5, 1567.98, 1760];
    const freq = pitches[Math.floor(Math.random() * pitches.length)] ?? 1174.66;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  /** Heavy pneumatic steam-press slam + steam exhaust hiss. */
  public playSteamPress(): void {
    this.playSteamHiss(0.55, 2200, 0.24);
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  /** Filtered white-noise steam burst. */
  public playSteamHiss(duration = 0.5, centerFreq = 1800, volume = 0.18): void {
    const r = this.ready();
    if (!r || !this.noiseBuffer) return;
    const t = r.ctx.currentTime;
    const src = r.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = r.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, t);
    filter.frequency.exponentialRampToValueAtTime(centerFreq * 0.45, t + duration);
    filter.Q.value = 1.4;

    const g = r.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter).connect(g).connect(r.out);
    src.start(t);
    src.stop(t + duration + 0.04);
  }

  /** Rich resonant inharmonic bronze tower bell BONG! */
  public playGrandBell(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const base = 220; // A3 deep bronze tower bell
    // Classic bell partial ratios (hum, prime, minor third, fifth, nominal, superquint)
    const partials: Array<[number, number, number]> = [
      [0.5, 0.24, 3.6],
      [1.0, 0.3, 3.0],
      [1.183, 0.18, 2.5],
      [1.506, 0.12, 1.9],
      [2.0, 0.16, 1.6],
      [2.756, 0.08, 1.1],
    ];
    for (const [ratio, amp, decay] of partials) {
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, t);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    }
  }

  /** Gentle mechanical brass hoist ratchet click. */
  public playHoistClick(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.02);
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.035);
  }
}
