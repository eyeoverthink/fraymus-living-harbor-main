// Pure-logic module integrating:
// - OpenRW Core: EngineLogger (multi-receiver severity logger) & FrameProfiler (scope timing & counters)
// - OpenRW Audio: SfxParameters registry & AL_LINEAR_DISTANCE_CLAMPED spatial attenuation math
// - Speech Emotion & VAD (vad.py, IEMOCAP/RAVDESS/ESD/EMOVDB/JLCORPUS): sliding-window ring-buffer
//   Voice Activity Detector (VadCollector) + continuous [Valence, Arousal, Dominance] emotion synthesis
// - OpenRW PlayerController: Payphone state machine & rotating Harborblock mini-jobs

import type { CitizenNeeds } from './types';
import type { AnimCycleName } from './worldData';

// ---------------------------------------------------------------------------
// 1. OpenRW Core: Logger (core/Logger.hpp/.cpp)
// ---------------------------------------------------------------------------

export type LogSeverity = 'Verbose' | 'Info' | 'Warning' | 'Error';

export interface LogMessage {
  component: string;
  severity: LogSeverity;
  message: string;
  timestamp: number;
}

export interface LogReceiver {
  onMessage(entry: LogMessage): void;
}

export class EngineLogger {
  private receivers: LogReceiver[] = [];
  private history: LogMessage[] = [];
  private readonly maxHistory: number;

  constructor(maxHistory = 120) {
    this.maxHistory = maxHistory;
  }

  addReceiver(receiver: LogReceiver): void {
    this.receivers.push(receiver);
  }

  log(component: string, severity: LogSeverity, message: string): void {
    const entry: LogMessage = {
      component,
      severity,
      message,
      timestamp: Date.now(),
    };
    this.history.push(entry);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    for (const r of this.receivers) {
      r.onMessage(entry);
    }
  }

  verbose(component: string, message: string): void {
    this.log(component, 'Verbose', message);
  }

  info(component: string, message: string): void {
    this.log(component, 'Info', message);
  }

  warning(component: string, message: string): void {
    this.log(component, 'Warning', message);
  }

  error(component: string, message: string): void {
    this.log(component, 'Error', message);
  }

  getHistory(): readonly LogMessage[] {
    return this.history;
  }
}

// ---------------------------------------------------------------------------
// 2. OpenRW Core: FrameProfiler (core/Profiler.hpp/.cpp)
// ---------------------------------------------------------------------------

export interface ProfileScopeSummary {
  name: string;
  lastMs: number;
  avgMs: number;
  maxMs: number;
  calls: number;
}

export class FrameProfiler {
  private activeScopes = new Map<string, number>();
  private stats = new Map<string, { totalMs: number; lastMs: number; maxMs: number; calls: number }>();
  private counters = new Map<string, number>();
  private readonly nowFn: () => number;

  constructor(nowFn: () => number = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
    this.nowFn = nowFn;
  }

  beginScope(name: string): void {
    this.activeScopes.set(name, this.nowFn());
  }

  endScope(name: string): number {
    const start = this.activeScopes.get(name);
    if (start === undefined) return 0;
    this.activeScopes.delete(name);
    const elapsed = Math.max(0, this.nowFn() - start);
    const cur = this.stats.get(name) ?? { totalMs: 0, lastMs: 0, maxMs: 0, calls: 0 };
    cur.totalMs += elapsed;
    cur.lastMs = elapsed;
    cur.maxMs = Math.max(cur.maxMs, elapsed);
    cur.calls += 1;
    this.stats.set(name, cur);
    return elapsed;
  }

  recordCounter(name: string, value: number): void {
    this.counters.set(name, value);
  }

  getCounter(name: string): number {
    return this.counters.get(name) ?? 0;
  }

  getSummary(): ProfileScopeSummary[] {
    const out: ProfileScopeSummary[] = [];
    for (const [name, s] of this.stats.entries()) {
      out.push({
        name,
        lastMs: s.lastMs,
        avgMs: s.calls > 0 ? s.totalMs / s.calls : 0,
        maxMs: s.maxMs,
        calls: s.calls,
      });
    }
    return out;
  }

  reset(): void {
    this.activeScopes.clear();
    this.stats.clear();
    this.counters.clear();
  }
}

// ---------------------------------------------------------------------------
// 3. OpenRW Audio: SfxParameters & AL_LINEAR_DISTANCE_CLAMPED Attenuation
// ---------------------------------------------------------------------------

export const SFX_ID = {
  ITEM_PICKUP: 82,
  CHECKPOINT: 94,
  COUNTDOWN_TICK: 97,
  PAYPHONE: 112,
  GLASS_BREAK: 114,
  BOX_SMASH: 118,
  CAR_COLLISION: 120,
} as const;

