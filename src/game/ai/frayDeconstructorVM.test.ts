import test from 'node:test';
import assert from 'node:assert';
import { FrayLinearMemoryVM, OPCODES, ACTOR_STRIDE } from './frayDeconstructorVM.ts';

test('FrayLinearMemoryVM initializes actor slots and linear memory stride', () => {
  const vm = new FrayLinearMemoryVM(4);
  assert.strictEqual(vm.maxActors, 4);
  assert.strictEqual(vm.buffer.byteLength, 4 * ACTOR_STRIDE);
  assert.strictEqual(vm.addrOf(1), ACTOR_STRIDE);
});

test('extractFrameMetrics parses luminance, contrast, edge density and ASCII matrix', () => {
  const vm = new FrayLinearMemoryVM(2);
  const width = 16;
  const height = 16;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 200;
    rgba[i + 1] = 150;
    rgba[i + 2] = 100;
    rgba[i + 3] = 255;
  }

  const metrics = vm.extractFrameMetrics(rgba, width, height, 4);
  assert.strictEqual(typeof metrics.meanLuma, 'number');
  assert.strictEqual(typeof metrics.contrastStd, 'number');
  assert.ok(metrics.asciiMatrix8x8.length > 0);
});

test('compileVerbalBeat emits correct opcodes, ternary affect pulses, and memory writes', () => {
  const vm = new FrayLinearMemoryVM(2);
  vm.compileVerbalBeat({
    frame: 12,
    actorId: 0,
    utterance: 'soup',
    ternaryGates: [1, 0, -1, 1, 0, 0, -1, 1],
    style: { mode: 1, bands: 3, contrast: 6, pixelSize: 6 },
    comedyPauseFrames: 15,
  });

  assert.ok(vm.bytecode.length > 0);
  assert.strictEqual(vm.bytecode[0], OPCODES.AFFECT_PULSE);
  assert.ok(vm.traceLog.some((t) => t.comment.includes('affect=')));
  assert.ok(vm.traceLog.some((t) => t.comment.includes('hold=15f')));
});

test('exportTrainingPacket bundles prompt, trace, bytecode, and linear memory hex', () => {
  const vm = new FrayLinearMemoryVM(2);
  vm.compileVerbalBeat({
    frame: 1,
    utterance: 'hi',
    ternaryGates: [1, 1, 0, 0, 0, 0, 0, 0],
  });

  const packet = vm.exportTrainingPacket('Argument over soup receipt in the rain');
  assert.strictEqual(packet.schema, 'fraymus-deconstruct-stream/v1');
  assert.strictEqual(packet.prompt, 'Argument over soup receipt in the rain');
  assert.ok(packet.opcodeTrace.length > 0);
  assert.ok(packet.bytecodeUint8.length > 0);
  assert.ok(typeof packet.linearMemoryHex === 'string');
});
