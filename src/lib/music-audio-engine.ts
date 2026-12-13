import type { MusicTrackItem } from '../types/ecosystem.ts';

export interface EqBands {
  bass: number;
  lowMid: number;
  mid: number;
  highMid: number;
  treble: number;
}

class GenvarMusicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private bassBoostNode: BiquadFilterNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;

  // Main player state
  private audioEl: HTMLAudioElement | null = null;
  private mediaElSource: MediaElementAudioSourceNode | null = null;
  private activeTrack: MusicTrackItem | null = null;
  private isPlayingState = false;
  private currentTimeSec = 0;
  private durationSec = 90;
  private stepInterval: number | null = null;
  private synthStep = 0;
  private playbackRate = 1.0;
  private pitchSemitones = 0;
  private volume = 0.85;
  private bassBoostOn = false;
  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(128);

  // DJ Decks
  private deckTimerA: number | null = null;
  private deckTimerB: number | null = null;
  private deckStepA = 0;
  private deckStepB = 0;
  private deckState = {
    a: { playing: false, bpm: 128, vol: 0.9, low: 0, mid: 0, high: 0, echo: 0.15, reverb: 0.1, loop: false, preset: 'jedag_jedug' },
    b: { playing: false, bpm: 128, vol: 0.9, low: 0, mid: 0, high: 0, echo: 0.15, reverb: 0.1, loop: false, preset: 'dangdut_koplo' },
    crossfader: 0, // -1 (A) .. 0 (Center) .. 1 (B)
  };
  private deckGainA: GainNode | null = null;
  private deckGainB: GainNode | null = null;
  private deckEqA: BiquadFilterNode[] = [];
  private deckEqB: BiquadFilterNode[] = [];
  private deckDelayA: DelayNode | null = null;
  private deckDelayB: DelayNode | null = null;
  private deckDelayFeedbackA: GainNode | null = null;
  private deckDelayFeedbackB: GainNode | null = null;

  // Subscribers
  private listeners: Set<() => void> = new Set();
  private onEndedCallback: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.ratio.value = 6;

      this.bassBoostNode = this.ctx.createBiquadFilter();
      this.bassBoostNode.type = 'lowshelf';
      this.bassBoostNode.frequency.value = 95;
      this.bassBoostNode.gain.value = this.bassBoostOn ? 8 : 0;

      const eqFreqs: Array<{ freq: number; type: BiquadFilterType }> = [
        { freq: 80, type: 'lowshelf' },
        { freq: 250, type: 'peaking' },
        { freq: 1000, type: 'peaking' },
        { freq: 4000, type: 'peaking' },
        { freq: 10000, type: 'highshelf' },
      ];
      this.eqNodes = eqFreqs.map((cfg) => {
        const f = this.ctx!.createBiquadFilter();
        f.type = cfg.type;
        f.frequency.value = cfg.freq;
        f.Q.value = 1.0;
        f.gain.value = 0;
        return f;
      });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.recordDest = this.ctx.createMediaStreamDestination();

      // Wire chain: bassBoost -> eq0..4 -> compressor -> masterGain -> analyser -> destination & recordDest
      this.bassBoostNode.connect(this.eqNodes[0]);
      for (let i = 0; i < this.eqNodes.length - 1; i++) {
        this.eqNodes[i].connect(this.eqNodes[i + 1]);
      }
      this.eqNodes[this.eqNodes.length - 1].connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterGain.connect(this.recordDest);

      // Build Deck A & Deck B busses
      this.buildDeckChain('a');
      this.buildDeckChain('b');
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private buildDeckChain(deck: 'a' | 'b') {
    if (!this.ctx || !this.bassBoostNode) return;
    const gain = this.ctx.createGain();
    const low = this.ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 140;
    const mid = this.ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1000;
    const high = this.ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 4500;

    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.28;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.15;

    gain.connect(low);
    low.connect(mid);
    mid.connect(high);
    high.connect(this.bassBoostNode);

    high.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(this.bassBoostNode);

    if (deck === 'a') {
      this.deckGainA = gain;
      this.deckEqA = [low, mid, high];
      this.deckDelayA = delay;
      this.deckDelayFeedbackA = fb;
    } else {
      this.deckGainB = gain;
      this.deckEqB = [low, mid, high];
      this.deckDelayB = delay;
      this.deckDelayFeedbackB = fb;
    }
    this.applyCrossfaderAndVolumes();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  setOnTrackEnded(cb: () => void) {
    this.onEndedCallback = cb;
  }

  getRecordStream(): MediaStream {
    this.ensureContext();
    return this.recordDest!.stream;
  }

  getFrequencyData(): Uint8Array {
    if (!this.analyser) return this.freqBuffer;
    this.analyser.getByteFrequencyData(this.freqBuffer);
    return this.freqBuffer;
  }

  getBassEnergy(): number {
    const data = this.getFrequencyData();
    if (!data.length) return 0;
    let sum = 0;
    const count = Math.min(8, data.length);
    for (let i = 0; i < count; i++) sum += data[i];
    return sum / (count * 255);
  }

  getState() {
    return {
      track: this.activeTrack,
      isPlaying: this.isPlayingState,
      currentTimeSec: this.currentTimeSec,
      durationSec: this.durationSec,
      playbackRate: this.playbackRate,
      pitchSemitones: this.pitchSemitones,
      volume: this.volume,
      bassBoostOn: this.bassBoostOn,
    };
  }

  setVolume(val: number) {
    this.volume = Math.min(1, Math.max(0, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.audioEl) this.audioEl.volume = this.volume;
    this.emit();
  }

  setPlaybackRate(rate: number) {
    this.playbackRate = Math.min(1.6, Math.max(0.65, rate));
    if (this.audioEl) {
      this.audioEl.playbackRate = this.playbackRate;
    }
    if (this.isPlayingState && !this.hasExternalAudio()) {
      this.restartSynthLoop();
    }
    this.emit();
  }

  setPitchSemitones(semi: number) {
    this.pitchSemitones = Math.min(8, Math.max(-8, Math.round(semi)));
    this.emit();
  }

  setBassBoost(enabled: boolean) {
    this.bassBoostOn = enabled;
    if (this.bassBoostNode && this.ctx) {
      this.bassBoostNode.gain.setTargetAtTime(enabled ? 8 : 0, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  setEqualizer(bands: EqBands) {
    this.ensureContext();
    const vals = [bands.bass, bands.lowMid, bands.mid, bands.highMid, bands.treble];
    this.eqNodes.forEach((node, idx) => {
      node.gain.setTargetAtTime(Math.min(12, Math.max(-12, vals[idx] || 0)), this.ctx!.currentTime, 0.03);
    });
  }

  private hasExternalAudio(): boolean {
    return Boolean(this.activeTrack && this.activeTrack.audioUrl && this.activeTrack.audioUrl.trim().length > 0);
  }

  async playTrack(track: MusicTrackItem, offlineBlobUrl?: string) {
    this.ensureContext();
    this.stopInternal();

    const effectiveAudioUrl = offlineBlobUrl || track.audioUrl || '';
    this.activeTrack = { ...track, audioUrl: effectiveAudioUrl };
    this.durationSec = Math.max(15, track.durationSec || 90);
    this.currentTimeSec = 0;
    this.synthStep = 0;
    this.isPlayingState = true;

    this.syncMediaSession(track);

    if (effectiveAudioUrl) {
      try {
        if (!this.audioEl) {
          this.audioEl = new Audio();
          this.audioEl.crossOrigin = 'anonymous';
          this.mediaElSource = this.ctx!.createMediaElementSource(this.audioEl);
          this.mediaElSource.connect(this.bassBoostNode!);
        }
        this.audioEl.src = effectiveAudioUrl;
        this.audioEl.playbackRate = this.playbackRate;
        this.audioEl.volume = this.volume;
        this.audioEl.ontimeupdate = () => {
          if (this.audioEl) {
            this.currentTimeSec = this.audioEl.currentTime;
            if (Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
              this.durationSec = this.audioEl.duration;
            }
            this.emit();
          }
        };
        this.audioEl.onended = () => {
          this.isPlayingState = false;
          this.emit();
          this.onEndedCallback?.();
        };
        await this.audioEl.play();
        this.emit();
        return;
      } catch {
        // Fallback smoothly to built-in multi-genre Web Audio groove if external stream is unreachable offline
        this.activeTrack = { ...track, audioUrl: '' };
      }
    }

    this.restartSynthLoop();
    this.emit();
  }

  togglePlayPause() {
    if (!this.activeTrack) return;
    this.ensureContext();
    if (this.isPlayingState) {
      this.pause();
    } else {
      this.resume();
    }
  }

  pause() {
    this.isPlayingState = false;
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    if (this.stepInterval !== null) {
      window.clearInterval(this.stepInterval);
      this.stepInterval = null;
    }
    this.emit();
  }

  resume() {
    if (!this.activeTrack) return;
    this.ensureContext();
    this.isPlayingState = true;
    if (this.hasExternalAudio() && this.audioEl) {
      void this.audioEl.play();
    } else {
      this.restartSynthLoop();
    }
    this.emit();
  }

  seek(sec: number) {
    const clamped = Math.min(this.durationSec, Math.max(0, sec));
    this.currentTimeSec = clamped;
    if (this.hasExternalAudio() && this.audioEl) {
      this.audioEl.currentTime = clamped;
    }
    this.emit();
  }

  private stopInternal() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.ontimeupdate = null;
      this.audioEl.onended = null;
    }
    if (this.stepInterval !== null) {
      window.clearInterval(this.stepInterval);
      this.stepInterval = null;
    }
    this.isPlayingState = false;
  }

  private restartSynthLoop() {
    if (this.stepInterval !== null) {
      window.clearInterval(this.stepInterval);
      this.stepInterval = null;
    }
    if (!this.activeTrack || !this.isPlayingState) return;
    const bpm = Math.max(55, (this.activeTrack.bpm || 118) * this.playbackRate);
    // 16th note step duration in ms
    const stepMs = (60 / bpm / 4) * 1000;
    const preset = this.activeTrack.synthPreset || 'pop_groove';

    this.stepInterval = window.setInterval(() => {
      if (!this.isPlayingState || !this.activeTrack) return;
      this.triggerGrooveStep(preset, this.synthStep, this.bassBoostNode!, this.pitchSemitones);
      this.synthStep = (this.synthStep + 1) % 32;
      this.currentTimeSec += stepMs / 1000;
      if (this.currentTimeSec >= this.durationSec) {
        this.currentTimeSec = 0;
        this.isPlayingState = false;
        this.pause();
        this.onEndedCallback?.();
        return;
      }
      this.emit();
    }, stepMs);
  }

  private syncMediaSession(track: MusicTrackItem) {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artistName,
          album: track.albumTitle || 'GENVAR MUSIC WORLD',
        });
        navigator.mediaSession.setActionHandler('play', () => this.resume());
        navigator.mediaSession.setActionHandler('pause', () => this.pause());
      } catch {
        // Safe ignore on unsupported browsers
      }
    }
  }

  // Dual-Deck DJ Controller
  getDjState() {
    return {
      a: { ...this.deckState.a },
      b: { ...this.deckState.b },
      crossfader: this.deckState.crossfader,
    };
  }

  updateDeck(deck: 'a' | 'b', patch: Partial<typeof this.deckState.a>) {
    this.ensureContext();
    this.deckState[deck] = { ...this.deckState[deck], ...patch };
    const eq = deck === 'a' ? this.deckEqA : this.deckEqB;
    const fb = deck === 'a' ? this.deckDelayFeedbackA : this.deckDelayFeedbackB;
    if (eq.length === 3 && this.ctx) {
      eq[0].gain.setTargetAtTime(this.deckState[deck].low, this.ctx.currentTime, 0.02);
      eq[1].gain.setTargetAtTime(this.deckState[deck].mid, this.ctx.currentTime, 0.02);
      eq[2].gain.setTargetAtTime(this.deckState[deck].high, this.ctx.currentTime, 0.02);
    }
    if (fb && this.ctx) {
      fb.gain.setTargetAtTime(
        Math.min(0.75, Math.max(0, this.deckState[deck].echo * 0.65 + this.deckState[deck].reverb * 0.25)),
        this.ctx.currentTime,
        0.02
      );
    }
    this.applyCrossfaderAndVolumes();
    if (patch.bpm !== undefined && this.deckState[deck].playing) {
      this.startDeckLoop(deck);
    }
    this.emit();
  }

  setCrossfader(val: number) {
    this.deckState.crossfader = Math.min(1, Math.max(-1, val));
    this.applyCrossfaderAndVolumes();
    this.emit();
  }

  private applyCrossfaderAndVolumes() {
    if (!this.ctx || !this.deckGainA || !this.deckGainB) return;
    const cf = this.deckState.crossfader;
    const gainA = cf <= 0 ? 1 : Math.max(0, 1 - cf);
    const gainB = cf >= 0 ? 1 : Math.max(0, 1 + cf);
    this.deckGainA.gain.setTargetAtTime(gainA * this.deckState.a.vol, this.ctx.currentTime, 0.02);
    this.deckGainB.gain.setTargetAtTime(gainB * this.deckState.b.vol, this.ctx.currentTime, 0.02);
  }

  toggleDeckPlay(deck: 'a' | 'b') {
    this.ensureContext();
    const next = !this.deckState[deck].playing;
    this.deckState[deck].playing = next;
    if (next) {
      this.startDeckLoop(deck);
    } else {
      this.stopDeckLoop(deck);
    }
    this.emit();
  }

  private startDeckLoop(deck: 'a' | 'b') {
    this.stopDeckLoop(deck);
    const cfg = this.deckState[deck];
    const stepMs = (60 / Math.max(60, cfg.bpm) / 4) * 1000;
    const targetNode = deck === 'a' ? this.deckGainA! : this.deckGainB!;

    const timer = window.setInterval(() => {
      const s = deck === 'a' ? this.deckStepA : this.deckStepB;
      const effectiveStep = this.deckState[deck].loop ? s % 4 : s % 32;
      this.triggerGrooveStep(this.deckState[deck].preset, effectiveStep, targetNode, 0);
      if (deck === 'a') this.deckStepA = (this.deckStepA + 1) % 32;
      else this.deckStepB = (this.deckStepB + 1) % 32;
    }, stepMs);

    if (deck === 'a') this.deckTimerA = timer;
    else this.deckTimerB = timer;
  }

  private stopDeckLoop(deck: 'a' | 'b') {
    if (deck === 'a' && this.deckTimerA !== null) {
      window.clearInterval(this.deckTimerA);
      this.deckTimerA = null;
    }
    if (deck === 'b' && this.deckTimerB !== null) {
      window.clearInterval(this.deckTimerB);
      this.deckTimerB = null;
    }
  }

  triggerDjFx(fxName: 'airhorn' | 'drop' | 'siren' | 'scratch' | 'riser' | 'kick') {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const out = this.bassBoostNode!;

    if (fxName === 'airhorn') {
      [440, 554.37, 659.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 0.98, now + 0.45);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 0.52);
      });
    } else if (fxName === 'drop' || fxName === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.55);
      g.gain.setValueAtTime(0.75, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.62);
    } else if (fxName === 'siren') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.25);
      osc.frequency.linearRampToValueAtTime(520, now + 0.55);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.62);
    } else if (fxName === 'scratch') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (fxName === 'riser') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(1400, now + 0.9);
      g.gain.setValueAtTime(0.04, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.96);
    }
  }

  // Multi-genre synth groove generator (Zero external audio dependency, responsive to BPM/EQ/Pitch)
  private triggerGrooveStep(preset: string, step: number, dest: AudioNode, pitchSemi: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const pitchMul = Math.pow(2, pitchSemi / 12);
    const barStep = step % 16;

    // Scales & progressions
    const minorScale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
    const majorScale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
    const pelogScale = [261.63, 277.18, 329.63, 392, 415.3, 523.25];
    const slendroScale = [261.63, 293.66, 349.23, 392, 440, 523.25];

    const isKick =
      preset === 'jedag_jedug' || preset === 'edm_festival'
        ? barStep % 4 === 0
        : preset === 'dangdut_koplo'
        ? barStep === 0 || barStep === 6 || barStep === 8 || barStep === 12
        : preset === 'hiphop_trap'
        ? barStep === 0 || barStep === 7 || barStep === 10
        : barStep === 0 || barStep === 8;

    const isSnare =
      preset === 'dangdut_koplo'
        ? barStep === 3 || barStep === 7 || barStep === 11 || barStep === 14
        : preset === 'sleep_ambient' || preset === 'classical_strings'
        ? false
        : barStep === 4 || barStep === 12;

    const isHat =
      preset === 'sleep_ambient' || preset === 'classical_strings'
        ? false
        : preset === 'hiphop_trap'
        ? true
        : barStep % 2 === 1;

    if (isKick) {
      const freqStart = preset === 'jedag_jedug' ? 145 : preset === 'dangdut_koplo' ? 120 : 105;
      this.playPercKick(dest, now, freqStart, preset === 'jedag_jedug' ? 0.55 : 0.42);
    }
    if (isSnare) {
      if (preset === 'dangdut_koplo') {
        // Ketipung "tak" accent
        this.playMembraneTone(dest, now, 340 * pitchMul, 190 * pitchMul, 0.14, 0.25);
      } else {
        this.playNoiseBurst(dest, now, 1800, 0.09, 0.14);
      }
    }
    if (isHat) {
      this.playNoiseBurst(dest, now, 6500, 0.035, 0.05);
    }

    // Bass & Melodic Layer
    if (barStep % 2 === 0) {
      const palette =
        preset === 'sunda_kecapi' || preset === 'bali_rindik'
          ? pelogScale
          : preset === 'jawa_gamelan' || preset === 'minang_saluang'
          ? slendroScale
          : preset === 'pop_groove' || preset === 'reggae_skank' || preset === 'papua_tifa'
          ? majorScale
          : minorScale;

      const idx = (step * 3 + Math.floor(step / 4)) % palette.length;
      const noteHz = palette[idx] * pitchMul;

      if (barStep === 0 || barStep === 8) {
        // Bass note
        this.playTone(dest, now, (noteHz / 2), preset === 'jedag_jedug' ? 'sawtooth' : 'triangle', 0.28, 0.22);
      }

      if (preset === 'sleep_ambient') {
        if (barStep === 0 || barStep === 8) {
          this.playTone(dest, now, noteHz, 'sine', 1.4, 0.12);
        }
      } else if (preset === 'jawa_gamelan' || preset === 'bali_rindik') {
        this.playMetallicBell(dest, now, noteHz * 1.5, 0.45, 0.14);
      } else if (preset === 'sunda_kecapi') {
        this.playPluckTone(dest, now, noteHz, 0.42, 0.16);
      } else if (preset === 'rock_drive') {
        this.playTone(dest, now, noteHz / 2, 'sawtooth', 0.2, 0.15);
      } else if (barStep % 4 === 0 || barStep === 6 || barStep === 14) {
        this.playTone(dest, now, noteHz, preset === 'jazz_rhodes' ? 'sine' : 'triangle', 0.24, 0.14);
      }
    }
  }

  // ================================
  // 16 VIRTUAL MUSICAL INSTRUMENTS
  // ================================
  playInstrumentNote(instrumentSlug: string, freqHz: number, drumOrLabel = '') {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const out = this.bassBoostNode!;

    if (instrumentSlug === 'drum') {
      const label = drumOrLabel.toLowerCase();
      if (label.includes('kick')) return this.playPercKick(out, now, 130, 0.7);
      if (label.includes('snare')) return this.playNoiseBurst(out, now, 1600, 0.16, 0.38);
      if (label.includes('hi-hat') || label.includes('hat')) return this.playNoiseBurst(out, now, 7200, 0.06, 0.22);
      if (label.includes('crash') || label.includes('ride')) return this.playNoiseBurst(out, now, 4800, 0.55, 0.24);
      return this.playMembraneTone(out, now, freqHz || 180, (freqHz || 180) * 0.55, 0.22, 0.45);
    }

    if (instrumentSlug === 'kendang') {
      const label = drumOrLabel.toLowerCase();
      if (label.includes('dung') || label.includes('kempul')) {
        return this.playMembraneTone(out, now, 135, 72, 0.34, 0.65);
      }
      if (label.includes('tak') || label.includes('plak')) {
        this.playNoiseBurst(out, now, 2800, 0.05, 0.25);
        return this.playMembraneTone(out, now, 420, 240, 0.12, 0.42);
      }
      return this.playMembraneTone(out, now, freqHz || 240, 120, 0.2, 0.5);
    }

    if (instrumentSlug === 'gong') {
      this.playMetallicBell(out, now, freqHz || 98, 2.8, 0.48);
      this.playMetallicBell(out, now, (freqHz || 98) * 1.49, 2.2, 0.24);
      return;
    }

    if (instrumentSlug === 'gamelan' || instrumentSlug === 'angklung') {
      if (instrumentSlug === 'angklung') {
        // Bamboo rapid tremolando octave burst
        [0, 0.06, 0.12, 0.18].forEach((offset) => {
          this.playTone(out, now + offset, freqHz, 'triangle', 0.14, 0.22);
          this.playTone(out, now + offset, freqHz * 2, 'sine', 0.12, 0.14);
        });
        return;
      }
      return this.playMetallicBell(out, now, freqHz, 1.15, 0.32);
    }

    if (instrumentSlug === 'gitar' || instrumentSlug === 'ukulele' || instrumentSlug === 'alat-musik-tradisional-negara') {
      return this.playPluckTone(out, now, freqHz, instrumentSlug === 'ukulele' ? 0.55 : 0.85, 0.32);
    }

    if (instrumentSlug === 'gitar-bass') {
      return this.playTone(out, now, freqHz, 'triangle', 0.55, 0.48);
    }

    if (instrumentSlug === 'seruling' || instrumentSlug === 'saxophone') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = instrumentSlug === 'seruling' ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freqHz, now);
      lfo.frequency.value = 5.5;
      lfoGain.gain.value = freqHz * 0.014;
      lfo.connect(lfoGain).connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = instrumentSlug === 'seruling' ? 2400 : 1450;

      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(filter).connect(g).connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.68);
      lfo.stop(now + 0.68);
      return;
    }

    if (instrumentSlug === 'biola') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqHz, now);
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.25, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc.connect(filter).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.82);
      return;
    }

    if (instrumentSlug === 'organ') {
      [1, 2, 3, 4].forEach((mult, idx) => {
        this.playTone(out, now, freqHz * mult, 'sine', 0.65, 0.18 / (idx + 1));
      });
      return;
    }

    if (instrumentSlug === 'synthesizer') {
      this.playTone(out, now, freqHz, 'sawtooth', 0.5, 0.2);
      this.playTone(out, now, freqHz * 1.006, 'sawtooth', 0.5, 0.18);
      return;
    }

    // Piano & Keyboard default rich hammer harmonic
    this.playTone(out, now, freqHz, 'triangle', 0.72, 0.3);
    this.playTone(out, now, freqHz * 2, 'sine', 0.38, 0.12);
  }

  private playTone(dest: AudioNode, time: number, freq: number, type: OscillatorType, dur: number, vol: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playPluckTone(dest: AudioNode, time: number, freq: number, dur: number, vol: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, time + dur);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter).connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playMetallicBell(dest: AudioNode, time: number, freq: number, dur: number, vol: number) {
    if (!this.ctx) return;
    [1, 2.756, 5.404].forEach((ratio, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, time);
      g.gain.setValueAtTime(vol / (idx + 1), time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + dur / (idx + 1));
      osc.connect(g).connect(dest);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    });
  }

  private playPercKick(dest: AudioNode, time: number, startHz: number, vol: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playMembraneTone(dest: AudioNode, time: number, startHz: number, endHz: number, dur: number, vol: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endHz), time + dur * 0.6);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playNoiseBurst(dest: AudioNode, time: number, filterHz: number, dur: number, vol: number) {
    if (!this.ctx) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterHz;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(filter).connect(g).connect(dest);
    src.start(time);
    src.stop(time + dur + 0.01);
  }
}

export const musicAudioEngine = new GenvarMusicAudioEngine();
