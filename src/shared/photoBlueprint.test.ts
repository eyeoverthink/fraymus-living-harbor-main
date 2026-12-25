// src/shared/photoBlueprint.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePhotoToBlueprint } from './photoBlueprint.ts';

test('analyzePhotoToBlueprint produces valid blueprint and kiosk thing', () => {
  const bp = analyzePhotoToBlueprint('Lofoten Harbor');
  assert.equal(bp.format, 'fraymus-blueprint-v1');
  assert.ok(bp.parts.length > 0);
  assert.equal(bp.kioskThing.format, 'fraymus-thing-v1');
  assert.equal(bp.kioskThing.about, 'Stamped. Your photo has an address now.');
});
