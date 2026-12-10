export interface RadioStationInfo {
  id: number;
  name: string;
  shortName: string;
}

export const RADIO_STATIONS: RadioStationInfo[] = [
  { id: 0, name: 'Radio Off', shortName: 'Off' },
  { id: 1, name: 'Lo-Fi Sunset', shortName: 'FM 1 · Lo-Fi' },
  { id: 2, name: 'Neon Drive', shortName: 'FM 2 · Synth' },
  { id: 3, name: 'Beach Bounce', shortName: 'FM 3 · Funk' },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private lastSirenAt = 0;
  private sirenToggle = false;

  private radioStation = 1;
  private noiseBuffer: AudioBuffer | null = null;
  private nextBeatTime = 0;
  private beatStep = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getRadioStation(): number {
    return this.radioStation;
  }

  public setRadioStation(station: number) {
    this.radioStation = ((station % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    if (this.ctx) {
      this.nextBeatTime = this.ctx.currentTime + 0.04;
      this.beatStep = 0;
    }
  }

  public cycleRadioStation(): number {
    // Cycle 1 -> 2 -> 3 -> 0 -> 1
    const next = (this.radioStation + 1) % RADIO_STATIONS.length;
    this.setRadioStation(next);
    this.playClick();
    return this.radioStation;
  }

  public unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.unlocked = true;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.nextBeatTime = this.ctx.currentTime + 0.05;
    } catch {
      // AudioContext unavailable
    }
  }

  private ensureReady(): AudioContext | null {
    if (this.muted || !this.unlocked || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0,
  ) {
    const ctx = this.ensureReady();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    this.scheduleToneAt(ctx, now, freq, endFreq, duration, type, volume);
  }

  private scheduleToneAt(
    ctx: AudioContext,
    when: number,
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), when + duration);
    }
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private scheduleKick(ctx: AudioContext, when: number, volume = 0.11) {
    this.scheduleToneAt(ctx, when, 135, 42, 0.13, 'sine', volume);
  }

  private scheduleSnare(ctx: AudioContext, when: number, volume = 0.055) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(when);
    src.stop(when + 0.13);
    this.scheduleToneAt(ctx, when, 190, 110, 0.06, 'triangle', volume * 0.7);
  }

  private scheduleHat(ctx: AudioContext, when: number, volume = 0.026) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6200, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(when);
    src.stop(when + 0.06);
  }

  public tickRadio(active: boolean) {
    const ctx = this.ensureReady();
    if (!ctx || !active || this.radioStation === 0) {
      if (this.ctx) {
        this.nextBeatTime = this.ctx.currentTime + 0.05;
      }
      return;
    }

    const bpm = this.radioStation === 1 ? 88 : this.radioStation === 2 ? 116 : 104;
    const stepDur = 60 / bpm / 4; // 16th-note step

    if (this.nextBeatTime < ctx.currentTime - 0.15) {
      this.nextBeatTime = ctx.currentTime + 0.02;
    }

    while (this.nextBeatTime < ctx.currentTime + 0.12) {
      this.triggerRadioStep(ctx, this.nextBeatTime, this.beatStep, stepDur);
      this.nextBeatTime += stepDur;
      this.beatStep = (this.beatStep + 1) % 32;
    }
  }

  private triggerRadioStep(ctx: AudioContext, when: number, step: number, stepDur: number) {
    const barStep = step % 16;
    const bar = Math.floor(step / 16);

    if (this.radioStation === 1) {
      // Station 1: Lo-Fi Sunset (chill Rhodes chords + soft boom-bap)
      if (barStep === 0 || barStep === 3 || barStep === 8 || barStep === 10) {
        this.scheduleKick(ctx, when, 0.09);
      }
      if (barStep === 4 || barStep === 12) {
        this.scheduleSnare(ctx, when, 0.04);
      }
      if (barStep % 2 === 0) {
        this.scheduleHat(ctx, when, barStep % 4 === 2 ? 0.024 : 0.013);
      }
      const bassNotes = bar === 0 ? [110, 0, 110, 130.8] : [98, 0, 98, 123.5];
      if (barStep % 4 === 0) {
        const note = bassNotes[barStep / 4];
        if (note > 0) this.scheduleToneAt(ctx, when, note, note, stepDur * 3.2, 'triangle', 0.055);
      }
      if (barStep === 0) {
        const chord = bar === 0 ? [220, 261.63, 329.63] : [196, 246.94, 293.66];
        for (const f of chord) {
          this.scheduleToneAt(ctx, when, f, f, stepDur * 11, 'sine', 0.024);
        }
      }
    } else if (this.radioStation === 2) {
      // Station 2: Neon Drive (driving 80s synthwave)
      if (barStep % 4 === 0) {
        this.scheduleKick(ctx, when, 0.105);
      }
      if (barStep === 4 || barStep === 12) {
        this.scheduleSnare(ctx, when, 0.055);
      }
      this.scheduleHat(ctx, when, barStep % 2 === 1 ? 0.025 : 0.012);

      // Driving 8th-note synth bass
      if (barStep % 2 === 0) {
        const root = bar === 0 ? 82.41 : 98.0;
        this.scheduleToneAt(ctx, when, root, root, stepDur * 1.6, 'sawtooth', 0.032);
      }
      // Bright synth arpeggio
      const arp = bar === 0 ? [329.63, 392.0, 493.88, 392.0] : [293.66, 392.0, 440.0, 587.33];
      if (barStep % 2 === 0) {
        const f = arp[(barStep / 2) % arp.length];
        this.scheduleToneAt(ctx, when, f, f, stepDur * 1.5, 'triangle', 0.034);
      }
    } else if (this.radioStation === 3) {
      // Station 3: Beach Bounce (upbeat tropical funk)
      if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 10 || barStep === 12) {
        this.scheduleKick(ctx, when, 0.095);
      }
      if (barStep === 4 || barStep === 12) {
        this.scheduleSnare(ctx, when, 0.05);
      }
      if (barStep % 2 === 1) {
        this.scheduleHat(ctx, when, 0.026);
      }
      const funkBass = [130.81, 0, 146.83, 164.81, 0, 130.81, 196.0, 0];
      if (barStep % 2 === 0) {
        const b = funkBass[barStep / 2];
        if (b > 0) this.scheduleToneAt(ctx, when, b, b, stepDur * 1.5, 'triangle', 0.055);
      }
      const pluck = bar === 0 ? [523.25, 0, 659.25, 587.33, 523.25, 0, 783.99, 659.25] : [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 493.88];
      if (barStep % 2 === 0) {
        const p = pluck[barStep / 2];
        if (p > 0) this.scheduleToneAt(ctx, when, p, p, stepDur * 1.4, 'sine', 0.036);
      }
    }
  }

  public playClick() {
    this.playTone(540, 680, 0.07, 'triangle', 0.1);
  }

  public playDoor(entering: boolean) {
    if (entering) {
      this.playTone(220, 340, 0.11, 'triangle', 0.14);
      this.playTone(340, 480, 0.09, 'sine', 0.1, 0.06);
    } else {
      this.playTone(360, 210, 0.12, 'triangle', 0.12);
    }
  }

  public playHonk() {
    this.playTone(370, 365, 0.14, 'sawtooth', 0.08);
    this.playTone(466, 460, 0.14, 'sawtooth', 0.07);
  }

  public playJobStart() {
    this.playTone(440, 440, 0.09, 'triangle', 0.12, 0);
    this.playTone(554, 554, 0.09, 'triangle', 0.12, 0.08);
    this.playTone(659, 659, 0.16, 'triangle', 0.14, 0.16);
  }

  public playPickup() {
    this.playTone(523, 784, 0.14, 'sine', 0.15);
  }

  public playCash() {
    this.playTone(880, 880, 0.08, 'sine', 0.14, 0);
    this.playTone(1175, 1318, 0.18, 'triangle', 0.16, 0.07);
  }

  public playUpgrade() {
    this.playTone(392, 392, 0.08, 'triangle', 0.14, 0);
    this.playTone(523, 523, 0.08, 'triangle', 0.14, 0.07);
    this.playTone(659, 659, 0.08, 'triangle', 0.14, 0.14);
    this.playTone(784, 1046, 0.22, 'sine', 0.16, 0.21);
  }

  public playEat() {
    this.playTone(300, 450, 0.07, 'sine', 0.12, 0);
    this.playTone(360, 560, 0.09, 'sine', 0.12, 0.08);
  }

  public playBonk() {
    this.playTone(260, 110, 0.15, 'triangle', 0.18);
  }

  public playWantedUp() {
    this.playTone(520, 380, 0.14, 'sawtooth', 0.1, 0);
    this.playTone(660, 490, 0.16, 'sawtooth', 0.11, 0.12);
  }

  public playEscape() {
    this.playTone(523, 659, 0.12, 'sine', 0.14, 0);
    this.playTone(659, 784, 0.18, 'sine', 0.15, 0.1);
  }

  public playPop() {
    this.playTone(440, 140, 0.08, 'square', 0.08);
  }

  public playBusted() {
    this.playTone(392, 330, 0.16, 'sawtooth', 0.12, 0);
    this.playTone(311, 220, 0.28, 'sawtooth', 0.13, 0.15);
  }

  public playWeaponSwitch() {
    this.playTone(620, 820, 0.05, 'triangle', 0.08);
  }

  public playPunch() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 190, 68, 0.11, 'triangle', 0.2);
    this.scheduleSnare(ctx, when, 0.06);
  }

  public playGunshot() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 520, 120, 0.09, 'square', 0.11);
    this.scheduleSnare(ctx, when, 0.09);
  }

  public playUziShot() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 680, 190, 0.055, 'sawtooth', 0.075);
    this.scheduleHat(ctx, when, 0.045);
  }

  public playRocketLaunch() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 210, 85, 0.26, 'sawtooth', 0.14);
    this.scheduleSnare(ctx, when, 0.08);
  }

  public playExplosion() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 120, 28, 0.42, 'sawtooth', 0.24);
    this.scheduleToneAt(ctx, when + 0.02, 85, 24, 0.38, 'triangle', 0.22);

    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, when);
      filter.frequency.exponentialRampToValueAtTime(140, when + 0.36);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.22, when + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.38);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(when);
      src.stop(when + 0.4);
    } catch {
      // Ignore noise filter failure
    }
  }

  public playPropBreak() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const when = ctx.currentTime;
    this.scheduleToneAt(ctx, when, 310, 140, 0.08, 'square', 0.09);
    this.scheduleSnare(ctx, when + 0.02, 0.07);
  }

  public playPoof() {
    this.playTone(480, 960, 0.14, 'sine', 0.12, 0);
    this.playTone(720, 1180, 0.12, 'triangle', 0.09, 0.05);
  }

  public playWasted() {
    this.playTone(349, 311, 0.22, 'sawtooth', 0.13, 0);
    this.playTone(293, 220, 0.26, 'sawtooth', 0.13, 0.18);
    this.playTone(207, 130, 0.4, 'triangle', 0.15, 0.36);
  }

  public tickPoliceSiren(nowSec: number, activePolice: boolean) {
    if (!activePolice) return;
    if (nowSec - this.lastSirenAt < 0.38) return;
    this.lastSirenAt = nowSec;
    this.sirenToggle = !this.sirenToggle;
    const freq = this.sirenToggle ? 740 : 560;
    this.playTone(freq, freq * 0.96, 0.3, 'sine', 0.055);
  }

  public updateEngine(active: boolean, speedRatio: number) {
    const ctx = this.ctx;
    if (!ctx || !this.unlocked) return;

    if (!active || this.muted) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return;
    }

    if (!this.engineOsc || !this.engineGain) {
      try {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        filter.type = 'lowpass';
        filter.frequency.value = 210;
        gain.gain.value = 0;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        this.engineOsc = osc;
        this.engineGain = gain;
      } catch {
        return;
      }
    }

    const clamped = Math.min(1.2, Math.max(0, speedRatio));
    const targetFreq = 48 + clamped * 95;
    const targetVol = 0.025 + clamped * 0.045;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.06);
  }

  public stopAllContinuous() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }
}

export const soundEngine = new SoundEngine();
