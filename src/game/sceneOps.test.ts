import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SceneOpsLedger, planSkyPromptSceneOps } from './sceneOps.ts';

describe('Sky Prompt Deterministic SceneOps — Preview, Revision Guard & Replay Audit', () => {
  it('produces identical deterministic SceneOps plans and digests without executing code', () => {
    const p1 = planSkyPromptSceneOps('Stormy sunset with 2 lighthouses & 3 boats', 0, 'harborblock');
    const p2 = planSkyPromptSceneOps('Stormy sunset with 2 lighthouses & 3 boats', 0, 'harborblock');

    assert.equal(p1.matched, true);
    assert.equal(p1.baseRevision, 0);
    assert.equal(p1.nextRevision, 1);
    assert.equal(p1.digest, p2.digest);
    assert.deepEqual(p1.ops, p2.ops);
    assert.ok(p1.ops.some((op) => op.kind === 'set_climate' && op.weather === 'storm' && op.timeOfDay === 'sunset'));
    assert.ok(p1.ops.some((op) => op.kind === 'spawn_lighthouses' && op.count === 2));
    assert.ok(p1.ops.some((op) => op.kind === 'spawn_boats' && op.count === 3));

    // Malicious code-like prompt string is never executed and fails cleanly as unmatched
    const hostile = planSkyPromptSceneOps('eval("process.exit(1)"); (() => { throw 1 })()', 0, 'harborblock');
    assert.equal(hostile.matched, false);
    assert.equal(hostile.ops.length, 0);
  });

  it('commits plans with optimistic revision guard and logs replay audit entries', () => {
    const ledger = new SceneOpsLedger();
    const plan0 = planSkyPromptSceneOps('Sakura dawn with 4 trees & a cafe', ledger.getRevision(), 'harborblock');
    const commit1 = ledger.commitPlan(plan0, false);
    assert.equal(commit1.ok, true);
    if (commit1.ok) {
      assert.equal(commit1.entry.revision, 1);
      assert.equal(commit1.entry.replayed, false);
    }

    // Re-committing stale plan0 (baseRevision 0 vs current 1) MUST be rejected
    const stale = ledger.commitPlan(plan0, false);
    assert.equal(stale.ok, false);
    if (!stale.ok) {
      assert.match(stale.error, /STALE_SCENE_OPS/);
    }

    // Re-planning at revision 1 and committing as replay succeeds and records audit trail
    const replayPlan = planSkyPromptSceneOps(plan0.prompt, ledger.getRevision(), 'harborblock');
    const commit2 = ledger.commitPlan(replayPlan, true);
    assert.equal(commit2.ok, true);
    const snap = ledger.getSnapshot();
    assert.equal(snap.revision, 2);
    assert.equal(snap.history.length, 2);
    assert.equal(snap.history[0].replayed, true);
    assert.equal(snap.history[0].digest, plan0.digest);
  });
});
