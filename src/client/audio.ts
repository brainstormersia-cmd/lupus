import type { AudioSettings, GamePhase, SoundCue } from '../shared/types';

// Procedural TV-only sound engine (Web Audio API) + neural Gemini TTS narrator (no basic browser TTS fallback)
// NEVER instantiated on smartphone views to preserve absolute secrecy!
class LupusTvAudio {
  private ctx: AudioContext | null = null;
  private masterMusic: GainNode | null = null;
  private masterSfx: GainNode | null = null;
  private masterVoice: GainNode | null = null;
  private windGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private unlocked = false;
  private ducked = false;
  private settings: AudioSettings = {
    musicVolume: 0.45,
    sfxVolume: 0.75,
    voiceVolume: 0.9,
    aiNarratorEnabled: true,
    announceNightTurns: true,
  };
  private currentAudioEl: HTMLAudioElement | null = null;
  private currentVoiceSource: AudioBufferSourceNode | null = null;
  private speechAbort: AbortController | null = null;
  private speechSeq = 0;
  private decodedCache = new Map<string, AudioBuffer>();
  private lastNarrationId: string | null = null;
  private heartbeatTimer: number | null = null;

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyGains();
  }

  public async unlock(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterMusic = this.ctx.createGain();
      this.masterSfx = this.ctx.createGain();
      this.masterVoice = this.ctx.createGain();
      this.masterMusic.connect(this.ctx.destination);
      this.masterSfx.connect(this.ctx.destination);
      this.masterVoice.connect(this.ctx.destination);
      this.startAmbienceBeds();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.unlocked = true;
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterMusic || !this.masterSfx) return;
    const now = this.ctx.currentTime;
    const duckFactor = this.ducked ? 0.32 : 1;
    this.masterMusic.gain.setTargetAtTime(this.settings.musicVolume * duckFactor, now, 0.28);
    this.masterSfx.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.12);
    if (this.masterVoice) {
      this.masterVoice.gain.setTargetAtTime(Math.max(0, Math.min(1, this.settings.voiceVolume)), now, 0.08);
    }
  }

  private setDucked(flag: boolean): void {
    this.ducked = flag;
    this.applyGains();
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    return buf;
  }

  private startAmbienceBeds(): void {
    if (!this.ctx || !this.masterMusic) return;
    const ctx = this.ctx;

    // 1. Dark atmospheric bowed drone (D1 + A1)
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.16;
    this.droneGain.connect(this.masterMusic);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 55; // A1
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.41; // E2
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 210;
    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(this.droneGain);
    osc1.start();
    osc2.start();

    // 2. Forest wind bed
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.18;
    const windNoise = ctx.createBufferSource();
    windNoise.buffer = this.createNoiseBuffer(4);
    windNoise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 1.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 150;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    lfo.start();
    windNoise.connect(bp);
    bp.connect(this.windGain);
    this.windGain.connect(this.masterMusic);
    windNoise.start();

    // 3. Dusk bonfire crackle bed
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = 0.04;
    const fireNoise = ctx.createBufferSource();
    fireNoise.buffer = this.createNoiseBuffer(3);
    fireNoise.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 950;
    fireNoise.connect(hp);
    hp.connect(this.fireGain);
    this.fireGain.connect(this.masterMusic);
    fireNoise.start();
  }

  public setMoodForPhase(phase: GamePhase): void {
    if (!this.ctx || !this.droneGain || !this.windGain || !this.fireGain) return;
    const now = this.ctx.currentTime;
    const isNight = phase.startsWith('NOTTE') || phase === 'LOBBY' || phase === 'ASSEGNAZIONE';
    const isDay = phase === 'ALBA' || phase === 'DISCUSSIONE';
    const isVote = phase === 'VOTAZIONE' || phase === 'BALLOTTAGGIO';

    this.droneGain.gain.setTargetAtTime(isNight ? 0.22 : isVote ? 0.24 : 0.08, now, 1.2);
    this.windGain.gain.setTargetAtTime(isNight ? 0.22 : isDay ? 0.09 : 0.14, now, 1.2);
    this.fireGain.gain.setTargetAtTime(isVote || phase === 'RISULTATO_VOTO' || phase === 'ELIMINAZIONE' ? 0.2 : 0.04, now, 0.9);

    if (isVote) {
      this.startHeartbeat();
    } else {
      this.stopHeartbeat();
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer !== null) return;
    const pulse = () => {
      if (!this.unlocked) return;
      this.playHeartbeatBeat();
      this.heartbeatTimer = window.setTimeout(pulse, 1150);
    };
    pulse();
  }

  public stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private playHeartbeatBeat(): void {
    if (!this.ctx || !this.masterSfx) return;
    const now = this.ctx.currentTime;
    const hit = (offset: number, vol: number, freq: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.14);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.19);
      osc.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    hit(0, 0.26, 68);
    hit(0.22, 0.16, 58);
  }

  public playCue(cue: SoundCue): void {
    if (!this.unlocked || !this.ctx || !this.masterSfx) return;
    const now = this.ctx.currentTime;

    switch (cue) {
      case 'join':
      case 'ready': {
        this.playChime(cue === 'ready' ? [523.25, 659.25] : [392.0, 493.88], 0.16, 0.35);
        break;
      }
      case 'card_flip': {
        this.playChime([293.66, 440, 587.33], 0.18, 0.7);
        break;
      }
      case 'bell':
      case 'elimination': {
        this.playBell(cue === 'elimination' ? 146.83 : 196.0, cue === 'elimination' ? 2.8 : 2.1);
        break;
      }
      case 'night_start': {
        this.playBell(130.81, 2.5);
        setTimeout(() => this.playWolfHowl(), 900);
        break;
      }
      case 'wolf_howl': {
        this.playWolfHowl();
        break;
      }
      case 'dawn': {
        this.playChime([293.66, 369.99, 440, 587.33], 0.17, 1.3);
        break;
      }
      case 'vote_open': {
        this.playBell(220, 1.8);
        break;
      }
      case 'vote_lock': {
        this.playChime([329.63, 246.94], 0.2, 0.4);
        break;
      }
      case 'hunter_shot': {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(0.35);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        noise.connect(gain);
        gain.connect(this.masterSfx);
        noise.start(now);
        break;
      }
      case 'victory_village': {
        this.playChime([261.63, 329.63, 392.0, 523.25, 659.25], 0.22, 1.8);
        break;
      }
      case 'victory_wolves': {
        this.playBell(110, 3.0);
        setTimeout(() => this.playWolfHowl(), 500);
        break;
      }
    }
  }

  private playChime(freqs: number[], peak: number, dur: number): void {
    if (!this.ctx || !this.masterSfx) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(peak, now + idx * 0.08 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + dur);
      osc.connect(g);
      g.connect(this.masterSfx!);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + dur + 0.05);
    });
  }

  private playBell(baseFreq: number, duration: number): void {
    if (!this.ctx || !this.masterSfx) return;
    const now = this.ctx.currentTime;
    const partials = [
      { mult: 1, amp: 0.4 },
      { mult: 2.0, amp: 0.18 },
      { mult: 2.756, amp: 0.12 },
      { mult: 4.07, amp: 0.06 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.mult, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.amp, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration / Math.sqrt(p.mult));
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + duration + 0.1);
    }
  }

  private playWolfHowl(): void {
    if (!this.ctx || !this.masterSfx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.55);
    osc.frequency.setValueAtTime(415, now + 1.1);
    osc.frequency.exponentialRampToValueAtTime(245, now + 2.3);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(580, now);
    filter.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.45);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterSfx);
    osc.start(now);
    osc.stop(now + 2.5);
  }

  public stopVoice(): void {
    this.speechSeq += 1;
    if (this.speechAbort) {
      this.speechAbort.abort();
      this.speechAbort = null;
    }
    if (this.currentVoiceSource) {
      try {
        this.currentVoiceSource.onended = null;
        this.currentVoiceSource.stop();
        this.currentVoiceSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.currentVoiceSource = null;
    }
    if (this.currentAudioEl) {
      this.currentAudioEl.onended = null;
      this.currentAudioEl.onerror = null;
      this.currentAudioEl.pause();
      this.currentAudioEl = null;
    }
    this.setDucked(false);
  }

  private base64ToArrayBuffer(b64: string): ArrayBuffer {
    const binary = window.atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private async playDecodedBuffer(buffer: AudioBuffer, seq: number): Promise<void> {
    if (!this.ctx || !this.masterVoice || seq !== this.speechSeq) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (seq !== this.speechSeq) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.masterVoice);
    this.currentVoiceSource = source;
    this.setDucked(true);
    source.onended = () => {
      if (this.currentVoiceSource === source) {
        this.currentVoiceSource = null;
      }
      if (seq === this.speechSeq) {
        this.setDucked(false);
      }
    };
    source.start(0);
  }

  public async speakNarration(
    roomCode: string,
    narrationId: string,
    text: string,
    options?: { force?: boolean }
  ): Promise<void> {
    if (!this.unlocked || this.settings.voiceVolume <= 0.02) return;
    if (!options?.force && this.lastNarrationId === narrationId) return;
    this.lastNarrationId = narrationId;
    this.stopVoice();

    const seq = this.speechSeq;
    const cleanText = text.trim();

    // Tier 1: Server-side Gemini TTS (cached locally & played through unlocked Web Audio context)
    if (this.settings.aiNarratorEnabled) {
      const cached = this.decodedCache.get(cleanText);
      if (cached && this.ctx && this.masterVoice) {
        await this.playDecodedBuffer(cached, seq);
        return;
      }

      const controller = new AbortController();
      this.speechAbort = controller;

      try {
        let res = await fetch('/api/narrator/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: roomCode, text: cleanText }),
          signal: controller.signal,
        });

        // Transient rate-limit retry once instead of immediately downgrading to browser TTS
        if (res.status === 429 && seq === this.speechSeq) {
          await new Promise((r) => setTimeout(r, 600));
          if (seq !== this.speechSeq) return;
          res = await fetch('/api/narrator/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: roomCode, text: cleanText }),
            signal: controller.signal,
          });
        }

        if (seq !== this.speechSeq) return;

        if (res.ok) {
          const data = (await res.json()) as { available?: boolean; audioBase64?: string; mimeType?: string };
          if (seq !== this.speechSeq) return;

          if (data.available && data.audioBase64) {
            // Prefer unlocked Web Audio API playback so async fetch never triggers autoplay blocking
            if (this.ctx && this.masterVoice) {
              try {
                const rawBuf = this.base64ToArrayBuffer(data.audioBase64);
                const audioBuffer = await this.ctx.decodeAudioData(rawBuf);
                if (this.decodedCache.size > 24) {
                  const firstKey = this.decodedCache.keys().next().value;
                  if (firstKey) this.decodedCache.delete(firstKey);
                }
                this.decodedCache.set(cleanText, audioBuffer);
                await this.playDecodedBuffer(audioBuffer, seq);
                return;
              } catch (decodeErr) {
                console.warn('[TTS] Web Audio decode failed, trying HTMLAudioElement:', decodeErr);
              }
            }

            if (seq !== this.speechSeq) return;
            const el = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
            el.volume = Math.max(0, Math.min(1, this.settings.voiceVolume));
            this.currentAudioEl = el;
            this.setDucked(true);
            el.onended = () => {
              if (seq === this.speechSeq) this.setDucked(false);
            };
            el.onerror = () => {
              if (seq === this.speechSeq) this.setDucked(false);
            };
            await el.play();
            return;
          }
          console.warn('[TTS] Neural voice unavailable; showing subtitles only');
        } else {
          console.warn('[TTS] Server responded with HTTP', res.status);
        }
      } catch (err) {
        if (seq !== this.speechSeq || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        console.warn('[TTS] Failed to fetch/play neural voice; showing subtitles only:', err);
      } finally {
        if (this.speechAbort === controller) {
          this.speechAbort = null;
        }
      }
    }
  }
}

export const tvAudio = new LupusTvAudio();
