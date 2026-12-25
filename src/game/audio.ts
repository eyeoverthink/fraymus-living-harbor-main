// Procedural 3D Spatial Web Audio API SoundManager (ported from OpenRW SoundManager/SoundSource/SfxParameters)
// - Separate Master / Effects / Music GainNode buses + pauseAllSounds / resumeAllSounds
// - 3D Web Audio PannerNode ('linear' distance model matching OpenAL AL_LINEAR_DISTANCE_CLAMPED)
//   synced every frame with the Three.js camera AudioListener transform
// - Multi-syllable emotion-contoured 3D formant voices (driven by IEMOCAP VAD + VadCollector)
// - Optional chill procedural Harbor Radio synth chord loop

import {
  SFX_ID,
  getSoundInstanceData,
  getVoiceContourForEmotion,
  VadCollector,
  buildSpeechVadFrames,
  type SfxScriptId,
  type EmotionLabel,
  type VadScores,
} from './audioEmotion';
import { composeSeededInstrumental } from './streetEconomy';

export interface AudioVec3 {
  x: number;
  y: number;
  z: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  public muted = false;
  public paused = false;
  public radioPlaying = false;

  private radioTimer: number | null = null;
  private radioStep = 0;
  private lastSirenPulse = 0;
  private readonly vadCollector = new VadCollector(6, 0.9, 90);

