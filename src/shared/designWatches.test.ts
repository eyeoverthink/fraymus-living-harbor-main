// src/shared/designWatches.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { DesignWatchRegistry } from './designWatches.ts';

test('DesignWatchRegistry registers, updates, promotes, and calculates stats correctly', () => {
  const registry = new DesignWatchRegistry(10);
  const watch = registry.registerWatch({
    name: 'Harbor Tower .blend',
    fileType: 'blender',
    slot: 'architecture',
    triangleCount: 14200,
    sha256: 'deadbeef1234567890abcdef',
    status: 'staged',
    revision: 1,
    dimensions: { width: 12, height: 24, depth: 12 },
  });

  assert.equal(watch.name, 'Harbor Tower .blend');
  assert.equal(registry.getAllWatches().length, 1);

  const updated = registry.updateStatus(watch.id, 'verified');
  assert.equal(updated, true);
  assert.equal(registry.getWatch(watch.id)?.status, 'verified');

  const promoted = registry.promoteWatch(watch.id, 2);
  assert.equal(promoted, true);
  assert.equal(registry.getWatch(watch.id)?.status, 'promoted');
  assert.equal(registry.getWatch(watch.id)?.revision, 2);

  const stats = registry.getStats();
  assert.equal(stats.count, 1);
  assert.equal(stats.totalTriangles, 14200);
  assert.equal(stats.byStatus.promoted, 1);
});