export type SfxScriptId = (typeof SFX_ID)[keyof typeof SFX_ID];

export interface SfxParameterSpec {
  scriptId: SfxScriptId;
  key: string;
  looping: boolean;
  refDistance: number;
  maxDistance: number;
  baseGain: number;
}

// Values ported from OpenRW SfxParameters.cpp (scaled to Harborblock world meters)
export const SFX_PARAMS: Record<SfxScriptId, SfxParameterSpec> = {
  [SFX_ID.ITEM_PICKUP]: {
    scriptId: SFX_ID.ITEM_PICKUP,
    key: 'item_pickup',
    looping: false,
    refDistance: 5,
    maxDistance: 28,
    baseGain: 0.75,
  },
  [SFX_ID.CHECKPOINT]: {
    scriptId: SFX_ID.CHECKPOINT,
    key: 'checkpoint',
    looping: false,
    refDistance: 8,
    maxDistance: 55,
    baseGain: 0.85,
  },
  [SFX_ID.COUNTDOWN_TICK]: {
    scriptId: SFX_ID.COUNTDOWN_TICK,
    key: 'countdown_tick',
    looping: false,
    refDistance: 6,
    maxDistance: 32,
    baseGain: 0.65,
  },
  [SFX_ID.PAYPHONE]: {
    scriptId: SFX_ID.PAYPHONE,
    key: 'payphone_ring',
    looping: false,
    refDistance: 4.5,
    maxDistance: 36,
    baseGain: 0.8,
  },
  [SFX_ID.GLASS_BREAK]: {
    scriptId: SFX_ID.GLASS_BREAK,
    key: 'glass_break',
    looping: false,
    refDistance: 4,
    maxDistance: 30,
    baseGain: 0.7,
  },
  [SFX_ID.BOX_SMASH]: {
    scriptId: SFX_ID.BOX_SMASH,
    key: 'box_smash',
    looping: false,
    refDistance: 4.5,
    maxDistance: 32,
    baseGain: 0.75,
  },
  [SFX_ID.CAR_COLLISION]: {
    scriptId: SFX_ID.CAR_COLLISION,
    key: 'car_collision',
    looping: false,
    refDistance: 5,
    maxDistance: 38,
    baseGain: 0.85,
  },
};

export function getSoundInstanceData(scriptId: SfxScriptId): SfxParameterSpec {
  return SFX_PARAMS[scriptId];
}

// Matches OpenAL AL_LINEAR_DISTANCE_CLAMPED formula used in OpenRW SoundSource
export function computeLinearDistanceGain(
  distance: number,
  refDistance: number,
  maxDistance: number,
  rolloffFactor = 1,
): number {
  if (maxDistance <= refDistance) return distance <= refDistance ? 1 : 0;
  const clampedDist = Math.max(refDistance, Math.min(distance, maxDistance));
  const gain = 1 - (rolloffFactor * (clampedDist - refDistance)) / (maxDistance - refDistance);
  return Math.max(0, Math.min(1, gain));
}

// ---------------------------------------------------------------------------
// 4. Sliding-Window Ring-Buffer VAD (ported from vad.py::vad_collector)
// ---------------------------------------------------------------------------

export interface VadFrame {
  index: number;
  timestampMs: number;
  durationMs: number;
  energy: number;
  isSpeech: boolean;
}

export interface VadSegment {
  startMs: number;
  endMs: number;
  durationMs: number;
  frameCount: number;
  peakEnergy: number;
}

export class VadCollector {
  private readonly paddingFrames: number;
  private readonly triggerRatio: number;
  private readonly minSegmentMs: number;

  constructor(paddingFrames = 6, triggerRatio = 0.9, minSegmentMs = 90) {
    this.paddingFrames = Math.max(2, paddingFrames);
    this.triggerRatio = triggerRatio;
    this.minSegmentMs = minSegmentMs;
  }

