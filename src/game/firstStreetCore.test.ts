import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRST_STREET_DISTRICT_SPEC,
  FIRST_STREET_REELS,
  HARBORBLOCK_LANDMARKS,
  PLUTCHIK_OPPOSITE,
  analyzeWithFraynixRouter,
  cinemaSoundShare,
  compileDistrict,
  computeArrivalPose,
  findLandmarkAhead,
  formatCinemaCardLine,
  formatCinemaStripText,
  getActiveCinemaReel,
  quantizeTernary,
  routeDistrict,
  samplePingPongWalk,
  solidOf,
  stepWithSolids,
  validateDistrictSpec,
  volumeAtDistance,
} from './firstStreetCore.ts';

test('walk spatial helpers compute arrival poses, slide along solids, and find landmarks ahead', () => {
  const cinema = HARBORBLOCK_LANDMARKS.find((l) => l.id === 'first_street_tv')!;
  const pose = computeArrivalPose(cinema);
  const dist = Math.hypot(pose.x - cinema.x, pose.z - cinema.z);
  assert.ok(Math.abs(dist - cinema.arriveDist) < 0.25);

  const ahead = findLandmarkAhead(pose.x, pose.z, pose.yaw, HARBORBLOCK_LANDMARKS, 14);
  assert.equal(ahead?.landmark.id, 'first_street_tv');

  // Axis sliding against a solid box
  const box = solidOf({ x: 0, z: 0, w: 4, d: 4 });
  const slid = stepWithSolids(-3, 0, 1.5, 1.0, [box], 0.5);
  assert.equal(slid.x, -3);
  assert.equal(slid.z, 1);

  assert.equal(volumeAtDistance(2), 1);
  assert.equal(volumeAtDistance(30), 0);
  assert.ok(volumeAtDistance(15) > 0 && volumeAtDistance(15) < 1);
});

test('First Street TV cinema schedule wraps cleanly and computes proximity sound share', () => {
  assert.equal(cinemaSoundShare(5), 1);
  assert.equal(cinemaSoundShare(30), 0);
  assert.ok(cinemaSoundShare(18) > 0.4 && cinemaSoundShare(18) < 0.6);

  const r0 = getActiveCinemaReel(FIRST_STREET_REELS, 5, 0);
  const r1 = getActiveCinemaReel(FIRST_STREET_REELS, 5, 1);
  assert.equal(r0.reel.id, FIRST_STREET_REELS[0].id);
  assert.equal(r1.reel.id, FIRST_STREET_REELS[1].id);

  assert.ok(formatCinemaStripText(r0.reel, true).includes('SOUND ON'));
  assert.ok(formatCinemaStripText(r0.reel, false).includes('MUTED'));
  assert.ok(formatCinemaCardLine(r0.reel, 5).includes(r0.reel.title));
});

test('district compiler validates, compiles BFS road routes, and scrubs ping-pong paths', () => {
  const errors = validateDistrictSpec(FIRST_STREET_DISTRICT_SPEC);
  assert.equal(errors.length, 0);

  const compiled = compileDistrict(FIRST_STREET_DISTRICT_SPEC);
  assert.ok(compiled.nodes.length >= 6);
  assert.equal(compiled.population, 4);

  const path = routeDistrict(compiled, [-15.6, -4.2], [5.4, 16.4]);
  assert.ok(path.length >= 3);

  const pStart = samplePingPongWalk(path, 0);
  const pMid = samplePingPongWalk(path, 12);
  assert.equal(pStart.x, path[0].x);
  assert.equal(pStart.z, path[0].z);
  assert.ok(Number.isFinite(pMid.yaw));
});

test('Fraynix v4.5 BitNet b1.58 ternary quantizer produces exact {-1, 0, +1} trits', () => {
  const input = [-0.2873, -0.7859, -0.8397, 1.4746, -0.5015];
  const res = quantizeTernary(input, 0.7);
  assert.deepEqual(res.trits, [0, -1, -1, 1, 0]);
  assert.ok(Math.abs(res.scale - 0.7778) < 0.001);
  assert.equal(res.quantized[0], 0);
  assert.ok(Math.abs(res.quantized[3] - res.scale) < 0.001);
});

test('Fraynix O(1) Hyper-Nodular Router classifies affect, opposites, and anti-sycophancy clarity', () => {
  const jargon = analyzeWithFraynixRouter(
    'Our highly intuitive seamless omnichannel system empowers self-onboarding!',
  );
  assert.equal(jargon.strategy, 'anti_sycophancy_clarity_check');
  assert.equal(jargon.sarcasm, true);
  assert.ok(jargon.clarityVerdict.includes('buzzwords'));
  assert.ok(jargon.tag.startsWith('<affect_state>'));

  const joyful = analyzeWithFraynixRouter('Awesome sunny rainbow jazz party at the harbor!');
  assert.equal(joyful.primary, 'joy');
  assert.equal(joyful.opposite, PLUTCHIK_OPPOSITE.joy);
  assert.equal(joyful.socketName, 'joy_expert');
  assert.equal(joyful.trits.length, 5);
  assert.ok(joyful.sentiment > 0);
});
