/**
 * Procedural Web Audio synthesizer for Goldberg's Toy Factory Builder.
 * Zero external audio assets — all tactile placement clicks, chimes, spring boings,
 * steam boosts, elevator hisses, domino clacks, and victory fanfare are synthesized live.
 */

const CHIME_SCALE = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export class WorkshopAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  public get isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0.0001 : 0.52;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
  }

  public toggleMute(): boolean {
    this.unlock();
    this.muted = !this.muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.52, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || !this.unlocked || !this.ctx || !this.master) return null;
    if (this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.master };
  }

  /** Satisfying wooden-brass snap when placing a grid piece. */
  public playPlace(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.055);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  /** Soft descending pop when removing a piece. */
  public playRemove(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.07);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /** Crisp brass ratchet tick on rotation or floor change. */
  public playTick(pitch = 780): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, t + 0.03);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  /** Cuckoo-style start release chime. */
  public playRelease(): void {
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    for (const [delay, freq] of [
      [0, 587.33],
      [0.11, 880.0],
    ] as const) {
      const t = now + delay;
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  /** Shimmering brass xylophone note. */
  public playChime(index: number): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const freq = CHIME_SCALE[index % CHIME_SCALE.length] ?? 880;
    for (const [mult, amp, decay] of [
      [1, 0.2, 0.65],
      [2.76, 0.06, 0.24],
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

  /** Coiled brass spring trampoline BOING! */
  public playSpringBoing(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.32);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  /** Filtered steam puff hiss for Booster & Steam Lift. */
  public playSteamHiss(duration = 0.42, centerFreq = 1900, volume = 0.2): void {
    const r = this.ready();
    if (!r || !this.noiseBuffer) return;
    const t = r.ctx.currentTime;
    const src = r.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = r.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, t);
    filter.frequency.exponentialRampToValueAtTime(centerFreq * 0.45, t + duration);
    filter.Q.value = 1.3;

    const g = r.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter).connect(g).connect(r.out);
    src.start(t);
    src.stop(t + duration + 0.04);
  }

  /** Ascending pneumatic slide whistle for Steam Lift. */
  public playLiftUp(): void {
    this.playSteamHiss(0.65, 1600, 0.18);
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.65);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  /** Descending musical spiral glide for Corkscrew Drop. */
  public playCorkscrew(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(780, t);
    osc.frequency.exponentialRampToValueAtTime(290, t + 0.7);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.78);
  }

  /** Crisp mahogany-and-copper domino knock. */
  public playDomino(step: number): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    const base = 440 + step * 55;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.4, t + 0.04);
    g.gain.setValueAtTime(0.17, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /** Snappy brass cog bumper ping. */
  public playBumperPing(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1174.66, t);
    osc.frequency.exponentialRampToValueAtTime(1567.98, t + 0.04);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  /** Heavy brass pendulum mallet CLANG striking the waiting relay marble! */
  public playHammerStrike(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    for (const [freq, amp, decay] of [
      [310, 0.26, 0.28],
      [880, 0.2, 0.35],
      [1480, 0.12, 0.22],
    ] as const) {
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + decay);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + decay + 0.03);
    }
  }

  /** Wooden-brass seesaw lever THWACK catapulting the relay marble upward! */
  public playSeesawFlip(): void {
    const r = this.ready();
    if (!r) return;
    const t = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    const g = r.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.26);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(g).connect(r.out);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  /** Rapid brass pulley wheel ratchet whir + upper gate release clink! */
  public playPulleyDrop(): void {
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.065;
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(620 + i * 75, t);
      osc.frequency.exponentialRampToValueAtTime(360, t + 0.025);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }

  /** Joyful bronze victory bell + toy-box music-box chord! */
  public playVictoryBell(): void {
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    // Resonant bronze bell partials
    for (const [ratio, amp, decay] of [
      [1.0, 0.24, 2.2],
      [1.5, 0.14, 1.5],
      [2.0, 0.16, 1.3],
      [2.756, 0.08, 0.9],
    ] as const) {
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * ratio, now);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g).connect(r.out);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    }
    // Sparkly celebratory arpeggio
    for (const [i, freq] of [587.33, 739.99, 880, 1174.66].entries()) {
      const t = now + 0.09 * i;
      const osc = r.ctx.createOscillator();
      const g = r.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g).connect(r.out);
      osc.start(t);
      osc.stop(t + 0.58);
    }
  }
}