  // Exact ring-buffer state machine from vad.py::vad_collector
  collect(frames: readonly VadFrame[]): VadSegment[] {
    const ringBuffer: VadFrame[] = [];
    let triggered = false;
    let voicedFrames: VadFrame[] = [];
    const segments: VadSegment[] = [];

    const flushSegment = () => {
      if (voicedFrames.length === 0) return;
      const startMs = voicedFrames[0].timestampMs;
      const last = voicedFrames[voicedFrames.length - 1];
      const endMs = last.timestampMs + last.durationMs;
      const durationMs = endMs - startMs;
      if (durationMs >= this.minSegmentMs) {
        let peakEnergy = 0;
        for (const f of voicedFrames) {
          if (f.energy > peakEnergy) peakEnergy = f.energy;
        }
        segments.push({
          startMs,
          endMs,
          durationMs,
          frameCount: voicedFrames.length,
          peakEnergy,
        });
      }
      voicedFrames = [];
    };

    for (const frame of frames) {
      if (!triggered) {
        ringBuffer.push(frame);
        if (ringBuffer.length > this.paddingFrames) {
          ringBuffer.shift();
        }
        let numVoiced = 0;
        for (const f of ringBuffer) {
          if (f.isSpeech) numVoiced++;
        }
        if (
          ringBuffer.length === this.paddingFrames &&
          numVoiced > this.triggerRatio * this.paddingFrames
        ) {
          triggered = true;
          voicedFrames.push(...ringBuffer);
          ringBuffer.length = 0;
        }
      } else {
        voicedFrames.push(frame);
        ringBuffer.push(frame);
        if (ringBuffer.length > this.paddingFrames) {
          ringBuffer.shift();
        }
        let numUnvoiced = 0;
        for (const f of ringBuffer) {
          if (!f.isSpeech) numUnvoiced++;
        }
        if (
          ringBuffer.length === this.paddingFrames &&
          numUnvoiced > this.triggerRatio * this.paddingFrames
        ) {
          triggered = false;
          flushSegment();
          ringBuffer.length = 0;
        }
      }
    }

    if (triggered && voicedFrames.length > 0) {
      flushSegment();
    }

    return segments;
  }
}

export function buildSpeechVadFrames(
  syllableCount: number,
  frameDurationMs = 30,
  energyPeak = 0.85,
): VadFrame[] {
  const frames: VadFrame[] = [];
  let idx = 0;
  const pushSilent = (count: number) => {
    for (let i = 0; i < count; i++) {
      frames.push({
        index: idx,
        timestampMs: idx * frameDurationMs,
        durationMs: frameDurationMs,
        energy: 0.04,
        isSpeech: false,
      });
      idx++;
    }
  };
  const pushVoiced = (count: number) => {
    for (let i = 0; i < count; i++) {
      frames.push({
        index: idx,
        timestampMs: idx * frameDurationMs,
        durationMs: frameDurationMs,
        energy: energyPeak,
        isSpeech: true,
      });
      idx++;
    }
  };

  pushSilent(4);
  const clamped = Math.max(1, Math.min(5, syllableCount));
  for (let s = 0; s < clamped; s++) {
    pushVoiced(7);
    if (s < clamped - 1) pushSilent(2);
  }
  pushSilent(8);
  return frames;
}

// ---------------------------------------------------------------------------
// 5. Speech Emotion & [Valence, Arousal, Dominance] Engine
//    (Normalized from IEMOCAP / RAVDESS / ESD / EMOVDB / JLCORPUS)
// ---------------------------------------------------------------------------

export type EmotionLabel = 'happy' | 'angry' | 'sad' | 'neutral';

export interface VadScores {
  valence: number;   // 1.0 (unpleasant) -> 5.0 (pleasant), IEMOCAP scale
  arousal: number;   // 1.0 (calm) -> 5.0 (excited/intense)
  dominance: number; // 1.0 (submissive) -> 5.0 (dominant/confident)
}

export interface VoiceContour {
  baseFreq: number;
  pitchSlope: number; // Hz change across syllable
  syllableMs: number;
  syllables: number;
  waveform: OscillatorType;
}

export interface CitizenEmotionProfile {
  emotion: EmotionLabel;
  vad: VadScores;
  contour: VoiceContour;
}

function clampVad(v: number): number {
  return Math.round(Math.max(1, Math.min(5, v)) * 10) / 10;
}

