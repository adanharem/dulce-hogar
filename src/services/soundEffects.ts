// Gentle music-box notes in Hz (Silent Night motif) with [melodyHz, bassHzOr0]
const CHRISTMAS_MELODY: Array<[number, number]> = [
  [392.0, 130.81], [440.0, 0], [392.0, 0], [329.63, 196.0], [0, 0], [0, 0],
  [392.0, 130.81], [440.0, 0], [392.0, 0], [329.63, 196.0], [0, 0], [0, 0],
  [587.33, 196.0], [0, 0], [587.33, 0], [493.88, 246.94], [0, 0], [0, 0],
  [523.25, 130.81], [0, 0], [523.25, 0], [392.0, 196.0], [0, 0], [0, 0],
  [440.0, 174.61], [0, 0], [440.0, 0], [523.25, 220.0], [493.88, 0], [440.0, 0],
  [392.0, 130.81], [440.0, 0], [392.0, 0], [329.63, 196.0], [0, 0], [0, 0],
  [440.0, 174.61], [0, 0], [440.0, 0], [523.25, 220.0], [493.88, 0], [440.0, 0],
  [392.0, 130.81], [440.0, 0], [392.0, 0], [329.63, 196.0], [0, 0], [0, 0],
  [587.33, 196.0], [0, 0], [587.33, 0], [698.46, 246.94], [587.33, 0], [493.88, 0],
  [523.25, 130.81], [0, 0], [0, 0], [659.25, 196.0], [0, 0], [0, 0],
  [523.25, 196.0], [392.0, 0], [329.63, 0], [392.0, 146.83], [349.23, 0], [293.66, 0],
  [261.63, 130.81], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
];

class FestiveAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  public enabled = true;
  public musicPlaying = false;

  setEnabled(next: boolean) {
    this.enabled = next;
    if (!next && this.musicPlaying) {
      this.stopMusic();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainPeak = 0.08, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playIcingFinish() {
    this.playTone(587.33, 0.14, 'sine', 0.05, 0);
    this.playTone(880, 0.18, 'sine', 0.04, 0.06);
  }

  playHeartChime() {
    this.playTone(659.25, 0.25, 'sine', 0.06, 0);
    this.playTone(783.99, 0.25, 'sine', 0.06, 0.08);
    this.playTone(1046.5, 0.38, 'triangle', 0.05, 0.16);
  }

  playRemove() {
    this.playTone(320, 0.1, 'sine', 0.05, 0);
    this.playTone(230, 0.12, 'sine', 0.04, 0.04);
  }

  playCameraShutter() {
    this.playTone(1200, 0.05, 'square', 0.04, 0);
    this.playTone(750, 0.09, 'triangle', 0.05, 0.05);
  }

  playCelebrationFanfare() {
    this.playTone(523.25, 0.22, 'triangle', 0.07, 0);
    this.playTone(659.25, 0.22, 'triangle', 0.07, 0.11);
    this.playTone(783.99, 0.24, 'triangle', 0.07, 0.22);
    this.playTone(1046.5, 0.5, 'sine', 0.08, 0.34);
    this.playTone(1318.5, 0.55, 'sine', 0.05, 0.42);
  }

  private playMusicBoxChime(freq: number, duration: number, peak: number) {
    const ctx = this.getContext();
    if (!ctx || !freq) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.exponentialRampToValueAtTime(peak * 0.22, now + 0.015);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.45);

    osc.connect(gain);
    harmonic.connect(harmGain);
    gain.connect(ctx.destination);
    harmGain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.04);
    harmonic.stop(now + duration * 0.5 + 0.04);
  }

  startMusic() {
    if (this.musicPlaying) return;
    this.enabled = true;
    const ctx = this.getContext();
    if (!ctx) return;

    this.musicPlaying = true;
    this.musicStep = 0;

    const tick = () => {
      if (!this.musicPlaying || !this.enabled) return;
      const [melodyHz, bassHz] = CHRISTMAS_MELODY[this.musicStep % CHRISTMAS_MELODY.length];
      if (melodyHz > 0) this.playMusicBoxChime(melodyHz, 0.95, 0.032);
      if (bassHz > 0) this.playMusicBoxChime(bassHz, 1.3, 0.018);
      this.musicStep++;
    };

    tick();
    this.musicTimer = window.setInterval(tick, 340);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
      return false;
    }
    this.startMusic();
    return true;
  }
}

export const soundFx = new FestiveAudioEngine();
