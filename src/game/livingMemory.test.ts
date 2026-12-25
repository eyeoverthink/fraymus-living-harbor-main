import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENIUS_PERSONA_CANON,
  LivingMemoryEngine,
  computeEbbinghausVividness,
  evaluateScrutinyCouncil,
} from './livingMemory.ts';

test('hash-chained episodes move owner trust only for owner speaker, not fleet agents', () => {
  const engine = new LivingMemoryEngine();
  const before = engine.getSnapshot().personas.find((p) => p.canon.slug === 'june-mott')!;
  const fleetEp = engine.recordEpisode('june-mott', 'chandra:worker-4', 'Audited bridge telemetry.');
  const afterFleet = engine.getSnapshot().personas.find((p) => p.canon.slug === 'june-mott')!;
  assert.equal(afterFleet.ownerTrust, before.ownerTrust);

  const ownerEp = engine.recordEpisode('june-mott', 'owner', 'Shared the real lighthouse key.', true);
  assert.equal(ownerEp.prevHash, fleetEp.hash);
  const afterOwner = engine.getSnapshot().personas.find((p) => p.canon.slug === 'june-mott')!;
  assert.ok(afterOwner.ownerTrust > before.ownerTrust);
});

test('Sleep Pass compiles unconsumed episodes into clamped mutation layers and preserves Ebbinghaus anchors', () => {
  const engine = new LivingMemoryEngine();
  assert.equal(GENIUS_PERSONA_CANON.length, 9);
  const res = engine.runSleepPass();
  assert.ok(res.layersCreated.length >= 2);
  assert.ok(res.layersCreated.every((l) => l.traitDelta <= 0.08));

  assert.equal(computeEbbinghausVividness(true, 30), 1.0);
  assert.ok(computeEbbinghausVividness(false, 8) < 0.35);
});

test('Profession Card swap and 4-seat Scrutiny Council review work deterministically', () => {
  const engine = new LivingMemoryEngine();
  const card = engine.swapProfession('tamsin-wrey', 'red-teamer');
  assert.equal(card.id, 'red-teamer');
  const tamsin = engine.getSnapshot().personas.find((p) => p.canon.slug === 'tamsin-wrey')!;
  assert.equal(tamsin.activeProfession, 'red-teamer');

  const bloat = evaluateScrutinyCouncil('Our seamless omnichannel synergy platform empowers users');
  const crisp = evaluateScrutinyCouncil('Press E at the dock to board the ferry');
  assert.ok(crisp.score > bloat.score);
  assert.equal(crisp.approved, true);
});