export function classifyCitizenEmotion(
  needs: CitizenNeeds,
  activity: string,
  reaction?: AnimCycleName,
): CitizenEmotionProfile {
  // Priority reactions (OpenRW PedData + Sims state)
  if (reaction === 'SprintPanic') {
    const vad: VadScores = { valence: 1.5, arousal: 4.8, dominance: 1.6 };
    return {
      emotion: 'angry',
      vad,
      contour: getVoiceContourForEmotion('angry', vad),
    };
  }
  if (reaction === 'CheerWave') {
    const vad: VadScores = { valence: 4.7, arousal: 4.4, dominance: 3.9 };
    return {
      emotion: 'happy',
      vad,
      contour: getVoiceContourForEmotion('happy', vad),
    };
  }

  const avgNeed = (needs.mood + needs.hunger + needs.fun + needs.energy) / 4;
  // Map Sims needs [0..100] to IEMOCAP [1.0..5.0] VAD space
  let valence = 1.2 + (avgNeed / 100) * 3.6;
  let arousal = 1.6 + (needs.energy / 100) * 2.4;
  let dominance = 1.8 + ((needs.mood + needs.fun) / 200) * 2.6;

  const actLower = activity.toLowerCase();
  if (actLower.includes('shop') || actLower.includes('visit') || actLower.includes('arcade') || actLower.includes('cafe')) {
    valence += 0.35;
    arousal += 0.3;
  } else if (actLower.includes('rest') || actLower.includes('idle')) {
    arousal -= 0.7;
  }

  const vad: VadScores = {
    valence: clampVad(valence),
    arousal: clampVad(arousal),
    dominance: clampVad(dominance),
  };

  let emotion: EmotionLabel = 'neutral';
  if (vad.valence >= 3.55) {
    emotion = 'happy';
  } else if (vad.valence <= 2.35 && vad.arousal >= 3.0) {
    emotion = 'angry';
  } else if (vad.valence <= 2.55) {
    emotion = 'sad';
  }

  return {
    emotion,
    vad,
    contour: getVoiceContourForEmotion(emotion, vad),
  };
}

export function getVoiceContourForEmotion(emotion: EmotionLabel, vad: VadScores): VoiceContour {
  const arousalNorm = (vad.arousal - 1) / 4; // 0..1
  switch (emotion) {
    case 'happy':
      return {
        baseFreq: Math.round(430 + arousalNorm * 140),
        pitchSlope: 110,
        syllableMs: 95,
        syllables: 3,
        waveform: 'triangle',
      };
    case 'angry':
      return {
        baseFreq: Math.round(250 + arousalNorm * 90),
        pitchSlope: -65,
        syllableMs: 85,
        syllables: 3,
        waveform: 'sawtooth',
      };
    case 'sad':
      return {
        baseFreq: Math.round(270 - (1 - arousalNorm) * 40),
        pitchSlope: -90,
        syllableMs: 145,
        syllables: 2,
        waveform: 'sine',
      };
    case 'neutral':
    default:
      return {
        baseFreq: Math.round(330 + arousalNorm * 50),
        pitchSlope: 25,
        syllableMs: 110,
        syllables: 2,
        waveform: 'triangle',
      };
  }
}

// ---------------------------------------------------------------------------
// 6. OpenRW PlayerController Payphone State Machine & Mini-Jobs
// ---------------------------------------------------------------------------

export type PayphoneState = 'Left' | 'PickingUp' | 'Talking' | 'HangingUp';

export interface PayphoneJob {
  id: string;
  title: string;
  objective: string;
  district: string;
  targetX: number;
  targetZ: number;
  radius: number;
  reward: number;
  callerLine: string;
}

const PAYPHONE_JOB_TEMPLATES: readonly Omit<PayphoneJob, 'id'>[] = [
  {
    title: 'Pier Lighthouse Drop',
    objective: 'Reach the golden beacon at Marina Pier',
    district: 'Marina Pier',
    targetX: 20.0,
    targetZ: 1.0,
    radius: 3.4,
    reward: 120,
    callerLine: 'Harbor Dispatch: Rush the courier pouch down to Marina Pier!',
  },
  {
    title: 'Skyline Express Run',
    objective: 'Reach the golden beacon on Skyline Row',
    district: 'Skyline Row',
    targetX: -2.0,
    targetZ: -12.5,
    radius: 3.4,
    reward: 140,
    callerLine: 'Harbor Dispatch: VIP delivery waiting over on Skyline Row!',
  },
  {
    title: 'Emerald Park Dash',
    objective: 'Reach the golden beacon in Emerald West Park',
    district: 'Emerald West',
    targetX: -12.5,
    targetZ: 12.5,
    radius: 3.4,
    reward: 130,
    callerLine: 'Harbor Dispatch: Grab the park permit beacon in Emerald West!',
  },
];

export function createPayphoneJob(jobIndex: number): PayphoneJob {
  const safeIdx = Math.abs(jobIndex) % PAYPHONE_JOB_TEMPLATES.length;
  const tpl = PAYPHONE_JOB_TEMPLATES[safeIdx];
  return {
    id: `job-${jobIndex + 1}`,
    ...tpl,
  };
}

export function advancePayphoneState(state: PayphoneState): PayphoneState {
  switch (state) {
    case 'Left':
      return 'PickingUp';
    case 'PickingUp':
      return 'Talking';
    case 'Talking':
      return 'HangingUp';
    case 'HangingUp':
    default:
      return 'Left';
  }
}

export function isJobCheckpointReached(job: PayphoneJob, x: number, z: number): boolean {
  const dx = x - job.targetX;
  const dz = z - job.targetZ;
  return dx * dx + dz * dz <= job.radius * job.radius;
}
