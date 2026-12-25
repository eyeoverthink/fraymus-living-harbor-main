import test from 'node:test';
import assert from 'node:assert';
import {
  extractMeshLandmarks,
  computeShadingMetrics,
  mapEmotionToEquation,
  generateStreamPacket,
  compileVerbalWorld,
} from './generativeMeshAbstractor.ts';

test('extractMeshLandmarks returns expected number of OpenCV style landmark points with confidence', () => {
  const points = extractMeshLandmarks(42);
  assert.strictEqual(points.length, 16);
  assert.ok(points[0].x !== undefined);
  assert.ok(points[0].y !== undefined);
  assert.ok(points[0].confidence > 0);
});

test('computeShadingMetrics outputs correct normals and specular intensity', () => {
  const metrics = computeShadingMetrics(0.785);
  assert.strictEqual(metrics.ambientIntensity, 0.35);
  assert.ok(metrics.specularPeak >= 0 && metrics.specularPeak <= 1);
  assert.ok(typeof metrics.normalGradientX === 'number');
});

test('mapEmotionToEquation maps mood correctly to mathematical weight vectors', () => {
  const joyful = mapEmotionToEquation('joyful');
  assert.ok(joyful.valence > 0.8);
  assert.ok(joyful.smileCurvature > 0.8);

  const melancholy = mapEmotionToEquation('melancholy');
  assert.ok(melancholy.valence < 0);
  assert.ok(melancholy.browTension > 0.4);
});

test('generateStreamPacket produces multi-tier stream data (JSON, binary, memory location, op-code)', () => {
  const packet = generateStreamPacket(10, 'OP_RENDER_3D_AVATAR', 'curious');
  assert.strictEqual(packet.frameIndex, 10);
  assert.strictEqual(packet.opCode, 'OP_RENDER_3D_AVATAR');
  assert.ok(packet.memoryAddress.startsWith('0x'));
  assert.ok(packet.binaryBufferByteLength > 1000);
  assert.ok(packet.payloadJson.includes('OP_RENDER_3D_AVATAR'));
  assert.strictEqual(packet.emotionalState.valence, 0.6);
});

test('compileVerbalWorld translates natural language agent prompt into low-level pipeline artifacts', () => {
  const artifacts = compileVerbalWorld('Create a rainy dusk harbor with red rorbu cabins and a cartoon double');
  assert.strictEqual(artifacts.spec.theme, 'dusk_noir_mirror');
  assert.strictEqual(artifacts.spec.weather, 'dusk_fog');
  assert.ok(artifacts.packets.length >= 7);
  assert.strictEqual(artifacts.generatedThingJson.format, 'fraymus-thing-v1');
  assert.ok(artifacts.summaryText.includes('Successfully compiled verbal prompt'));
});
