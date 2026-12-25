import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CityCoordinator,
  DEFAULT_FRAYBAND_ROSTER,
  analyzeStereoMidSide,
  auditRightsClearance,
  buildAsciiAnimaticChain,
  centisecondToSampleIndex,
  computeSlidingShannonEntropy,
  exportOtioTimeline,
  generateDeterministicQuote,
  intakeClientBrief,
  planMultiAngleEdit,
  rewriteBrandSafePrompt,
  scanStaticBundle,
  triageRevisionNotes,
  validateBandJamSession,
  verifyAsciiChain,
} from './fraymusSuites.ts';

test('PRD-07: 180-degree edit plan, OTIO 0.16 export & ASCII hash-chain tamper detection', () => {
  const edit = planMultiAngleEdit(
    90,
    [
      { id: 'CAM_A', angleDeg: 110, lensMm: 35 },
      { id: 'CAM_B', angleDeg: 20, lensMm: 50 }, // crosses 180-degree axis
    ],
    [0, 3.2, 6.4],
  );
  assert.equal(edit.axisViolations.length, 1);

  const otio = exportOtioTimeline(
    'harbor_reel',
    24,
    [
      { name: 'Shot_01', startFrame: 0, durationFrames: 48 },
      { name: 'Shot_02', startFrame: 48, durationFrames: 72 },
    ],
    [{ name: 'Beat_1', frame: 24, color: 'CYAN', comment: 'Lighthouse sweep' }],
  );
  assert.equal(otio.ok, true);
  assert.equal(otio.otioSchemaVersion, '0.16');
  assert.equal(otio.durationFrames, 120);

  const chain = buildAsciiAnimaticChain([
    { caption: 'Frame 0', durationMs: 500, grid: '####\n....' },
    { caption: 'Frame 1', durationMs: 500, grid: '....\n####' },
    { caption: 'Frame 2', durationMs: 500, grid: '#..#\n.##.' },
  ]);
  assert.equal(verifyAsciiChain(chain.slots, chain.rootHash).valid, true);

  // Tamper 1 char in slot #1
  const tampered = chain.slots.map((s, idx) =>
    idx === 1 ? { ...s, luminanceGrid: 'X...\n####' } : s,
  );
  const check = verifyAsciiChain(tampered, chain.rootHash);
  assert.equal(check.valid, false);
  assert.equal(check.tamperedSlotIndex, 1);
});

test('PRD-08: BeatClockSync drift gate, centisecond SFX alignment & Mid/Side phase meter', () => {
  const okJam = validateBandJamSession(DEFAULT_FRAYBAND_ROSTER, 118);
  assert.equal(okJam.ok, true);
  assert.equal(okJam.clockOwner, 'Pi');

  const driftedRoster = DEFAULT_FRAYBAND_ROSTER.map((m) =>
    m.id === 'mateo' ? { ...m, phaseDriftMs: 25 } : m,
  );
  assert.equal(validateBandJamSession(driftedRoster, 118).ok, false);

  assert.equal(centisecondToSampleIndex(142, 48000), 68160);

  // Phase-inverted stereo fixture fails monoSafe
  const left = [0.5, -0.5, 0.8, -0.8, 0.4, -0.4];
  const rightInverted = left.map((v) => -v);
  const ms = analyzeStereoMidSide(left, rightInverted);
  assert.equal(ms.monoSafe, false);
  assert.ok(ms.phaseCorrelation < -0.9);
});

test('PRD-09: Sliding Shannon entropy & zero-eval JS static bundle scanner', () => {
  // Uniform pseudo-random 256-byte span -> high entropy > 7.2
  const highEntropyBytes = Array.from({ length: 256 }, (_, i) => i);
  const report = computeSlidingShannonEntropy(highEntropyBytes, 256, 7.2);
  assert.equal(report.packedLikely, true);
  assert.ok(report.globalEntropy >= 7.9);

  const scan = scanStaticBundle(
    'const url = "/internal/admin/keys"; const k = "sk_live_1234567890abcdef"; eval("1+1");',
  );
  assert.ok(scan.endpoints.includes('/internal/admin/keys'));
  assert.ok(scan.findings.some((f) => f.cweId === 'CWE-95'));
  assert.ok(scan.findings.some((f) => f.cweId === 'CWE-798'));
});

test('PRD-10 & Orca: Deterministic quoting, brand-safe rewrite, rights gate, triage & bounded memory', () => {
  const brief = intakeClientBrief('Need a video commercial soon.', 'Northstar Media');
  assert.ok(brief.ambiguityFlags.length >= 2);

  const q1 = generateDeterministicQuote(34, 'hybrid', 1);
  const q2 = generateDeterministicQuote(34, 'hybrid', 1);
  assert.equal(q1.totalUsd, q2.totalUsd);
  assert.equal(q1.formulaHash, q2.formulaHash);

  const safe = rewriteBrandSafePrompt('Make a Mario street sign in the style of Andy Warhol');
  assert.ok(safe.strippedReferences.length >= 2);
  assert.ok(!/Mario/i.test(safe.safePrompt));

  const rights = auditRightsClearance([
    { assetId: 'stem_jazz_01', category: 'music', cleared: false },
  ]);
  assert.equal(rights.cleared, false);
  assert.equal(rights.blockers.length, 1);

  const triage = triageRevisionNotes([
    { author: 'Alice', timecode: '00:01:14:08', note: 'Make this cut faster' },
    { author: 'Bob', timecode: '00:01:14:08', note: 'Hold longer and slower here' },
  ]);
  assert.equal(triage.conflicts.length, 1);

  const coord = new CityCoordinator();
  for (let i = 0; i < 210; i++) coord.addMemory(`Fact ${i}`);
  assert.equal(coord.getSnapshot().memoryLines.length, 200);
});
