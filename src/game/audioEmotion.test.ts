import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EngineLogger,
  FrameProfiler,
  SFX_ID,
  getSoundInstanceData,
  computeLinearDistanceGain,
  VadCollector,
  buildSpeechVadFrames,
  classifyCitizenEmotion,
  createPayphoneJob,
  advancePayphoneState,
  isJobCheckpointReached,
} from './audioEmotion.ts';

test('EngineLogger dispatches severity entries to receivers and caps history', () => {
  const logger = new EngineLogger(3);
  const received: string[] = [];
  logger.addReceiver({
    onMessage: (m) => received.push(`${m.severity}:${m.component}:${m.message}`),
  });
  logger.verbose('Audio', 'init');
  logger.info('World', 'spawned');
  logger.warning('Traffic', 'slowdown');
  logger.error('Physics', 'bounds');

  assert.equal(received.length, 4);
  assert.equal(logger.getHistory().length, 3);
  assert.equal(logger.getHistory()[0].component, 'World');
  assert.equal(logger.getHistory()[2].severity, 'Error');
});

test('FrameProfiler tracks scope durations and counters deterministically', () => {
  let fakeNow = 100;
  const profiler = new FrameProfiler(() => fakeNow);
  profiler.beginScope('tick');
  fakeNow = 112.5;
  const d1 = profiler.endScope('tick');
  profiler.beginScope('tick');
  fakeNow = 120;
  const d2 = profiler.endScope('tick');
  profiler.recordCounter('citizens', 8);

  assert.equal(d1, 12.5);
  assert.equal(d2, 7.5);
  assert.equal(profiler.getCounter('citizens'), 8);
  const summary = profiler.getSummary();
  assert.equal(summary.length, 1);
  assert.equal(summary[0].avgMs, 10);
  assert.equal(summary[0].maxMs, 12.5);
  assert.equal(summary[0].calls, 2);
});

test('SfxParameters and OpenAL AL_LINEAR_DISTANCE_CLAMPED attenuation math', () => {
  const payphone = getSoundInstanceData(SFX_ID.PAYPHONE);
  assert.equal(payphone.key, 'payphone_ring');
  assert.ok(payphone.maxDistance > payphone.refDistance);

  assert.equal(computeLinearDistanceGain(2, 4, 24), 1);
  assert.equal(computeLinearDistanceGain(4, 4, 24), 1);
  assert.equal(computeLinearDistanceGain(14, 4, 24), 0.5);
  assert.equal(computeLinearDistanceGain(24, 4, 24), 0);
  assert.equal(computeLinearDistanceGain(50, 4, 24), 0);
});

test('VadCollector detects voiced speech bursts using sliding ring-buffer (>90% trigger/release)', () => {
  const vad = new VadCollector(6, 0.9, 90);
  const frames = buildSpeechVadFrames(3, 30, 0.85);
  const segments = vad.collect(frames);

  assert.ok(segments.length >= 1, 'Expected at least one detected speech segment');
  assert.ok(segments[0].durationMs >= 180);
  assert.equal(segments[0].peakEnergy, 0.85);

  const silentOnly = frames.map((f) => ({ ...f, isSpeech: false, energy: 0.02 }));
  assert.equal(vad.collect(silentOnly).length, 0);
});

test('classifyCitizenEmotion maps Sims needs and PedData reactions to IEMOCAP VAD & emotion', () => {
  const happy = classifyCitizenEmotion({ mood: 92, hunger: 85, fun: 88, energy: 90 }, 'Visiting Cafe');
  assert.equal(happy.emotion, 'happy');
  assert.ok(happy.vad.valence >= 4.0);
  assert.ok(happy.contour.pitchSlope > 0);

  const sad = classifyCitizenEmotion({ mood: 18, hunger: 22, fun: 20, energy: 15 }, 'Resting');
  assert.equal(sad.emotion, 'sad');
  assert.ok(sad.vad.valence <= 2.55);
  assert.ok(sad.contour.pitchSlope < 0);

  const panic = classifyCitizenEmotion({ mood: 80, hunger: 80, fun: 80, energy: 80 }, 'Strolling', 'SprintPanic');
  assert.equal(panic.emotion, 'angry');
  assert.ok(panic.vad.arousal >= 4.5);

  const cheer = classifyCitizenEmotion({ mood: 50, hunger: 50, fun: 50, energy: 50 }, 'Strolling', 'CheerWave');
  assert.equal(cheer.emotion, 'happy');
});

test('Payphone state machine cycles cleanly and checks checkpoint arrival radius', () => {
  let s = advancePayphoneState('Left');
  assert.equal(s, 'PickingUp');
  s = advancePayphoneState(s);
  assert.equal(s, 'Talking');
  s = advancePayphoneState(s);
  assert.equal(s, 'HangingUp');
  s = advancePayphoneState(s);
  assert.equal(s, 'Left');

  const job0 = createPayphoneJob(0);
  const job1 = createPayphoneJob(1);
  assert.notEqual(job0.title, job1.title);
  assert.equal(isJobCheckpointReached(job0, job0.targetX, job0.targetZ), true);
  assert.equal(isJobCheckpointReached(job0, job0.targetX + 20, job0.targetZ + 20), false);
});
