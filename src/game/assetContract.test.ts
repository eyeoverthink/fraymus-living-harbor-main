import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FIT_BY_ROLE,
  DEFAULT_GLB_PREFLIGHT_LIMITS,
  GpuResourceRefPool,
  buildMinimalValidGlb2Bytes,
  computeFitScale,
  createInitialSceneManifestStore,
  deserializeSceneManifestStore,
  preflightGlbBytes,
  promote,
  promoteInManifestStore,
  rollbackManifestStore,
  serializeSceneManifestStore,
  sha256Hex,
  type AssetRef,
} from './assetContract.ts';

describe('Tandem Asset Contract — GLB2 Preflight, SHA-256, Role Fit, SceneManifest Promotion & GPU Ref-Counting', () => {
  it('validates clean GLB2 bytes and computes deterministic SHA-256 digest', async () => {
    const bytes = buildMinimalValidGlb2Bytes({ triangleCount: 4 });
    const report = preflightGlbBytes(bytes);
    assert.equal(report.ok, true);
    assert.equal(report.estimatedTriangles, 4);
    assert.equal(report.meshCount, 1);

    const digest1 = await sha256Hex(bytes);
    const digest2 = await sha256Hex(bytes);
    assert.match(digest1, /^[a-f0-9]{64}$/);
    assert.equal(digest1, digest2);

    // Mutating a single byte changes SHA-256 digest
    const tampered = bytes.slice();
    tampered[tampered.byteLength - 1] ^= 0xff;
    const tamperedDigest = await sha256Hex(tampered);
    assert.notEqual(tamperedDigest, digest1);
  });

  it('rejects malformed, truncated, unaligned, oversized, external-URI, and unsupported-extension GLB2 files', () => {
    // Truncated
    assert.equal(preflightGlbBytes(new Uint8Array(8)).ok, false);

    // Bad magic header
    const badMagic = buildMinimalValidGlb2Bytes();
    badMagic[0] = 0x00;
    assert.equal(preflightGlbBytes(badMagic).ok, false);

    // Unaligned length
    const unaligned = new Uint8Array(buildMinimalValidGlb2Bytes().byteLength + 2);
    assert.equal(preflightGlbBytes(unaligned).ok, false);

    // Oversized against budget
    const valid = buildMinimalValidGlb2Bytes();
    const tinyBudget = preflightGlbBytes(valid, {
      ...DEFAULT_GLB_PREFLIGHT_LIMITS,
      maxBytes: 64,
    });
    assert.equal(tinyBudget.ok, false);
    assert.match(tinyBudget.error ?? '', /Oversized/i);

    // External URI in buffer
    const externalUriGlb = buildMinimalValidGlb2Bytes({
      externalUri: 'https://evil.example/payload.bin',
    });
    const extReport = preflightGlbBytes(externalUriGlb);
    assert.equal(extReport.ok, false);
    assert.match(extReport.error ?? '', /external/i);

    // Unsupported extensionsRequired
    const unsupportedExtGlb = buildMinimalValidGlb2Bytes({
      requiredExtension: 'EXT_mesh_gpu_instancing_evil',
    });
    const reqReport = preflightGlbBytes(unsupportedExtGlb);
    assert.equal(reqReport.ok, false);
    assert.match(reqReport.error ?? '', /extension/i);
  });

  it('scales lighthouse role by height (12x2x4 -> height 10.5, scale 5.25) and rejects non-finite/empty bounds', () => {
    const lhFit = DEFAULT_FIT_BY_ROLE.lighthouse;
    assert.equal(lhFit.mode, 'height');
    assert.equal(lhFit.target, 10.5);

    const res = computeFitScale({ x: 12, y: 2, z: 4 }, lhFit);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.scale, 5.25);
      assert.equal(res.finalSize.y, 10.5);
      assert.equal(res.finalSize.x, 63);
    }

    assert.equal(computeFitScale({ x: 0, y: 2, z: 4 }, lhFit).ok, false);
    assert.equal(computeFitScale({ x: Number.NaN, y: 2, z: 4 }, lhFit).ok, false);
    assert.equal(computeFitScale({ x: 1, y: Number.POSITIVE_INFINITY, z: 1 }, lhFit).ok, false);
  });

  it('enforces promote(m, a, rev) STALE_SCENE and NOT_APPROVED guards, persistence, and rollback', async () => {
    const digestA = await sha256Hex(buildMinimalValidGlb2Bytes({ triangleCount: 2 }));
    const digestB = await sha256Hex(buildMinimalValidGlb2Bytes({ triangleCount: 3 }));

    const stagedAsset: AssetRef = {
      assetId: 'glb-lh-a',
      sha256: digestA,
      version: '1.0.0',
      role: 'lighthouse',
      bytes: 256,
      triangles: 2,
      sourceTaskId: 'task-lh-1',
      status: 'staged',
      fit: DEFAULT_FIT_BY_ROLE.lighthouse,
      anchors: { beacon: [0, 9.62, 0] },
    };

    const store0 = createInitialSceneManifestStore();

    // Unapproved staged asset MUST throw NOT_APPROVED
    assert.throws(() => promote(store0.current, stagedAsset, 0), /NOT_APPROVED/);

    // Approved prop role cannot bind a slot (NOT_APPROVED)
    assert.throws(
      () => promote(store0.current, { ...stagedAsset, role: 'prop', status: 'approved' }, 0),
      /NOT_APPROVED/,
    );

    const approvedA: AssetRef = { ...stagedAsset, status: 'approved' };

    // Wrong revision MUST throw STALE_SCENE
    assert.throws(() => promote(store0.current, approvedA, 1), /STALE_SCENE/);

    // Valid promotion advances revision to 1 and binds lighthouse slot
    const store1 = promoteInManifestStore(store0, approvedA, 0);
    assert.equal(store1.current.revision, 1);
    assert.equal(store1.current.slots.lighthouse, digestA);

    // Promote second approved lighthouse -> revision 2
    const approvedB: AssetRef = { ...approvedA, assetId: 'glb-lh-b', sha256: digestB };
    const store2 = promoteInManifestStore(store1, approvedB, 1);
    assert.equal(store2.current.revision, 2);
    assert.equal(store2.current.slots.lighthouse, digestB);

    // Persisted manifest survives separate serialization/deserialization cleanly
    const serialized = serializeSceneManifestStore(store2);
    const restored = deserializeSceneManifestStore(serialized);
    assert.equal(restored.current.revision, 2);
    assert.equal(restored.current.slots.lighthouse, digestB);
    assert.equal(restored.history.length, 2);

    // Rollback restores revision 1 (digestA), then rollback again restores revision 0 (procedural fallback)
    const rb1 = rollbackManifestStore(restored);
    assert.equal(rb1.ok, true);
    assert.equal(rb1.store.current.revision, 1);
    assert.equal(rb1.store.current.slots.lighthouse, digestA);

    const rb2 = rollbackManifestStore(rb1.store);
    assert.equal(rb2.ok, true);
    assert.equal(rb2.store.current.revision, 0);
    assert.equal(rb2.store.current.slots.lighthouse, undefined);
  });

  it('survives 20 ref-counted GPU resource swap cycles with zero premature disposals or leaks', () => {
    const pool = new GpuResourceRefPool();
    let totalDisposeCalls = 0;

    for (let cycle = 0; cycle < 20; cycle += 1) {
      let geoDisposed = 0;
      let matDisposed = 0;
      const geo = {
        dispose: () => {
          geoDisposed += 1;
          totalDisposeCalls += 1;
        },
      };
      const mat = {
        dispose: () => {
          matDisposed += 1;
          totalDisposeCalls += 1;
        },
      };

      const key = `glb:cycle-${cycle}`;
      // Two instances share the same GPU resource template
      assert.equal(pool.acquire(key, [geo, mat]), 1);
      assert.equal(pool.acquire(key, [geo, mat]), 2);

      // Releasing first instance MUST NOT dispose while refCount === 1
      const firstRel = pool.release(key);
      assert.equal(firstRel.remainingRefs, 1);
      assert.equal(firstRel.disposedCount, 0);
      assert.equal(geoDisposed, 0);
      assert.equal(matDisposed, 0);

      // Releasing last instance MUST dispose exact resources once
      const lastRel = pool.release(key);
      assert.equal(lastRel.remainingRefs, 0);
      assert.equal(lastRel.disposedCount, 2);
      assert.equal(geoDisposed, 1);
      assert.equal(matDisposed, 1);
    }

    const stats = pool.getStats();
    assert.equal(stats.activeKeys, 0);
    assert.equal(stats.totalAcquires, 40);
    assert.equal(stats.totalReleases, 40);
    assert.equal(stats.totalDisposals, 40);
    assert.equal(totalDisposeCalls, 40);
  });
});