  private ensureContext(): AudioContext | null {
    if (this.muted || this.paused || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);

      this.effectsGain = this.ctx.createGain();
      this.effectsGain.gain.value = 0.72;
      this.effectsGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Mirrors OpenRW SoundManager::updateListenerTransform:
   * updates the Web Audio 3D AudioListener position, forward, and up vectors from the camera.
   */
  updateListenerTransform(position: AudioVec3, forward: AudioVec3, up: AudioVec3): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.paused) return;
    const listener = ctx.listener;
    const now = ctx.currentTime;
    try {
      if (listener.positionX) {
        listener.positionX.setValueAtTime(position.x, now);
        listener.positionY.setValueAtTime(position.y, now);
        listener.positionZ.setValueAtTime(position.z, now);
        listener.forwardX.setValueAtTime(forward.x, now);
        listener.forwardY.setValueAtTime(forward.y, now);
        listener.forwardZ.setValueAtTime(forward.z, now);
        listener.upX.setValueAtTime(up.x, now);
        listener.upY.setValueAtTime(up.y, now);
        listener.upZ.setValueAtTime(up.z, now);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(position.x, position.y, position.z);
        listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
      }
    } catch {
      // Ignore audio listener API quirks in headless browsers
    }
  }

  /**
   * Mirrors OpenRW SoundManager::pauseAllSounds / resumeAllSounds.
   */
  pauseAllSounds(): void {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeAllSounds(): void {
    this.paused = false;
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
    }
    if (muted && this.radioPlaying) {
      this.stopRadioTimer();
    } else if (!muted && this.radioPlaying) {
      this.startRadioTimer();
    }
  }

  toggleRadio(): boolean {
    this.radioPlaying = !this.radioPlaying;
    if (this.radioPlaying) {
      this.ensureContext();
      this.startRadioTimer();
    } else {
      this.stopRadioTimer();
    }
    return this.radioPlaying;
  }

  private startRadioTimer(): void {
    if (this.radioTimer !== null || typeof window === 'undefined') return;
    // Warm Harborblock lo-fi coastal progression (Fmaj7 - Em7 - Dm7 - Cmaj7)
    const chords: number[][] = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const playBar = () => {
      if (!this.radioPlaying || this.muted || this.paused) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.musicGain) return;
      const chord = chords[this.radioStep % chords.length];
      const now = ctx.currentTime;
      for (let i = 0; i < chord.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(chord[i], now + i * 0.04);
        gain.gain.setValueAtTime(0.001, now + i * 0.04);
        gain.gain.linearRampToValueAtTime(0.055, now + i * 0.04 + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now + i * 0.04);
        osc.stop(now + 1.6);
      }
      // Subtle Rhodes bell note on alternating steps
      const melody = [523.25, 587.33, 659.25, 493.88][this.radioStep % 4];
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(melody, now + 0.5);
      bellGain.gain.setValueAtTime(0.001, now + 0.5);
      bellGain.gain.linearRampToValueAtTime(0.04, now + 0.54);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      bell.connect(bellGain);
      bellGain.connect(this.musicGain);
      bell.start(now + 0.5);
      bell.stop(now + 1.25);

      this.radioStep++;
    };
    playBar();
    this.radioTimer = window.setInterval(playBar, 1650);
  }

  private stopRadioTimer(): void {
    if (this.radioTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }

  dispose(): void {
    this.stopRadioTimer();
    this.radioPlaying = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    slideTo?: number,
    delay = 0,
    spatialPos?: AudioVec3,
    refDistance = 5,
    maxDistance = 36,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const jitter = 1 + (Math.random() - 0.5) * 0.05;
    osc.frequency.setValueAtTime(freq * jitter, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo * jitter), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);

    if (spatialPos && typeof ctx.createPanner === 'function') {
      try {
        const panner = ctx.createPanner();
        panner.panningModel = 'equalpower';
        panner.distanceModel = 'linear';
        panner.refDistance = refDistance;
        panner.maxDistance = maxDistance;
        panner.rolloffFactor = 1.0;
        if (panner.positionX) {
          panner.positionX.setValueAtTime(spatialPos.x, now);
          panner.positionY.setValueAtTime(spatialPos.y, now);
          panner.positionZ.setValueAtTime(spatialPos.z, now);
        } else if (typeof panner.setPosition === 'function') {
          panner.setPosition(spatialPos.x, spatialPos.y, spatialPos.z);
        }
        gain.connect(panner);
        panner.connect(this.effectsGain);
      } catch {
        gain.connect(this.effectsGain);
      }
    } else {
      gain.connect(this.effectsGain);
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Plays an OpenRW SfxParameters script sound spatially at a 3D world coordinate.
   */
  playSfxAt(scriptId: SfxScriptId, pos?: AudioVec3): void {
    const spec = getSoundInstanceData(scriptId);
    const vol = 0.14 * spec.baseGain;
    switch (scriptId) {
      case SFX_ID.PAYPHONE:
        // Classic twin-bell urban payphone ring
        this.playTone(880, 0.08, 'triangle', vol, 920, 0, pos, spec.refDistance, spec.maxDistance);
        this.playTone(1100, 0.08, 'triangle', vol * 0.85, 1140, 0.02, pos, spec.refDistance, spec.maxDistance);
        this.playTone(880, 0.09, 'triangle', vol, 920, 0.14, pos, spec.refDistance, spec.maxDistance);
        this.playTone(1100, 0.09, 'triangle', vol * 0.85, 1140, 0.16, pos, spec.refDistance, spec.maxDistance);
        break;
      case SFX_ID.CHECKPOINT:
        // Bright GTA / Mario mission checkpoint fanfare
        this.playTone(523.25, 0.1, 'triangle', vol, undefined, 0, pos, spec.refDistance, spec.maxDistance);
        this.playTone(659.25, 0.1, 'triangle', vol, undefined, 0.08, pos, spec.refDistance, spec.maxDistance);
        this.playTone(783.99, 0.12, 'triangle', vol, undefined, 0.16, pos, spec.refDistance, spec.maxDistance);
        this.playTone(1046.5, 0.28, 'sine', vol * 1.1, undefined, 0.25, pos, spec.refDistance, spec.maxDistance);
        break;
      case SFX_ID.GLASS_BREAK:
        this.playTone(1800, 0.07, 'sawtooth', vol * 0.75, 620, 0, pos, spec.refDistance, spec.maxDistance);
        this.playTone(2400, 0.09, 'square', vol * 0.5, 920, 0.03, pos, spec.refDistance, spec.maxDistance);
        break;
      case SFX_ID.CAR_COLLISION:
        this.playTone(130, 0.18, 'sawtooth', vol, 48, 0, pos, spec.refDistance, spec.maxDistance);
        break;
      case SFX_ID.COUNTDOWN_TICK:
        this.playTone(660, 0.06, 'sine', vol, undefined, 0, pos, spec.refDistance, spec.maxDistance);
        break;
      case SFX_ID.ITEM_PICKUP:
      case SFX_ID.BOX_SMASH:
      default:
        this.playTone(587, 0.08, 'sine', vol, 880, 0, pos, spec.refDistance, spec.maxDistance);
        break;
    }
  }

  /**
   * Synthesizes a multi-syllable emotion-contoured 3D spatial citizen vocalization
   * gated through our sliding-window VadCollector.
   */
  playCitizenVoice(emotion: EmotionLabel, vad: VadScores, pos?: AudioVec3): void {
    const contour = getVoiceContourForEmotion(emotion, vad);
    const frames = buildSpeechVadFrames(contour.syllables, 30, 0.55 + (vad.arousal / 5) * 0.4);
    const segments = this.vadCollector.collect(frames);
    if (segments.length === 0) return;

    const durSec = contour.syllableMs / 1000;
    for (let i = 0; i < contour.syllables; i++) {
      const startFreq = contour.baseFreq + (i % 2 === 0 ? 0 : 42);
      const endFreq = Math.max(95, startFreq + contour.pitchSlope);
      const delay = i * (durSec + 0.032);
      this.playTone(startFreq, durSec, contour.waveform, 0.1, endFreq, delay, pos, 5, 28);
      // Warm formant overtone
      this.playTone(startFreq * 1.48, durSec * 0.85, 'sine', 0.045, endFreq * 1.4, delay + 0.01, pos, 5, 28);
    }
  }

  /**
   * Plays a deterministic seeded pentatonic jingle melody (ported from Fraymus World music.mjs)
   * spatially at Pi's Recording Studio / Street Radio Tower or globally when tuned in.
   */
  playSeededJingle(seed: number, pos?: AudioVec3): void {
    const score = composeSeededInstrumental(seed, 8);
    let offset = 0;
    for (let i = 0; i < score.notes.length; i++) {
      const n = score.notes[i];
      this.playTone(n.freq, n.durationSec, 'triangle', 0.1, undefined, offset, pos, 8, 46);
      this.playTone(n.freq * 2, n.durationSec * 0.6, 'sine', 0.035, undefined, offset, pos, 8, 46);
      if (i % 2 === 0) {
        this.playTone(n.bassFreq, n.durationSec * 1.4, 'sine', 0.08, undefined, offset, pos, 8, 46);
      }
      offset += n.durationSec * 0.72;
    }
  }

  /**
   * Plays one phase-locked 4-beat bar for the FrayBand collaborative jam (PRD-08 BeatClockSync):
   * Ikenna (kick + hat), Nyx (sub bass), Pi (Rhodes chord stabs), Mateo (brass lead hook).
   */
  playBandJamBar(bpm: number, seed: number, pos?: AudioVec3): void {
    const beatSec = 60 / Math.max(70, Math.min(170, bpm));
    const bassRoots = [110.0, 130.81, 146.83, 98.0];
    const chordSets: number[][] = [
      [220.0, 261.63, 329.63],
      [261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0],
      [196.0, 246.94, 293.66],
    ];
    const barIdx = Math.abs(seed) % 4;
    const bassFreq = bassRoots[barIdx];
    const chord = chordSets[barIdx];

    for (let beat = 0; beat < 4; beat++) {
      const t = beat * beatSec;
      // Ikenna: warm analog kick on 1 & 3, snare-snap on 2 & 4
      if (beat === 0 || beat === 2) {
        this.playTone(125, 0.14, 'sine', 0.16, 44, t, pos, 10, 54);
      } else {
        this.playTone(340, 0.07, 'triangle', 0.09, 140, t, pos, 10, 54);
      }
      // Eighth-note crisp hat tick
      this.playTone(1480, 0.03, 'square', 0.025, 920, t + beatSec * 0.5, pos, 10, 54);

      // Nyx: sub bass pulse on beats 0, 1.5, 2.5
      if (beat === 0 || beat === 2) {
        this.playTone(bassFreq, beatSec * 0.85, 'sine', 0.12, undefined, t, pos, 10, 54);
      }
      if (beat === 1) {
        this.playTone(bassFreq * 1.122, beatSec * 0.45, 'triangle', 0.09, undefined, t + beatSec * 0.5, pos, 10, 54);
      }

      // Pi: Rhodes chord stab on beat 0 and syncopated 2.5
      if (beat === 0 || beat === 2) {
        const stabDelay = beat === 0 ? t : t + beatSec * 0.5;
        for (let k = 0; k < chord.length; k++) {
          this.playTone(chord[k], beatSec * 0.65, 'triangle', 0.055, undefined, stabDelay + k * 0.015, pos, 10, 54);
        }
      }
    }

    // Mateo: harbor brass lead riff on beat 1 & 3.5
    const leadNote = chord[2] * 1.5;
    this.playTone(leadNote, beatSec * 0.48, 'sawtooth', 0.045, leadNote * 1.03, beatSec * 1.0, pos, 10, 54);
    this.playTone(leadNote * 1.122, beatSec * 0.42, 'triangle', 0.055, undefined, beatSec * 3.5, pos, 10, 54);
  }

  /**
   * Periodic gentle 3D spatial police siren pulse while ChaseCoordinator is active.
   */
  pulseChaseSiren(timeSec: number, pos: AudioVec3): void {
    if (timeSec - this.lastSirenPulse < 1.1) return;
    this.lastSirenPulse = timeSec;
    this.playTone(640, 0.48, 'triangle', 0.065, 920, 0, pos, 6, 38);
    this.playTone(920, 0.48, 'triangle', 0.06, 640, 0.48, pos, 6, 38);
  }

  playPlace(pos?: AudioVec3) {
    this.playTone(210, 0.09, 'triangle', 0.16, 130, 0, pos);
    this.playTone(420, 0.06, 'sine', 0.08, 520, 0.02, pos);
  }

  playBreak(pos?: AudioVec3) {
    this.playTone(145, 0.11, 'sawtooth', 0.12, 62, 0, pos);
    this.playTone(98, 0.09, 'square', 0.08, 45, 0.03, pos);
  }

  playCoin() {
    this.playTone(988, 0.07, 'square', 0.09);
    this.playTone(1319, 0.22, 'square', 0.1, undefined, 0.065);
  }

  playJump() {
    this.playTone(240, 0.16, 'triangle', 0.13, 590);
  }

  playSpring() {
    this.playTone(180, 0.24, 'sine', 0.16, 860);
    this.playTone(360, 0.18, 'triangle', 0.09, 1080, 0.03);
  }

  playWarpPipe() {
    this.playTone(520, 0.09, 'square', 0.09, 260, 0);
    this.playTone(440, 0.09, 'square', 0.09, 210, 0.09);
    this.playTone(360, 0.14, 'square', 0.09, 150, 0.18);
  }

  playCash() {
    this.playTone(740, 0.08, 'triangle', 0.12);
    this.playTone(1110, 0.18, 'triangle', 0.13, undefined, 0.07);
  }

  playPromptMagic() {
    this.playTone(392, 0.12, 'sine', 0.11, 494, 0);
    this.playTone(523, 0.14, 'sine', 0.11, 659, 0.08);
    this.playTone(784, 0.22, 'triangle', 0.1, 1046, 0.16);
  }

  playHorn(pos?: AudioVec3) {
    this.playTone(330, 0.18, 'sawtooth', 0.1, undefined, 0, pos);
    this.playTone(415, 0.18, 'sawtooth', 0.08, undefined, 0, pos);
  }

  playThunder() {
    this.playTone(75, 0.55, 'sawtooth', 0.14, 34);
  }

  playZap(pos?: AudioVec3) {
    this.playTone(880, 0.11, 'sawtooth', 0.1, 210, 0, pos);
    this.playTone(1320, 0.08, 'sine', 0.07, 440, 0.02, pos);
  }

  playExplosion(pos?: AudioVec3) {
    this.playTone(115, 0.34, 'sawtooth', 0.16, 32, 0, pos, 6, 44);
    this.playTone(260, 0.18, 'triangle', 0.11, 70, 0.03, pos, 6, 44);
  }

  playPickup(pos?: AudioVec3) {
    this.playTone(587, 0.08, 'sine', 0.11, undefined, 0, pos);
    this.playTone(880, 0.11, 'sine', 0.11, undefined, 0.06, pos);
    this.playTone(1175, 0.18, 'triangle', 0.1, undefined, 0.12, pos);
  }
}

export const soundEngine = new SoundEngine();
