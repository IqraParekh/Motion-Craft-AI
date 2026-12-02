import { AudioSettings, Scene, SfxCue } from '../types/studio';

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private voiceSource: MediaElementAudioSourceNode | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private voiceGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private highpass: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private lastTriggeredSceneId: string | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      this.voiceGain = this.ctx.createGain();
      this.highpass = this.ctx.createBiquadFilter();
      this.highpass.type = 'highpass';
      this.highpass.frequency.value = 85;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.ratio.value = 3.5;

      this.voiceGain.connect(this.highpass);
      this.highpass.connect(this.compressor);
      this.compressor.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public syncSources(voiceUrl?: string, musicUrl?: string) {
    const ctx = this.ensureContext();
    if (voiceUrl && (!this.voiceEl || this.voiceEl.src !== voiceUrl)) {
      if (this.voiceEl) this.voiceEl.pause();
      this.voiceEl = new Audio(voiceUrl);
      this.voiceEl.crossOrigin = 'anonymous';
      this.voiceSource = ctx.createMediaElementSource(this.voiceEl);
      if (this.voiceGain) this.voiceSource.connect(this.voiceGain);
    } else if (!voiceUrl && this.voiceEl) {
      this.voiceEl.pause();
      this.voiceEl = null;
    }

    if (musicUrl && (!this.musicEl || this.musicEl.src !== musicUrl)) {
      if (this.musicEl) this.musicEl.pause();
      this.musicEl = new Audio(musicUrl);
      this.musicEl.crossOrigin = 'anonymous';
      this.musicEl.loop = true;
      this.musicSource = ctx.createMediaElementSource(this.musicEl);
      if (this.musicGain) this.musicSource.connect(this.musicGain);
    } else if (!musicUrl && this.musicEl) {
      this.musicEl.pause();
      this.musicEl = null;
    }
  }

  public startPlayback(time: number, settings: AudioSettings) {
    this.ensureContext();
    this.lastTriggeredSceneId = null;
    this.applySettings(settings, false);

    if (this.voiceEl) {
      this.voiceEl.currentTime = Math.min(this.voiceEl.duration || time, Math.max(0, time));
      void this.voiceEl.play().catch(() => {});
    }
    if (this.musicEl && settings.musicEnabled && !settings.noMusicMode) {
      this.musicEl.currentTime = Math.max(0, time);
      void this.musicEl.play().catch(() => {});
    }
  }

  public pausePlayback() {
    if (this.voiceEl) this.voiceEl.pause();
    if (this.musicEl) this.musicEl.pause();
    this.lastTriggeredSceneId = null;
  }

  public seek(time: number) {
    if (this.voiceEl && Number.isFinite(time)) {
      this.voiceEl.currentTime = Math.max(0, time);
    }
    if (this.musicEl && Number.isFinite(time)) {
      this.musicEl.currentTime = Math.max(0, time);
    }
  }

  public tick(time: number, activeScene: Scene | undefined, settings: AudioSettings) {
    if (!activeScene) return;
    const isSpeaking = Boolean(activeScene.voiceText?.trim()) && activeScene.role !== 'pause';
    this.applySettings(settings, isSpeaking);

    if (activeScene.id !== this.lastTriggeredSceneId) {
      this.lastTriggeredSceneId = activeScene.id;
      if (settings.sfxEnabled && activeScene.sfxCue && activeScene.sfxCue !== 'none') {
        this.playSfx(activeScene.sfxCue, settings.sfxVolume);
      }
    }
  }

  public applySettings(settings: AudioSettings, isSpeechActive: boolean) {
    if (!this.ctx || !this.voiceGain || !this.musicGain || !this.highpass) return;
    const now = this.ctx.currentTime;
    this.voiceGain.gain.setTargetAtTime(settings.voiceVolume, now, 0.05);
    this.highpass.frequency.setTargetAtTime(settings.voiceEnhancement ? 95 : 20, now, 0.05);

    const musicAllowed = settings.musicEnabled && !settings.noMusicMode;
    const duckMultiplier = isSpeechActive ? 1 - settings.duckingAmount : 1;
    const targetMusicGain = musicAllowed ? settings.musicVolume * duckMultiplier : 0;
    this.musicGain.gain.setTargetAtTime(Math.max(0, targetMusicGain), now, 0.08);
  }

  public playSfx(cue: SfxCue, volume = 0.45) {
    if (cue === 'none') return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(this.masterGain || ctx.destination);

    if (cue === 'chime') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.65);
    } else if (cue === 'rise') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.16, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (cue === 'pulse') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.25);
      gain.gain.setValueAtTime(volume * 0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (cue === 'click') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(volume * 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (cue === 'whoosh') {
      const bufferSize = ctx.sampleRate * 0.28;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.28);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.18, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      noise.connect(filter);
      filter.connect(gain);
      noise.start(now);
      noise.stop(now + 0.28);
    }
  }
}
